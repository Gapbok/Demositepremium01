import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
const BASE_URL=process.env.E2E_BASE_URL||'http://127.0.0.1:4173/';
test('desktop: quatro capítulos, navegação e scroll reversível', async ({page})=>{
 await page.goto(BASE_URL);
 await expect(page.locator('h1')).toContainText('BEYOND');
 await expect(page.locator('section.chapter')).toHaveCount(4);
 await page.locator('.rail-dot[href="#digital"]').click();
 await expect(page).toHaveURL(/#digital$/);
 await expect.poll(()=>page.evaluate(()=>Math.abs(scrollY-document.querySelector('#digital').offsetTop)),{timeout:15000}).toBeLessThan(8); // Wait for the native smooth anchor navigation to actually settle before reversing.
 await page.evaluate(()=>{history.replaceState(null,'',location.pathname);window.scrollTo({top:0,behavior:'instant'});});
 await expect.poll(()=>page.evaluate(()=>window.__auraDebug().chapter)).toBe(0);
 await page.screenshot({path:'test-results/desktop.png',fullPage:true});
});
test('simulação não coleta biometria e controle é acessível',async({page})=>{
 await page.goto(BASE_URL);
 await page.locator('#fingerBtn').click();
 await expect(page.locator('#fingerBtn')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#sensorStatus')).toContainText('Nenhum dado');
 await page.locator('#motionToggle').click();
 await expect(page.locator('#motionToggle')).toHaveAttribute('aria-pressed','true');
});
test('menu mobile funciona com ESC e retorno de foco',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(BASE_URL);
 const menu=page.locator('#menuButton');
 await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Escape');
 await expect(menu).toHaveAttribute('aria-expanded','false');
 await expect(menu).toBeFocused();
 await page.screenshot({path:'test-results/mobile.png',fullPage:true});
});
test('redução de movimento via sistema respeitada',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(BASE_URL);
 await expect.poll(()=>page.evaluate(()=>window.__auraDebug().reduced)).toBe(true);
});

test('renderização 3D ou fallback declarado sem erro JS fatal',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(BASE_URL);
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

test('REGRESSION: cinematic camera visibly changes across chapters and reverses',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:1440,height:900});
 await page.goto(BASE_URL);
 await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl')?.dataset.render)).toBe('ready');
 const sample=async(id)=>page.evaluate((chapterId)=>{
   const element=document.querySelector(chapterId);
   const y=chapterId==='#inicio'?0:element.offsetTop+Math.min(innerHeight*.12,element.offsetHeight*.12);
   window.scrollTo({top:y,behavior:'instant'});
 },id).then(async()=>{await expect.poll(()=>page.evaluate(()=>window.AURA_3D_INFO()?.motion?.scrollY)).toBeGreaterThanOrEqual(0);await page.waitForTimeout(350);return page.evaluate(()=>window.AURA_3D_INFO().motion)});
 const before=await sample('#inicio');
 const screenshotBefore=await page.screenshot({animations:'disabled'});
 const facial=await sample('#tecnologia');
 const screenshotFacial=await page.screenshot({animations:'disabled'});
 const digital=await sample('#digital');
 const screenshotDigital=await page.screenshot({animations:'disabled'});
 const material=await sample('#materiais');
 const screenshotMaterial=await page.screenshot({animations:'disabled'});
 console.log('AURA_CINEMATIC_STATES',JSON.stringify({before,facial,digital,material}));
 expect(Math.abs(facial.camera[2]-before.camera[2]),'facial camera needs meaningful dolly/zoom').toBeGreaterThan(2);
 expect(Math.abs(facial.target[1]-before.target[1]),'facial sensor must become the focal point').toBeGreaterThan(.6);
 expect(Math.abs(digital.target[1]-facial.target[1]),'reader needs different focal point').toBeGreaterThan(.8);
 expect(Math.abs(material.rotation[1]-before.rotation[1]),'material chapter should turn lock to side').toBeGreaterThan(.35);
 expect(Buffer.compare(screenshotBefore,screenshotFacial),'hero and facial 3D frames must visually differ').not.toBe(0);
 expect(Buffer.compare(screenshotFacial,screenshotDigital),'facial and fingerprint frames must visually differ').not.toBe(0);
 expect(Buffer.compare(screenshotDigital,screenshotMaterial),'fingerprint and materials frames must visually differ').not.toBe(0);
 const reversed=await sample('#inicio');
 expect(Math.abs(reversed.camera[2]-before.camera[2]),'reversibility: return to hero camera').toBeLessThan(.05);
 await page.screenshot({path:'test-results/cinematic-reversed.png'});
});

