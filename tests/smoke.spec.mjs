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
