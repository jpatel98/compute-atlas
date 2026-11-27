import './style.css';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorlds } from './worlds.js';
import { WORLDS, NOTES } from './data.js';
import { movePlayer, safeSpawn, verticalStep, occluded } from './physics.js';
const $=id=>document.getElementById(id), canvas=$('world');
const KEY='compute-atlas-expedition-v1';
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{}
const discoveries=new Set(Array.isArray(saved.notes)?saved.notes.filter(x=>NOTES[x]):[]);
const visited=new Set([0,...(Array.isArray(saved.visited)?saved.visited.filter(x=>Number.isInteger(x)&&x>=0&&x<6):[])]);
let worldIndex=Number.isInteger(saved.level)&&visited.has(saved.level)?saved.level:0;
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch{$('fatal').hidden=false;throw new Error('WebGL unavailable')}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();scene.background=new T.Color(WORLDS[worldIndex].sky);scene.fog=new T.FogExp2(WORLDS[worldIndex].sky,.009);
const camera=new T.PerspectiveCamera(70,innerWidth/innerHeight,.035,260);camera.rotation.order='YXZ';scene.add(camera);
const pmrem=new T.PMREMGenerator(renderer);const room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.45;room.dispose();pmrem.dispose();
scene.add(new T.HemisphereLight(0xe3f4ec,0x263530,2.0));
const sun=new T.DirectionalLight(0xe9f5da,3);sun.position.set(18,35,16);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:.1,far:100});sun.shadow.normalBias=.08;scene.add(sun);scene.add(sun.target);
const fill=new T.DirectionalLight(0x7fc5df,.8);fill.position.set(-20,8,-30);scene.add(fill);
const flashlight=new T.SpotLight(0xd6eab6,0,45,.48,.65,1.1);camera.add(flashlight);camera.add(flashlight.target);flashlight.position.set(.2,-.18,0);flashlight.target.position.set(0,0,-8);
const worlds=buildWorlds();worlds.forEach(w=>scene.add(w.group));
for(const w of worlds)for(const item of w.items)if(Array.isArray(saved.open)&&saved.open.includes(item.id)&&'open'in item)item.open=true;
let player=new T.Vector3(...safeSpawn(worlds[worldIndex],worlds[worldIndex].spawn));
let yaw=worlds[worldIndex].yaw,pitch=0,velocityY=0,grounded=true,started=false,paused=true,transition=null,nearest=null,canShrink=false,simTime=0,last=0,uiElapsed=0,sensitivity=1,gateOpen=false,charge=0;
let drag=null,touchMove={x:0,y:0},moveTouchId=null,lookTouchId=null,joyOrigin=null,audioContext=null,audioGain=null;
let pointerRequested=false,guideTab='discoveries';const keys=new Set(),returnPoints=new Map(),heldTouchButtons=new Map();
const marker=document.createElement('div');marker.className='marker';$('markers').append(marker);
const dotGeo=new T.SphereGeometry(.10,6,4),dotMat=new T.MeshBasicMaterial({color:0xe4ebac});const signalDots=[];
worlds.forEach(w=>{for(let i=0;i<Math.min(16,w.paths.length);i++){const m=new T.Mesh(dotGeo,dotMat);w.group.add(m);signalDots.push({w,m,path:w.paths[i],phase:i*.137})}});
$('route-list').innerHTML=WORLDS.map((w,i)=>`<li><span>0${i+1}</span>${w.name}</li>`).join('');
$('depth-dots').innerHTML=WORLDS.map(()=>'<i></i>').join('');
$('motion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(visited.size>1||discoveries.size){$('start').innerHTML='Resume expedition <span>↗</span>';$('resume-caption').textContent='Progress saved on this device · '+worlds[worldIndex].name}
function save(){try{localStorage.setItem(KEY,JSON.stringify({level:worldIndex,visited:[...visited],notes:[...discoveries],open:worlds.flatMap(w=>w.items.filter(i=>i.open).map(i=>i.id))}))}catch{}}
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),3400)}
function resetInput(){keys.clear();heldTouchButtons.clear();touchMove={x:0,y:0};moveTouchId=null;lookTouchId=null;drag=null;$('joystick').firstElementChild.style.transform='';$('joystick').classList.remove('running')}
function syncModal(){paused=!!document.querySelector('dialog[open]')||!started;document.body.classList.toggle('menu-open',paused);if(paused){resetInput();if(document.pointerLockElement)document.exitPointerLock()}if(audioGain)audioGain.gain.setTargetAtTime($('sound').checked&&!paused?.035:0,audioContext.currentTime,.3)}
function openDialog(id){for(const d of document.querySelectorAll('dialog[open]'))d.close();$(id).showModal();syncModal()}
function closeDialog(id){$(id).close();if(!started){$('menu').showModal()}syncModal();if(!paused){canvas.focus();captureMouse()}}
$('menu').close();$('menu').showModal();syncModal();
for(const d of document.querySelectorAll('dialog'))d.addEventListener('cancel',e=>{e.preventDefault();if(d.id==='menu'&&!started)return;closeDialog(d.id)});
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>closeDialog(b.dataset.close);
function captureMouse(){if(matchMedia('(pointer:coarse)').matches)return;try{pointerRequested=true;const result=canvas.requestPointerLock();result?.catch(()=>{pointerRequested=false;toast('Drag to look around. Use ↑/↓ to move and ←/→ to turn.')})}catch{pointerRequested=false;toast('Drag to look around. Use ↑/↓ to move and ←/→ to turn.')}}
function begin(){started=true;for(const d of document.querySelectorAll('dialog[open]'))d.close();syncModal();canvas.focus();captureMouse();$('start').innerHTML='Resume exploring <span>↗</span>';if($('sound').checked)startAudio();save()}
$('start').onclick=begin;
$('pause-button').onclick=()=>{if(!transition)openDialog('menu')};$('home').onclick=e=>{e.preventDefault();openDialog('menu')};
$('sensitivity').oninput=e=>sensitivity=Number(e.target.value);
$('quality').onchange=e=>{const v=e.target.value;renderer.setPixelRatio(Math.min(devicePixelRatio,v==='high'?2:v==='low'?1:1.4));renderer.shadowMap.enabled=v!=='low';sun.shadow.mapSize.set(v==='high'?2048:1024,v==='high'?2048:1024);sun.shadow.map?.dispose();sun.shadow.map=null;renderer.setSize(innerWidth,innerHeight)};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Full screen is unavailable here. You can still play in this window.')}};
let restartArmed=false;
$('restart').onclick=()=>{if(!restartArmed){restartArmed=true;$('restart').textContent='Confirm restart';setTimeout(()=>{restartArmed=false;$('restart').textContent='Restart expedition'},4000);return}visited.clear();visited.add(0);discoveries.clear();worlds.forEach(w=>w.items.forEach(i=>{if('open'in i)i.open=false}));worldIndex=0;player.set(...worlds[0].spawn);yaw=0;pitch=0;charge=0;gateOpen=false;returnPoints.clear();updateWorld();save();$('start').innerHTML='Enter the data center <span>↗</span>';$('resume-caption').textContent='A fresh expedition. Your previous discoveries have been cleared.';$('restart').textContent='Restart expedition';restartArmed=false};
function startAudio(){try{if(!audioContext){audioContext=new(window.AudioContext||window.webkitAudioContext)();audioGain=audioContext.createGain();audioGain.gain.value=0;audioGain.connect(audioContext.destination);for(const hz of [55,82.4,110]){const o=audioContext.createOscillator();o.frequency.value=hz;o.type='sine';o.connect(audioGain);o.start()}}audioContext.resume();audioGain.gain.setTargetAtTime($('sound').checked&&!paused?.035:0,audioContext.currentTime,.4)}catch{toast('Audio is unavailable in this browser.')}}
$('sound').onchange=startAudio;
function updateWorld(){const w=worlds[worldIndex];document.documentElement.style.setProperty('--accent',w.hex);$('world-tag').textContent=w.tag;$('world-name').textContent=w.name;$('scale-name').textContent=w.scale;$('objective-text').textContent=w.objective;$('objective-hint').textContent=w.hint;$('map-label').textContent=w.id.toUpperCase();$('depth-caption').textContent=`0${worldIndex+1} / 06 · ${visited.size} EXPLORED`;$('movement-mode').textContent=w.fly?'FLIGHT':'WALK';$('touch-down').hidden=!w.fly;$('grow-button').disabled=worldIndex===0;$('cell-status').hidden=worldIndex!==4;$('note-count').textContent=discoveries.size;[...$('route-list').children].forEach((e,i)=>e.classList.toggle('active',i===worldIndex));[...$('depth-dots').children].forEach((e,i)=>{e.classList.toggle('active',i===worldIndex);e.classList.toggle('visited',visited.has(i))});scene.background.set(w.sky);scene.fog.color.set(w.sky);scene.fog.density=w.fly?.007:.009;canvas.setAttribute('aria-label',`First-person ${w.name}. WASD or up/down arrows moves, left/right arrows turns, mouse looks, E interacts, X shrinks, R grows, Escape pauses.`)}
function discover(note){if(!NOTES[note])return;if(!discoveries.has(note)){discoveries.add(note);$('note-count').textContent=discoveries.size;save();toast('Field guide updated · '+NOTES[note].title)}}
function inspect(note){discover(note);const n=NOTES[note];$('inspect-category').textContent=n.category;$('inspect-title').textContent=n.title;$('inspect-body').textContent=n.body;$('inspect-fact').textContent=n.fact;$('inspect-source').href=n.source;openDialog('inspect-dialog')}
$('inspect-done').onclick=()=>closeDialog('inspect-dialog');
function interact(){if(paused||transition||!nearest)return;const i=nearest;
 if(i.kind==='door'||i.kind==='drawer'||i.kind==='lid'){
  if(i.requires&&!i.requires.open){toast('Open the cabinet door first.');return}
  if(i.kind==='door'&&worlds[0].portal.requires.requires===i&&worlds[0].portal.requires.open){toast('Close the inspection tray before closing the door.');return}
  i.open=!i.open;discover(i.note);save();toast(i.kind==='drawer'?(i.open?'Tray extended. Approach it and press X to shrink.':'Tray closed.'):i.kind==='lid'?(i.open?'Cold plate lifted. Press X near the exposed package.':'Cold plate lowered.'):(i.open?'Cabinet open. Inspect the hardware inside.':'Cabinet closed.'));
 }else if(i.kind==='gate'){gateOpen=!gateOpen;discover(i.note);toast(gateOpen?'Gate open. The capacitor is charging.':'Gate closed. Watch the stored charge slowly leak.')}else inspect(i.note);
}
$('interact-button').onclick=interact;
function portalReady(w){return !!w.portal&&(!w.portal.requires||(w.portal.requires.open&&(!w.portal.requires.requires||w.portal.requires.requires.open)))}
function refreshInteractions(){const w=worlds[worldIndex];let best=Infinity;nearest=null;
 const forward=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
 for(const i of w.items){if(i.requires&&!i.requires.open)continue;const d=i.p.distanceTo(player),to=i.p.clone().sub(player).normalize(),facing=forward.dot(to);if(d<4.7&&(facing>.22||d<1.4)&&!occluded(w,player,i.p)){const score=d+(1-facing)*1.8;if(score<best){best=score;nearest=i}}}
 $('interaction').hidden=!nearest||paused||!!transition;$('reticle').classList.toggle('active',!!nearest);
 if(nearest){$('interaction-name').textContent=nearest.name;$('interaction-type').textContent=nearest.kind==='inspect'?'FIELD INSPECTION':nearest.kind==='gate'?'OPERATE':'HARDWARE ACCESS';$('interaction-action').textContent=nearest.kind==='inspect'?'Inspect':nearest.kind==='gate'?(gateOpen?'Close access gate':'Open gate / write charge'):nearest.open?(nearest.kind==='lid'?'Lower cold plate':'Close'):(nearest.kind==='lid'?'Lift cold plate':nearest.kind==='drawer'?'Pull out tray':'Open door')}
 canShrink=portalReady(w)&&w.portal.p.distanceTo(player)<(worldIndex===0?3.9:8.6)&&!transition;
 $('shrink-button').disabled=!canShrink;$('shrink-button').querySelector('span').textContent=canShrink?w.portal.label:worldIndex===5?'Smallest scale reached':'Find a descent point';
 if(w.portal){const ready=portalReady(w);const p=w.portal.p.clone().add(new T.Vector3(0,worldIndex===0?.5:2,0));const clip=p.clone().project(camera);marker.hidden=paused||!!transition||clip.z>1||Math.abs(clip.x)>1||Math.abs(clip.y)>1;marker.style.left=`${(clip.x*.5+.5)*innerWidth}px`;marker.style.top=`${(-clip.y*.5+.5)*innerHeight}px`;marker.innerHTML=`<b>◇</b>${ready?w.portal.label:worldIndex===0?'A–03 · OPEN & EXTEND':'GPU 01 · LIFT COLD PLATE'}<small>${Math.round(player.distanceTo(w.portal.p))} LOCAL UNITS</small>`}else marker.hidden=true;
}
function relocate(to,position=null){worldIndex=to;visited.add(to);player.set(...safeSpawn(worlds[to],position||worlds[to].spawn));yaw=worlds[to].yaw;pitch=0;velocityY=0;updateWorld();save();refreshInteractions()}
function travel(to,descending=true){if(transition||paused||to<0||to>5)return;
 const from=worlds[worldIndex],target=worlds[to];const startGlobal=from.origin.clone().add(player.clone().multiplyScalar(from.unit));
 if(descending)returnPoints.set(worldIndex,{position:player.toArray(),yaw,pitch});
 const back=returnPoints.get(to);let dest=descending?target.spawn:(back?.position||target.spawn);dest=safeSpawn(target,dest);
 const endGlobal=target.origin.clone().add(new T.Vector3(...dest).multiplyScalar(target.unit));
 const endYaw=descending?target.yaw:back?.yaw||0;
 let delta=T.MathUtils.euclideanModulo(endYaw-yaw+Math.PI,Math.PI*2)-Math.PI;
 transition={to,from:worldIndex,begin:performance.now(),duration:$('motion').checked?150:2400,startGlobal,endGlobal,startUnit:from.unit,endUnit:target.unit,startYaw:yaw,endYaw:yaw+delta,startPitch:pitch,dest};
 resetInput();$('interaction').hidden=true;$('scale-transition').hidden=false;$('transition-name').textContent=target.name;marker.hidden=true;
}
function shrink(){if(canShrink&&!paused){if(worldIndex===0)discover('rack');if(worldIndex===1)discover('gpu');if(worldIndex===2)discover('hbm');if(worldIndex===3)discover('cell');if(worldIndex===4)discover('silicon');travel(worldIndex+1,true)}else if(!paused)toast(worldIndex===5?'You have reached the atomic scale. R takes you back.':'Approach the marked descent point and open its cover first.')}
function grow(){if(worldIndex>0&&!paused)travel(worldIndex-1,false)}
$('shrink-button').onclick=shrink;$('grow-button').onclick=grow;
function guide(tab='discoveries'){guideTab=tab;renderGuide();openDialog('field-guide')}
function renderGuide(){$('discovery-total').textContent=discoveries.size;for(const t of ['discoveries','controls','sources'])$(t+'-tab').setAttribute('aria-selected',guideTab===t);
 if(guideTab==='discoveries')$('guide-content').innerHTML=discoveries.size?[...discoveries].map(id=>{const n=NOTES[id];return `<article class="discovery"><span class="eyebrow">${n.category}</span><h3>${n.title}</h3><p>${n.body}</p><p>${n.fact}</p><a href="${n.source}" target="_blank" rel="noreferrer">Technical reference ↗</a></article>`}).join(''):'<p>Your field guide is empty. Approach hardware and press <kbd>E</kbd> to investigate. Discoveries are saved on this device.</p>';
 if(guideTab==='controls')$('guide-content').innerHTML='<div class="control-grid">'+[['W A S D','Walk / strafe'],['Mouse / drag','Look around'],['↑ ↓ / ← →','Forward, backward / turn'],['Shift','Run'],['Space','Jump / fly upward'],['C','Fly downward at atomic scale'],['E','Open, operate or inspect'],['X','Shrink at a marked descent point'],['R','Return to the larger world'],['F','Toggle flashlight'],['M / J','Map / field guide'],['Escape','Pause / release mouse']].map(([k,v])=>`<div><kbd>${k}</kbd>${v}</div>`).join('')+'</div><p>On a touchscreen, use the left thumbstick to move (push to the edge to run) and drag the right half of the view to look. Tap the on-screen action buttons to interact, shrink, return, or jump.</p><p>Start at rack A–03: open its door, pull out the tray, then approach the marker and shrink. At board scale, lift the cold plate on GPU 01. Later descent points are already exposed. You can return from any depth with R.</p><p>Lost? Open the map and use a visited scale as a checkpoint. Progress stays on this device. The map, guide and pause menu stop movement.</p>';
 if(guideTab==='sources')$('guide-content').innerHTML='<p>This is an explorable educational model. The facility is fictional. Component counts and structural principles follow the references below; dimensions, relative scale ratios and city layouts are adapted for navigation.</p><p>The GPU buildings are representative regions, not an actual Blackwell floorplan. HBM layer heights and TSV spacing are exaggerated. The DRAM cell is a schematic 1T1C cross-section. Animated pulses visualize signal flow, not individual electrons. Atomic spheres, bond rods and the flight grid are symbolic.</p><p><a href="https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html" target="_blank" rel="noreferrer">NVIDIA · GB200 hardware ↗</a></p><p><a href="https://www.nvidia.com/en-us/data-center/technologies/blackwell-architecture/" target="_blank" rel="noreferrer">NVIDIA · Blackwell architecture ↗</a></p><p><a href="https://www.micron.com/products/memory/hbm/hbm3e" target="_blank" rel="noreferrer">Micron · HBM3E ↗</a></p><p><a href="'+NOTES.cell.source+'" target="_blank" rel="noreferrer">Micron · Introduction to memory ↗</a></p><p><a href="'+NOTES.atom.source+'" target="_blank" rel="noreferrer">NIST · Silicon structure ↗</a></p><p><a href="/models/compute-atlas.blend" download>Download the original Blender illustration ↧</a> · <a href="/atlas.html">Original scroll exhibit ↗</a></p>';
}
$('journal-button').onclick=()=>guide();$('menu-guide').onclick=()=>guide('controls');for(const t of ['discoveries','controls','sources'])$(t+'-tab').onclick=()=>{guideTab=t;renderGuide()};
function drawMap(el,large=false){const ctx=el.getContext('2d'),w=worlds[worldIndex],W=el.width,H=el.height;ctx.clearRect(0,0,W,H);ctx.fillStyle='#102027';ctx.fillRect(0,0,W,H);const scale=Math.min((W-28)/w.size[0],(H-28)/w.size[1]);const ox=W/2,oz=H/2;ctx.strokeStyle='#75908722';ctx.lineWidth=1;for(let x=-w.size[0]/2;x<=w.size[0]/2;x+=4){ctx.beginPath();ctx.moveTo(ox+x*scale,oz-w.size[1]/2*scale);ctx.lineTo(ox+x*scale,oz+w.size[1]/2*scale);ctx.stroke()}for(let z=-w.size[1]/2;z<=w.size[1]/2;z+=4){ctx.beginPath();ctx.moveTo(ox-w.size[0]/2*scale,oz+z*scale);ctx.lineTo(ox+w.size[0]/2*scale,oz+z*scale);ctx.stroke()}ctx.fillStyle='#91aaa44d';for(const [x,z,b,d]of w.mapRects)ctx.fillRect(ox+(x-b/2)*scale,oz+(z-d/2)*scale,Math.max(1,b*scale),Math.max(1,d*scale));
 if(large){ctx.fillStyle='#a8c3b888';for(const item of w.items){ctx.beginPath();ctx.arc(ox+item.p.x*scale,oz+item.p.z*scale,2.5,0,Math.PI*2);ctx.fill()}}
 if(w.portal){const x=ox+w.portal.p.x*scale,z=oz+w.portal.p.z*scale;ctx.strokeStyle=w.hex;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,z-6);ctx.lineTo(x+6,z);ctx.lineTo(x,z+6);ctx.lineTo(x-6,z);ctx.closePath();ctx.stroke();if(large){ctx.fillStyle=w.hex;ctx.font='12px monospace';ctx.fillText('DESCENT',x+12,z+4)}}
 ctx.save();ctx.translate(ox+player.x*scale,oz+player.z*scale);ctx.rotate(-yaw);ctx.fillStyle='#edf3e3';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-4.5,5);ctx.lineTo(0,2);ctx.lineTo(4.5,5);ctx.closePath();ctx.fill();ctx.restore();if(large){ctx.font='12px monospace';ctx.fillStyle='#a5bdb2';ctx.fillText(w.name.toUpperCase(),18,24)}
}
function map(){drawMap($('large-map'),true);$('map-levels').replaceChildren(...worlds.map((w,i)=>{const b=document.createElement('button');b.disabled=!visited.has(i);b.className=i===worldIndex?'current':'';b.innerHTML=`<small>0${i+1} · ${visited.has(i)?'CHECKPOINT':'UNDISCOVERED'}</small>${w.name}`;b.onclick=()=>{relocate(i);closeDialog('map-dialog');toast('Returned to '+w.name)};return b}));openDialog('map-dialog')}
$('map-button').onclick=map;
window.addEventListener('keydown',e=>{const form=e.target.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName);if(form)return;if(e.code==='Escape'){if(!paused&&!transition){e.preventDefault();openDialog('menu')}return}if(paused)return;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;
 if(e.code==='KeyE')interact();if(e.code==='KeyX')shrink();if(e.code==='KeyR')grow();if(e.code==='KeyM')map();if(e.code==='KeyJ')guide();if(e.code==='KeyF'){flashlight.intensity=flashlight.intensity?0:65;toast(flashlight.intensity?'Flashlight on':'Flashlight off')}if(e.code==='Space'&&!worlds[worldIndex].fly&&grounded)velocityY=6;
});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{resetInput();if(started&&!paused&&!transition)openDialog('menu')});
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===canvas;if(!locked&&pointerRequested&&started&&!paused&&!transition)openDialog('menu');pointerRequested=locked});
document.addEventListener('pointerlockerror',()=>{pointerRequested=false});
function look(dx,dy,gain=1){yaw-=dx*.0022*sensitivity*gain;pitch=T.MathUtils.clamp(pitch-dy*.0022*sensitivity*gain,-1.45,1.45)}
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&!paused&&!transition)look(e.movementX,e.movementY)});
// Each thumb owns its pointer until release. An unrelated finger cannot cancel look or movement.
canvas.addEventListener('pointerdown',e=>{
 if(paused||transition)return;
 if(e.pointerType==='touch'){
  if(lookTouchId!==null||e.clientX<innerWidth*.38)return;
  e.preventDefault();lookTouchId=e.pointerId;
 }else if(document.pointerLockElement===canvas)return;
 drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||paused||transition||document.pointerLockElement===canvas)return;
 if(e.pointerType==='touch'&&e.pointerId!==lookTouchId)return;
 const gain=e.pointerType==='touch'?T.MathUtils.clamp(520/Math.min(innerWidth,innerHeight),1,1.6):1;
 look(e.clientX-drag.x,e.clientY-drag.y,gain);drag={x:e.clientX,y:e.clientY};
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
 if(e.pointerType==='touch'&&e.pointerId!==lookTouchId)return;
 drag=null;lookTouchId=null;
});
const joystick=$('joystick');
joystick.addEventListener('pointerdown',e=>{
 if(paused||transition||moveTouchId!==null)return;
 e.preventDefault();moveTouchId=e.pointerId;
 const r=joystick.getBoundingClientRect();joyOrigin={x:r.left+r.width/2,y:r.top+r.height/2,radius:r.width*.32};
 joystick.setPointerCapture(e.pointerId);updateJoystick(e);
});
function updateJoystick(e){
 if(e.pointerId!==moveTouchId||!joyOrigin)return;
 let x=(e.clientX-joyOrigin.x)/joyOrigin.radius,y=(e.clientY-joyOrigin.y)/joyOrigin.radius;
 const len=Math.hypot(x,y),strength=T.MathUtils.clamp((len-.12)/.88,0,1);
 touchMove=len?{x:x/len*strength,y:y/len*strength}:{x:0,y:0};
 if(len>1){x/=len;y/=len}
 joystick.firstElementChild.style.transform=`translate(${x*joyOrigin.radius}px,${y*joyOrigin.radius}px)`;
 joystick.classList.toggle('running',strength>.88);
}
joystick.addEventListener('pointermove',updateJoystick);
for(const ev of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(ev,e=>{
 if(e.pointerId!==moveTouchId)return;
 touchMove={x:0,y:0};moveTouchId=null;joystick.firstElementChild.style.transform='';joystick.classList.remove('running');
});
for(const [id,code]of [['touch-jump','Space'],['touch-down','KeyC']]){
 $(id).addEventListener('pointerdown',e=>{
  if(paused||transition||heldTouchButtons.has(id))return;e.preventDefault();heldTouchButtons.set(id,e.pointerId);$(id).setPointerCapture(e.pointerId);keys.add(code);
  if(code==='Space'&&!worlds[worldIndex].fly&&grounded)velocityY=6;
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])$(id).addEventListener(ev,e=>{if(e.pointerId===heldTouchButtons.get(id)){heldTouchButtons.delete(id);keys.delete(code)}});
}
function move(dt){const w=worlds[worldIndex];let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-touchMove.y,s=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.x;const n=Math.hypot(f,s);if(n>1){f/=n;s/=n}if(keys.has('ArrowLeft'))yaw+=dt*1.5;if(keys.has('ArrowRight'))yaw-=dt*1.5;
 const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(touchMove.x,touchMove.y)>.88?10:5.5)*(w.fly?1.25:1);const dx=(Math.cos(yaw)*s-Math.sin(yaw)*f)*dt*speed,dz=(-Math.sin(yaw)*s-Math.cos(yaw)*f)*dt*speed;
 if(w.fly){player.x=T.MathUtils.clamp(player.x+dx,-35,35);player.z=T.MathUtils.clamp(player.z+dz,-35,35);player.y=T.MathUtils.clamp(player.y+((keys.has('Space')?1:0)-(keys.has('KeyC')?1:0))*dt*speed,-1,34)}else{movePlayer(w,player,dx,dz);velocityY-=16*dt;const v=verticalStep(w,player,velocityY,dt);velocityY=v.velocity;grounded=v.grounded}
}
function updateOrigins(){const drawer=worlds[0].portal.requires.object;worlds[1].anchor[2]=drawer.position.z;for(let i=1;i<worlds.length;i++){const w=worlds[i],p=worlds[w.parent];w.origin.copy(p.origin).add(new T.Vector3(...w.anchor).multiplyScalar(p.unit))}}
function render(time){const dt=Math.min((time-last)/1000||.016,.045);last=time;if(!paused)simTime+=dt;
 for(const w of worlds)for(const animate of w.anim)animate();updateOrigins();
 let unit=worlds[worldIndex].unit,origin=worlds[worldIndex].origin,camPos=player.clone(),camYaw=yaw,camPitch=pitch;
 if(transition){const t=T.MathUtils.clamp((time-transition.begin)/transition.duration,0,1),smooth=t*t*(3-2*t),ratio=transition.endUnit/transition.startUnit;unit=transition.startUnit*Math.pow(ratio,smooth);const tracking=Math.abs(ratio-1)<.00001?smooth:(1-Math.pow(ratio,smooth))/(1-ratio);const global=transition.startGlobal.clone().lerp(transition.endGlobal,tracking);origin=global;camPos.set(0,0,0);camYaw=T.MathUtils.lerp(transition.startYaw,transition.endYaw,smooth);camPitch=T.MathUtils.lerp(transition.startPitch,0,smooth);$('transition-progress').style.width=t*100+'%';scene.background.copy(new T.Color(worlds[transition.from].sky).lerp(new T.Color(worlds[transition.to].sky),smooth));scene.fog.color.copy(scene.background);
  if(t>=1){const tr=transition;transition=null;relocate(tr.to,tr.dest);yaw=tr.endYaw;$('scale-transition').hidden=true;unit=worlds[worldIndex].unit;origin=worlds[worldIndex].origin;camPos.copy(player);camYaw=yaw;camPitch=0;if(worldIndex===5)toast('Atomic scale reached. Space to rise · C to descend · R to return.');}
 }else if(!paused){move(dt);camPos.copy(player);camYaw=yaw;camPitch=pitch;}
 for(const w of worlds){w.group.position.copy(w.origin).sub(origin).divideScalar(unit);w.group.scale.setScalar(w.unit/unit);w.group.visible=true;}
 camera.position.copy(camPos);camera.rotation.set(camPitch,camYaw,0);camera.updateMatrixWorld();
 sun.position.set(camPos.x+18,camPos.y+35,camPos.z+16);sun.target.position.copy(camPos);sun.target.updateMatrixWorld();
 // Cap visual signal animation and hide distant levels' pulses for performance.
 for(const d of signalDots){d.m.visible=d.w.id===worlds[worldIndex].id;const t=(simTime*.12+d.phase)%1;d.m.position.copy(d.path.a).lerp(d.path.b,t);d.m.position.y+=.13}
 if(!paused&&worldIndex===4){charge=T.MathUtils.clamp(charge+dt*(gateOpen?.34:-.025),0,1)}const c=worlds[4].chargeMesh;c.scale.y=Math.max(.01,charge*14);c.position.y=4.3+charge*7;c.visible=charge>.005;
 if(uiElapsed>.10){uiElapsed=0;refreshInteractions();drawMap($('minimap'));const degrees=Math.round(T.MathUtils.euclideanModulo(-yaw*180/Math.PI,360));$('heading').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8]+' · '+String(degrees).padStart(3,'0')+'°';$('coordinates').textContent=Math.round(player.x)+' / '+Math.round(player.z);$('charge-label').textContent=`Gate ${gateOpen?'open':'closed'} · charge ${Math.round(charge*100)}%`;$('charge-bar').style.width=charge*100+'%';}uiElapsed+=dt;
 renderer.render(scene,camera);
 if(import.meta.env.DEV)window.__gameState={level:worldIndex,position:player.toArray(),yaw,pitch,paused,transition:!!transition,nearest:nearest?.id,canShrink,visited:[...visited],discoveries:[...discoveries],charge,gateOpen,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
}
window.addEventListener('resize',()=>{resetInput();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();if(started&&!paused&&!transition)openDialog('menu');if(audioContext)audioContext.suspend()}else if($('sound').checked)audioContext?.resume()});
window.addEventListener('pagehide',()=>{save();renderer.setAnimationLoop(null)});window.addEventListener('pageshow',()=>renderer.setAnimationLoop(render));
// Development-only positioning assists deterministic collision, interaction and journey tests.
if(import.meta.env.DEV)window.__gameTest={worlds,place:(position,angle=0,tilt=0)=>{player.set(...position);yaw=angle;pitch=tilt;velocityY=0},relocate,refresh:refreshInteractions,interact,shrink,grow,inspect,save};
updateWorld();document.body.dataset.ready='true';renderer.setAnimationLoop(render);