test('VISUAL GATE: safe-zone text never intersects rendered product viewport across desktop and mobile',async({page})=>{
 test.setTimeout(300000);
 const viewports=[{width:1440,height:900},{width:1322,height:695},{width:768,height:1024},{width:390,height:844}];
 const chapters=['#inicio','#tecnologia','#digital','#materiais'];
 for(const viewport of viewports){
  await page.setViewportSize(viewport);
  await page.goto(BASE_URL);
  await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl')?.dataset.render),{timeout:20000}).toBe('ready');
  for(let i=0;i<chapters.length;i++){
   await page.evaluate(id=>{
     const el=document.querySelector(id);
     window.scrollTo({top:el.offsetTop+Math.min(320,el.offsetHeight*.20),behavior:'instant'});
   },chapters[i]);
   await expect.poll(()=>page.evaluate(()=>window.__auraDebug().chapter)).toBe(i);
   await page.waitForTimeout(680);
   const geometry=await page.evaluate(()=>{
     const scene=document.querySelector('#productScene'),copy=document.querySelectorAll('.chapter-copy')[window.__auraDebug().chapter];
     const a=scene.getBoundingClientRect(),b=copy.getBoundingClientRect(),opacity=+getComputedStyle(scene).opacity;
     const intersection=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
     const text=[...copy.querySelectorAll('h1,h2,p,button,a')].filter(el=>{const r=el.getBoundingClientRect();return r.height>0});
     const clipped=text.filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth+1});
     return {scene:[a.left,a.top,a.right,a.bottom],copy:[b.left,b.top,b.right,b.bottom],intersection,opacity,clipped:clipped.map(x=>x.tagName),webgl:window.AURA_3D_INFO()?.webgl};
   });
   console.log('AURA_VISUAL_SAFE_ZONE',JSON.stringify({viewport,chapter:chapters[i],geometry}));
   expect(geometry.clipped,'text horizontally clipped by viewport').toEqual([]);
   expect(geometry.webgl,'WebGL remains active during chapter changes').toBe(true);
   if(viewport.width>900&&geometry.opacity>.05)expect(geometry.intersection,'desktop 3D stage must not overlap copy').toBeLessThan(1);
   if(viewport.width<=900){
     const coverage=await page.evaluate(()=>{
       const copy=document.querySelectorAll('.chapter-copy')[window.__auraDebug().chapter];
       const scene=document.querySelector('#productScene');
       return {stable:getComputedStyle(scene).transitionDuration==='0s',opaque:scene.style.opacity===''&&scene.style.height===''&&scene.style.top==='',textLayer:parseInt(getComputedStyle(copy).zIndex,10)>parseInt(getComputedStyle(scene).zIndex,10)};
     });
     expect(coverage.stable,'mobile scene must not transition size or visibility').toBe(true);
     expect(coverage.opaque,'mobile product stage must not be hidden/reflowed by scroll').toBe(true);
     expect(coverage.textLayer,'text remains visually above the mobile product stage').toBe(true);
   }
   await page.screenshot({path:`test-results/visual-${viewport.width}x${viewport.height}-chapter-${i+1}.png`,animations:'disabled'});
   if(viewport.width<=768){
    await page.evaluate(id=>window.scrollTo({top:document.querySelector(id).offsetTop,behavior:'instant'}),chapters[i]);
    await page.waitForTimeout(550);
    const entry=await page.evaluate(()=>{
     const el=document.querySelector('#productScene'),r=el.getBoundingClientRect();
     return {height:r.height,opacity:+getComputedStyle(el).opacity};
    });
    console.log('AURA_MOBILE_ENTRY',JSON.stringify({viewport,chapter:chapters[i],entry}));
    expect(entry.height,'product should receive useful mobile height at chapter entry').toBeGreaterThan(150);
    expect(entry.opacity,'product should be visible when entering mobile chapter').toBeGreaterThan(.5);
    await page.screenshot({path:`test-results/entry-${viewport.width}x${viewport.height}-chapter-${i+1}.png`,animations:'disabled'});
   }
  }
 }
});

