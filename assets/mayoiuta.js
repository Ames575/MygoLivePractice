// The set and musicians live across song changes. Only the choreography,
// directed camera and lighting cues belong to a specific recording.
// Start instantly on the lightweight stage and load fine models / song motion on demand.
(()=>{
'use strict';
const dependencies=document.querySelectorAll('script[data-stage-export]');
if(!window.createConcertAssets||Array.from(dependencies).some(tag=>{
  const name=tag.dataset.stageExport;
  return name!=='requestConcertStage'&&typeof window[name]!=='function';
})){
  window.__stageLoadFailed?.();
  return;
}
// Avoid covering play, settings or room controls when the toolbar wraps.
const bar=document.getElementById('bar');
const positionSheets=()=>{
  const bottom=Math.ceil(bar.getBoundingClientRect().bottom);
  if(bottom>0)document.body.style.setProperty('--controls-bottom',bottom+'px');
};
new ResizeObserver(positionSheets).observe(bar);
window.addEventListener('resize',positionSheets);
positionSheets();
if(!Array.isArray(window.BGM_LIST))return;
const track=window.BGM_LIST.find(t=>t.performance==='mayoiuta');
if(!track)return;

const T=THREE,V=(...args)=>new T.Vector3(...args),$=id=>document.getElementById(id);
const music=window.practiceMusic,modes=$('modes'),normal=$('normalMode'),live=$('liveMode'),hdBtn=$('hdModelBtn');
const second=window.BGM_LIST.find(t=>t.performance==='tanebi');
const tr=window.__T;
window.__I18N?.register?.({
  '精细模型':'高精細モデル',
  '加载模型…':'モデルを読み込み中…',
  '正在后台加载五人精细角色与舞台模型':'メンバー5人とステージの高精細モデルをバックグラウンドで読み込んでいます',
  '⚠️ 重试模型':'⚠️ モデルを再読込',
  '精细模型加载失败，点击重试':'高精細モデルを読み込めませんでした。タップして再試行します',
  '⚠️ 重试动作':'⚠️ モーションを再読込',
  '演出动作加载失败，点击重试':'ライブモーションを読み込めませんでした。タップして再試行します',
  '演出动作':'ライブモーション',
  '正在按需加载当前曲目的专属演出动作':'選択した曲のライブモーションを読み込んでいます',
  '已启用精细角色模型（点击可切回轻量模型）':'高精細モデルを使用中です。タップすると軽量モデルに戻ります',
  '已切换为轻量模型（点击重新启用精细模型）':'軽量モデルを使用中です。タップすると高精細モデルに切り替わります'
});

let api=null,enabled=false,manualOff=false;
let basePromise=null,baseFailed=false,basePct=-1;
let mayoMotionLoaded=false,mayoMotionPromise=null,motionPct=-1;
let tanebi=null,tanebiPromise=null;

function syncHdButton(){
  if(!hdBtn)return;
  hdBtn.hidden=false;
  const loadingBase=!!basePromise&&!api;
  const perf=music?.performance;
  const loadingSong=!!api&&enabled&&(!!api.loadingShow||(perf==='mayoiuta'?!!mayoMotionPromise:perf==='tanebi'&&!!tanebiPromise));
  const songFailed=!!api&&enabled&&failedMotions.has(perf);
  hdBtn.disabled=loadingBase;
  hdBtn.classList.toggle('on',!!api&&enabled);
  hdBtn.classList.toggle('loading',loadingBase||loadingSong);
  hdBtn.classList.toggle('err',songFailed||baseFailed&&!loadingBase);
  hdBtn.setAttribute('aria-pressed',String(!!api&&enabled));
  if(loadingBase){
    hdBtn.textContent=basePct>=0?`⏳ ${tr('精细模型')} ${basePct}%`:'⏳ '+tr('加载模型…');
    hdBtn.title=tr('正在后台加载五人精细角色与舞台模型');
  }else if(baseFailed&&!api){
    hdBtn.textContent=tr('⚠️ 重试模型');
    hdBtn.title=tr('精细模型加载失败，点击重试');
  }else if(songFailed){
    hdBtn.textContent=tr('⚠️ 重试动作');
    hdBtn.title=tr('演出动作加载失败，点击重试');
  }else if(loadingSong){
    hdBtn.textContent='⏳ '+tr('演出动作')+(perf==='mayoiuta'&&motionPct>=0?` ${motionPct}%`:'…');
    hdBtn.title=tr('正在按需加载当前曲目的专属演出动作');
  }else if(api&&enabled){
    hdBtn.textContent='✨ '+tr('精细模型');
    hdBtn.title=tr('已启用精细角色模型（点击可切回轻量模型）');
  }else{
    hdBtn.textContent='✨ '+tr('精细模型');
    hdBtn.title=tr(api?'已切换为轻量模型（点击重新启用精细模型）':'按需加载五人精细角色与舞台模型');
  }
}

const assets=createConcertAssets(T,track);
const failedMotions=new Set();

function decodeDelta(bytes,stride){
  const out=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
  for(let i=stride;i<out.length;i++)out[i]+=out[i-stride];
  return out;
}

function decodeFloat32(bytes){
  return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
}

function ensureMayoMotion(){
  if(mayoMotionLoaded||failedMotions.has('mayoiuta'))return Promise.resolve();
  if(mayoMotionPromise)return mayoMotionPromise;
  motionPct=0;
  mayoMotionPromise=assets.motion(pct=>{motionPct=pct;syncHdButton()}).then(loaded=>{
    const cast=api.cast;
    for(const {actor,field,bytes} of loaded){
      const c=cast[actor];
      if(field==='pose')c.pose=decodeDelta(bytes,c.stride);
      else if(field==='off')c.off=decodeDelta(bytes,4*c.alt.length);
      else if(field==='goals')c.goals=decodeFloat32(bytes);
    }
    mayoMotionLoaded=true;
  }).catch(error=>{
    failedMotions.add('mayoiuta');
    console.warn('Failed to load Mayoiuta full motion',error);
  }).finally(()=>{
    mayoMotionPromise=null;
    motionPct=-1;
    syncHdButton();
  });
  syncHdButton();
  return mayoMotionPromise;
}

function ensureTanebi(){
  if(!second||window.createTanebi||failedMotions.has('tanebi'))return Promise.resolve();
  if(tanebiPromise)return tanebiPromise;
  // The script only registers a factory. Install it from sample() at a frame
  // boundary, and only if this song is still selected when the download ends.
  tanebiPromise=assets.concert(second).then(()=>{
    if(!window.createTanebi)throw new Error('Invalid Tanebi bundle');
  }).catch(error=>{
    failedMotions.add('tanebi');
    console.warn('Optional concert unavailable',error);
  }).finally(()=>{
    tanebiPromise=null;
    syncHdButton();
  });
  syncHdButton();
  return tanebiPromise;
}

function rememberRestPose(root){
  const restore=[];
  root.traverse(o=>{
    const pos=o.position.clone(),rot=o.quaternion.clone(),scale=o.scale.clone(),visible=o.visible;
    const color=o.isDirectionalLight?o.color:o.isSprite?o.material.color:null;
    const original=color?.clone();
    restore.push(()=>{
      o.position.copy(pos);o.quaternion.copy(rot);o.scale.copy(scale);o.visible=visible;
      if(color)color.copy(original);
    });
  });
  return ()=>{for(const apply of restore)apply()};
}

// Three r128 fixes its morph-target work array length on the first draw of a
// geometry ID. The optional adapter appends expressions after that draw.
// Give only expanded faces a fresh ID. Audience instances already share the
// original vertex/index buffers, so detach those before disposing the old VAO.
function installTanebi(cast,root,offset){
  const faces=Object.values(cast).flatMap(c=>c.faces.map(face=>({
    face,active:face.active,count:face.skin.geometry.morphAttributes.position.length
  })));
  const children=root.children.length;
  let adapter;
  try{
    adapter=createTanebi(T,cast,root,offset);
  }catch(error){
    for(const {face,active,count} of faces){
      face.skin.geometry.morphAttributes.position.length=count;
      face.active=active;
      face.skin.updateMorphTargets();
    }
    root.remove(...root.children.slice(children));
    throw error;
  }
  for(const {face,count} of faces){
    const old=face.skin.geometry;
    if(old.morphAttributes.position.length===count)continue;
    const replacement=old.clone();
    for(const key of Object.keys(replacement.attributes)){
      if(/^morph(Target|Normal)\d+$/.test(key))replacement.deleteAttribute(key);
    }
    face.skin.geometry=replacement;
    old.setIndex(null);
    for(const key of ['position','normal','uv','skinWeight'])old.deleteAttribute(key);
    old.dispose();
  }
  return adapter;
}

function ensureBase(){
  if(api)return Promise.resolve(api);
  if(basePromise)return basePromise;
  baseFailed=false;
  const attempt=new AbortController();
  basePromise=(async()=>{
    mayoMotionLoaded=await assets.loadBase(pct=>{basePct=pct;syncHdButton()},attempt.signal);
    const duration=window.liveDuration;
    let time=0,position=null,practiceBeat=null,active=false,hasTrack=false,requested=true,performing=false,activeCamera=null;
    const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
    const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
    const offset=V(0,floor,-2.65),correctContacts=createMayoContacts(T);
    root.name='迷星叫';
    const props=members.map(id=>gameProp(id));
    const sticks=['Stick_R','Stick_L'].map(gameProp);
    const [people,lightStage,{createConcertShows}]=await Promise.all([
      Promise.all(members.map(id=>bandFactory.person(id))),
      createBandLighting(T,root,offset,liveMarks,window.mayoSet.lights),
      import('./concert-shows.js?v=common-1'),
      readyGameProps(),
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
    // Keep the head's neutral rotation even if textures arrive mid-song.
    const headRest=new Map(people.map(c=>[c.byName.Head,c.byName.Head.getWorldQuaternion(new T.Quaternion())]));
    const fans=window.createAudienceAvatars?.(T,cast);
    const views=createMayoViews(T,cast,window.practiceViews);
    const sampleMotion=createMayoMotion(T,cast,correctContacts);
    const shows=createConcertShows({T,cast,root,offset,views,headRest,sampleMotion},syncHdButton,(id,error)=>{
      failedMotions.add(id);
      console.warn('Stage unavailable',id,error);
    });
    const useRenderer=(create,performance='mayoiuta')=>shows.band.replace(create,performance);
    requested=views.live;
    let canChoose=false;
    // The adapter records the scene it receives for later reset(). A late
    // download must not capture a frame of the previous song as the rest pose.
    let rest=second?rememberRestPose(root):null;
    function place(c,m,concert){
      const p=c.group.position;
      if(concert)p.copy(c.mark).add(offset);
      else{
        const origin=c.id==='Taki'?c.prop.position:c.feet;
        p.set(m.cx-origin.x,floor,m.cz-origin.z);
      }
      p.y+=c.ground;
    }
    let usingTanebi=false,previousPerformance,showId=null;
    const viewSize=new T.Vector2();

    function controls(){
      if(!enabled){
        modes.hidden=true;
        views.sync(false,false);
        document.body.classList.remove('concert');
        return;
      }
      modes.hidden=!hasTrack;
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
    function setEnabled(on){
      const next=!!on;
      if(enabled===next)return;
      enabled=next;
      if(!enabled)shows.suspend();
      root.visible=enabled;
      fans?.setEnabled(enabled);
      if(!enabled){
        showId=null;
        if(tanebi?.active)tanebi.reset();
        active=false;hasTrack=false;performing=false;canChoose=false;
        controls();
      }else{
        // Recompute controls and load active song choreography if needed.
        active=null;
        if(!music.idle){
          if(music.performance==='mayoiuta')ensureMayoMotion();
          else if(music.performance==='tanebi')ensureTanebi();
        }
      }
      syncHdButton();
    }
    function attachTanebi(){
      if(!tanebi&&second&&window.createTanebi&&!failedMotions.has('tanebi')){
        try{
          rest();
          tanebi=installTanebi(cast,root,offset);
          rest=null;
        }catch(error){
          failedMotions.add('tanebi');
          syncHdButton();
          console.warn('Invalid Tanebi performance',error);
          return;
        }
        api.tanebi=tanebi;
        active=null;
      }
    }
    function sample(slots,photo,secondsPerBeat){
      if(!enabled)return null;
      const ok=slots.length===5&&roles.every(role=>slots.some(slot=>slot.role===role));
      const wantTanebi=ok&&!window.__biliOn&&music.performance==='tanebi';
      const wantMayo=ok&&!window.__biliOn&&music.performance==='mayoiuta';
      if(previousPerformance!==music.performance){
        previousPerformance=music.performance;
        syncHdButton();
      }
      const wantFire=ok&&!window.__biliOn&&music.performance==='firebird'&&!!shows.duration('firebird');
      showId=wantFire?'firebird':wantMayo&&track.show?'mayoiuta':null;
      if(showId==='mayoiuta'&&!mayoMotionLoaded)ensureMayoMotion();
      // Move rigs only at a frame boundary. A response for a previous song
      // must never switch the active cast or capture Tanebi's rest pose.
      if(!wantTanebi&&tanebi?.active){
        tanebi.reset();
        sampleMotion(0,null,null);
      }
      shows.select(!window.__hideBand&&(wantFire||wantMayo&&mayoMotionLoaded)?showId:null);
      if(wantTanebi&&!tanebi&&window.createTanebi)attachTanebi();
      if(!music.idle){
        if(wantMayo&&!mayoMotionLoaded)ensureMayoMotion();
        else if(wantTanebi&&!tanebi)ensureTanebi();
      }
      usingTanebi=wantTanebi&&!!tanebi;
      const synced=usingTanebi||wantMayo||!!shows.current;
      const selectable=ok&&!photo&&!window.__biliOn&&!window.__hideBand&&!window.mygoWotagei?.circleCameraOn?.();
      const show=synced&&requested&&selectable;
      if(ok!==active||synced!==hasTrack||show!==performing||selectable!==canChoose){
        canChoose=selectable;
        active=ok;
        hasTrack=synced;
        performing=show;
        controls();
      }
      position=window.__biliOn||music.idle?null:music.time;
      time=hasTrack&&position!==null?T.MathUtils.clamp(position,0,api.duration):0;
      const fallbackGroove=(wantMayo&&!mayoMotionLoaded&&position!==null&&position*60>=225)||(wantTanebi&&!tanebi&&position!==null);
      practiceBeat=(!hasTrack||fallbackGroove)&&position!==null?position/secondsPerBeat:null;
      return api;
    }
    function draw(renderer,scene,normalCamera,slots,ring,audience,player,clock,commonStage){
      shows.start(renderer,failedMotions.has(showId)?null:showId);
      if(!root.parent)scene.add(root);
      const concert=shows.current;
      root.visible=commonStage.root.visible=!concert;
      const {x:w,y:h}=renderer.getSize(viewSize);
      const dpr=Math.min(Math.max(devicePixelRatio,1.25),2,Math.sqrt(2640000/(w*h)));
      if(w&&h&&renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
      if(performing||views.member)ring.visible=false;
      if(concert){
        for(const m of slots)m.g.visible=false;
        const pass=concert.pass||shows.band.select(concert.id);
        const {camera,cues,t}=concert.prepare(scene,normalCamera,position===null?null:time,pass,audience.visible,clock,!performing);
        activeCamera=camera;
        const fog=scene.fog.density,extras=audience.visible;
        try{
          // Directed shots have a choreographed crowd. Keep the local player
          // and real peers, but omit duplicate synthetic rows for this draw.
          audience.visible=extras&&!views.directed;
          audience.userData.clearView(null,player);
          fans?.draw(scene,camera,audience,clock,cues);
          scene.fog.density=0;
          views.hideHead();
          if(pass)pass.render(scene,camera,t);
          else renderer.render(scene,camera);
        }finally{
          views.restoreHead();
          scene.fog.density=fog;
          audience.visible=extras;
        }
        return;
      }
      const directed=views.directed;
      const liveNow=usingTanebi&&position!==null&&!window.__hideBand;
      if(!liveNow&&tanebi?.active){
        tanebi.reset();
        sampleMotion(clock,null,null);
      }
      if(active&&!window.__hideBand){
        if(liveNow)tanebi.sample(time,normalCamera.aspect,performing);
        else sampleMotion(clock,position,practiceBeat);
        for(const m of slots){
          const c=cast[members[roles.indexOf(m.role)]];
          c.group.visible=m.g.visible;
          m.g.visible=false;
          if(!liveNow)place(c,m,directed);
          else if(!performing)tanebi.practice(c,m);
        }
      }else{
        for(const c of Object.values(cast))c.group.visible=false;
      }
      const lightCues=liveNow?tanebi.light(lightStage):lightStage(cast,time,directed,hasTrack?null:(practiceBeat??clock*.5));
      const performanceId=active&&hasTrack?music.performance:null;
      commonStage.update(hasTrack&&position!==null?time:clock,lightCues.beat,lightCues,!!shows.band.select(performanceId));
      if(directed&&liveNow)activeCamera=tanebi.camera;
      else if(directed){
        cam.aspect=normalCamera.aspect;
        liveCamera(time,cam);cam.position.add(offset);cam.updateMatrixWorld();
        activeCamera=cam;
      }else activeCamera=views.member?views.eyes(normalCamera.aspect,hasTrack?position:null,liveNow?tanebi.cuts:liveCuts):normalCamera;
      audience.userData.clearView(directed?activeCamera:null,player);
      fans?.draw(scene,activeCamera,audience,clock,lightCues);
      const fog=scene.fog.density;
      if(performing)scene.fog.density=.011;
      try{
        views.hideHead();
        shows.band.practice(performanceId,scene,activeCamera,time);
      }finally{
        views.restoreHead();
        scene.fog.density=fog;
      }
    }
    normal.onclick=()=>setMode(false);
    live.onclick=()=>setMode(true);
    api=window.mayo={draw,sample,cast,useRenderer,setMode,setEnabled,tanebi,fans,views,
      ensureMayoMotion,ensureTanebi,loadShow:shows.load,
      get loadingShow(){return shows.loading(music.performance)},
      get show(){return shows.current?.id??null},
      get activeCast(){return shows.current?.cast??cast},
      get pass(){return enabled?(shows.current?.pass||shows.band.select(music.performance)):null},
      get enabled(){return enabled},
      get duration(){return usingTanebi?tanebi.duration:shows.duration(showId)??duration},
      get ownCamera(){return enabled&&(views.directed||views.member)},get view(){return views.key},
      get active(){return enabled&&!!active},get camera(){return activeCamera},
      get performing(){return enabled&&performing},get time(){return time}};
    setEnabled(!manualOff);
    return api;
  })().catch(error=>{
    attempt.abort();
    console.error(error);
    baseFailed=true;
    throw error;
  }).finally(()=>{
    basePromise=null;
    basePct=-1;
    syncHdButton();
  });
  syncHdButton();
  return basePromise;
}

function requestConcertStage(perf,options={}){
  if(options.auto&&(manualOff||baseFailed))return Promise.resolve(null);
  if(!options.auto)manualOff=false;
  const target=perf||(!music?.idle?music?.performance:'');
  return ensureBase().then(stage=>{
    if(!manualOff){
      stage.setEnabled(true);
      stage.loadShow(target);
      if(target==='mayoiuta')ensureMayoMotion();
      else if(target==='tanebi')ensureTanebi();
    }
    return stage;
  }).catch(()=>null);
}

window.requestConcertStage=requestConcertStage;

if(hdBtn){
  hdBtn.addEventListener('click',()=>{
    if(basePromise&&!api)return;
    if(api?.enabled&&failedMotions.delete(music.performance)){
      requestConcertStage(music.performance);
      syncHdButton();
    }else if(api){
      const next=!api.enabled;
      manualOff=!next;
      api.setEnabled(next);
    }else{
      requestConcertStage();
    }
  });
}

function labelStage(){
  normal.textContent=tr('普通');
  live.textContent=tr('演出');
  syncHdButton();
}
window.addEventListener('langchange',labelStage);
labelStage();

// Honour explicit deep-links (?hd=1 or member-specific ?view=tomori / ?avatar=anon) in the background
// while keeping default visits 100% zero-download on startup.
const params=new URLSearchParams(location.search);
const memberKeys=new Set(['tomori','anon','soyo','raana','taki','yukina','sayo','lisa','ako','rinko']);
if(params.get('hd')==='1'||memberKeys.has((params.get('view')||'').toLowerCase())||memberKeys.has((params.get('avatar')||'').toLowerCase())){
  requestConcertStage(params.get('song'),{auto:true});
}
})();
