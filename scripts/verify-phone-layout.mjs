import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('artifacts/mobile-preview',{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=metal']});
const errors=[];
const sizes=[['se-portrait',375,667],['se-landscape',667,375],['small-portrait',320,568],['small-landscape',568,320],['mini-portrait',375,812],['mini-landscape',812,375]];
for(const [name,width,height] of sizes){
 const ctx=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(name+': '+e.message));await p.goto('http://localhost:5173');await p.waitForSelector('body[data-ready=true]');await p.locator('#start').tap();await p.waitForTimeout(200);
 const check=async()=>{
  const result=await p.evaluate(()=>{
   const ids=['hud','objective','depth-hud','action-bar','joystick','touch-jump',...(!document.getElementById('touch-down').hidden?['touch-down']:[]),...(!document.getElementById('cell-status').hidden?['cell-status']:[])];
   const rects=Object.fromEntries(ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return[id,{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}]}));
   const pairs=[['objective','depth-hud'],['joystick','action-bar'],['touch-jump','action-bar'],['joystick','touch-jump'],['touch-down','action-bar'],['cell-status','objective'],['cell-status','depth-hud']];
   const overlaps=pairs.filter(([a,b])=>{a=rects[a];b=rects[b];return a&&b&&a.x<b.right&&b.x<a.right&&a.y<b.bottom&&b.y<a.bottom});
   const bounds=ids.filter(id=>{const r=rects[id];return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5});
   const targets=['map-button','journal-button','pause-button','shrink-button','grow-button','touch-jump'].filter(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.width<44||r.height<44});
   return {overlaps,bounds,targets,overflow:document.documentElement.scrollWidth>innerWidth};
  });assert.deepEqual(result,{overlaps:[],bounds:[],targets:[],overflow:false},name+' clear bounds and touch targets');
 };
 await check();await p.screenshot({path:`artifacts/mobile-preview/${name}.png`});
 await p.evaluate(()=>window.__gameTest.place([-4.8,1.68,6.9]));await p.waitForTimeout(180);await p.locator('#interact-button').tap();await p.waitForTimeout(160);assert(await p.evaluate(()=>window.__gameTest.worlds[0].items.find(i=>i.id==='door-A–03').open));
 await p.screenshot({path:`artifacts/mobile-preview/${name}-interaction.png`});
 for(const level of [4,5]){await p.evaluate(i=>window.__gameTest.relocate(i),level);await p.waitForTimeout(150);await check();if(level===4)await p.screenshot({path:`artifacts/mobile-preview/${name}-cell.png`})}
 await p.locator('#map-button').tap();await p.locator('#map-dialog[open]').waitFor();await p.locator('[data-close=map-dialog]').tap();
 await p.locator('#journal-button').tap();await p.locator('#controls-tab').tap();await p.locator('[data-close=field-guide]').tap();
 if(name==='se-landscape'){
  // Simulated notch/home-indicator insets exercise the same variables fed by env() on iOS.
  await p.addStyleTag({content:':root{--phone-left:44px;--phone-right:44px;--phone-bottom:21px;--phone-top:8px}'});await check();
 }
 console.log('PASS',name,width+'×'+height);await ctx.close();
}
// Simultaneous real touch gestures, unrelated finger release, cancellation and rotation.
const c=await b.newContext({viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const p=await c.newPage();await p.goto('http://localhost:5173');await p.waitForSelector('body[data-ready=true]');await p.locator('#start').tap();
const cdp=await c.newCDPSession(p);const r=await p.locator('#joystick').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
let points=[];const touch=async(type,pts)=>{points=pts;await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts})};
await touch('touchStart',[{x,y,id:1}]);await touch('touchMove',[{x,y:y-34,id:1}]);await touch('touchStart',[{x,y:y-34,id:1},{x:240,y:320,id:2}]);await touch('touchMove',[{x,y:y-34,id:1},{x:285,y:325,id:2}]);await p.waitForTimeout(300);
const state=await p.evaluate(()=>window.__gameState);assert(state.position[2]<18,'Move while looking');assert(Math.abs(state.yaw)>.05,'Look while moving');
await touch('touchEnd',[{x,y:y-34,id:1}]);const before=await p.evaluate(()=>window.__gameState.yaw);await touch('touchMove',[{x:320,y:325,id:2}]);await p.waitForTimeout(150);assert(Math.abs((await p.evaluate(()=>window.__gameState.yaw))-before)>.03,'Releasing movement does not cancel look');await touch('touchEnd',[]);
await touch('touchStart',[{x,y,id:3}]);await touch('touchMove',[{x,y:y-35,id:3}]);await touch('touchCancel',[]);await p.waitForTimeout(180);const stop=await p.evaluate(()=>window.__gameState.position);await p.waitForTimeout(220);assert.deepEqual(await p.evaluate(()=>window.__gameState.position),stop,'Cancelled thumbstick stops');
await touch('touchStart',[{x,y,id:4}]);await touch('touchMove',[{x,y:y-35,id:4}]);await p.setViewportSize({width:667,height:375});await p.waitForTimeout(180);const rotated=await p.evaluate(()=>window.__gameState.position);await p.waitForTimeout(220);assert.deepEqual(await p.evaluate(()=>window.__gameState.position),rotated,'Rotation clears movement');await touch('touchEnd',[]);await c.close();
const d=await b.newContext({viewport:{width:1440,height:960}});const dp=await d.newPage();await dp.goto('http://localhost:5173');await dp.waitForSelector('body[data-ready=true]');await dp.locator('#start').click();
const after=await dp.evaluate(()=>Object.fromEntries(['hud','objective','depth-hud','action-bar','minimap-wrap','controls-hint','reticle'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return[id,{x:r.x,y:r.y,w:r.width,h:r.height}]})));
assert.deepEqual(after,JSON.parse(fs.readFileSync('scripts/fixtures/desktop-layout.json','utf8')),'Desktop geometry unchanged');await dp.screenshot({path:'artifacts/mobile-preview/desktop.png'});await b.close();assert.deepEqual(errors,[]);console.log('PASS simultaneous thumbs, cancellation, rotation reset, desktop baseline unchanged; no page errors.');
