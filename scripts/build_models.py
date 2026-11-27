import bpy, math, os, json
from collections import Counter
audit={}
batches={}
from mathutils import Vector
ROOT='/Users/macserver/Development/data-center-explainer'
os.makedirs(ROOT+'/public/models',exist_ok=True)
def mat(name, color, metal=0, rough=.5):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 s=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); s.inputs['Base Color'].default_value=(*color,1); s.inputs['Metallic'].default_value=metal; s.inputs['Roughness'].default_value=rough
 return m
charcoal=mat('Anodized graphite',(.065,.085,.09),.65,.32)
black=mat('Ventilation mesh',(.018,.025,.028),.25,.7)
steel=mat('Brushed aluminum',(.43,.5,.52),.7,.3)
white=mat('Architectural concrete',(.65,.68,.66),.1,.8)
green=mat('Signal green',(.38,.68,.09),.25,.35)
pcb=mat('PCB solder mask',(.028,.14,.10),.3,.45)
copper=mat('Copper interconnect',(.5,.27,.10),.75,.3)
silicon=mat('Silicon die',(.16,.23,.28),.75,.22)
blue=mat('Cooling water',(.10,.4,.43),.5,.3)
scenes={}
def scene(name):
 s=bpy.data.scenes.new(name); bpy.context.window.scene=s; scenes[name]=s; audit[name]=Counter(); return s
def geometry(name,vertices,faces,material):
 audit[bpy.context.scene.name][name]+=1
 key=(bpy.context.scene.name,material.name)
 v,f=batches.setdefault(key,([],[]));n=len(v);v.extend(vertices);f.extend(tuple(n+i for i in face) for face in faces)
def box(name,loc,scale,material,bevel=0):
 # Static disconnected solids are batched by material to keep draw calls low.
 x,y,z=loc;a,b,c=[v/2 for v in scale]
 geometry(name,[(x+i*a,y+j*b,z+k*c) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],material)
def rod(name,a,b,r,material):
 a,b=Vector(a),Vector(b);q=(b-a).to_track_quat('Z','Y');n=12
 vertices=[tuple(p+q@Vector((r*math.cos(i*2*math.pi/n),r*math.sin(i*2*math.pi/n),0))) for p in [a,b] for i in range(n)]
 faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 geometry(name,vertices,faces,material)
def shell(name,x,y,z,r,thickness,height,material):
 # Three-quarter cylindrical capacitor exposes concentric electrodes and dielectric.
 n=36;vertices=[]
 for zz,rr in [(z,r),(z,r-thickness),(z+height,r),(z+height,r-thickness)]:
  for i in range(n+1):
   t=i*1.5*math.pi;vertices.append((x+rr*math.cos(t),y+rr*math.sin(t),zz))
 faces=[];m=n+1
 for i in range(n):
  for a,b in [(0,2),(3,1),(1,0),(2,3)]:faces.append((a*m+i,a*m+i+1,b*m+i+1,b*m+i))
 for i in [0,n]:faces.append((i,m+i,3*m+i,2*m+i))
 geometry(name,vertices,faces,material)
def sphere(name,p,r,m):
 audit[bpy.context.scene.name][name]+=1
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=r,location=p); o=bpy.context.object; o.name=name;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return o
def export(name):
 for (sn,mn),(vertices,faces) in list(batches.items()):
  if sn!=bpy.context.scene.name:continue
  mesh=bpy.data.meshes.new(mn);mesh.from_pydata(vertices,[],faces);mesh.update()
  obj=bpy.data.objects.new(mn,mesh);bpy.context.scene.collection.objects.link(obj);mesh.materials.append(bpy.data.materials[mn]);del batches[(sn,mn)]
 # Batch static parts by material; keep roof individually movable.
 for material in list(bpy.data.materials):
  objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==material and not o.name.startswith('Roof')]
  if len(objs)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for o in objs:o.select_set(True)
   bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();objs[0].name=material.name
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.export_scene.gltf(filepath=ROOT+'/public/models/'+name+'.glb',export_format='GLB',use_selection=True,use_active_scene=True,export_cameras=False,export_lights=False)
 print('EXPORTED',name)
