// AURA / LOCK ONE — original procedural industrial-design study.
// No commercial lock geometry, photographic scans, biometric capture or licensed assets.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const state = window.AURA_STATE;
const canvas = document.getElementById('webgl');
const sceneViewport = document.getElementById('productScene');
const sceneDimensions=()=>({width:Math.max(1,sceneViewport.clientWidth),height:Math.max(1,sceneViewport.clientHeight)});
const reducedDevice = matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const interval=(p,a,b)=>smooth(clamp((p-a)/(b-a)));
const scene=new THREE.Scene();
let renderer,camera,lock,faceRing,fingerprintRing,faceBeacon,fingerBeacon,rAF=0,pmrem;
const owned=[]; // resources instantiated by the scene, disposed on lifecycle teardown
function own(value){owned.push(value);return value}
function roundBox(w,h,d,r,material,x=0,y=0,z=0,parent=lock,segments=4){
  const g=own(new RoundedBoxGeometry(w,h,d,segments,Math.min(r,w*.49,h*.49,d*.49)));
  const mesh=new THREE.Mesh(g,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function plane(w,h,material,x,y,z,parent=lock){const m=new THREE.Mesh(own(new THREE.PlaneGeometry(w,h)),material);m.position.set(x,y,z);parent.add(m);return m}
function cylinder(radius,depth,material,x,y,z,parent=lock,n=64){
  const m=new THREE.Mesh(own(new THREE.CylinderGeometry(radius,radius,depth,n)),material);
  m.rotation.x=Math.PI/2;m.position.set(x,y,z);parent.add(m);return m;
}
function ring(radius,tube,material,x,y,z,parent=lock){
  const m=new THREE.Mesh(own(new THREE.TorusGeometry(radius,tube,9,92)),material);
  m.position.set(x,y,z);parent.add(m);return m;
}
function surfaceMap(){
  // Deterministically generated microbrushing, not a downloaded photo/texture.
  const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');
  const img=ctx.createImageData(c.width,c.height);
  let seed=20261213;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  for(let y=0;y<c.height;y++){
    const stripe=(Math.sin(y*.27)+Math.sin(y*1.81))*.045;
    for(let x=0;x<c.width;x++){
      const p=(y*c.width+x)*4,n=Math.max(0,Math.min(255,153+stripe*255+(random()-.5)*28));
      img.data[p]=img.data[p+1]=img.data[p+2]=n;img.data[p+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  const tex=own(new THREE.CanvasTexture(c));tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,2);tex.anisotropy=4;return tex;
}
function labelTexture(){
  const c=document.createElement('canvas');c.width=768;c.height=192;const p=c.getContext('2d');
  p.clearRect(0,0,768,192);p.textAlign='center';
  p.fillStyle='#c9d3cf';p.font='600 63px Arial, sans-serif';p.letterSpacing='18px';p.fillText('AURA',384,82);
  p.fillStyle='#899c94';p.font='22px Arial, sans-serif';p.letterSpacing='10px';p.fillText('LOCK  /  ONE',384,132);
  return own(new THREE.CanvasTexture(c));
}
const metallicBrush=surfaceMap();
const materials={
  chassis:own(new THREE.MeshPhysicalMaterial({color:0x252c2d,metalness:.92,roughness:.26,roughnessMap:metallicBrush,clearcoat:.45,clearcoatRoughness:.24})),
  satin:own(new THREE.MeshPhysicalMaterial({color:0x75807b,metalness:1,roughness:.24,roughnessMap:metallicBrush,clearcoat:.32})),
  titanium:own(new THREE.MeshPhysicalMaterial({color:0x505b58,metalness:.97,roughness:.25,clearcoat:.42})),
  dark:own(new THREE.MeshPhysicalMaterial({color:0x080d0e,metalness:.62,roughness:.27})),
  bezel:own(new THREE.MeshPhysicalMaterial({color:0x0a1113,metalness:.55,roughness:.12,clearcoat:1,clearcoatRoughness:.08})),
  glass:own(new THREE.MeshPhysicalMaterial({color:0x0c1719,metalness:.18,roughness:.08,clearcoat:1,clearcoatRoughness:.035,envMapIntensity:1.6})),
  lens:own(new THREE.MeshPhysicalMaterial({color:0x071619,metalness:.1,roughness:.035,clearcoat:1,clearcoatRoughness:.03})),
  rubber:own(new THREE.MeshStandardMaterial({color:0x080a0b,roughness:.82,metalness:.06})),
  darkLine:own(new THREE.MeshBasicMaterial({color:0x070b0b})),
  screw:own(new THREE.MeshStandardMaterial({color:0x8b9993,metalness:1,roughness:.22})),
  light:own(new THREE.MeshBasicMaterial({color:0xa8dfc2,transparent:true,opacity:.48,depthWrite:false})),
  ir:own(new THREE.MeshBasicMaterial({color:0x334b45})),
  text:own(new THREE.MeshBasicMaterial({map:labelTexture(),transparent:true,opacity:.76,depthWrite:false}))
};
const faceIndicator=own(materials.light.clone());
const fingerIndicator=own(materials.light.clone());
// Cinematic story positions are tied to real chapter DOM geometry, not generic 0..1 page percent.
// Focus shifts must be conspicuous: full product -> facial macro -> reader macro -> edge/material macro -> hero return.
const chapters=[...document.querySelectorAll('[data-chapter]')];
const shots=[
  {x:1.0,y:.35,z:7.6,tx:0,ty:0,tz:0,rx:.04,ry:-.36,rz:-.06},
  {x:.52,y:1.35,z:3.55,tx:0,ty:1.05,tz:0,rx:-.08,ry:.12,rz:0},
  {x:1.9,y:-.64,z:3.75,tx:.78,ty:-.47,tz:0,rx:.08,ry:-.23,rz:-.045},
  {x:2.8,y:.05,z:4.6,tx:0,ty:-.16,tz:0,rx:.04,ry:-1.04,rz:.05},
  {x:.75,y:.15,z:7.65,tx:0,ty:0,tz:0,rx:.02,ry:-.28,rz:0}
];
function storyStops(){
  // Real offsets are re-evaluated after font loading and resize.
  const b=chapters.map(el=>el.offsetTop);
  const height=chapters[3]?.offsetHeight||innerHeight;
  return [0,b[1]+innerHeight*.12,b[2]+innerHeight*.12,b[3]+innerHeight*.12,b[3]+height*.75];
}
function poseAt(scrollY){
  const stops=storyStops();
  let i=stops.length-2;
  for(let n=0;n<stops.length-1;n++)if(scrollY<=stops[n+1]){i=n;break}
  const t=interval(scrollY,stops[i],stops[i+1]),a=shots[i],b=shots[i+1],out={};
  for(const k of Object.keys(a))out[k]=lerp(a[k],b[k],t);
  return {...out,shot:i,localT:t};
}

try{
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:devicePixelRatio<1.5,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<=900?1.15:1.65));
  renderer.setSize(sceneDimensions().width,sceneDimensions().height);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.3;
  pmrem=own(new THREE.PMREMGenerator(renderer));
  const environment=own(new RoomEnvironment());
  const envTarget=own(pmrem.fromScene(environment,.035));
  scene.environment=envTarget.texture;
  camera=new THREE.PerspectiveCamera(34,sceneDimensions().width/sceneDimensions().height,.1,100);
  scene.add(new THREE.AmbientLight(0x9aa69f,1.15));
  const key=new THREE.DirectionalLight(0xf8f6ed,4.4);key.position.set(-3.5,6.5,6.5);scene.add(key);
  const strip=new THREE.DirectionalLight(0xc5ded7,3.25);strip.position.set(5,2,1.8);scene.add(strip);
  const rim=new THREE.DirectionalLight(0x769d96,4);rim.position.set(-4,-2,-4);scene.add(rim);
  lock=new THREE.Group();scene.add(lock);

  // Main industrial assembly: rear casting, gasket, milled midframe and glass face.
  roundBox(1.28,3.95,.43,.12,materials.dark,0,0,-.13);
  roundBox(1.31,4.0,.11,.047,materials.titanium,0,0,.05);
  roundBox(1.24,3.92,.23,.095,materials.chassis,0,0,.145);
  roundBox(1.09,3.73,.04,.018,materials.darkLine,0,0,.281);
  roundBox(1.045,3.68,.062,.026,materials.glass,0,0,.319);
  // Faceted thin metallic spine and edge details.
  roundBox(.027,3.59,.05,.008,materials.satin,-.548,0,.305);
  roundBox(.027,3.59,.05,.008,materials.satin,.548,0,.305);
  roundBox(.92,.021,.035,.008,materials.satin,0,1.855,.343);
  roundBox(.92,.02,.035,.008,materials.satin,0,-1.852,.343);
  // Rear edge notches and three refined micro-fasteners on the side.
  for(let i=0;i<3;i++){
    const y=1.35-i*1.38;
    const screw=cylinder(.025,.012,materials.screw,-.64,y,.105);
    screw.rotation.y=Math.PI/2;
    roundBox(.009,.032,.012,.003,materials.darkLine,-.645,y,.13);
  }
  // Sensor island: glass optic cover, concentric rings, camera glass, aperture.
  roundBox(.90,1.04,.055,.065,materials.dark,0,1.08,.375);
  roundBox(.82,.93,.032,.055,materials.bezel,0,1.08,.42);
  cylinder(.314,.024,materials.titanium,0,1.18,.445);
  cylinder(.287,.025,materials.dark,0,1.18,.461);
  cylinder(.252,.019,materials.lens,0,1.18,.48);
  ring(.257,.007,materials.satin,0,1.18,.497);
  faceRing=ring(.262,.011,faceIndicator,0,1.18,.508);
  cylinder(.066,.013,materials.satin,0,1.18,.502);
  cylinder(.052,.014,materials.lens,0,1.18,.517);
  cylinder(.019,.004,materials.darkLine,0,1.18,.527);
  // Dual IR apertures and tiny status diode. These are illustrative sensors.
  for(const x of [-.17,.17]){cylinder(.039,.008,materials.rubber,x,.77,.459);cylinder(.02,.009,materials.ir,x,.77,.465)}
  cylinder(.012,.008,materials.light,0,.72,.469);
  // Branding etched on the lower glass, rendered with an original canvas texture.
  plane(.63,.157,materials.text,0,.13,.359);
  // Precision handle assembly: circular bearing, 2-stage hub, grip plus tip cap.
  const handle=new THREE.Group();handle.position.set(0,-.48,.412);lock.add(handle);
  cylinder(.345,.075,materials.rubber,0,0,.055,handle);
  cylinder(.316,.083,materials.titanium,0,0,.118,handle);
  cylinder(.255,.108,materials.chassis,0,0,.182,handle);
  cylinder(.191,.117,materials.satin,0,0,.238,handle);
  ring(.264,.009,materials.satin,0,0,.229,handle);
  // Three nested sculptural radiused elements make the lever read as milled metal.
  const lever=roundBox(1.63,.245,.275,.092,materials.satin,.91,-.015,.255,handle,5);
  lever.rotation.z=-.043;
  const frontInset=roundBox(1.50,.088,.023,.025,materials.chassis,.94,.068,.405,handle);
  frontInset.rotation.z=-.043;
  roundBox(.10,.222,.286,.03,materials.titanium,1.725,-.053,.255,handle);
  // Digital reader inset into lever, with glass and fine concentric etched ridges.
  const fingerprint=new THREE.Group();fingerprint.position.set(1.36,.042,.425);handle.add(fingerprint);
  roundBox(.31,.17,.026,.045,materials.dark,0,0,0,fingerprint,5);
  roundBox(.264,.133,.006,.038,materials.glass,0,0,.019,fingerprint,4);
  fingerprintRing=ring(.055,.005,fingerIndicator,0,0,.031,fingerprint);
  fingerprintRing.scale.set(1.55,.85,1);
  for(let i=0;i<3;i++){const t=ring(.027+i*.013,.0028,materials.satin,0,0,.036+i*.001,fingerprint);t.scale.set(1.45,.77,1)}
  // Lower tactile emergency keyway with milled ring and engraved mark.
  cylinder(.162,.014,materials.titanium,0,-1.39,.370);
  cylinder(.136,.018,materials.dark,0,-1.39,.384);
  roundBox(.035,.13,.014,.009,materials.satin,0,-1.39,.401);
  roundBox(.092,.026,.014,.007,materials.satin,0,-1.44,.403);
  // Vertical optical detail at the bottom; avoids an unmotivated full-screen glow.
  for(let i=0;i<4;i++)roundBox(.085,.009,.01,.003,materials.titanium,(i-1.5)*.11,-1.73,.364);
  faceBeacon=new THREE.PointLight(0x9cdebb,0,1.8);faceBeacon.position.set(0,1.18,.65);lock.add(faceBeacon);
  fingerBeacon=new THREE.PointLight(0xb0ffd0,0,1.0);fingerBeacon.position.set(1.36,-.44,.84);lock.add(fingerBeacon);
  const floorShadow=own(new THREE.MeshBasicMaterial({color:0x73938a,transparent:true,opacity:.03}));
  // Lightweight deterministic ambient specks (decorative, not a particle simulator).
  const d=new Float32Array(90*3);
  for(let i=0;i<90;i++){d[3*i]=Math.sin(i*12.75)*6;d[3*i+1]=Math.cos(i*23.31)*4.5;d[3*i+2]=-3+Math.sin(i*3.12)*1.7}
  const dust=own(new THREE.BufferGeometry());dust.setAttribute('position',new THREE.BufferAttribute(d,3));
  const points=new THREE.Points(dust,own(new THREE.PointsMaterial({color:0x91a99a,size:.014,opacity:.23,transparent:true})));scene.add(points);
  let renderCount=0,lastPose=null,lastMobileFrame=0;
  function frame(ms){
    rAF=requestAnimationFrame(frame);
    if(document.hidden)return;
    if(innerWidth<=900&&ms-lastMobileFrame<30)return;
    if(innerWidth<=900)lastMobileFrame=ms;
    const y=Math.max(0,window.scrollY),p=state.progress,pos=poseAt(y),mobile=innerWidth<900;
    // Desktop: close-up, product-detail cinematography. Mobile: full-object stage.
    // Never use a desktop macro camera within a ~300px-high mobile canvas;
    // otherwise the lock is physically clipped by the WebGL viewport at transitions.
    if(mobile){
      // Original lock fills a large but safe share of the FULL viewport.
      // Camera aim is above the object, positioning it in the lower two-thirds
      // beneath the semantic copy while preserving 3D in every scroll phase.
      const mobileAngle=lerp(-.45,.70,interval(y,storyStops()[0],storyStops()[3]));
      const mobileDolly=16.4+.35*Math.sin(Math.PI*interval(y,storyStops()[0],storyStops()[3]));
      const mobilePan=state.reduced?0:state.pointer.x*.012;
      camera.position.set(.45,1.70,mobileDolly);
      camera.lookAt(0,1.70,0);
      lock.rotation.set(.045,mobileAngle+mobilePan,-.025);
    }else{
      camera.position.set(pos.x,pos.y,pos.z);
      camera.lookAt(pos.tx,pos.ty,pos.tz);
      lock.rotation.set(pos.rx,pos.ry+(state.reduced?0:state.pointer.x*.022),pos.rz);
    }
    lock.position.y=state.reduced?0:Math.sin(ms*.00062)*.02;
    const pulse=state.reduced?1:(.72+.28*Math.sin(ms*.004));
    faceRing.material.opacity=state.simulation==='face'?.9*pulse:.33;
    fingerprintRing.material.opacity=state.simulation==='finger'?.92*pulse:.33;
    faceBeacon.intensity=state.simulation==='face'?1.2*pulse:0;
    fingerBeacon.intensity=state.simulation==='finger'?2.1*pulse:0;
    key.intensity=4.15+interval(y,storyStops()[0],storyStops()[2])*1.15;
    strip.position.x=lerp(4,-4,interval(y,storyStops()[1],storyStops()[3]));
    points.rotation.y=state.reduced?0:ms*.000004;
    lastPose={scrollY:y,shot:pos.shot,localT:pos.localT,camera:camera.position.toArray(),target:[pos.tx,pos.ty,pos.tz],rotation:lock.rotation.toArray().slice(0,3)};
    renderer.render(scene,camera);
    if(renderCount++===1){state.glReady=true;document.body.classList.remove('webgl-unavailable');document.body.classList.add('webgl-ready');canvas.dataset.render='ready'}
  }
  let lastSurfaceSize='';
  function resize(){
    const {width,height}=sceneDimensions();
    const ratio=Math.min(devicePixelRatio,innerWidth<=900?1.15:1.65);
    const signature=[Math.round(width),Math.round(height),ratio].join(':');
    if(signature===lastSurfaceSize)return;
    lastSurfaceSize=signature;
    camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);renderer.setSize(width,height);
  }
  addEventListener('resize',resize);new ResizeObserver(()=>{if(sceneViewport.clientWidth>0&&sceneViewport.clientHeight>0)resize()}).observe(sceneViewport);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(rAF);state.glReady=false;canvas.dataset.render='context-lost';document.body.classList.remove('webgl-ready');document.body.classList.add('webgl-unavailable')});
  canvas.addEventListener('webglcontextrestored',()=>{state.glReady=false;renderCount=0;rAF=requestAnimationFrame(frame)});
  function projectedLockBounds(){
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(lock),mn=bounds.min,mx=bounds.max;
    const values=[];
    for(const x of [mn.x,mx.x])for(const y of [mn.y,mx.y])for(const z of [mn.z,mx.z]){
      const v=new THREE.Vector3(x,y,z).project(camera);values.push(v);
    }
    const x1=Math.min(...values.map(v=>v.x)),x2=Math.max(...values.map(v=>v.x));
    const y1=Math.min(...values.map(v=>v.y)),y2=Math.max(...values.map(v=>v.y));
    return {left:(x1+1)/2,right:(x2+1)/2,top:(1-y2)/2,bottom:(1-y1)/2};
  }
  window.AURA_3D_INFO=()=>({meshCount:lock.children.length,renderer:renderer.info.render,webgl:state.glReady,motion:lastPose,storyStops:storyStops(),surface:{width:renderer.domElement.width,height:renderer.domElement.height},productBounds:projectedLockBounds()});
  rAF=requestAnimationFrame(frame);
}catch(error){
  state.glReady=false;canvas.dataset.render='fallback';document.body.classList.remove('webgl-ready');document.body.classList.add('webgl-unavailable');
  console.warn('AURA 3D renderer unavailable. Static visual fallback preserved.',error);
}
