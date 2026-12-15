"""Render the original Cut SVG as a beveled 3D identity study, without browser GPU.
Run: blender -b --factory-startup --python scripts/render-enn-hero.py
"""
from pathlib import Path
import math, re, xml.etree.ElementTree as ET
import bpy
from mathutils import Vector, Matrix
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
# Exact original SVG paths; this mark uses only absolute M/L/H/V/Z commands.
def polygons(path):
    tokens=re.findall(r'[MLHVZ]|-?\d+(?:\.\d+)?',path)
    i=0; current=[]; x=y=0; command=None
    while i<len(tokens):
        if tokens[i] in ('M','L','H','V','Z'):
            command=tokens[i];i+=1
        if command=='Z':
            if current: yield current
            current=[];command=None;continue
        if command in ('M','L'):
            x=float(tokens[i]);y=float(tokens[i+1]);i+=2
        elif command=='H':x=float(tokens[i]);i+=1
        elif command=='V':y=float(tokens[i]);i+=1
        else:raise ValueError('Unsupported SVG command')
        current.append(((x-251)*.01,(100-y)*.01,0))
        if command=='M':command='L'
    if current:yield current
material=bpy.data.materials.new('Graphite / brushed metal');material.use_nodes=True
p=next(n for n in material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
p.inputs['Base Color'].default_value=(.055,.06,.067,1)
p.inputs['Metallic'].default_value=.82;p.inputs['Roughness'].default_value=.3
for index,path in enumerate(ET.parse(ROOT/'public/brand/enn-cut.svg').getroot().iter('{http://www.w3.org/2000/svg}path')):
    curve=bpy.data.curves.new(f'ENN Cut {index+1}','CURVE');curve.dimensions='2D';curve.fill_mode='BOTH';curve.resolution_u=1
    curve.extrude=.105;curve.bevel_depth=.018;curve.bevel_resolution=4
    for points in polygons(path.attrib['d']):
        spline=curve.splines.new('POLY');spline.points.add(len(points)-1)
        for target,point in zip(spline.points,points):target.co=(*point,1)
        spline.use_cyclic_u=True
    obj=bpy.data.objects.new(curve.name,curve);bpy.context.collection.objects.link(obj);curve.materials.append(material)
    obj.rotation_euler.z=math.radians(-5)
bpy.ops.object.camera_add(location=(1.8,-2.2,10))
cam=bpy.context.object
forward=(-cam.location).normalized();right=forward.cross(Vector((0,1,0))).normalized();up=right.cross(forward).normalized()
cam.rotation_euler=Matrix(((right.x,up.x,-forward.x),(right.y,up.y,-forward.y),(right.z,up.z,-forward.z))).to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=6.2
s=bpy.context.scene;s.camera=cam
for name,location,power,size,color in [
 ('Softbox',(-3,4,5),1000,5,(1,.96,.9)),
 ('Edge',(4,1,3),1250,3,(.82,.9,1)),
 ('Fill',(-1,-4,3),250,4,(1,1,1)),
]:
    bpy.ops.object.light_add(type='AREA',location=location);light=bpy.context.object;light.name=name
    light.data.energy=power;light.data.shape='RECTANGLE';light.data.size=size;light.data.size_y=size*.35;light.data.color=color
    light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
s.world=bpy.data.worlds.new('Dark studio');s.world.use_nodes=True
bg=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs['Color'].default_value=(.1,.1,.1,1);bg.inputs['Strength'].default_value=.2
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=48;s.cycles.use_denoising=True
s.render.resolution_x=1600;s.render.resolution_y=1100;s.render.resolution_percentage=100
s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX';s.view_settings.exposure=-.55
(ROOT/'public/brand').mkdir(parents=True,exist_ok=True)
s.render.filepath=str(ROOT/'public/brand/enn-hero.png')
(ROOT/'assets').mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/enn-hero.blend'))
bpy.ops.render.render(write_still=True)