def rack(x,y,z=0,detail=True):
 if detail:
  # An open inspection rack. The selected accelerator is nested on its extended tray in the web scene.
  for dx in [-.385,.385]:box('Rack side',(x+dx,y,z+1.15),(.035,1.08,2.3),charcoal,.01)
  box('Rack back',(x,y+.53,z+1.15),(.8,.035,2.3),charcoal,.01)
  for zz in [.03,2.27]:box('Rack cap',(x,y,z+zz),(.8,1.08,.06),charcoal,.015)
  pitch=.04445
  for base in [.32,1.15775]:
   for j in range(9):
    h=base+j*pitch
    box('Compute tray front',(x,y-.575,h),(.68,.055,.039),steel)
    if base>1 and j==5:continue
    for dx in [-.25,-.08,.09,.26]:
     box('Compute network port',(x+dx,y-.609,h),(.10,.012,.018),black)
     box('Port link LED',(x+dx+.038,y-.618,h),(.006,.005,.005),green)
  for j in range(9):
   h=.74+j*pitch
   box('NVLink switch tray',(x,y-.575,h),(.68,.06,.039),charcoal)
   for dx in [-.27,-.18,-.09,0,.09,.18,.27]:box('Switch ventilation',(x+dx,y-.61,h),(.055,.012,.022),black)
   for dx in [-.315,.315]:box('Switch handle',(x+dx,y-.63,h),(.015,.035,.022),steel)
  for h in [.06,.12,.18,.24,1.65,1.72,1.79,1.86]:
   box('Power shelf',(x,y-.575,h),(.68,.055,.05),steel)
   for j in range(6):
    xx=x-.285+j*.114
    box('Power supply',(xx,y-.612,h),(.103,.025,.037),black)
    box('Power supply latch',(xx+.034,y-.63,h),(.008,.01,.022),green)
  for h in [2,2.055]:
   box('Management TOR switch',(x,y-.575,h),(.68,.055,.04),steel)
   for j in range(24):box('Management Ethernet port',(x-.29+j*.025,y-.612,h),(.017,.012,.014),black)
  box('Inspection tray',(x,y-.78,z+1.38),(.70,1.30,.025),steel)
  for dx in [-.17,.17]:
   box('Compute board',(x+dx,y-.96,z+1.405),(.31,.91,.018),pcb)
   box('Grace CPU cold plate',(x+dx,y-.61,z+1.456),(.19,.19,.035),copper)
   for yy in [-1.17,-.86]:
    if dx==-.17 and yy==-1.17:continue
    box('Blackwell GPU cold plate',(x+dx,y+yy,z+1.46),(.145,.135,.045),copper)
    for dd in [-.055,.055]:rod('Cold plate screw',(x+dx+dd,y+yy-.05,1.48),(x+dx+dd,y+yy-.05,1.486),.006,steel)
   for dd in [-.12,.12]:
    for yy in [-1.27,-1.12,-.97,-.82,-.67]:
     box('VRM inductor',(x+dx+dd,y+yy,z+1.438),(.018,.034,.026),charcoal)
     box('Board capacitor',(x+dx+dd,y+yy+.025,z+1.438),(.012,.012,.02),steel)
   for dd in [-.08,-.026,.026,.08]:box('LPDDR CPU memory',(x+dx+dd,y-.47,z+1.43),(.04,.05,.024),black)
   rod('Tray coolant hose',(x+dx+.105,y-1.3,1.48),(x+dx+.105,y-.4,1.48),.008,blue)
  for j in range(4):box('ConnectX OSFP port',(x-.26+j*.17,y-1.427,z+1.405),(.10,.06,.02),charcoal)
  for dx in [-.35,.35]:box('Slide rail',(x+dx,y-.8,z+1.43),(.015,1.3,.05),charcoal)
  for dx in [-.37,.37]:box('Rack rail',(x+dx,y-.6,z+1.15),(.027,.025,2.15),charcoal)
  box('Power bus',(x+.35,y+.58,z+1.2),(.07,.08,2),copper)
  return
 box('Rack enclosure',(x,y,z+1.15),(.8,1.08,2.3),charcoal,.035)
 box('Front recess',(x,y-.553,z+1.16),(.7,.028,2.12),black)
 for j in range(10 if detail else 6):
  h=z+.18+j*(.205 if detail else .34)
  box('Compute tray',(x,y-.575,h),(.64,.045,.14 if detail else .25),steel)
  box('Air intake',(x-.05,y-.603,h),(.45,.018,.09),black)
  box('Status indicator',(x+.25,y-.62,h),(.025,.02,.035),green)
 for dx in [-.37,.37]:box('Rack rail',(x+dx,y-.6,z+1.15),(.027,.025,2.15),charcoal)
 box('Power bus',(x+.35,y+.58,z+1.2),(.07,.08,2),copper)
