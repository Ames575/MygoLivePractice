// A performance is a view of the simulator's existing music player.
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
 let time=0,active=false,requested=true,performing=false,activeCamera=null;
 const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
 const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
 const offset=V(0,floor,-2.65),heel={Tomori:-.026,Soyo:-.024,Anon:-.025,Raana:-.001,Taki:0};
 root.name='迷星叫';
 for(const id of members){
  const c=cast[id]=await bandFactory.person(id);
  c.mark=V(...liveMarks[id]);c.mark.y+=heel[id];
  c.inv=new T.Matrix4();c.prop=gameProp(id);c.group.add(c.prop);
  if(id==='Taki'){
   c.sticks=['Stick_R','Stick_L'].map(gameProp);
   c.group.add(...c.sticks);
  }
  c.feet=V();c.anchor=V();root.add(c.group);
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
 }
 pose(0);
 for(const c of Object.values(cast))c.anchor.copy(c.id==='Taki'?c.prop.position:c.feet);
 function place(c,m,concert,changed){
  const p=c.group.position;
  if(concert){p.copy(c.mark).add(offset);return}
  p.set(m.cx,floor+heel[c.id],m.cz);
  const origin=c.id==='Taki'?c.prop.position:c.feet;
  p.x-=origin.x;p.z-=origin.z;
  // The recording temporarily lifts two actors for close-ups. Keep the
  // drum shells planted when adjusting the seated player and her sticks.
  const f=time*60;
  if(c.id==='Soyo'&&f>=3389&&f<3418)p.y-=Math.max(0,c.feet.y-c.anchor.y);
  if(changed&&c.id==='Taki'&&f>=3016&&f<3043){
   const dx=T.MathUtils.clamp(c.feet.x-origin.x-.25,0,.22);
   const dy=T.MathUtils.clamp(c.feet.y-.116,0,.11);
   c.mesh.position.set(-dx,-dy,0);
   for(const stick of c.sticks)stick.position.add(c.mesh.position);
  }
 }
 const lightStage=await buildMayoStage(T,root,offset,liveMarks,window.mayoSet);
 delete window.mayoSet;

 const viewSize=new T.Vector2();
 let previous=-1,lastMode=null,initialDpr=1;
 function controls(){
   modes.hidden=!active;
   normal.textContent=window.__I18N?.lang==='ja'?'通常':'普通';
   normal.setAttribute('aria-pressed',String(!performing));
   live.setAttribute('aria-pressed',String(performing));
   $('cam').hidden=performing;
   document.body.classList.toggle('concert',performing);
 }
 function setMode(on){
   requested=!!on;
   if(requested&&window.mygoWotagei?.circleCameraOn?.())window.mygoWotagei.toggleCircleCamera();
   performing=active&&requested;
   controls();
 }
 // Each frame the game restores its own band visibility and camera. Only
 // replace the five matching roles. Custom line-ups and videos keep their set.
 function sample(slots,photo,audience,renderer){
   const enabled=music.performance==='mayoiuta'&&!window.__biliOn&&
     slots.length===5&&roles.every(role=>slots.some(slot=>slot.role===role));
   const show=enabled&&requested&&!photo&&!window.mygoWotagei?.circleCameraOn?.();
   if(enabled!==active||show!==performing){
     active=root.visible=enabled;
     performing=show;
     if(!active){
       audience.userData.clearView(null);
       renderer.setPixelRatio(initialDpr);
       previous=-1;lastMode=null;
     }
     controls();
   }
   if(!active)return null;
   time=T.MathUtils.clamp(music.time,0,duration);
   return api;
 }
 function draw(renderer,scene,normalCamera,slots,ring,audience,player){
   if(!root.parent){scene.add(root);initialDpr=renderer.getPixelRatio()}
   const changed=previous!==time||lastMode!==performing;
   if(changed){pose(time);previous=time;lastMode=performing}
   for(const m of slots){
     const c=cast[members[roles.indexOf(m.role)]];
     c.group.visible=m.g.visible;
     m.g.visible=false;
     place(c,m,performing,changed);
   }
   lightStage(cast,time,performing);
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