test('ANDROID REGRESSION: 3D surface size and visibility remain stable throughout mobile scrolling',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await page.goto(BASE_URL);
 await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl')?.dataset.render),{timeout:20000}).toBe('ready');
 const snapshots=[];
 for(const y of [0,120,240,400,620,900,1210,1600,1900,2300,2600,3000,3700,4200,3700,3000,1900,600,0]){
   await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);
   await page.waitForTimeout(110);
   const state=await page.evaluate(()=>{
     const el=document.querySelector('#productScene'),r=el.getBoundingClientRect(),info=window.AURA_3D_INFO();
     return {w:Math.round(r.width),h:Math.round(r.height),opacity:getComputedStyle(el).opacity,display:getComputedStyle(el).display,render:document.querySelector('#webgl').dataset.render,buffer:info.surface,frame:info.renderer.frame};
   });
   snapshots.push(state);
 }
 console.log('AURA_MOBILE_SCROLL_STABILITY',JSON.stringify(snapshots));
 expect(new Set(snapshots.map(x=>x.w+':'+x.h)).size,'mobile CSS scene size cannot change per scroll').toBe(1);
 expect(new Set(snapshots.map(x=>x.buffer.width+':'+x.buffer.height)).size,'GPU render surface must not be reallocated during scroll').toBe(1);
 expect(snapshots.every(x=>x.opacity==='1'&&x.render==='ready'&&x.display!=='none'),'scene must never flash off').toBe(true);
 expect(snapshots.at(-1).frame,'3D must keep rendering').toBeGreaterThan(snapshots[0].frame);
});

test('MOBILE TOP TIER: no obsolete poster and full lock projected within stable stage across transitions',async({page})=>{
 test.setTimeout(180000);
 const dimensions=[{width:390,height:844},{width:360,height:780},{width:768,height:1024}];
 for(const viewport of dimensions){
  await page.setViewportSize(viewport);
  await page.goto(BASE_URL);
  await expect(page.locator('.poster')).toHaveCount(0);
  await expect(page.locator('#sceneLoading')).toContainText('AURA');
  await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl').dataset.render),{timeout:20000}).toBe('ready');
  await expect(page.locator('#sceneLoading')).toHaveCSS('opacity','0');
  const samples=await page.evaluate(()=> {
    const c=[...document.querySelectorAll('[data-chapter]')],max=document.documentElement.scrollHeight-innerHeight;
    const values=new Set([0,max]);
    for(let i=0;i<c.length;i++){
      const start=c[i].offsetTop,next=c[i+1]?.offsetTop??max;
      for(const t of [0,.25,.5,.75,1])values.add(Math.min(max,Math.max(0,Math.round(start+(next-start)*t))));
    }
    return [...values].sort((a,b)=>a-b);
  });
  let firstFrame=0;
  for(let i=0;i<samples.length;i++){
   await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),samples[i]);
   await page.waitForTimeout(140);
   const report=await page.evaluate(()=>{
      const info=window.AURA_3D_INFO();return {bounds:info.productBounds,buffer:info.surface,frame:info.renderer.frame,render:document.querySelector('#webgl').dataset.render,loadingOpacity:getComputedStyle(document.querySelector('#sceneLoading')).opacity};
   });
   console.log('MOBILE_FRAME_BOUND',JSON.stringify({viewport,position:samples[i],report}));
   expect(report.render).toBe('ready');
   const b=report.bounds;
   for(const [name,value] of Object.entries(b))expect(Number.isFinite(value),name+' should be finite').toBe(true);
   expect(b.left,'lock left edge clipped').toBeGreaterThan(.015);
   expect(b.right,'lock right edge clipped').toBeLessThan(.985);
   expect(b.top,'lock top edge clipped').toBeGreaterThan(.015);
   expect(b.bottom,'lock bottom edge clipped').toBeLessThan(.985);
   if(i===0)firstFrame=report.frame;
   if(i===samples.length-1)expect(report.frame).toBeGreaterThan(firstFrame);
  }
  await page.evaluate(()=>window.scrollTo({top:document.querySelector('#digital').offsetTop,behavior:'instant'}));
  await page.waitForTimeout(280);
  await page.screenshot({path:`test-results/mobile-full-lock-${viewport.width}x${viewport.height}.png`,animations:'disabled'});
 }
});

