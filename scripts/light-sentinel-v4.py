"""Window light for sentinel-v4.blend or sentinel-e.blend in background mode.
Pass --setup-only to chain the interactive export without saving a second scene.
"""
from math import cos, sin, radians
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector as V, Matrix

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sentinel_v4.parts import group, put, box, mesh, frame, MM
from sentinel_v4 import finish as m

assert bpy.app.background and 'Camera · portrait' in bpy.context.scene.objects
preview = '--preview' in sys.argv
out = Path('/tmp/s4') if preview else Path(bpy.data.filepath).parent
out.mkdir(parents=True,exist_ok=True)
scene = bpy.context.scene
face_e = 'Forehead · rolled edge' in scene.objects
scene.render.resolution_percentage = 40 if preview else 100
scene.cycles.samples = 7 if preview else 40
scene.cycles.sample_clamp_indirect = 3
if '--optix' in sys.argv:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type=='OPTIX'
    scene.cycles.device='GPU'
else:
    scene.cycles.device='CPU'

# A sunlit service shed. Lateral amber key, blue spill from the opposite wall.
group("11   |   West window")
for ob in scene.objects:
    if ob.type=='LIGHT':
        ob.hide_render=True
        ob.hide_set(True)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.074
if face_e:
    scene.view_settings.exposure = 0.
scene.view_settings.look='AgX - High Contrast'
cam = scene.objects['Camera · portrait'].copy()
cam.data = cam.data.copy()
bpy.data.collections['11   |   West window'].objects.link(cam)
cam.name='Camera · West window'
cam.location=(.965,-2.03,-.215)
aim = V((-.039,-.1,-.091))
rot=(aim-cam.location).to_track_quat('-Z','Y').to_matrix()@Matrix.Rotation(radians(-6),3,'Z')
cam.rotation_euler=rot.to_euler()
cam.data.lens=84
glass=scene.objects['Front optical glass'].matrix_world.translation
cam.data.dof.focus_distance=(cam.location-glass).length
cam.data.dof.aperture_fstop=3.2
scene.camera=cam


def lamp(name,typ,source,aim,power,color,w,h):
    data = bpy.data.lights.new(name,typ)
    data.energy,data.color = power,color
    if typ=='SUN':
        data.angle=radians(w)
    else:
        data.shape='RECTANGLE'
        data.size,data.size_y=w,h
    ob=put(name,data)
    ob.location=source
    ob.rotation_euler=(V(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob


# The new optic changes the focal distance, not the physical window or key.
if face_e:
    glass = V((.02205113694, -.23096066713, -.0127203092))
sun_axis=V((-.87,-1,.59)).normalized()
lamp('Winter sun','SUN',glass+sun_axis*3,glass,10,(1,.64,.297),2.6,0)
lamp('Sky portal','AREA',(-.92,-.9,.87),glass,10,(.57,.76,1),.85,1.7)
lamp('Blue wall','AREA',(.76,.53,.18),(0,0,0),50,(.35,.675,1),.15,1.5)
lamp('Roof light','AREA',(-.84,.29,.79),(.05,.03,.07),115,(1,.61,.25),.52,.52)
lamp('Steel deck','AREA',(.75,-1.1,-.38),glass,10,(.35,.59,.85),.65,.23)

# Actual occluders and panes reflected by the curved shields.
u,v,n=frame(sun_axis)
roll = radians(-17)
u,v = u*cos(roll)+v*sin(roll), v*cos(roll)-u*sin(roll)
basis = Matrix((u,v,n)).transposed().to_euler()
center=glass/MM+sun_axis*900
for i,(a,b) in enumerate([(-1400,-530),(-462,-168),(-152,-96),(79,218),(255,1240)]):
    bar = box('Slat',center+v*((a+b)/2),(3200,b-a,20),m.black,1,basis)
    bar.visible_camera=False
for f in (-620,-180,305,768):
    box('Mullion',center+u*f+n*23,(27,2400,25),m.black,1,basis)

# A second high transom provides a readable, broken catchlight in the glass.
rng=Random(662)
for j in range(2):
    for k in range(4):
        if j==1 and k==0:
            continue
        pane=lamp('Clerestory','AREA',(-.415+k*.133,-1.24,.09+j*.174),glass,
                  rng.uniform(.68,.97),(1,.855,.61),.12,.154)
        pane.data.diffuse_factor=0

wall=m.alloy('Shale plaster',(.087,.118,.13),.73,.015)
girder=m.alloy('Painted columns',(.025,.045,.052),.44,.53)
strip=m.surface('Dusty sunlight',(1,.61,.256),.38,0,2.25)
sky=m.surface('Roof glass',(.417,.54,.51),.4,0,.98)
box('Shed / wall',(0,2730,0),(7800,120,4600),wall,8)
for j in range(-5,4):
    x = 488*j
    box('Shaded reveal',(x,2390,500),(90,366,3900),girder,3)
    for k in range(3):
        if j==-1 or (k==0 and j<0):
            continue
        box('High light',(x+224,2644,525*k-152),(360,20,474),
            strip if j in (-4,-5) else sky,5)
    box('Cill',(x+185,2410,-392),(491,390,51),m.black,4)
for x in (-1350,-390,230):
    box('Cast upright',(x,1467,95),(92,122,3400),girder,5)
    box('Rebate',(x-43,1391,95),(21,29,3400),m.gun,3)
for i in range(5):
    box('Return vent',(-752,1775,770-i*73),(2781,76,31),m.sand,5)

# Airborne lint, large enough to catch the slanted sun in depth of field.
verts,faces=[],[]
for i in range(1800):
    p=V((rng.uniform(-1080,720),rng.uniform(-760,1100),rng.uniform(-880,900)))
    if (p.x/.52)**2+(p.y/.45)**2 < 1e6:
        continue
    r = rng.uniform(.28,1.8)
    q = len(verts)
    verts.extend([p+V((r,0,0)),p+V((-r*.5,0,r*.52)),p+V((-r*.5,0,-r*.52))])
    faces.append((q,q+1,q+2))
mesh('Dust in light',verts,faces,m.surface("Lint",(.98,.681,.341),.84,0,.48),0,False)
bpy.context.view_layer.update()
if '--field' in sys.argv:
    from sentinel_v4.field import dress
    dress(scene)
if '--setup-only' not in sys.argv:
    stem = 'sentinel-field' if '--field' in sys.argv else ('sentinel-e-window' if face_e else 'sentinel-v4-window')
    scene.render.filepath = f'//{stem}.png'
    if not preview:
        bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{stem}.blend'),compress=True)
    scene.render.filepath=str(out/f'{stem}.png')
    bpy.ops.render.render(write_still=True)
