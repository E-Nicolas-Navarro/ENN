"""Tailor only the appended cloth. All dimensions here are world millimetres.

A continuous displacement field lets seam allowances, turns of the hem,
cord loops and stitches follow the surrounding cut, rather than scaling a
hood about its bounding box. The face, pistons and shoulders never move.
"""
import numpy as np


def ease(a,b,t):
    f = np.clip((t-a)/(b-a),0.,1.)
    return f*f*(3.-2.*f)


def ridge(t):
    return np.exp(-t*t)


def hood(p):
    x,y,z = p.T
    below = ease(5.,-186.,z)
    front = ease(178.,-115.,y)
    lip = ease(-83.,-245.,y)
    skirt = ease(-45.,-276.,z)
    left = ease(-89.,-323.,x)
    right = ease(38.,248.,x)
    # Bring the far welt against the side of the vault. At the near ear
    # the welt comes farther forward and tucks in below the cheek bearing.
    dl = left * (25. + 11.*front + 22.*below)
    dr = right * (9. + 13.*front + 43.*below) * (1.-.52*ease(248.,412.,x))
    crown = ease(32.,344.,z)
    drop = crown * (25. - 6.*lip + 15.*ease(-42.,57.,y))
    tuck = ease(-445.,-291.,z)
    dx = (dl-dr)*tuck*(1.-.43*ease(61.,232.,z))
    dy = -front*(4. + 7.*right)*(1.-lip) - 7.*skirt
    # Relax the skirt into two diagonal folds above the scarf. Neither
    # tuck continues up onto the bearing or into the stiff crown dart.
    crease = (z+194.+.45*(y+143.))/62.
    wrinkle = (11.*ridge(crease+.9) - 7.*ridge(crease-.62))*front
    dx += (right-left)*wrinkle
    dy += wrinkle*.55
    # Let the loose return sit *on* the shoulder pad at the side seam.
    # Feed the opposite tail inside the folded edge rather than through it.
    seat = ease(126.,301.,x)*ease(-145.,12.,y)*ease(-54.,-198.,z)
    lap = ease(-144.,-283.,z)*ease(-121.,-208.,x)*ease(19.,-141.,y)*ease(-267.,-201.,y)
    dx += 32.*lap
    dy += 29.*lap
    return p + np.column_stack((dx,dy,-drop + skirt*12.*tuck - 58.*seat))


def scarf(p):
    x,y,z = p.T
    # Pull the rolled opening up over the plinth, not over the moving
    # cylinder. Shift the lockstitch and inner facing by the same amount.
    front = ease(34.,-187.,y)
    cuff = ease(-591.,-387.,z)
    lift = (55. - 26.*ease(0.,148.,x) - 4.*ridge((x+89.)/73.))*front*cuff
    lift += 10.*ease(135.,230.,np.abs(x))*cuff
    take = ease(-526.,-300.,z)*front
    pinch = -x*(.08*take)
    return p + np.column_stack((pinch,16.*take,lift))


def fit(obj):
    if obj.get('outfit')=='Hood':
        shape = hood
    elif obj.name.startswith(('Mantle ·','Rolled cowl ·')):
        shape = scarf
    else:
        return
    if obj.data.users>1:
        obj.data = obj.data.copy()
    curve = obj.type=='CURVE'
    if curve:
        assert all(s.type=='POLY' for s in obj.data.splines)
        sections = [s.points for s in obj.data.splines]
    else:
        sections = [obj.data.vertices]
    width = 4 if curve else 3
    values = np.empty((sum(map(len,sections)),width),np.float32)
    start = 0
    for section in sections:
        section.foreach_get('co',values[start:start+len(section)].ravel())
        start += len(section)
    m = obj.matrix_world
    r,t = np.array(m.to_3x3()),np.array(m.translation)
    p = (values[:,:3] @ r.T + t)*1000.
    q = shape(p)
    # Move the metal eyelets and ferrules in the local tangent frame
    # without squeezing circles into ellipses.
    if not curve and 'Cut' not in obj.data.uv_layers:
        a,b = p.mean(0),q.mean(0)
        u,_,vt = np.linalg.svd((p-a).T @ (q-b))
        q = (p-a) @ (u @ vt) + b
    values[:,:3] = (q*.001-t) @ np.linalg.inv(r).T
    start = 0
    for section in sections:
        section.foreach_set('co',values[start:start+len(section)].ravel())
        start += len(section)
    if not curve:
        obj.data.update()

def tether(hood,garments):
    """One graded sleeve for both surfaces, piping, laces and hardware.

    The hook does not apply a new pose: it transfers the hood bone's delta
    from the rest frame. Fade it out at the shoulder, like the web shader.
    """
    import bpy
    from sentinel_v4.parts import put

    lattice = bpy.data.lattices.new('Hood • weight cage')
    lattice.points_u,lattice.points_v,lattice.points_w = 2,2,25
    lattice.interpolation_type_u = lattice.interpolation_type_v = 'KEY_LINEAR'
    lattice.interpolation_type_w = 'KEY_LINEAR'
    cage = put('Hood • shoulder falloff',lattice)
    high = np.max(np.array([p.co for p in lattice.points]),axis=0)
    cage.scale = (.56/high[0],.46/high[1],.48/high[2])
    cage.hide_render = True
    bpy.context.view_layer.update()
    weight = cage.vertex_groups.new(name='Crown')
    for j,p in enumerate(lattice.points):
        z = (cage.matrix_world @ p.co).z
        weight.add([j],float(ease(-.335,-.085,z)),'REPLACE')
    hook = cage.modifiers.new('Crown • track','HOOK')
    hook.object = hood
    hook.vertex_group = weight.name
    hook.matrix_inverse = hood.matrix_world.inverted() @ cage.matrix_world
    for obj in garments:
        if obj.get('outfit')=='Hood':
            obj.modifiers.new('Drape • stay on shoulder','LATTICE').object = cage
    cage.hide_set(True)
    bpy.context.view_layer.update()

