import bpy
from mathutils import Vector
ROOT='/Users/macserver/Development/data-center-explainer'
# Matches src/zoom-path.js. Convert the web's Y-up coordinates to Blender's Z-up.
def zup(v):return Vector((v[0],-v[2],v[1]))
steps=[('Rack',[4.6,.15,3.6],1),('Blackwell',[-.17,1.43,1.17],.0225),('Memory',[1.98,.21,1.2],.6/3.5),('Transistor',[.85,.64,.85],.025),('Silicon',[1.7,.06,1.55],.025)]
facility=bpy.data.scenes['Facility'];origin=Vector((0,0,0));scale=1
for name,offset,ratio in steps:
 origin+=zup(offset)*scale;scale*=ratio
 root=bpy.data.objects.new('Nested '+name,None);root.location=origin;root.scale=(scale,)*3;facility.collection.objects.link(root)
 for original in bpy.data.scenes[name].objects:
  if original.type!='MESH':continue
  obj=original.copy();obj.name=name+' / '+original.name;obj.data=original.data;facility.collection.objects.link(obj);obj.parent=root
bpy.context.window.scene=facility
exec(compile(open(ROOT+'/scripts/render_facility.py').read(),'render_facility.py','exec'))
