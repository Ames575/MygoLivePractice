// The set and musicians live across song changes. Only the choreography,
// directed camera and lighting cues belong to a specific recording.
// Only installations without a concert in their manifest use the original scene.
(async()=>{
'use strict';
// Avoid covering play, settings or room controls when the toolbar wraps.
const bar=document.getElementById('bar');
const positionSheets=()=>{
  const bottom=Math.ceil(bar.getBoundingClientRect().bottom);
  if(bottom>0)document.body.style.setProperty('--controls-bottom',bottom+'px');
};
new ResizeObserver(positionSheets).observe(bar);
window.addEventListener('resize',positionSheets);
positionSheets();
try{
 if(!Array.isArray(window.BGM_LIST))throw new Error('Missing music manifest');
 const track=window.BGM_LIST.find(t=>t.performance==='mayoiuta');
 if(!track){window.__useOriginalStage=true;return}
 const T=THREE,V=(...args)=>new T.Vector3(...args),$=id=>document.getElementById(id);
 const music=window.practiceMusic,modes=$('modes'),normal=$('normalMode'),live=$('liveMode');
 const second=window.BGM_LIST.find(t=>t.performance==='tanebi');
 function loadConcert(name,item,src){
   return new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src=src||'./assets/'+name+'.local.js'+(item.version?'?v='+encodeURIComponent(item.version):'');
     script.onload=resolve;script.onerror=()=>reject(new Error('Missing concert data for '+name));
     document.head.appendChild(script);
   });
 }
 // WebGL cannot flip a bitmap at upload time. Decode it in the same
 // orientation and with the same unmodified alpha as the original WebP.
 async function decodeTexture(url){
   const response=await fetch(url);
   if(!response.ok)throw new Error('Missing stage texture');
   const bitmap=await createImageBitmap(await response.blob(),{
     imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none',
   });
   const texture=new T.Texture(bitmap);
   texture.flipY=false;
   texture.needsUpdate=true;
   return texture;
 }
 // iPad may request the desktop site and report a Macintosh user agent.
 const mobileDevice=navigator.userAgentData?.mobile ||
   /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
   (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints>0);
 function stageTextures(urls){
   const fallback=new T.TextureLoader();
   // Keep decoded pixels reclaimable on memory-constrained devices.
   if(mobileDevice||!window.createImageBitmap||navigator.deviceMemory<=4||navigator.maxTouchPoints>1)return fallback;
   const decoding=new Map(urls.map(url=>[url,decodeTexture(url).catch(()=>null)]));
   return {load(url,ready,progress,failed){
     decoding.get(url).then(texture=>{
       if(texture)ready(texture);
       else fallback.load(url,ready,progress,failed);
     });
   }};
 }
 async function loadStage(){
   const stage=track.stage;
   const mobile=mobileDevice && stage?.mobile;
   const layout=mobile || stage;
   const streaming=typeof DecompressionStream==='function';
   if(!stage||(!streaming&&!mobile))return loadConcert('mayoiuta',track);
   const preload=document.createElement('link');
   preload.rel='preload';preload.as='script';preload.href=layout.script;
   document.head.appendChild(preload);
   const inflating=stage.motion.map(async url=>{
     const response=await fetch(url);
     if(!response.ok)throw new Error('Missing motion');
     // The mobile script can also inflate the original bytes with its bundled
     // decoder. Older browsers never have to load full-size images for this.
     if(mobile&&(!streaming||!response.body?.pipeThrough))return response.arrayBuffer();
     const bytes=response.body.pipeThrough(new DecompressionStream('deflate'));
     return new Uint8Array(await new Response(bytes).arrayBuffer());
   });
   const loader=stageTextures(layout.textures);
   try{
     window.mayoDecoded={loader,motion:await Promise.all(inflating)};
     await loadConcert('mayoiuta',track,layout.script);
   }catch(error){
     // A failed mobile request must not trigger a second, full-size decode.
     if(mobile)throw error;
     console.warn('Loading the self-contained stage instead',error);
     await loadConcert('mayoiuta',track);
   }finally{
     delete window.mayoDecoded;
   }
 }
 const optional=second&&loadConcert('tanebi',second)
   .catch(error=>console.warn('Optional concert unavailable',error));
 await loadStage();
 const duration=window.liveDuration;
 // Per-tab preference, independent of the room host and temporary camera overrides.
 let time=0,position=null,practiceBeat=null,active=false,hasTrack=false,requested=true,performing=false,activeCamera=null;
 const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
 const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
 const offset=V(0,floor,-2.65),correctContacts=createMayoContacts(T);
 root.name='迷星叫';
 // Prepare the set, instruments and musicians together. Attach the five
 // actors in their original order before the first complete frame.
 const props=members.map(id=>gameProp(id));
 const sticks=['Stick_R','Stick_L'].map(gameProp);
 const [people,lightStage]=await Promise.all([
   Promise.all(members.map(id=>bandFactory.person(id))),
   buildMayoStage(T,root,offset,liveMarks,window.mayoSet),
   readyGameProps(),optional,
 ]);
 delete window.mayoSet;
 for(const [index,id] of members.entries()){
  const c=cast[id]=people[index];
  c.mark=V(...liveMarks[id]);
  c.inv=new T.Matrix4();c.prop=props[index];c.group.add(c.prop);
  if(id==='Taki'){
   c.sticks=sticks;
   c.group.add(...sticks);
  }
  c.feet=V();c.ground=0;root.add(c.group);
 }
 const fans=window.createAudienceAvatars?.(T,cast);
 const views=createMayoViews(T,cast,window.practiceViews);
 requested=views.live;
 let canChoose=false;
 const sampleMotion=createMayoMotion(T,cast,correctContacts);
 function place(c,m,concert){
  const p=c.group.position;
  if(concert)p.copy(c.mark).add(offset);
  else{
   const origin=c.id==='Taki'?c.prop.position:c.feet;
   p.set(m.cx-origin.x,floor,m.cz-origin.z);
  }
  p.y+=c.ground;
 }
 const tanebi=second&&window.createTanebi?createTanebi(T,cast,root,offset):null;
 let usingTanebi=false;

 const viewSize=new T.Vector2();
 function controls(){
   modes.hidden=!hasTrack;
   normal.textContent='普通';
   normal.setAttribute('aria-pressed',String(!performing));
   live.setAttribute('aria-pressed',String(performing));
   views.sync(canChoose,performing);
   document.body.classList.toggle('concert',performing);
 }
 function setMode(on){
   requested=!!on;
   performing=hasTrack&&requested&&canChoose;
   views.reset(requested);
   controls();
 }
 // Custom line-ups retain their own avatars on the same stage.
 function sample(slots,photo,secondsPerBeat){
   const enabled=slots.length===5&&roles.every(role=>slots.some(slot=>slot.role===role));
   usingTanebi=enabled&&!window.__biliOn&&!!tanebi&&music.performance==='tanebi';
   const synced=usingTanebi||(enabled&&!window.__biliOn&&music.performance==='mayoiuta');
   const selectable=enabled&&!photo&&!window.__biliOn&&!window.__hideBand&&!window.mygoWotagei?.circleCameraOn?.();
   const show=synced&&requested&&selectable;
   if(enabled!==active||synced!==hasTrack||show!==performing||selectable!==canChoose){
     canChoose=selectable;
     active=enabled;
     hasTrack=synced;
     performing=show;
     controls();
   }
   position=window.__biliOn||music.idle?null:music.time;
   time=hasTrack&&position!==null?T.MathUtils.clamp(position,0,api.duration):0;
   practiceBeat=!hasTrack&&position!==null?position/secondsPerBeat:null;
   return api;
 }
 function draw(renderer,scene,normalCamera,slots,ring,audience,player,clock){
   if(!root.parent)scene.add(root);
   const directed=views.directed;
   // Tanebi is a continuous stage performance. Keep the same blocking when
   // the viewer leaves the director's camera, including during the coda.
   const live=usingTanebi&&position!==null&&!window.__hideBand;
   if(!live&&tanebi?.active){
     tanebi.reset();
     sampleMotion(clock,null,null);
   }
   if(active&&!window.__hideBand){
     if(live)tanebi.sample(time,normalCamera.aspect,performing);
     else sampleMotion(clock,position,practiceBeat);
     for(const m of slots){
       const c=cast[members[roles.indexOf(m.role)]];
       c.group.visible=m.g.visible;
       m.g.visible=false;
       if(!live)place(c,m,directed);
       else if(!performing)tanebi.practice(c,m);
     }
   }else{
     for(const c of Object.values(cast))c.group.visible=false;
   }
   const lightCues=live?tanebi.light(lightStage):lightStage(cast,time,directed,hasTrack?null:(practiceBeat??clock*.5));
   if(performing||views.member)ring.visible=false;
   if(directed&&live)activeCamera=tanebi.camera;
   else if(directed){
     cam.aspect=normalCamera.aspect;
     liveCamera(time,cam);cam.position.add(offset);cam.updateMatrixWorld();
     activeCamera=cam;
   }else activeCamera=views.member?views.eyes(normalCamera.aspect,hasTrack?position:null,live?tanebi.cuts:liveCuts):normalCamera;
   audience.userData.clearView(directed?activeCamera:null,player);
   fans?.draw(scene,activeCamera,audience,clock,lightCues);
   const {x:w,y:h}=renderer.getSize(viewSize);
   const dpr=Math.min(Math.max(devicePixelRatio,1.25),2,Math.sqrt(2640000/(w*h)));
   if(w&&h&&renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
   const fog=scene.fog.density;
   if(performing)scene.fog.density=.011;
   try{
     views.hideHead();
     renderer.render(scene,activeCamera);
   }finally{
     views.restoreHead();
     scene.fog.density=fog;
   }
 }
 normal.onclick=()=>setMode(false);
 live.onclick=()=>setMode(true);
 const api=window.mayo={draw,sample,cast,setMode,tanebi,fans,views,
   get duration(){return usingTanebi?tanebi.duration:duration},
   get ownCamera(){return views.directed||views.member},get view(){return views.key},
   get active(){return active},get camera(){return activeCamera},
   get performing(){return performing},get time(){return time}};
}catch(error){
 console.error(error);
 window.__stageLoadFailed?.();
}
})();