scene('Facility')
box('Site plinth',(0,0,-.3),(19,13,.6),white,.12)
box('Raised floor',(0,0,.07),(15.8,9.8,.14),steel)
for x in range(-8,9):box('Floor joint',(x,0,.15),(.012,10,.008),charcoal)
for y in range(-5,6):box('Floor joint',(0,y,.15),(16,.012,.008),charcoal)
box('Rear wall',(0,5,1.5),(16.2,.18,2.8),white,.03)
box('Side wall',(-8,0,1.5),(.18,10,2.8),white,.03)
for x in [-7.4,-4.4,-1.4,1.6,4.6]:
 for y in [-3.6,-2.25,-.9,.45,1.8,3.15]:
  if (x,y)!=(4.6,-3.6):rack(x,y,.15,False)
 # overhead cable trays
 box('Cable tray',(x,0,2.95),(.36,8.5,.10),charcoal)
 for dx in [-.1,.1]:box('Optical backbone',(x+dx,0,3.02),(.035,8.4,.04),green)
for y in [-4,0,4]:
 box('Roof beam',(0,y,3.35),(16.1,.14,.19),steel)
 for x in [-7.9,7.9]:box('Column',(x,y,1.7),(.14,.14,3.3),steel)
for y in [-3.4,-1.1,1.2,3.5]:
 box('Cooling unit',(6.7,y,1.2),(1.3,1.7,2.1),white,.05)
 for z in [.6,1,1.4,1.8]:box('Cooling louvre',(6.7,y-.87,z),(1.1,.035,.08),charcoal)
for x in [5.6,5.85]:rod('Chilled water main',(x,-4.7,.4),(x,4.7,.4),.07,blue)
# Deliberately partial roof: the building reads as an architectural cutaway.
for y in [3.9,4.4,4.9]:box('Roof canopy',(0,y,3.65),(16.4,.45,.11),white)
for x in [-6,-2,2,6]:
 box('Utility cabinet',(x,-5.85,.6),(2,.7,1.1),charcoal,.04)
 for xx in [-.6,0,.6]:box('Utility grille',(x+xx,-6.22,.6),(.3,.015,.65),steel)
# Utility distribution, cable ladders, fan grilles and pipe isolation valves.
for x in [-7.4,-4.4,-1.4,1.6,4.6]:
 for y in [i*.25-4 for i in range(33)]:box('Cable ladder rung',(x,y,2.99),(.42,.025,.025),steel)
 for y in [-3.6,-.9,1.8]:
  rod('Network drop',(x+.3,y,2.98),(x+.3,y,2.45),.018,green)
