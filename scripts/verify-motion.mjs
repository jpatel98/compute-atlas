import { chromium } from '@playwright/test';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--use-angle=metal']});
const page=await browser.newPage({viewport:{width:1280,height:800}});
await page.goto('http://localhost:5173/atlas.html');await page.waitForSelector('body[data-ready="true"]');
await page.mouse.wheel(0,850);await page.waitForTimeout(400);if(await page.locator('#progress-label').innerText()==='00%')throw Error('Wheel did not advance story');await page.screenshot({path:'artifacts/transition.png'});
await page.setViewportSize({width:390,height:844});
for(let i=0;i<6;i++){await page.locator('#chapters button').nth(i).click();await page.waitForTimeout(1000);const intersects=await page.evaluate(()=>{const a=document.querySelector('.primary').getBoundingClientRect(),b=document.querySelector('footer').getBoundingClientRect();return a.bottom>b.top});if(intersects)throw Error('Mobile content overlaps footer '+i)}
await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForSelector('body[data-ready="true"]');await page.locator('#chapters button').nth(5).click();await page.waitForTimeout(400);if(!await page.locator('#title').innerText().then(t=>t.includes('silicon')))throw Error('Reduced-motion navigation');
console.log('PASS: wheel-driven progress, six mobile chapters, reduced-motion navigation');await browser.close();
