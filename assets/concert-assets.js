// Transport for installed concerts. No scene, controls or playback state here.
window.createConcertAssets=function(T,track){
  'use strict';
  // iPads can request a desktop site and identify themselves as Mac computers.
  const phone=navigator.userAgentData?.mobile ||
    /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>0);
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const fallback=new T.TextureLoader();
  let stage=track.stage;
  let refreshed=null;
  const needsMobile=phone&&(track.requireMobileStage||!!stage);

  function script(src){
    return new Promise((resolve,reject)=>{
      const node=document.createElement('script');
      node.src=src;
      node.onload=()=>{node.remove();resolve()};
      node.onerror=()=>{node.remove();reject(new Error('Cannot load '+src))};
      document.head.appendChild(node);
    });
  }

  // The playlist is a classic script, also used by static installations.
  // Keep the transport's current audio version even across a server switch.
  function refresh(){
    if(!refreshed)refreshed=execute('./music/playlist.js?v=concert-1').then(()=>{
      const next=window.BGM_LIST.find(item=>item.performance===track.performance);
      if(!next||next.version!==track.version)throw new Error('Concert version changed');
      stage=next.stage;
    });
    return refreshed;
  }

  async function execute(url,signal){
    // A script element cannot be cancelled reliably after a timeout. Fetch
    // trusted same-origin JavaScript to completion before exposing globals.
    const src=new URL(url,location.href);
    if(src.origin!==location.origin)throw new Error('Unexpected concert origin');
    const blob=await read(url,response=>{
      if(!/^(?:application|text)\/(?:java|ecma)script\b/i.test(response.headers.get('Content-Type')||'')){
        throw new Error('Invalid concert script type');
      }
      return response.blob();
    },signal);
    const local=URL.createObjectURL(blob);
    try{
      await script(local);
    }catch{
      // A site policy may allow only external same-origin scripts.
      await script(url);
    }finally{URL.revokeObjectURL(local)}
  }

  function concert(item,src,signal){
    const url=src||'./assets/'+item.performance+'.local.js'+(item.version?'?v='+encodeURIComponent(item.version):'');
    // Static previews and legacy self-contained packs retain their script path.
    if(!track.requireMobileStage||!/^https?:$/.test(location.protocol)||(!src&&item===track))return script(url);
    return execute(url,signal);
  }

  function listed(url){
    const layout=needsMobile?stage?.mobile:stage;
    return !!layout&&(layout.script===url||layout.textures.includes(url)||
      stage.motion.includes(url)||stage.idle?.url===url);
  }

  async function read(url,decode,signal){
    for(let attempt=0;;attempt++){
      if(signal?.aborted)throw new Error('Stage discarded');
      const controller=new AbortController();
      const cancel=()=>controller.abort();
      signal?.addEventListener('abort',cancel,{once:true});
      const timer=setTimeout(cancel,20000);
      let response;
      try{
        response=await fetch(url,{signal:controller.signal,redirect:'error'});
        if(response.ok)return await decode(response);
      }catch(error){
        if(signal?.aborted||attempt>=2||response?.ok&&!controller.signal.aborted&&!(error instanceof TypeError))throw error;
      }finally{
        clearTimeout(timer);
        signal?.removeEventListener('abort',cancel);
      }
      if(response?.status===404&&attempt===0&&url.startsWith('/assets/concert/')){
        // All missing parts share one revalidation per stage load. Never
        // mix two published layouts or retry a URL removed from the playlist.
        const previous=stage;
        await refresh();
        if(!listed(url)||stage.script!==previous.script||stage.mobile?.script!==previous.mobile?.script){
          throw new Error('Stage no longer available');
        }
        continue;
      }
      const retryAfter=Number(response?.headers.get('Retry-After'));
      if(attempt>=2||retryAfter>5||(response&&!response.ok&&response.status<500&&response.status!==429)){
        throw new Error('Cannot load concert part '+url);
      }
      await delay(Math.max(400*2**attempt,retryAfter*1000||0));
    }
  }

  const inflate=(url,signal)=>read(url,async response=>{
    const input=response.body?.pipeThrough?response.body:(await response.blob()).stream();
    return new Uint8Array(await new Response(input.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  },signal);

  async function texture(url,signal){
    const blob=await read(url,response=>response.blob(),signal);
    // Mobile keeps reclaimable image pixels. On desktop orient bitmaps before
    // upload because WebGL ignores flipY for ImageBitmap sources.
    if(!phone&&window.createImageBitmap&&!(navigator.deviceMemory<=4)&&navigator.maxTouchPoints<=1){
      try{
        const bitmap=await createImageBitmap(blob,{
          imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none',
        });
        const tex=new T.Texture(bitmap);
        tex.flipY=false;
        tex.needsUpdate=true;
        return tex;
      }catch{/* Retry the same bytes with the browser image loader. */}
    }
    const src=URL.createObjectURL(blob);
    try{return await fallback.loadAsync(src)}
    finally{URL.revokeObjectURL(src)}
  }

  function textureLoader(urls,step,signal){
    const jobs=new Map();
    const allocated=new Set();
    const dispose=tex=>{tex.image?.close?.();tex.dispose()};
    signal.addEventListener('abort',()=>{
      for(const tex of allocated)dispose(tex);
      allocated.clear();
      jobs.clear();
    },{once:true});
    function prepare(url){
      if(jobs.has(url))return jobs.get(url);
      const job=texture(url,signal).then(tex=>{
        if(signal.aborted){dispose(tex);throw new Error('Stage discarded')}
        allocated.add(tex);
        step();
        return tex;
      });
      // A desktop preload can reject before the bundle asks for this map.
      job.catch(()=>{});
      jobs.set(url,job);
      return job;
    }
    if(!phone&&navigator.maxTouchPoints<=1&&!(navigator.deviceMemory<=4)){
      for(const url of urls)prepare(url);
    }
    return {load(url,ready,progress,failed){prepare(url).then(ready,failed)}};
  }

  async function loadBase(onProgress,signal){
    refreshed=null;
    if(needsMobile&&!stage?.mobile)await refresh();
    if(needsMobile&&(!stage?.mobile?.script||!Array.isArray(stage.mobile.textures))){
      throw new Error('Mobile concert textures unavailable');
    }
    const layout=phone&&stage?.mobile||stage;
    const streaming=typeof DecompressionStream==='function';
    if(!stage||(!streaming&&!phone)){
      await concert(track);
      return true;
    }
    const idle=streaming&&stage.idle;
    const total=layout.textures.length+(idle?1:stage.motion.length)+1;
    let completed=0;
    const step=()=>onProgress(Math.min(98,Math.round(++completed/total*100)));
    const loader=textureLoader(layout.textures,step,signal);
    try{
      let motion;
      if(idle){
        const bytes=await inflate(idle.url,signal);
        step();
        let offset=0;
        motion=idle.sizes.map(size=>{
          // Packed Int16 poses can place the next Float32 goals stream on
          // a two-byte boundary. Copy only unaligned views before decoding.
          const slice=offset%4?bytes.slice(offset,offset+size):bytes.subarray(offset,offset+size);
          offset+=size;
          return slice;
        });
        if(offset!==bytes.byteLength)throw new Error('Incomplete idle pack');
      }else{
        motion=await Promise.all(stage.motion.map(async url=>{
          const bytes=await (streaming?inflate(url,signal):read(url,r=>r.arrayBuffer(),signal));
          step();
          return bytes;
        }));
      }
      window.mayoDecoded={loader,motion};
      await concert(track,layout.script,signal);
      return !idle;
    }finally{
      delete window.mayoDecoded;
    }
  }

  async function motion(onProgress){
    const jobs=[];
    for(const [i,[actor,field]] of stage.idle.targets.entries()){
      if(field==='off'&&window.ikOn!==false)continue;
      jobs.push({actor,field,url:stage.motion[i]});
    }
    let done=0;
    const attempt=new AbortController();
    refreshed=null;
    try{
      return await Promise.all(jobs.map(async job=>{
        const bytes=await inflate(job.url,attempt.signal);
        onProgress(Math.min(99,Math.round(++done/jobs.length*100)));
        return {...job,bytes};
      }));
    }catch(error){
      attempt.abort();
      throw error;
    }
  }
  return {loadBase,motion,concert};
};