test('P0 PREMIUM MOBILE FULL-SCREEN: hero at first fold, significant visible product, readable editorial overlay throughout chapters',async({page})=>{
 test.setTimeout(240000);
 // Negative-control: this gate MUST flag a synthetic clipped / missing product.
 const acceptable=b=>b.left>=.02&&b.right<=.98&&b.top>=.02&&b.bottom<=.98&&b.bottom-b.top>=.30;
 expect(acceptable({left:.2,right:.8,top:-.01,bottom:.8}),'negative-control: clipped product').toBe(false);
 expect(acceptable({left:.3,right:.7,top:.3,bottom:.4}),'negative-control: tiny hero').toBe(false);
 const sizes=[{width:390,height:844},{width:360,height:800},{width:412,height:915},{width:768,height:1024}];
 const chapters=['#inicio','#tecnologia','#digital','#materiais'];
 for(const size of sizes){
  await page.setViewportSize(size);
  await page.goto(BASE_URL);
  await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl')?.dataset.render),{timeout:25000}).toBe('ready');
  for(let i=0;i<chapters.length;i++){
   await page.evaluate(id=>scrollTo({top:document.querySelector(id).offsetTop,behavior:'instant'}),chapters[i]);
   await page.waitForTimeout(300);
   const data=await page.evaluate(id=>{
     const stage=document.querySelector('#productScene').getBoundingClientRect();
     const copy=document.querySelector(id+' .chapter-copy').getBoundingClientRect();
     const model=window.AURA_3D_INFO().productBounds;
     const projected={left:model.left*innerWidth,right:model.right*innerWidth,top:model.top*innerHeight,bottom:model.bottom*innerHeight};
     const canvas=document.querySelector('#webgl');
     const textEls=[...document.querySelector(id+' .chapter-copy').querySelectorAll('h1,h2,.summary,.sensor-panel,.cta')];
     const visibleText=textEls.filter(e=>{const r=e.getBoundingClientRect();return r.height>0&&r.top<innerHeight}).map(e=>({tag:e.tagName,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom}));
     return {size:{w:innerWidth,h:innerHeight},stage:{top:stage.top,left:stage.left,w:stage.width,h:stage.height},copy:{top:copy.top,bottom:copy.bottom},model,projected,visibleText,frame:window.AURA_3D_INFO().renderer.frame,webgl:canvas.dataset.render};
   },chapters[i]);
   console.log('PREMIUM_FIRST_FOLD',JSON.stringify({size,chapter:chapters[i],data}));
   expect(data.stage.w/size.width,'full viewport width').toBeGreaterThan(.98);
   expect(data.stage.h/size.height,'full viewport height').toBeGreaterThan(.98);
   expect(acceptable(data.model),'object entirely in frame and at least 30% screen height').toBe(true);
   const lastTextBottom=Math.max(0,...data.visibleText.map(x=>x.bottom));
   expect(data.projected.top,'product cannot cover copy content in first fold').toBeGreaterThan(lastTextBottom+8);
   expect(data.visibleText.length,'chapter title/description visible').toBeGreaterThanOrEqual(2);
   if(i===0)expect(data.projected.bottom-data.projected.top,'hero product visually substantive').toBeGreaterThan(size.height*.32);
   await page.screenshot({path:`test-results/premium-firstfold-${size.width}x${size.height}-c${i+1}.png`,animations:'disabled'});
  }
 }
});

test('P0 NEGATIVE CONTROL: rendered 3D MUST actually be visible in screenshots, not just report ready',async({page})=>{
 test.setTimeout(140000);
 const countChanged=(first,second)=>{
   const a=PNG.sync.read(first),b=PNG.sync.read(second);
   expect(a.width).toBe(b.width);expect(a.height).toBe(b.height);
   let changed=0;
   for(let y=Math.floor(a.height*.39);y<a.height-60;y++){
     for(let x=12;x<a.width-12;x++){
       const i=(y*a.width+x)*4;
       const delta=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2]);
       if(delta>45)changed++;
     }
   }
   return changed;
 };
 const viewports=[{width:390,height:844},{width:360,height:800}];
 for(const viewport of viewports){
   await page.setViewportSize(viewport);
   await page.goto(BASE_URL);
   await expect.poll(()=>page.evaluate(()=>document.querySelector('#webgl')?.dataset.render),{timeout:25000}).toBe('ready');
   for(const section of ['#inicio','#tecnologia','#digital','#materiais']){
     await page.evaluate(id=>scrollTo({top:document.querySelector(id).offsetTop,behavior:'instant'}),section);
     await page.waitForTimeout(240);
     const visible=await page.screenshot({animations:'disabled'});
     await page.addStyleTag({content:'#webgl{visibility:hidden!important}'});
     const removed=await page.screenshot({animations:'disabled'});
     expect(countChanged(removed,removed),'negative control of identical image must detect zero 3D pixels').toBe(0);
     const real=countChanged(visible,removed);
     console.log('QA_VISIBLE_3D_PIXELS',JSON.stringify({viewport,section,changedPixels:real}));
     expect(real,'visible mobile hero model must materially alter final composite pixels').toBeGreaterThan(800);
     await page.evaluate(()=>{document.querySelectorAll('style').forEach(s=>{if(s.textContent.includes('#webgl{visibility:hidden!important}'))s.remove()})});
   }
 }
});
