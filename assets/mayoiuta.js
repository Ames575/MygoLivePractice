// The set and musicians live across song changes. Only the choreography,
// directed camera and lighting cues belong to a specific recording.
// Start instantly on the lightweight stage and load fine models / song motion on demand.
(()=>{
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
window.__useOriginalStage=true;
if(!Array.isArray(window.BGM_LIST))return;
const track=window.BGM_LIST.find(t=>t.performance==='mayoiuta');
if(!track)return;

const T=THREE,V=(...args)=>new T.Vector3(...args),$=id=>document.getElementById(id);
const music=window.practiceMusic,modes=$('modes'),normal=$('normalMode'),live=$('liveMode'),hdBtn=$('hdModelBtn');
const second=window.BGM_LIST.find(t=>t.performance==='tanebi');

let api=null,enabled=false,manualOff=false;
let basePromise=null,baseFailed=false,basePct=-1;
let mayoMotionLoaded=false,mayoMotionPromise=null,motionPct=-1;
let tanebi=null,tanebiPromise=null;

function syncHdButton(){
  if(!hdBtn)return;
  hdBtn.hidden=false;
  const loadingBase=!!basePromise&&!api;
  const loadingSong=!!api&&enabled&&(!!mayoMotionPromise||!!tanebiPromise);
  hdBtn.disabled=loadingBase;
  hdBtn.classList.toggle('on',!!api&&enabled);
  hdBtn.classList.toggle('loading',loadingBase||loadingSong);
  hdBtn.classList.toggle('err',baseFailed&&!loadingBase);
  hdBtn.setAttribute('aria-pressed',String(!!api&&enabled));
  if(loadingBase){
    hdBtn.textContent=basePct>=0?`⏳ 精细模型 ${basePct}%`:'⏳ 加载模型…';
    hdBtn.title='正在后台加载五人精细角色与舞台模型';
  }else if(baseFailed&&!api){
    hdBtn.textContent='⚠️ 重试模型';
    hdBtn.title='精细模型加载失败，点击重试';
  }else if(loadingSong){
    hdBtn.textContent=motionPct>=0?`⏳ 演出动作 ${motionPct}%`:'⏳ 演出动作…';
    hdBtn.title='正在按需加载当前曲目的专属演出动作';
  }else if(api&&enabled){
    hdBtn.textContent='✨ 精细模型';
    hdBtn.title='已启用精细角色模型（点击可切回轻量模型）';
  }else{
    hdBtn.textContent='✨ 精细模型';
    hdBtn.title=api?'已切换为轻量模型（点击重新启用精细模型）':'按需加载五人精细角色与舞台模型';
  }
}

function loadConcert(name,item,src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src||'./assets/'+name+'.local.js'+(item.version?'?v='+encodeURIComponent(item.version):'');
    script.onload=resolve;
    script.onerror=()=>{script.remove();reject(new Error('Missing concert data for '+name))};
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

function stageTextures(urls,onStep){
  const fallback=new T.TextureLoader();
  // Keep decoded pixels reclaimable on memory-constrained devices.
  if(mobileDevice||!window.createImageBitmap||navigator.deviceMemory<=4||navigator.maxTouchPoints>1){
    return {load(url,ready,progress,failed){
      fallback.load(url,tex=>{onStep?.();ready(tex)},progress,failed);
    }};
  }
  const decoding=new Map(urls.map(url=>[url,decodeTexture(url).then(tex=>{onStep?.();return tex}).catch(()=>{onStep?.();return null})]));
  return {load(url,ready,progress,failed){
    const job=decoding.get(url);
    if(!job){fallback.load(url,ready,progress,failed);return}
    job.then(texture=>{
      if(texture)ready(texture);
      else fallback.load(url,ready,progress,failed);
    });
  }};
}

async function inflateUrl(url){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Missing motion asset');
  const stream=response.body?.pipeThrough
    ?response.body.pipeThrough(new DecompressionStream('deflate'))
    :(await response.blob()).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function fetchBuffer(url){
  const response=await fetch(url);
  if(!response.ok)throw new Error('Missing motion asset');
  return response.arrayBuffer();
}

function decodeDelta(bytes,stride){
  const out=new Int16Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  for(let i=stride;i<out.length;i++)out[i]+=out[i-stride];
  return out;
}

function decodeFloat32(bytes){
  const copy=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  return new Float32Array(copy);
}

async function loadStageBase(){
  const stage=track.stage;
  const mobile=mobileDevice&&stage?.mobile;
  const layout=mobile||stage;
  const streaming=typeof DecompressionStream==='function';
  if(!stage||(!streaming&&!mobile)){
    basePct=-1;syncHdButton();
    await loadConcert('mayoiuta',track);
    mayoMotionLoaded=true;
    return;
  }
  const preload=document.createElement('link');
  preload.rel='preload';preload.as='script';preload.href=layout.script;
  document.head.appendChild(preload);

  const hasIdle=streaming&&Array.isArray(stage.idle?.sizes)&&typeof stage.idle?.url==='string';
  const motionCount=hasIdle?1:stage.motion.length;
  const totalSteps=layout.textures.length+motionCount+2;
  let doneSteps=0;
  const step=()=>{
    doneSteps++;
    basePct=Math.min(98,Math.round(doneSteps/totalSteps*100));
    syncHdButton();
  };
  basePct=0;syncHdButton();

  const loader=stageTextures(layout.textures,step);
  const motionJob=hasIdle
    ?inflateUrl(stage.idle.url).then(all=>{
      step();
      let offset=0;
      return stage.idle.sizes.map(size=>{
        const slice=all.subarray(offset,offset+size);
        offset+=size;
        return slice;
      });
    })
    :Promise.all(stage.motion.map(url=>
      (streaming?inflateUrl(url):fetchBuffer(url)).then(b=>{step();return b})
    )).then(list=>{
      mayoMotionLoaded=true;
      return list;
    });

  try{
    window.mayoDecoded={loader,motion:await motionJob};
    await loadConcert('mayoiuta',track,layout.script);
    step();
  }catch(error){
    // A failed mobile request must not trigger a second, full-size decode.
    if(mobile)throw error;
    console.warn('Loading the self-contained stage instead',error);
    basePct=-1;syncHdButton();
    await loadConcert('mayoiuta',track);
    mayoMotionLoaded=true;
  }finally{
    delete window.mayoDecoded;
  }
}

function ensureMayoMotion(){
  if(mayoMotionLoaded)return Promise.resolve();
  if(mayoMotionPromise)return mayoMotionPromise;
  const stage=track.stage;
  const targets=stage?.idle?.targets;
  if(!stage||!Array.isArray(targets)||targets.length!==stage.motion.length||typeof DecompressionStream!=='function'){
    return ensureBase();
  }
  const jobs=[];
  for(let i=0;i<stage.motion.length;i++){
    const [actor,field]=targets[i];
    // Off-IK quaternions are unused when ikOn is active.
    if(field==='off'&&window.ikOn!==false)continue;
    jobs.push({actor,field,url:stage.motion[i]});
  }
  let done=0;
  motionPct=0;syncHdButton();
  const downloads=Promise.all(jobs.map(async job=>{
    const bytes=await inflateUrl(job.url);
    done++;
    motionPct=Math.min(99,Math.round(done/jobs.length*100));
    syncHdButton();
    return {...job,bytes};
  }));

  mayoMotionPromise=Promise.all([ensureBase(),downloads]).then(([,loaded])=>{
    const cast=api.cast;
    for(const {actor,field,bytes} of loaded){
      const c=cast[actor];
      if(!c)continue;
      if(field==='pose')c.pose=decodeDelta(bytes,c.stride);
      else if(field==='off')c.off=decodeDelta(bytes,4*c.alt.length);
      else if(field==='goals')c.goals=decodeFloat32(bytes);
    }
    mayoMotionLoaded=true;
  }).catch(error=>{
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
  if(!second||tanebi)return Promise.resolve();
  if(tanebiPromise)return tanebiPromise;
  motionPct=-1;
  const scriptJob=window.createTanebi?Promise.resolve():loadConcert('tanebi',second);
  tanebiPromise=Promise.all([ensureBase(),scriptJob]).then(()=>{
    if(!tanebi&&window.createTanebi)api.attachTanebi();
  }).catch(error=>{
    console.warn('Optional concert unavailable',error);
  }).finally(()=>{
    tanebiPromise=null;
    syncHdButton();
  });
  syncHdButton();
  return tanebiPromise;
}

function ensureBase(){
  if(api)return Promise.resolve(api);
  if(basePromise)return basePromise;
  baseFailed=false;
  basePromise=(async()=>{
    await loadStageBase();
    const duration=window.liveDuration;
    let time=0,position=null,practiceBeat=null,active=false,hasTrack=false,requested=true,performing=false,activeCamera=null;
    const cast={},members=['Anon','Soyo','Tomori','Taki','Raana'],roles=['gt2','ba','vo','dr','gt1'];
    const floor=1.04,root=new T.Group(),cam=new T.PerspectiveCamera(38,1,.01,160);
    const offset=V(0,floor,-2.65),correctContacts=createMayoContacts(T);
    root.name='迷星叫';
    const props=members.map(id=>gameProp(id));
    const sticks=['Stick_R','Stick_L'].map(gameProp);
    const [people,lightStage]=await Promise.all([
      Promise.all(members.map(id=>bandFactory.person(id))),
      buildMayoStage(T,root,offset,liveMarks,window.mayoSet),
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
    let usingTanebi=false;
    const viewSize=new T.Vector2();

    function controls(){
      if(!enabled){
        modes.hidden=true;
        views.sync(false,false);
        document.body.classList.remove('concert');
        return;
      }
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
    function setEnabled(on){
      const next=!!on;
      if(enabled===next)return;
      enabled=next;
      root.visible=enabled;
      fans?.setEnabled(enabled);
      if(!enabled){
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
      if(!tanebi&&second&&window.createTanebi){
        tanebi=createTanebi(T,cast,root,offset);
        api.tanebi=tanebi;
        active=null;
      }
    }
    function sample(slots,photo,secondsPerBeat){
      if(!enabled)return null;
      const ok=slots.length===5&&roles.every(role=>slots.some(slot=>slot.role===role));
      const wantTanebi=ok&&!window.__biliOn&&music.performance==='tanebi';
      const wantMayo=ok&&!window.__biliOn&&music.performance==='mayoiuta';
      if(!music.idle){
        if(wantMayo&&!mayoMotionLoaded)ensureMayoMotion();
        else if(wantTanebi&&!tanebi)ensureTanebi();
      }
      usingTanebi=wantTanebi&&!!tanebi;
      const synced=usingTanebi||wantMayo;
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
    function draw(renderer,scene,normalCamera,slots,ring,audience,player,clock){
      if(!root.parent)scene.add(root);
      root.visible=true;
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
      if(performing||views.member)ring.visible=false;
      if(directed&&liveNow)activeCamera=tanebi.camera;
      else if(directed){
        cam.aspect=normalCamera.aspect;
        liveCamera(time,cam);cam.position.add(offset);cam.updateMatrixWorld();
        activeCamera=cam;
      }else activeCamera=views.member?views.eyes(normalCamera.aspect,hasTrack?position:null,liveNow?tanebi.cuts:liveCuts):normalCamera;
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
    api=window.mayo={draw,sample,cast,setMode,setEnabled,attachTanebi,tanebi,fans,views,
      ensureMayoMotion,ensureTanebi,
      get enabled(){return enabled},
      get duration(){return usingTanebi?tanebi.duration:duration},
      get ownCamera(){return enabled&&(views.directed||views.member)},get view(){return views.key},
      get active(){return enabled&&!!active},get camera(){return activeCamera},
      get performing(){return enabled&&performing},get time(){return time}};
    attachTanebi();
    setEnabled(!manualOff);
    return api;
  })().catch(error=>{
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
  if(options.auto&&manualOff)return Promise.resolve(null);
  if(!options.auto)manualOff=false;
  const jobs=[ensureBase()];
  const targetPerf=perf||(!music?.idle?music?.performance:'');
  if(targetPerf==='mayoiuta')jobs.push(ensureMayoMotion());
  else if(targetPerf==='tanebi')jobs.push(ensureTanebi());
  return Promise.all(jobs).then(([stage])=>{
    if(stage&&!manualOff)stage.setEnabled(true);
    return stage;
  }).catch(()=>null);
}

window.requestConcertStage=requestConcertStage;

if(hdBtn){
  hdBtn.addEventListener('click',()=>{
    if(basePromise&&!api)return;
    if(api){
      const next=!api.enabled;
      manualOff=!next;
      api.setEnabled(next);
    }else{
      requestConcertStage();
    }
  });
}

syncHdButton();

// Honour explicit deep-links (?hd=1 or member-specific ?view=tomori / ?avatar=anon) in the background
// while keeping default visits 100% zero-download on startup.
const params=new URLSearchParams(location.search);
const memberKeys=new Set(['tomori','anon','soyo','raana','taki']);
if(params.get('hd')==='1'||memberKeys.has((params.get('view')||'').toLowerCase())||memberKeys.has((params.get('avatar')||'').toLowerCase())){
  requestConcertStage(params.get('song'),{auto:true});
}
})();
