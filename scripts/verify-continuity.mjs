import assert from 'node:assert/strict';
import { frames, sampleJourney } from '../src/zoom-path.js';
import { chromium } from '@playwright/test';
// Camera path remains continuous, magnification monotonic, and all child anchors fixed.
let previous=Infinity;
for(let p=0;p<=5;p+=.005){const v=sampleJourney(p);assert(v.span<=previous+1e-10);previous=v.span;const a=sampleJourney(Math.max(0,p-1e-7));assert(v.focus.distanceTo(a.focus)/v.unit<.001)}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=metal']});
const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:5173/atlas.html');await page.waitForSelector('body[data-ready="true"]');
let identities;
for(const p of [0,.45,.85,1,1.45,1.85,2,2.5,3,3.5,4,4.5,5]){
 await page.evaluate(p=>window.scrollTo({top:p/5*(document.documentElement.scrollHeight-innerHeight),behavior:'instant'}),p);await page.waitForTimeout(1000);
 const d=await page.evaluate(()=>window.__atlasDiagnostics);assert.equal(d.models.length,6);const ids=d.models.map(m=>m.uuid);if(identities)assert.deepEqual(ids,identities);identities=ids;
 for(const [i,m] of d.models.entries()){
  assert(m.visible);assert.deepEqual(m.opacities,[1]);
  for(let k=0;k<3;k++)assert(Math.abs(m.origin[k]*d.unit+d.focus[k]-frames[i].origin.getComponent(k))<1e-9);
 }
 if([.45,1.45,2.5,3.5,4.5].includes(p))await page.screenshot({path:`artifacts/zoom-${p}.png`});
}
assert.deepEqual(errors,[]);await browser.close();console.log('PASS: monotonic continuous camera path; all six models keep identity, full opacity and fixed world anchors at 13 scroll positions.');
