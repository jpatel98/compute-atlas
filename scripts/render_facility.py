import bpy, math
from mathutils import Vector
ROOT='/Users/macserver/Development/data-center-explainer'
s=bpy.data.scenes['Facility'];bpy.context.window.scene=s
bpy.ops.object.select_all(action='DESELECT')
# Studio setup for the editable Blender source and a standalone facility render.
world=bpy.data.worlds.new('Atlas studio');s.world=world;world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.72,.76,.70,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.5
bpy.ops.object.camera_add(location=(23,-30,25));cam=bpy.context.object;cam.name='Atlas camera';cam.rotation_euler=(Vector((0,0,.5))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=27;s.camera=cam
for name,p,power,size in [('Key',(-12,-10,22),2800,12),('Fill',(10,4,17),1800,10)]:
 bpy.ops.object.light_add(type='AREA',location=p);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.61));o=bpy.context.object;o.name='Studio floor'
m=bpy.data.materials.new('Studio paper');m.diffuse_color=(.76,.79,.73,1);m.use_nodes=True;n=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');n.inputs['Base Color'].default_value=(.76,.79,.73,1);n.inputs['Roughness'].default_value=.8;o.data.materials.append(m)
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=True
s.render.resolution_x=1600;s.render.resolution_y=1100;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.filepath=ROOT+'/public/facility-render.png'
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/public/models/compute-atlas.blend')
bpy.ops.render.render(write_still=True)
