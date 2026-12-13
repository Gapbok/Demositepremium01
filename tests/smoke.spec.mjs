import { test, expect } from '@playwright/test';
test('desktop: quatro capítulos, navegação e scroll reversível', async ({page})=>{
 await page.goto('http://127.0.0.1:4173/');
 await expect(page.locator('h1')).toContainText('BEYOND');
 await expect(page.locator('section.chapter')).toHaveCount(4);
 await page.locator('.rail-dot[href="#digital"]').click();
 await expect(page).toHaveURL(/#digital$/);
 await page.evaluate(()=>window.scrollTo(0,0));
 await expect.poll(()=>page.evaluate(()=>window.__auraDebug().chapter)).toBe(0);
 await page.screenshot({path:'test-results/desktop.png',fullPage:true});
});
test('simulação não coleta biometria e controle é acessível',async({page})=>{
 await page.goto('http://127.0.0.1:4173/');
 await page.locator('#fingerBtn').click();
 await expect(page.locator('#fingerBtn')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#sensorStatus')).toContainText('Nenhum dado');
 await page.locator('#motionToggle').click();
 await expect(page.locator('#motionToggle')).toHaveAttribute('aria-pressed','true');
});
test('menu mobile funciona com ESC e retorno de foco',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 const menu=page.locator('#menuButton');
 await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Escape');
 await expect(menu).toHaveAttribute('aria-expanded','false');
 await expect(menu).toBeFocused();
 await page.screenshot({path:'test-results/mobile.png',fullPage:true});
});
test('redução de movimento via sistema respeitada',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:4173/');
 await expect.poll(()=>page.evaluate(()=>window.__auraDebug().reduced)).toBe(true);
});

test('renderização 3D ou fallback declarado sem erro JS fatal',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/');
 await expect(page.locator('#webgl')).toHaveCount(1);
 const status=await page.evaluate(async()=>{
   const canvas=document.getElementById('webgl');
   for(let i=0;i<35;i++){
     if(canvas.dataset.render==='ready'||canvas.dataset.render==='fallback'||canvas.dataset.render==='context-lost')break;
     await new Promise(r=>setTimeout(r,400));
   }
   return {render:canvas.dataset.render||'not-initialized',webgl:window.__auraDebug?.().webgl||false};
 });
 console.log('AURA_RENDER_STATUS',JSON.stringify(status));
 expect(status.render,'Live original 3D model must render on QA GPU-enabled browser').toBe('ready');
 const info=await page.evaluate(()=>window.AURA_3D_INFO?.());
 console.log('AURA_GEOMETRY',JSON.stringify(info));
 expect(info.renderer.triangles,'product should contain visible 3D geometry').toBeGreaterThan(300);
 await page.screenshot({path:'test-results/3d-realism-desktop.png',fullPage:false});
 expect(errors,'unexpected module/page exception').toEqual([]);
});
