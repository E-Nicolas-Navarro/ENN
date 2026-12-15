"""The only camera in the construction workflow is here, after assembly."""
from math import cos, radians, sin

import bpy
from mathutils import Vector as V

from sentinel_v4.parts import MM, group, put

# Adjust the light rig itself. A negative scene exposure would also
# darken Workbench, including the initial, unlit modeling viewport.
LIGHT = 2.**-.59


def pose(camera, yaw=0., pitch=0., centre=None, span=600., perspective=False):
    target = (centre or V((0,0,-13))) * MM
    a, b = radians(yaw), radians(pitch)
    distance = 1.76 if perspective else 2.6
    eye = V((sin(a)*cos(b), -cos(a)*cos(b), sin(b)))
    camera.location = target + eye*distance
    camera.rotation_euler = (-eye).to_track_quat('-Z','Y').to_euler()
    data = camera.data
    data.type = 'PERSP' if perspective else 'ORTHO'
    data.sensor_fit = 'VERTICAL'
    data.ortho_scale = span*MM
    data.lens = distance*data.sensor_height/(span*MM)


def setup(scene):
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'MILLIMETERS'
    scene.render.engine = 'CYCLES'
    scene.render.resolution_x, scene.render.resolution_y = 1600,2000
    scene.render.resolution_percentage = 100
    scene.render.filter_size = 1.11
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 9
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 8
    scene.cycles.sample_clamp_indirect = 4.
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    group('95 | Studio')
    scene.world = bpy.data.worlds.new('V6 • graphite studio')
    scene.world.color = (.019,.024,.031)
    scene.world.use_nodes = True
    nt = scene.world.node_tree
    bg = nt.nodes.get('Background')
    bg.inputs[0].default_value = (.58,.68,.85,1)
    bg.inputs[1].default_value = .122*LIGHT
    # Black seamless field for the observer only. Reflection is lit from
    # the side softboxes, so the highlights really travel over the glass.
    rays = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(rays.outputs['Is Camera Ray'], mix.inputs[0])
    nt.links.new(bg.outputs[0], mix.inputs[1])
    back = nt.nodes.new('ShaderNodeBackground')
    back.inputs[0].default_value = (.018,.024,.032,1)
    nt.links.new(back.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes.get('World Output').inputs[0])
    camera = put('V6 • Frontal', bpy.data.cameras.new('V6 • Frontal'))
    scene.camera = camera
    if scene.get('articulated'):
        pose(camera, centre=V((0,0,-86.)), span=761.)
    else:
        pose(camera)

    def area(name, eye, target, size, energy, rgb):
        light = bpy.data.lights.new(name, 'AREA')
        light.shape = 'RECTANGLE'
        light.size, light.size_y = size
        light.energy, light.color = LIGHT*energy, rgb
        obj = put(name,light)
        obj.location = eye
        obj.rotation_euler = (V(target)-V(eye)).to_track_quat('-Z','Y').to_euler()

    area('West softbox', (-.714,-.678,.587), (0.,-.11,.06), (.227,.66), 34., (1.,.831,.596))
    area('Face fill', (.593,-.741,.145), (0.,-.17,-.02), (.475,.582), 4.65, (.775,.87,1.))
    area('Crown', (.05,.35,.877), (0.,0.,.153), (.37,.58), 9.9, (.78,.883,1.))
    area('Rim R', (.462,.423,.341), (0.,.052,-.04), (.096,.65), 13.4, (.699,.836,1.))
    area('Rim L', (-.621,.48,-.051), (0.,.076,-.04), (.165,.65), 11.32, (1.,.763,.538))
    area('Bounce', (-.09,-.398,-.602), (0.,-.097,-.112), (.43,.32), 1.46, (1.,.797,.572))
    area('Reading strip', (-.053,-.777,.477), (0.,-.149,-.01), (.361,.049), 2.2, (1.,.96,.846))
    area('Low return', (.38,-.367,-.12), (.073,-.09,-.256), (.038,.29), .755, (.69,.808,1.))
    return camera


def display(settings, clay=False):
    settings.light = 'STUDIO'
    settings.color_type = 'SINGLE' if clay else 'MATERIAL'
    settings.single_color = (.559,.55,.51)
    settings.show_object_outline = False
    settings.show_shadows = False
    settings.show_cavity = True
    settings.cavity_type = 'BOTH'
    settings.cavity_valley_factor = 1.54
    settings.cavity_ridge_factor = .81
    settings.curvature_ridge_factor = 1.13
    settings.curvature_valley_factor = 1.42
    settings.background_type = 'WORLD'


def viewport():
    for mat in bpy.data.materials:
        bs = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
        if bs:
            mat.roughness = bs.inputs['Roughness'].default_value
            mat.metallic = .48*bs.inputs['Metallic'].default_value
    for area in bpy.context.screen.areas:
        if area.type != 'VIEW_3D':
            continue
        space = area.spaces.active
        display(space.shading)
        space.overlay.show_overlays = False
        space.clip_start = .001
        view = space.region_3d
        view.view_perspective = 'ORTHO'
        view.view_rotation = (0.70710678,0.70710678,0,0)
        with_neck = bpy.context.scene.get('articulated')
        view.view_location = (0,0,-.086 if with_neck else -.01)
        view.view_distance = 1.09 if with_neck else .91


def optix(scene):
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'OPTIX'
    pref.refresh_devices()
    for device in pref.devices:
        device.use = device.type == 'OPTIX'
    assert any(d.use for d in pref.devices), 'No OptiX device'
    scene.cycles.device = 'GPU'


def render(scene, folder, args):
    folder.mkdir(parents=True,exist_ok=True)
    if args.engine in ('solid','clay'):
        scene.render.engine = 'BLENDER_WORKBENCH'
        display(scene.display.shading, args.engine=='clay')
        if args.engine == 'clay':
            for o in scene.objects:
                if o.type == 'MESH' and o.active_material and o.active_material.get('optical'):
                    o.hide_render = True
    elif args.engine == 'optix':
        optix(scene)
    scene.cycles.samples = args.samples
    scene.render.resolution_y = args.size
    scene.render.resolution_x = args.size if args.square else round(.8 * args.size)
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    for name in args.views:
        views = {'front':(0,0), 'left':(-90,0), 'right':(90,0), 'rear':(180,0),
                 'left3':(-38,0), 'right3':(38,0), 'top':(0,89.99),
                 'base':(0,-89.99), 'back3':(138,18), 'low':(31,-22)}
        yaw, tilt = views[name] if name in views else (float(name), args.tilt)
        x,reach,z = args.target
        target = V((x,-reach,z))
        pose(scene.camera, yaw, tilt, target, args.span, args.perspective)
        scene.render.filepath = str(folder/(name+'.png'))
        bpy.ops.render.render(write_still=True)
