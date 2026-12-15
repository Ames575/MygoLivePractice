// The set and musicians live across song changes. Only the choreography,
// directed camera and lighting cues belong to a specific recording.
// Until the local data finishes loading the original scene stays interactive.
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
const track=window.BGM_LIST?.find(t=>t.performance==='mayoiuta');
if(!track)return;
const T=THREE,V=(...args)=>new T.Vector3(...args),$=id=>document.getElementById(id);
const music=window.practiceMusic,modes=$('modes'),normal=$('normalMode'),live=$('liveMode');
try{
 await new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src='./assets/mayoiuta.local.js'+(track.version?'?v='+encodeURIComponent(track.version):'');
   script.onload=resolve;script.onerror=()=>reject(new Error('Missing Mayoiuta performance data'));
   document.head.appendChild(script);
 });
 const duration=window.liveDuration;
 // Per-tab preference, independent of the room host and temporary camera overrides.
 let time=0,practiceBeat=null,active=false,hasTrack=false,requested=true,performing=false,activeCamera=null;
 const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
 const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
 const offset=V(0,floor,-2.65),correctContacts=createMayoContacts(T);
 root.name='迷星叫';
 for(const id of members){
  const c=cast[id]=await bandFactory.person(id);
  c.mark=V(...liveMarks[id]);
  c.inv=new T.Matrix4();c.prop=gameProp(id);c.group.add(c.prop);
  if(id==='Taki'){
   c.sticks=['Stick_R','Stick_L'].map(gameProp);
   c.group.add(...c.sticks);
  }
  c.feet=V();c.ground=0;root.add(c.group);
 }
 await readyGameProps();
 // In the source, body, gear and camera all move when a cut is staged.
 // Keep feet close to their practice marks, preserving hip sway and jumps.
 function pose(t){
  for(const c of Object.values(cast)){
   c.mesh.position.set(0,0,0);
   c.group.updateWorldMatrix(true,false);
   c.inv.copy(c.group.matrixWorld).invert();
  }
  applyLivePose(t,cast);
  for(const c of Object.values(cast)){
   const [left,right]=c.markers;
   c.feet.copy(left.v).lerp(right.v,.5).sub(c.mark);
  }
  correctContacts(cast,t);
 }
 pose(0);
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

 const viewSize=new T.Vector2();
 let previous=0;
 function controls(){
   modes.hidden=!hasTrack;
   normal.textContent=window.__I18N?.lang==='ja'?'通常':'普通';
   normal.setAttribute('aria-pressed',String(!performing));
   live.setAttribute('aria-pressed',String(performing));
   $('cam').hidden=performing;
   document.body.classList.toggle('concert',performing);
 }
 function setMode(on){
   requested=!!on;
   if(requested&&window.mygoWotagei?.circleCameraOn?.())window.mygoWotagei.toggleCircleCamera();
   performing=hasTrack&&requested;
   controls();
 }
 // Custom line-ups retain their own avatars on the same stage.
 function sample(slots,photo,secondsPerBeat){
   const enabled=slots.length===5&&roles.every(role=>slots.some(slot=>slot.role===role));
   const synced=enabled&&!window.__biliOn&&music.performance==='mayoiuta';
   const show=synced&&requested&&!photo&&!window.mygoWotagei?.circleCameraOn?.();
   if(enabled!==active||synced!==hasTrack||show!==performing){
     active=enabled;
     hasTrack=synced;
     performing=show;
     controls();
   }
   const position=window.__biliOn?0:music.time;
   time=hasTrack?T.MathUtils.clamp(position,0,duration):0;
   practiceBeat=!hasTrack&&position>0?position/secondsPerBeat:null;
   return api;
 }
 function draw(renderer,scene,normalCamera,slots,ring,audience,player,clock){
   if(!root.parent)scene.add(root);
   if(active&&!window.__hideBand){
     // Two lyric-free intervals with planted feet. Sample hands, instruments
     // and sticks together. Pausing or seeking a song also moves its beat.
     let poseTime=time;
     if(practiceBeat!==null)poseTime=(897-19*Math.cos(practiceBeat*Math.PI/2))/60;
     else if(!hasTrack)poseTime=(180-70*Math.cos(clock*1.15))/60;
     if(previous!==poseTime){pose(poseTime);previous=poseTime}
     for(const m of slots){
       const c=cast[members[roles.indexOf(m.role)]];
       c.group.visible=m.g.visible;
       m.g.visible=false;
       place(c,m,performing);
     }
   }else{
     for(const c of Object.values(cast))c.group.visible=false;
   }
   lightStage(cast,time,performing,hasTrack?null:(practiceBeat??clock*.5));
   if(performing){
     ring.visible=false;
     cam.aspect=normalCamera.aspect;
     liveCamera(time,cam);cam.position.add(offset);cam.updateMatrixWorld();
     activeCamera=cam;
   }else activeCamera=normalCamera;
   audience.userData.clearView(performing?cam:null,player);
   const {x:w,y:h}=renderer.getSize(viewSize);
   const dpr=Math.min(Math.max(devicePixelRatio,1.25),2,Math.sqrt(2640000/(w*h)));
   if(w&&h&&renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
   const fog=scene.fog.density;
   if(performing)scene.fog.density=.011;
   try{renderer.render(scene,activeCamera)}finally{scene.fog.density=fog}
 }
 normal.onclick=()=>setMode(false);
 live.onclick=()=>setMode(true);
 window.addEventListener('langchange',controls);
 const api=window.mayo={draw,sample,cast,setMode,duration,
   get active(){return active},get camera(){return activeCamera},
   get performing(){return performing},get time(){return time}};
}catch(error){
 console.error(error);
 window.__toast?.(window.__I18N?.lang==='ja'?'通常ステージに戻りました':'演出资源未载入，已使用原舞台');
}
})();
