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
 function loadConcert(name,item){
   return new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src='./assets/'+name+'.local.js'+(item.version?'?v='+encodeURIComponent(item.version):'');
     script.onload=resolve;script.onerror=()=>reject(new Error('Missing concert data for '+name));
     document.head.appendChild(script);
   });
 }
 await Promise.all([loadConcert('mayoiuta',track),second&&loadConcert('tanebi',second)
   .catch(error=>console.warn('Optional concert unavailable',error))]);
 const duration=window.liveDuration;
 // Per-tab preference, independent of the room host and temporary camera overrides.
 let time=0,position=null,practiceBeat=null,active=false,hasTrack=false,requested=true,performing=false,activeCamera=null;
 const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
 const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
 const offset=V(0,floor,-2.65),correctContacts=createMayoContacts(T);
 root.name='迷星叫';
 // Decode independent textures concurrently. Keep rig order stable for the pose sampler.
 const people=await Promise.all(members.map(id=>bandFactory.person(id)));
 for(const [index,id] of members.entries()){
  const c=cast[id]=people[index];
  c.mark=V(...liveMarks[id]);
  c.inv=new T.Matrix4();c.prop=gameProp(id);c.group.add(c.prop);
  if(id==='Taki'){
   c.sticks=['Stick_R','Stick_L'].map(gameProp);
   c.group.add(...c.sticks);
  }
  c.feet=V();c.ground=0;root.add(c.group);
 }
 await readyGameProps();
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
 const lightStage=await buildMayoStage(T,root,offset,liveMarks,window.mayoSet);
 delete window.mayoSet;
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
