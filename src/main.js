import './style.css';
import { frames, sampleJourney } from './zoom-path.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
const chapters = [
 {id:'facility',name:'Data center',category:'INFRASTRUCTURE',title:'The cloud<br>has an address.',description:"Behind every answer, stream, and simulation is a very physical place. Let's step inside.",fact:'Three systems.<br>One purpose.',detail:'Power, cooling, and networking keep computation moving.',plate:'FACILITY CUTAWAY',note:'Conceptual architecture · not a site plan',scale:'Building',unit:'Meters',next:'Enter the data center',labels:[['Compute hall',[-2,2,0]],['Cooling plant',[6.7,1.8,-1.2]],['Power distribution',[2,.8,5.85]]]},
 {id:'rack',name:'Server rack',category:'COMPUTE SYSTEMS',title:'A building block<br>of intelligence.',description:'Racks bring compute trays, power, and network connections together. Liquid cooling carries heat away from dense hardware.',fact:'Built to work together.',detail:'The network lets many accelerators collaborate on a single workload.',plate:'GB200 NVL72 · RACK CUTAWAY',note:'18 compute trays · 9 NVLink switches · illustrative layout',scale:'Rack',unit:'Meters',next:'Reveal the processor',labels:[['Compute trays',[.25,1.2,.6]],['Exposed accelerator',[-.17,1.46,1.17]],['Coolant manifold',[.45,1,-.55]]]},
 {id:'blackwell',name:'Blackwell GPU',category:'ACCELERATED COMPUTING',title:'Two dies.<br>One giant leap.',description:'A Blackwell GPU links two silicon dies into one accelerator. Thousands of parallel operations turn data into predictions.',fact:'208 billion',detail:'Transistors across two dies, linked at 10 terabytes per second.',plate:'BLACKWELL GPU PACKAGE',note:'Architectural illustration · not production CAD',scale:'Package',unit:'Centimeters',next:'Look inside the memory',labels:[['Compute dies',[.4,.38,0]],['HBM3e stacks',[2,.45,.6]],['Package substrate',[-2,.1,2.2]]]},
 {id:'memory',name:'HBM memory',category:'DATA IN MOTION',title:'Keep the data<br>close.',description:'High-bandwidth memory stacks DRAM beside the GPU. Short, wide connections keep the processor supplied with data.',fact:'Stacked memory.',detail:'Vertical interconnects link DRAM layers. This is GPU memory, distinct from the CPU’s system RAM.',plate:'HBM · EXPOSED MEMORY STACK',note:'Schematic detail · magnification is illustrative',scale:'Memory stack',unit:'Millimeters',next:'Inspect a memory cell',labels:[['DRAM layers',[1.4,.5,0]],['Vertical interconnects',[1,.615,-1]],['DRAM cell',[.85,.64,.85]]]},
 {id:'transistor',name:'DRAM cell',category:'STORING A BIT',title:'A switch.<br>A tiny charge.',description:'A DRAM cell pairs an access transistor with a capacitor. The wordline opens the switch so the bitline can read or write the stored charge.',fact:'One transistor.<br>One capacitor.',detail:'Charge leaks over time, so DRAM needs periodic refresh.',plate:'1T1C DRAM CELL · CUTAWAY',note:'Educational cross-section · geometry and colors are schematic',scale:'Device',unit:'Nanometers',next:'Find the silicon',labels:[['Wordline / gate',[0,.3,.8]],['Storage capacitor',[.7,1.7,0]],['Bitline',[-.7,.8,.9]]]},
 {id:'silicon',name:'Silicon',category:'THE MATERIAL FOUNDATION',title:'It starts<br>with silicon.',description:'Silicon atoms form a diamond-cubic lattice. Carefully engineered materials and electric fields turn this crystal into computing.',fact:'14',detail:'Silicon’s atomic number. In an ideal crystal, each atom bonds to four neighbors.',plate:'SILICON · CRYSTAL LATTICE',note:'Ball-and-stick model · spheres are symbolic',scale:'Atomic',unit:'Ångströms',next:'Return to the surface',labels:[['Four nearest neighbors',[0,0,0]],['Covalent bonds',[-.5,1,0]]]},
];
const $ = (id)=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nav=$('chapters');
chapters.forEach((c,i)=>{const b=document.createElement('button');b.innerHTML=`<span>${String(i+1).padStart(2,'0')}</span>${c.name}`;b.title=`Jump to ${c.name}`;b.addEventListener('click',()=>jump(i));nav.append(b)});
let active=-1,progress=0,dragAngle=0,dragTilt=0,labelsOn=true,wire=false,loaded=0;
let drawProgress=0;
function jump(i){window.scrollTo({top:i/5*(document.documentElement.scrollHeight-innerHeight),behavior:reduced?'instant':'smooth'})}
$('next').onclick=()=>jump(active===5?0:active+1);
document.querySelector('.brand').onclick=(e)=>{e.preventDefault();jump(0)};
const dialog=$('about-dialog');$('about').onclick=()=>dialog.showModal();dialog.querySelector('.close').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
$('reset').onclick=()=>{dragAngle=0;dragTilt=0};
$('labels').onclick=()=>{labelsOn=!labelsOn;$('labels').setAttribute('aria-pressed',labelsOn);$('annotations').hidden=!labelsOn;$('zoom-target').style.display=labelsOn?'':'none'};
let renderer, ground;
try{renderer=new THREE.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:true,powerPreference:'high-performance'})}catch(error){$('loader').innerHTML='<span>3D is unavailable in this browser.</span><small>The chapter navigation and explanations still work.</small>';console.warn(error)}
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(35,1,.04,180);
camera.position.set(10,8,12);camera.lookAt(0,0,0);
const pivot=new THREE.Group();scene.add(pivot);
const models=[];
if(renderer){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setClearColor(0xeceee8,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const pmrem=new THREE.PMREMGenerator(renderer);const environment=new RoomEnvironment();scene.environment=pmrem.fromScene(environment,.04).texture;scene.environmentIntensity=.55;environment.dispose();pmrem.dispose();
 const light=new THREE.DirectionalLight(0xfff9e9,2.5);light.position.set(-4,12,7);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:40});light.shadow.bias=-.0006;light.shadow.normalBias=.03;scene.add(light);scene.add(new THREE.HemisphereLight(0xffffff,0xa0ab96,.8));
 const fill=new THREE.DirectionalLight(0xcde1ed,.7);fill.position.set(8,4,-8);scene.add(fill);
 ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.10}));ground.rotation.x=-Math.PI/2;ground.position.y=-2.2;ground.receiveShadow=true;pivot.add(ground);
 const loader=new GLTFLoader();
 for(const [i,c] of chapters.entries()){
  loader.load(`/models/${c.id}.glb`,gltf=>{
   const model=gltf.scene;
   const wrapper=new THREE.Group();wrapper.name=`Nested ${c.id}`;wrapper.add(model);pivot.add(wrapper);
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.material=o.material.clone();o.material.wireframe=wire;}});
   models[i]={wrapper,model};loaded++;$('loader').querySelector('i').style.width=`${loaded/6*100}%`;if(loaded===6){$('loader').classList.add('loaded');document.body.dataset.ready='true'}
  },undefined,error=>{console.error('Model failed',c.id,error);$('loader').innerHTML='<span>One of the models could not load.</span><small>Please reload to try again. The chapter text remains available.</small>'});
 }
 const resize=()=>{const r=$('scene').getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};new ResizeObserver(resize).observe($('scene'));resize();
}
$('wireframe').onclick=()=>{wire=!wire;$('wireframe').setAttribute('aria-pressed',wire);models.forEach(m=>m.model.traverse(o=>{if(o.isMesh)o.material.wireframe=wire}))};
let pointer=null;
$('scene').addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};$('scene').setPointerCapture(e.pointerId)});
$('scene').addEventListener('pointermove',e=>{if(!pointer)return;dragAngle+=(e.clientX-pointer.x)*.007;dragTilt=THREE.MathUtils.clamp(dragTilt+(e.clientY-pointer.y)*.003,-.4,.4);pointer={x:e.clientX,y:e.clientY}});
$('scene').addEventListener('pointerup',()=>pointer=null);$('scene').addEventListener('pointercancel',()=>pointer=null);
function updateChapter(i){
 if(i===active)return;active=i;const c=chapters[i];
 $('chapter-number').textContent=`${String(i+1).padStart(2,'0')} / 06`;$('chapter-category').textContent=c.category;$('title').innerHTML=c.title;$('description').textContent=c.description;$('fact-value').innerHTML=c.fact;$('fact-label').textContent=c.detail;$('plate-id').textContent=`FIG. ${String(i+1).padStart(2,'0')} — ${c.plate}`;$('plate-note').textContent=c.note;$('scale-value').textContent=c.scale;$('scale-note').textContent=c.unit;$('next').innerHTML=`${c.next} <span>${i===5?'↑':'↘'}</span>`;
 $('scene').setAttribute('aria-label',`Interactive 3D ${c.name} model. Drag with a mouse to rotate.`);
 [...nav.children].forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
 $('annotations').replaceChildren(...c.labels.map(([label])=>{const e=document.createElement('div');e.className='annotation';e.textContent=label;return e}));
 if(!reduced)gsap.fromTo('.story',{opacity:.35,y:10},{opacity:1,y:0,duration:.45,overwrite:true});
}
function syncProgress(value){progress=value*5;$('progress').style.transform=`scaleX(${value})`;$('progress-label').textContent=`${Math.round(value*100).toString().padStart(2,'0')}%`;updateChapter(Math.min(5,Math.floor(progress+.28)))}
ScrollTrigger.create({trigger:'#journey',start:'top top',end:'bottom bottom',onUpdate:self=>syncProgress(self.progress),onRefresh:self=>syncProgress(self.progress)});
syncProgress(Math.min(1,window.scrollY/(document.documentElement.scrollHeight-innerHeight)));
drawProgress=progress;
const projected=new THREE.Vector3();
const lookAt=new THREE.Vector3();
let lastTime=0;
function animate(time=0){
 if(!renderer)return;
 const elapsed=Math.min((time-lastTime)/1000,.05);lastTime=time;
 // Smooth abrupt wheel deltas; reduced motion uses deliberate chapter steps.
 if(reduced)drawProgress=Math.round(progress);
 else drawProgress=THREE.MathUtils.damp(drawProgress,progress,10,elapsed||.016);
 const view=sampleJourney(drawProgress);
 pivot.rotation.y=dragAngle;pivot.rotation.x=dragTilt;
 camera.position.copy(view.direction).multiplyScalar(17.8*(innerWidth<600?1.22:1));
 camera.lookAt(lookAt);
 models.forEach((m,i)=>{
  // Floating origin and unit keep tiny nested coordinates precise on the GPU.
  // Every object keeps its fixed position relative to every other object.
  // No opacity, visibility, replacement, or per-chapter model animation.
  m.wrapper.position.copy(frames[i].origin).sub(view.focus).divideScalar(view.unit);
  m.wrapper.scale.setScalar(frames[i].scale/view.unit);
 });
 if(ground){ground.position.set(-view.focus.x,-.61-view.focus.y,-view.focus.z).divideScalar(view.unit);ground.scale.setScalar(1/view.unit);}
 scene.updateMatrixWorld();
 const m=models[active];
 if(m&&labelsOn){const r=$('scene').getBoundingClientRect();[...$('annotations').children].forEach((el,j)=>{
  projected.fromArray(chapters[active].labels[j][1]);m.model.localToWorld(projected);projected.project(camera);
  el.style.left=`${(projected.x*.5+.5)*r.width}px`;el.style.top=`${(-projected.y*.5+.5)*r.height}px`;
  el.style.opacity=Math.abs(drawProgress-active)<.22&&Math.abs(projected.x)<.85&&Math.abs(projected.y)<.85&&projected.z<1?1:0;
 });}
 const targetIndex=Math.min(5,Math.floor(drawProgress+.03)+1);
 const next=frames[targetIndex];
 projected.copy(next.focus).sub(view.focus).divideScalar(view.unit).applyMatrix4(pivot.matrixWorld).project(camera);
 const target=$('zoom-target');
 if(target){const r=$('scene').getBoundingClientRect();target.style.left=`${(projected.x*.5+.5)*r.width}px`;target.style.top=`${(-projected.y*.5+.5)*r.height}px`;target.style.opacity=drawProgress<4.92&&Math.abs(projected.x)<.9&&Math.abs(projected.y)<.9&&projected.z<1?1:0;target.querySelector('span').textContent=chapters[targetIndex].name;}
 renderer.render(scene,camera);
 if(import.meta.env.DEV)window.__atlasDiagnostics={progress:drawProgress,unit:view.unit,focus:view.focus.toArray(),models:models.map((m,i)=>{const opacities=new Set();m.model.traverse(o=>{if(o.isMesh)opacities.add(o.material.opacity)});return {id:chapters[i].id,uuid:m.wrapper.uuid,visible:m.wrapper.visible,scale:m.wrapper.scale.x,origin:m.wrapper.position.toArray(),opacities:[...opacities]}})};
}
if(renderer)renderer.setAnimationLoop(animate);
window.addEventListener('pagehide',()=>renderer?.setAnimationLoop(null));
window.addEventListener('pageshow',()=>renderer?.setAnimationLoop(animate));