for y in [-3.4,-1.1,1.2,3.5]:
 for dx in [-.32,.32]:
  rod('Cooling fan housing',(6.7+dx,y,2.25),(6.7+dx,y,2.31),.26,charcoal)
  rod('Fan hub',(6.7+dx,y,2.31),(6.7+dx,y,2.34),.07,steel)
  for t in range(8):
   a=t*math.pi/4;rod('Fan guard',(6.7+dx-.23*math.cos(a),y-.23*math.sin(a),2.34),(6.7+dx+.23*math.cos(a),y+.23*math.sin(a),2.34),.007,steel)
 for xx in [5.6,5.85]:
  rod('CDU branch pipe',(xx,y,.4),(6.2,y,.4),.04,blue)
  rod('Valve stem',(xx,y,.4),(xx,y,.59),.015,steel)
  box('Isolation valve handle',(xx,y,.6),(.16,.035,.025),green)
for x in [-6,-2,2,6]:
 for dx in [-.85,-.2,.45]:
  box('Power cabinet door seam',(x+dx,-6.211,.6),(.012,.018,.95),black)
  box('Cabinet handle',(x+dx+.1,-6.24,.7),(.025,.035,.16),black)
 for j in range(12):box('Cabinet intake slit',(x,-6.235,.2+j*.025),(1.75,.012,.01),black)
export('facility')
scene('Rack');rack(0,0,0,True)
for x in [-.43,.43]:rod('Coolant manifold',(x,.55,.1),(x,.55,2.25),.035,blue)
export('rack')
scene('Blackwell')
box('Accelerator substrate',(0,0,0),(5.8,4.8,.18),pcb,.10)
box('Package interposer',(0,0,.14),(4.65,3.65,.12),charcoal,.05)
for x in [-.79,.79]:
 box('Blackwell compute die',(x,0,.27),(1.45,2.35,.18),silicon,.025)
 for i in range(18):
  box('Schematic die routing',(x-.65+i*.075,0,.365),(.007,2.18,.003),steel)
 for j in range(24):box('Schematic die routing',(x,-1.08+j*.092,.366),(1.3,.004,.003),charcoal)
for x in [-1.98,1.98]:
 for y in [-1.2,-.4,.4,1.2]:
  if x==1.98 and y==-1.2:continue
  box('HBM3e memory stack',(x,y,.21),(.6,.6,.031),silicon)
  for i in range(8):box('Stack layer',(x,y,.2374+i*.010286),(.48,.48,.007714),silicon)
for i in range(18):box('Die-to-die link',(0,-1.04+i*.12,.38),(.12,.035,.025),copper)
# Package decoupling and substrate routing, not PCIe edge fingers or board screws.
for j in range(34):
 x=-2.55+j*.155
 for y in [-2.02,2.02]:
  box('Package decoupling capacitor',(x,y,.13),(.085,.14,.055),charcoal)
  for dy in [-.058,.058]:box('Capacitor terminal',(x,y+dy,.13),(.087,.024,.059),steel)
  box('Substrate trace',(x,y*.86,.101),(.013,.34,.004),copper)
for x in [-2.64,2.64]:
 for j in range(20):box('Side decoupling capacitor',(x,-1.7+j*.18,.13),(.10,.075,.05),charcoal)
export('blackwell')
scene('Memory')
box('HBM base die',(0,0,0),(3.5,3.5,.18),silicon)
for z in range(8):
 box('DRAM layer',(-.09,0,.16+z*.06),(2.62,2.8,.045),silicon,.008)
# Exposed edge contacts indicate TSV columns; pitch and layer thickness exaggerated.
for x in [-1.34,1.34]:
 for j in range(24):
  y=-1.25+j*.108
  rod('Through-silicon via',(x,y,.10),(x,y,.607),.011,copper)
  for layer in range(8):box('Microbump interface',(x,y,.132+layer*.06),(.031,.03,.012),copper)
