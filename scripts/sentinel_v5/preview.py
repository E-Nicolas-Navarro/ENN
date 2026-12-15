"""An editable, looping motion study in the saved V5 Blender project."""
from mathutils import Matrix
import bpy
from . import forms as g


def workbench(scene):
    """Keep the eyes and dampers readable in real time, without Cycles."""
    # Solid shading ignores transmission, making both objectives blank
    # white discs. Only set viewport display properties, never shader nodes.
    for mat in bpy.data.materials:
        bs=mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
        if not bs:
            continue
        mat.metallic=.48*bs.inputs['Metallic'].default_value
        mat.roughness=bs.inputs['Roughness'].default_value
        if bs.inputs['Transmission Weight'].default_value>.6:
            mat.diffuse_color=(.12,.169,.183,.127)
        elif mat.roughness>.67 and max(mat.diffuse_color[:3])<.12:
            mat.diffuse_color=tuple(.027+1.14*x for x in mat.diffuse_color[:3])+(1.,)
            mat.roughness=.98

    # Isolate the bust for inspection. The outdoor set still renders with F12.
    bpy.data.collections['11   |   Service court'].hide_viewport=True
    scene.world.color=(.033,.037,.043)
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':
            continue
        space=area.spaces.active
        view=space.region_3d
        view.view_perspective='CAMERA'
        view.view_camera_zoom=3.
        view.view_location=(0.,-.06,-.06)
        view.view_distance=1.1
        space.clip_start=.001
        space.overlay.show_overlays=False
        space.shading.color_type='MATERIAL'
        space.shading.background_type='WORLD'
        space.shading.show_object_outline=False
        space.shading.show_cavity=True
        space.shading.cavity_type='BOTH'


def animate(scene,head,shoulder):
    g.group('00   |   Pivot')
    hood=g.put('Hood · follow',None)
    hood.location=head.location
    hood.empty_display_size=.086
    hood.empty_display_type='CIRCLE'
    for parent,weight in ((shoulder,1.),(head,.62)):
        follow=hood.constraints.new('COPY_ROTATION')
        follow.target=parent
        follow.influence=weight
    bpy.context.view_layer.update()
    bind=hood.matrix_world.inverted()
    for part in scene.objects:
        if part.parent==shoulder and part.users_collection[0].name.startswith('08h'):
            part.parent=hood
            part.matrix_parent_inverse=bind

    orbit=g.put('Orbit · preview',None)
    orbit.location=(-.024,-.062,-.044)
    orbit.empty_display_size=.023
    bpy.context.view_layer.update()
    scene.camera.parent=orbit
    scene.camera.matrix_parent_inverse=orbit.matrix_world.inverted()
    # Pose, not a simulation: the four piston followers are constrained
    # to the two moving frames and solve the stroke at every sub-frame.
    poses=[(1,0,0,0),(12,0,0,0),(36,.194,.024,-.027),
           (58,.207,.128,-.056),(76,.131,.092,-.038),
           (110,-.175,.042,.032),(134,-.168,-.114,.046),
           (158,-.105,-.062,.018),(183,0,0,0),(193,0,0,0)]

    def rot(yaw,pitch,roll=0.):
        return (Matrix.Rotation(-roll,3,'Y') @ Matrix.Rotation(-pitch,3,'X')
                @ Matrix.Rotation(yaw,3,'Z'))

    scene.render.fps=24
    scene.frame_start=1
    scene.frame_end=192
    scene.sync_mode='FRAME_DROP'
    for frame,yaw,pitch,roll in poses:
        for obj,delay,matrix in [
            (head,0,rot(yaw,pitch,roll)),
            (shoulder,3,rot(.18*yaw,.14*pitch,-.38*roll)),
            (orbit,5,rot(.62*yaw,.39*pitch).inverted())]:
            obj.rotation_euler=matrix.to_euler()
            lag=delay if 1<frame<193 else 0
            obj.keyframe_insert(data_path='rotation_euler',frame=frame+lag,group='Tracking')
    for obj in (head,shoulder,orbit):
        obj.animation_data.action.name='V5 · '+obj.name.split(' · ')[0]
    for frame,label in [(1,'V5 / referencia'),(58,'Extensión'),(110,'Tres cuartos'),(134,'Compresión')]:
        scene.timeline_markers.new(label,frame=frame)
    scene.frame_set(1)
    scene.name='Sentinel 04 · V5'
    workbench(scene)
    bpy.context.view_layer.objects.active=head
    head.select_set(True)
    # Keep this in the file so a change of machines does not lose the rig
    # instructions. No drivers, executable text blocks or external paths.
    note=bpy.data.texts.new('V5 · Controles')
    note.write('Sentinel 04   /   V5\n\n'
               'Espacio: reproducir o pausar el giro de 8 segundos.\n'
               'Fotograma 1: encuadre de referencia. F12: render de Cycles.\n'
               'El patio se oculta solo en la vista de trabajo. Está en 11 | Service court.\n'
               '00 | Pivot: Head gira la cabeza, Shoulders mueve los apoyos, Orbit controla la cámara.\n'
               '05p | Damper L y R: rótulas, vástagos y camisas, sin escalado.\n'
               '05a | Respirator: cuerpo central, boca, malla y alojamientos.\n'
               'Para posar a mano: seleccioná Head · rest pose, R Z para girar o R X para inclinar.\n'
               'Los pistones siguen el movimiento sin necesidad de grabar sus propias claves.\n')
