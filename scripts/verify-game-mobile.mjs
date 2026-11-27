import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=metal']});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://localhost:5173');await page.waitForSelector('body[data-ready=true]');await page.screenshot({path:'artifacts/game/mobile-menu.png'});await page.locator('#start').tap();await page.waitForTimeout(400);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await page.screenshot({path:'artifacts/game/mobile-play.png'});
const before=await page.evaluate(()=>window.__gameState.position);
// Native touch events through Chromium exercise pointer handlers, not the test teleport helper.
const cdp=await context.newCDPSession(page);const box=await page.locator('#joystick').boundingBox();const cx=box.x+box.width/2,cy=box.y+box.height/2;
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy,id:0}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx,y:cy-30,id:0}]});await page.waitForTimeout(500);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
assert((await page.evaluate(()=>window.__gameState.position[2]))<before[2]-.5,'Thumbstick moves forward');
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:280,y:390,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:330,y:410,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(160);assert(Math.abs(await page.evaluate(()=>window.__gameState.yaw))>.02,'Touch drag changes view');
await page.locator('#map-button').tap();await page.locator('#map-dialog[open]').waitFor();await page.locator('[data-close=map-dialog]').tap();
await page.locator('#journal-button').tap();await page.locator('#controls-tab').tap();await page.screenshot({path:'artifacts/game/mobile-guide.png'});await page.locator('[data-close=field-guide]').tap();
for(let i=1;i<6;i++){await page.evaluate(i=>window.__gameTest.relocate(i),i);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)}
await page.screenshot({path:'artifacts/game/mobile-atom.png'});
await page.locator('#grow-button').tap();await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>window.__gameState.level),4,'Reduced-motion return works');
assert.deepEqual(errors,[]);console.log('PASS: touch movement/look, mobile controls, six scales, no overflow, dialogs and reduced-motion return.');await browser.close();
