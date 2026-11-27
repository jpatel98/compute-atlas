import * as T from 'three';
import { WORLDS } from './data.js';
const boxGeo=new T.BoxGeometry(1,1,1), cylinderGeo=new T.CylinderGeometry(1,1,1,16),sphereGeo=new T.IcosahedronGeometry(1,2);
const colors={floor:0x303f43,wall:0x647378,dark:0x172327,black:0x0b1519,steel:0x8e9e9c,white:0xcad6cd,pcb:0x194c40,copper:0xb88452,gold:0xd8b77a,blue:0x57bfd7,green:0xa4e779,purple:0xab95df,red:0xc37862};
const mats={};
for(const [key,color] of Object.entries(colors))mats[key]=new T.MeshStandardMaterial({color,metalness:['steel','copper','gold'].includes(key)?.65:.25,roughness:key==='black'?.7:.48});
for(const key of ['green','blue','gold','purple','white','red'])mats[key+'Light']=new T.MeshStandardMaterial({color:colors[key],emissive:colors[key],emissiveIntensity:1.3,roughness:.4});
const matrix=new T.Matrix4(),q=new T.Quaternion(),one=new T.Vector3(1,1,1);
function builder(meta){
 const group=new T.Group();group.name=meta.id;const batches=new Map();
 const w={...meta,group,colliders:[],items:[],anim:[],paths:[],mapRects:[],portal:null};
 function put(geo,p,s,mat='dark',parent=group,rotation=null){const k=parent.uuid+geo.uuid+mat;let b=batches.get(k);if(!b){b={geo,mat,parent,transforms:[]};batches.set(k,b)}b.transforms.push(new T.Matrix4().compose(new T.Vector3(...p),rotation||q,new T.Vector3(...s)));}
 w.box=(p,s,mat='dark',solid=false,parent=group)=>{put(boxGeo,p,s,mat,parent);if(solid){w.colliders.push({x:p[0],z:p[2],w:s[0],d:s[2],bottom:p[1]-s[1]/2,top:p[1]+s[1]/2});w.mapRects.push([p[0],p[2],s[0],s[2]])}};
 w.cylinder=(p,r,h,mat='copper',parent=group)=>put(cylinderGeo,p,[r,h,r],mat,parent);
 w.sphere=(p,r,mat='steel')=>put(sphereGeo,p,[r,r,r],mat);
 w.pipe=(a,b,r,mat='copper',parent=group)=>{const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av);put(cylinderGeo,av.add(bv).multiplyScalar(.5).toArray(),[r,d.length(),r],mat,parent,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))};
 w.text=(text,p,width=4,color='#d7e3d9',rot=[0,0,0],parent=group)=>{const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.clearRect(0,0,512,128);ctx.fillStyle=color;ctx.font='500 45px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64,490);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(width,width/4),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}));m.position.set(...p);m.rotation.set(...rot);parent.add(m);return m};
 w.item=(id,name,p,note,kind='inspect',extra={})=>{const item={id,name,p:new T.Vector3(...p),note,kind,...extra};w.items.push(item);return item};
 w.beacon=(p,label)=>{w.cylinder([p[0],p[1]+.02,p[2]],.72,.04,'greenLight');const ring=new T.Mesh(new T.TorusGeometry(.88,.025,6,40),mats.greenLight);ring.rotation.x=-Math.PI/2;ring.position.set(p[0],p[1]+.05,p[2]);group.add(ring);w.text(label,[p[0],p[1]+.12,p[2]+1.25],3,'#a4e779',[-Math.PI/2,0,0]);};
 w.flush=()=>{for(const b of batches.values()){const mesh=new T.InstancedMesh(b.geo,mats[b.mat],b.transforms.length);b.transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();b.parent.add(mesh)}batches.clear()};
 w.floor=(material='floor')=>{w.box([0,-.3,0],[meta.size[0],.6,meta.size[1]],material);for(let x=-meta.size[0]/2;x<=meta.size[0]/2;x+=4)w.box([x,.004,0],[.018,.008,meta.size[1]],'steel');for(let z=-meta.size[1]/2;z<=meta.size[1]/2;z+=4)w.box([0,.004,z],[meta.size[0],.008,.018],'steel')};
 w.trace=(a,b,color='goldLight',width=.045)=>{w.pipe(a,b,width,color);w.paths.push({a:new T.Vector3(...a),b:new T.Vector3(...b),color})};
 return w;
}
function cabinet(w,x,z,label,selected=false){
 const h=3.5;
 w.box([x,h/2,z],[1.25,h,1.3],'dark',true);
 w.box([x,1.73,z+.663],[1.10,3.30,.045],'black');
 // 18 compute fronts, 9 switch fronts, 8 power shelves, 2 management switches.
 for(let j=0;j<18;j++){const y=.67+j*.098;w.box([x,y,z+.70],[1.07,.085,.06],'steel');for(let k=0;k<4;k++){w.box([x-.39+k*.26,y,z+.739],[.20,.048,.015],'black');w.box([x-.31+k*.26,y,z+.75],[.014,.015,.008],'greenLight')}}
 for(let j=0;j<9;j++)w.box([x,2.48+j*.057,z+.713],[1.05,.047,.07],j%2?'black':'steel');
 for(let j=0;j<8;j++)for(let k=0;k<6;k++)w.box([x-.45+k*.18,.14+j*.059,z+.73],[.15,.045,.05],'steel');
 for(let j=0;j<2;j++)w.box([x,3.08+j*.09,z+.72],[1.03,.064,.045],'steel');
 w.text(label,[x,3.33,z+.745],.8);
 for(const dx of [-.66,.66]){w.pipe([x+dx,.1,z-.48],[x+dx,3.4,z-.48],.047,dx<0?'blue':'copper');for(let j=0;j<6;j++)w.pipe([x+dx,.75+j*.36,z-.48],[x,.75+j*.36,z-.48],.018,'blue')}
 // Hinged perforated door. All cabinet doors can be opened.
 const door=new T.Group();door.position.set(x-.63,0,z+.81);w.group.add(door);
 w.box([.63,1.75,0],[1.23,3.48,.055],'dark',false,door);
 for(let j=0;j<43;j++)w.box([.62,.20+j*.071,.034],[1.05,.011,.012],'steel',false,door);
 w.box([1.12,1.7,.08],[.035,.3,.06],selected?'greenLight':'steel',false,door);
 w.text(label,[.61,3.28,.045],.75,selected?'#a4e779':'#b4c8c3',[0,0,0],door);
 const doorItem=w.item('door-'+label,'Cabinet '+label,[x,1.65,z+.89],'rack','door',{open:false,object:door});
 w.anim.push(()=>{door.rotation.y=T.MathUtils.lerp(door.rotation.y,doorItem.open?-1.8:0,.1)});
 if(selected){
  const drawer=new T.Group();drawer.position.set(x,1.45,z+.05);w.group.add(drawer);
  w.box([0,0,0],[1.1,.08,1.3],'steel',false,drawer);w.box([0,.05,0],[1,.035,1.14],'pcb',false,drawer);
  for(const dx of [-.55,.55])w.box([dx,.06,0],[.025,.1,1.3],'steel',false,drawer);
  const tray=w.item('tray','Inspection tray',[x,1.55,z+1.1],'rack','drawer',{open:false,object:drawer,requires:doorItem});
  w.anim.push(()=>{drawer.position.z=T.MathUtils.lerp(drawer.position.z,tray.open?z+1.25:z+.05,.1)});
  w.portal={p:new T.Vector3(x,1.51,z+1.25),requires:tray,label:'Enter compute tray',next:1};
  w.beacon([x,0,z+2.8],'A–03 / INSPECTION');
 }
}
function facility(){
 const w=builder(WORLDS[0]);w.floor();
 // An open service yard through a wide entrance, plus an enclosed compute hall.
 w.box([-27,3,-7],[.5,6,62],'wall',true);w.box([27,3,-7],[.5,6,62],'wall',true);w.box([0,3,-38],[54,6,.5],'wall',true);
 for(const x of [-18,18])w.box([x,3,25],[18,6,.5],'wall',true);
 w.box([0,5.8,-6],[54,.25,62],'dark');
 for(let z=-32;z<24;z+=8){for(const x of [-21,-10,0,10,21]){w.box([x,5.55,z],[.18,.06,5.2],'whiteLight');w.box([x,5.7,z],[.4,.12,5.6],'black')};for(const x of [-26,26])w.box([x,2.9,z],[.35,5.8,.35],'steel',true)}
 for(const x of [-4.8,4.8,-13,13])for(let j=0;j<6;j++){const z=12-j*4;const label=(x<0?'A':'B')+'–'+String(j+1).padStart(2,'0');cabinet(w,x,z,label+(Math.abs(x)>10?' / B':''),x===-4.8&&j===2)}
 for(const x of [-4.8,4.8,-13,13]){w.box([x,4.3,-.5],[.65,.12,30],'black');for(let z=-15;z<15;z+=.45)w.box([x,4.38,z],[.7,.035,.07],'steel');for(const dx of [-.2,0,.2])w.pipe([x+dx,4.46,-15],[x+dx,4.46,14],.035,'green')}
 for(const x of [-1.2,1.2])w.box([x,.012,1],[.06,.016,34],'greenLight');
 w.text('COMPUTE HALL / 01',[0,4.25,-20],9);w.text('A  ←  INSPECTION',[0,.03,13],4,'#a4e779',[-Math.PI/2,0,0]);
 w.text('RETURN TO SERVICE YARD',[0,4.4,25.3],9,'#bdd3d1',[0,Math.PI,0]);
 for(let j=0;j<4;j++){
  const z=-10+j*5;w.box([22,1.5,z],[2.4,3,3.1],'steel',true);w.box([20.77,1.7,z],[.045,2.3,2.6],'black');
  for(let k=0;k<18;k++)w.box([20.72,.6+k*.12,z],[.035,.035,2.45],'steel');
  for(const xx of [21.4,22.6]){w.cylinder([xx,3.04,z],.5,.08,'black');for(let k=0;k<8;k++){const a=k*Math.PI/4;w.pipe([xx-.44*Math.cos(a),3.09,z-.44*Math.sin(a)],[xx+.44*Math.cos(a),3.09,z+.44*Math.sin(a)],.016,'steel')}}
  w.item('cooling-'+j,'Coolant distribution unit',[20.5,1.5,z],'cooling');
 }
 for(const z of [-13,8]){w.pipe([20,.3,z],[20,4.6,z],.12,'blue');w.pipe([-15,4.6,z],[23,4.6,z],.12,'blue')}
 w.text('THERMAL SERVICES',[22,4.3,11],5,'#84d4ec');
 for(let j=0;j<6;j++){const z=-11+j*4;w.box([-23,1.4,z],[2,2.8,2.2],'dark',true);w.box([-21.97,1.4,z],[.06,2.6,2],'steel');w.box([-21.92,1.8,z],[.025,.5,.7],'black');w.box([-21.90,1.8,z],[.02,.3,.48],'greenLight');w.item('power-'+j,'Power distribution cabinet',[-21.6,1.6,z],'power')}
 w.text('POWER DISTRIBUTION',[-22,4.3,12],5);
 w.item('network','Overhead network fabric',[0,1.7,-17],'network');w.beacon([0,0,-17],'NETWORK FABRIC');
 // Exterior mechanical equipment and service markings.
 for(const x of [-20,-12,12,20]){w.box([x,1.1,32],[5,2.2,4],'steel',true);for(const dx of [-1.5,0,1.5]){w.cylinder([x+dx,2.25,32],.55,.10,'black');w.cylinder([x+dx,2.32,32],.12,.12,'steel')};w.item('yard-'+x,'Outdoor heat rejection',[x,1.6,29.5],'cooling')}
 for(let x=-24;x<26;x+=3)w.box([x,.018,28],[1.5,.02,.10],'gold');
 w.flush();return w;
}
function board(){
 const w=builder(WORLDS[1]);w.floor('pcb');
 for(const x of [-35.5,35.5])w.box([x,.7,0],[.45,1.4,64],'steel',true);
 for(const z of [-31.5,31.5])w.box([0,.7,z],[72,1.4,.45],'steel',true);
 for(const x of [-20,20])for(const z of [-12,10]){
  w.box([x,.55,z],[11,1.1,10],'dark',true); // The top becomes a tiny explorable district.
  for(const dx of [-4.6,4.6])for(const dz of [-4,4])w.cylinder([x+dx,1.2,z+dz],.22,.22,'steel');
  const plate=new T.Group();plate.position.set(x,1.6,z);w.group.add(plate);w.box([0,0,0],[10,.7,9],'copper',false,plate);
  for(let j=0;j<18;j++)w.box([-4.2+j*.49,.36,0],[.16,.04,8.5],'gold',false,plate);
  const target=x===-20&&z===-12;
  const item=w.item('plate-'+x+'-'+z,target?'GPU 01 · lift cold plate':'GPU cold plate',[x,1.6,z+5.5],'plate','lid',{open:false,object:plate});
  w.anim.push(()=>{plate.position.y=T.MathUtils.lerp(plate.position.y,item.open?10:1.6,.08)});
  if(target){w.portal={p:new T.Vector3(x,1.24,z),requires:item,label:'Enter Blackwell package',next:2};w.beacon([x,0,z+7],'GPU 01 / DESCEND')}
  else {w.box([x,1.18,z],[8,.16,7],'pcb');for(const dx of [-1.8,1.8])w.box([x+dx,1.4,z],[3,.3,4],'steel')}
  w.text('BLACKWELL '+(target?'01':'GPU'),[x,.018,z+7],6,'#c5ed82',[-Math.PI/2,0,0]);
 }
 for(const x of [-18,18]){w.box([x,1.4,-26],[10,2.8,7],'steel',true);w.text('GRACE CPU',[x,2.82,-26],7,'#d7e8de',[-Math.PI/2,0,0]);w.item('cpu-'+x,'Grace CPU',[x,1.7,-21.7],'cpu');for(let i=0;i<8;i++)w.box([x-4+i*1.15,1,-31],[.85,2,1.1],'black',true)}
 for(const x of [-31,31])for(let z=-23;z<25;z+=4){w.cylinder([x,1.25,z],.7,2.5,'steel');w.box([x-2,1,z],[1.2,2,2],'dark',true);w.box([x-2,2.02,z],[.8,.02,1.4],'black')}
 for(let j=0;j<28;j++){const z=-28+j*2;w.trace([-9,.025,z],[9,.025,z],j%3?'gold':'greenLight',.025)}
 for(const x of [-27,27]){w.pipe([x,3,-29],[x,3,25],.22,'blue');for(const z of [-12,10])w.pipe([x,3,z],[x+(x<0?3:-3),3,z],.17,'blue')}
 for(let j=0;j<4;j++){const x=-15+j*10;w.box([x,1.2,30],[6,2.4,3],'steel',true);w.box([x,1.2,31.52],[5,1.8,.05],'black')}
 w.text('COMPUTE TRAY',[0,.025,23],9,'#79e4c3',[-Math.PI/2,0,0]);w.item('board-network','Network interface ports',[0,1.6,27],'network');w.flush();return w;
}
function gpu(){
 const w=builder(WORLDS[2]);w.floor('dark');
 for(const x of [-12,12]){
  w.box([x,.55,-3],[21,1.1,39],'steel');
  for(let i=0;i<4;i++)for(let j=0;j<7;j++){
   const xx=x-7.4+i*4.9,zz=-18+j*5;const height=4.6+((i*3+j*7)%5)*1.45;
   w.box([xx,.55+height/2,zz],[3.9,height,3.7],(i+j)%3?'dark':'steel',true);
   w.box([xx,.6+height,zz],[3.65,.08,3.45],'black');
   for(let k=0;k<5;k++){w.box([xx-1.7+k*.84,.7+height,zz],[.06,.06,3.25],'greenLight');w.box([xx,1.3+k*(height-.8)/5,zz+1.86],[3.4,.045,.035],'gold');w.box([xx-1.8,1.3+k*(height-.8)/5,zz+1.88],[.1,.16,.03],'greenLight')}
  }
  w.text(x<0?'COMPUTE DIE A':'COMPUTE DIE B',[x,.026,20],12,'#c5ed82',[-Math.PI/2,0,0]);
  w.item('die-'+x,'Blackwell compute die',[x,1.7,18],'gpu');
 }
 for(let j=0;j<40;j++){const z=-22+j;w.trace([-1.5,.04,z],[1.5,.04,z],'goldLight',.045)}
 w.item('link','Die-to-die interconnect',[0,1.5,0],'gpu');
 for(const x of [-28,28])for(const z of [-20,-7,7,20]){
  const target=x===28&&z===20;
  w.box([x,.75,z],[7,1.5,7],'pcb',!target);
  if(!target)for(let j=0;j<8;j++){w.box([x,1.8+j*.54,z],[6,.42,6],'steel');for(let k=0;k<8;k++)w.box([x-2.7+k*.77,1.8+j*.54,z+3.02],[.12,.16,.06],'copper')}
  else{w.portal={p:new T.Vector3(x,1.65,z),label:'Enter HBM memory',next:3};w.beacon([x,0,z+5],'HBM / EXPOSED')}
  w.item('hbm-'+x+'-'+z,'HBM3E stack',[x,1.6,z+4],'hbm');
 }
 for(const z of [-30,30])for(let x=-32;x<33;x+=2){w.box([x,.65,z],[.95,1.3,.95],'black',true);for(const dz of [-.37,.37])w.box([x,.68,z+dz],[1,.9,.2],'steel')}
 w.text('DIE-TO-DIE LINK',[0,.03,24],9,'#d8b77a',[-Math.PI/2,0,0]);w.flush();return w;
}
function memory(){
 const w=builder(WORLDS[3]);w.floor('dark');
 // Walk on an exposed die; the back cutaway reveals eight stacked levels.
 for(let layer=0;layer<8;layer++){
  w.box([0,.5+layer*1.05,-27],[60,.7,8],'steel',true);
  w.text('DRAM '+String(layer+1).padStart(2,'0'),[-26,.6+layer*1.05,-22.96],4,'#172327');
  for(let x=-20;x<=24;x+=4)w.box([x,.16+layer*1.05,-22.9],[.28,.14,.12],'copper');
 }
 for(const x of [-27,27])for(let z=-18;z<22;z+=6){w.cylinder([x,4.6,z],.62,9.2,'copper');for(let j=0;j<8;j++)w.cylinder([x,.8+j*1.05,z],.83,.15,'gold');w.colliders.push({x,z,w:1.3,d:1.3,bottom:0,top:9.2});w.mapRects.push([x,z,1.3,1.3])}
 for(const x of [-18,-9,9,18])for(const z of [-12,-3,8,18]){
  if(x===9&&z===8)continue;
  w.box([x,1.7,z],[5.7,3.4,5.3],'black',true);
  for(let j=0;j<9;j++){w.box([x-2.45+j*.61,3.43,z],[.045,.04,4.8],'goldLight');w.box([x,1+j*.21,z+2.68],[5.1,.035,.03],'copper')}
 }
 for(let x=-23;x<=23;x+=1.2)w.trace([x,.025,-21],[x,.025,24],'copper',.025);
 for(const z of [-17,2,24])w.trace([-24,.04,z],[24,.04,z],'goldLight',.05);
 w.box([12,.1,8],[6,.2,6],'steel');w.portal={p:new T.Vector3(12,.22,8),label:'Enter a DRAM cell',next:4};w.beacon([12,0,12],'1T1C / CELL');
 w.item('tsv','Through-silicon vias',[25,1.6,19],'tsv');w.item('array','Memory subarrays',[-9,1.6,23],'array');w.item('stack','Eight stacked DRAM dies',[0,1.7,-20],'hbm');w.item('cell-preview','An individual DRAM cell',[12,1.6,12],'cell');
 w.text('EXPOSED MEMORY ARRAY',[0,.03,27],12,'#e7b179',[-Math.PI/2,0,0]);w.flush();return w;
}
function cell(){
 const w=builder(WORLDS[4]);w.floor('steel');
 w.box([0,.035,-1],[35,.07,24],'white');
 w.box([0,.13,-1],[24,.2,9],'dark');
 for(const x of [-9,9])w.box([x,.35,-1],[6,.5,8],'blue',true);
 w.box([0,.48,-1],[4,.14,9.3],'white');w.box([0,3,-1],[3.6,5,10],'green',true);
 w.box([0,5.6,-1],[3.6,.3,39],'green');
 w.pipe([-9,.7,-1],[-9,8,-1],.62,'copper');w.pipe([-9,8,-1],[-9,8,13],.62,'copper');
 w.box([0,8,13],[46,1,1.5],'copper');
 w.pipe([9,.7,-1],[9,4,-1],.62,'copper');
 w.cylinder([9,4,-1],4,.4,'copper');
 for(const [r,mat] of [[4,'copper'],[4.25,'white'],[4.55,'steel']]){
  const g=new T.CylinderGeometry(r,r,16,48,1,true,0,Math.PI*1.5);const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:colors[mat],metalness:mat==='white'?0:.65,roughness:.38,side:T.DoubleSide}));mesh.position.set(9,12,-1);w.group.add(mesh);
 }
 w.colliders.push({x:9,z:-1,w:9.2,d:9.2,bottom:0,top:20});w.mapRects.push([9,-1,9.2,9.2]);
 const charge=new T.Mesh(new T.CylinderGeometry(3.8,3.8,1,32),new T.MeshStandardMaterial({color:0x74dded,emissive:0x50bfd8,emissiveIntensity:1.3,transparent:true,opacity:.72}));charge.position.set(9,4.3,-1);w.group.add(charge);w.chargeMesh=charge;
 w.box([18,19,-1],[10,.4,1.4],'steel');
 w.box([-10,1,18],[2,2,1.5],'dark',true);w.box([-10,2.04,18],[1.8,.08,1.3],'blueLight');w.text('ACCESS GATE',[-10,2.7,18],3.5,'#84d4ec');
 w.item('gate','DRAM write / hold terminal',[-10,1.8,19],'gate','gate');
 w.item('capacitor','Storage capacitor',[9,1.7,5.5],'cell');w.item('wordline','Wordline and gate',[-4,1.7,4],'cell');
 w.portal={p:new T.Vector3(21,.12,18),label:'Enter silicon lattice',next:5};w.beacon([21,0,22],'SILICON / DESCEND');
 w.text('BITLINE',[0,8.6,13],8,'#e7b179');w.text('WORDLINE',[-4,5.7,-1],7,'#c5ed82',[0,Math.PI/2,0]);w.text('STORAGE CAPACITOR',[10,21,-1],13);
 w.flush();return w;
}
function atom(){
 const w=builder(WORLDS[5]);
 // Exact diamond-cubic basis. Bonds are only nearest-neighbor separations.
 const fcc=[[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]],points=[];
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)for(const p of fcc)for(const d of [0,.25])points.push(new T.Vector3((i+p[0]+d-1.4)*12,(j+p[1]+d+.1)*12,(k+p[2]+d-1.4)*12));
 const central=points.reduce((best,p,i)=>p.distanceToSquared(new T.Vector3(0,8,0))<points[best].distanceToSquared(new T.Vector3(0,8,0))?i:best,0);
 const length=12*Math.sqrt(3)/4;let bonds=0;
 points.forEach((p,i)=>{w.sphere(p.toArray(),i===central?1.05:.65,i===central?'purpleLight':'steel');for(let j=0;j<i;j++)if(Math.abs(p.distanceTo(points[j])-length)<.001){const hi=i===central||j===central;w.pipe(p.toArray(),points[j].toArray(),hi?.15:.07,hi?'purpleLight':'purple');if(hi)bonds++}});
 w.coordination=bonds;w.atomCount=points.length;
 w.item('silicon','Silicon atom · four bonds',points[central].toArray(),'silicon');
 w.item('atom','Atomic representation',[0,4,23],'atom');w.beacon([0,.01,23],'FREE FLIGHT');
 // Nonphysical navigation scaffold, visually separate from the crystal.
 for(let x=-30;x<=30;x+=6)w.pipe([x,-2,-30],[x,-2,30],.012,'purple');
 for(let z=-30;z<=30;z+=6)w.pipe([-30,-2,z],[30,-2,z],.012,'purple');
 w.text('DIAMOND-CUBIC SILICON',[0,29,-18],24,'#bda5ff');
 w.flush();return w;
}
export function buildWorlds(){
 const worlds=[facility(),board(),gpu(),memory(),cell(),atom()];
 for(const w of worlds){const p=worlds[w.parent];w.unit=p?p.unit*w.ratio:1;w.origin=p?p.origin.clone().add(new T.Vector3(...w.anchor).multiplyScalar(p.unit)):new T.Vector3();}
 return worlds;
}
