import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=metal']});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://localhost:5173/atlas.html');await page.waitForSelector('body[data-ready="true"]');await page.waitForTimeout(1200);
fs.mkdirSync('artifacts',{recursive:true});await page.screenshot({path:'artifacts/01-facility.png'});
for(let i=1;i<6;i++){await page.locator('#chapters button').nth(i).click();await page.waitForTimeout(1300);await page.screenshot({path:`artifacts/0${i+1}-chapter.png`});if(await page.locator('#chapter-number').innerText()!==`0${i+1} / 06`)throw Error('Chapter jump failed '+i)}
await page.locator('#wireframe').click();if(await page.locator('#wireframe').getAttribute('aria-pressed')!=='true')throw Error('Wireframe toggle');await page.locator('#labels').click();if(!await page.locator('#annotations').isHidden())throw Error('Labels toggle');
await page.locator('#about').click();await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');
await page.setViewportSize({width:390,height:844});await page.locator('.brand').click();await page.waitForTimeout(1400);await page.screenshot({path:'artifacts/mobile.png'});
const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);if(overflow)throw Error('Mobile overflow');
console.log(JSON.stringify({errors,mobileOverflow:overflow,chapters:6},null,2));await browser.close();if(errors.length)process.exit(1);