for i in range(40):
 for y in [-1.57,1.57]:box('Base die peripheral circuit',(-1.5+i*.077,y,.098),(.05,.08,.018),charcoal)

# Schematic logic detail on the exposed surface, visible before the microscope zoom.
for x in range(12):
 for y in range(12):
  px=-1.2+x*.21;py=-1.2+y*.21
  if abs(px-.85)<.2 and abs(py+.85)<.2:continue
  box('Schematic DRAM subarray',(px,py,.610),(.17,.17,.009),charcoal)
  for line in range(5):box('Array wordline',(px-.068+line*.034,py,.617),(.005,.155,.002),copper)
for x in range(7):
 for y in range(7):sphere('Microbump',(-1.35+x*.45,-1.35+y*.45,-.16),.07,copper)
export('memory')
scene('Transistor')
# Educational 1T1C DRAM cell, not a proprietary HBM process cross-section.
box('Silicon substrate',(0,0,-.3),(4.8,3.8,.6),silicon)
box('Isolation oxide',(0,0,.025),(2.6,1.35,.05),white)
box('Active silicon channel',(0,0,.06),(1.9,.5,.09),silicon)
for x in [-.7,.7]:box('Doped source drain',(x,0,.10),(.48,.5,.09),blue)
box('Gate oxide',(0,0,.118),(.40,.56,.015),white)
box('Wordline gate',(0,0,.22),(.34,2.6,.19),green)
rod('Source contact',(-.7,0,.14),(-.7,0,.70),.10,copper)
box('Bitline',(-.7,-.60,.75),(.20,2.0,.15),copper)
rod('Drain storage node contact',(.7,0,.14),(.7,0,.65),.10,copper)
rod('Storage node base',(.7,0,.63),(.7,0,.70),.35,copper)
shell('Storage node electrode',.7,0,.69,.35,.05,1.25,copper)
shell('Capacitor dielectric',.7,0,.69,.39,.04,1.25,white)
shell('Capacitor common plate',.7,0,.69,.44,.05,1.25,steel)
box('Common plate connection',(1.45,.3,1.88),(1.0,.12,.09),steel)
for x in [-2.15,2.15]:box('Isolation boundary',(x,0,.009),(.04,3.4,.016),white)
export('transistor')
scene('Silicon')
# Diamond cubic crystal: FCC basis plus quarter-cell offset.
fcc=[(0,0,0),(0,.5,.5),(.5,0,.5),(.5,.5,0)]
points=[]
for i in range(2):
 for j in range(2):
  for k in range(2):
   for p in fcc:
    for o in [0,.25]:points.append(Vector(((i+p[0]+o-1)*2,(j+p[1]+o-1)*2,(k+p[2]+o-1)*2)))
central=min(range(len(points)),key=lambda i:points[i].length)
assert sum(abs((points[central]-q).length-math.sqrt(3)/2)<.01 for q in points)==4
for a,p in enumerate(points):
 sphere('Silicon atom',p,.15,green if a==central else silicon)
 for qi,q in enumerate(points[:a]):
  if abs((p-q).length-math.sqrt(3)/2)<.01:rod('Tetrahedral bond' if central in [a,qi] else 'Covalent bond',p,q,.045 if central in [a,qi] else .027,green if central in [a,qi] else steel)
export('silicon')
bpy.context.window.scene=scenes['Facility']
# Set a useful initial Blender view.
for a in (bpy.context.screen.areas if bpy.context.screen else []):
 if a.type=='VIEW_3D':
  a.spaces.active.region_3d.view_distance=24
  a.spaces.active.region_3d.view_rotation=Vector((15,-20,18)).to_track_quat('Z','Y')
  a.spaces.active.region_3d.view_location=(0,0,0)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/public/models/compute-atlas.blend')
with open(ROOT+'/public/models/model-audit.json','w') as f:json.dump(audit,f,indent=2)
print('ALL_MODELS_READY')
