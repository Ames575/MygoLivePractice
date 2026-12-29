// Screen cues retain the texture object across seeks and camera changes.
// Neither a poster download nor a decoder is a prerequisite for the stage.
export function createScreenVideo(T,base,path,changed){
  const video=document.createElement('video'),poster=new Image();
  const label=path.slice(path.lastIndexOf('/')+1);
  const blank=document.createElement('canvas');
  blank.width=blank.height=1;
  const texture=new T.Texture(blank);
  texture.flipY=false;
  texture.generateMipmaps=false;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  let time=0,playing=false,starting=false,blocked=false;
  let disposed=false,failed=false,seeking=false,uploaded=-1;

  function display(image,notify=false){
    const switched=texture.image!==image;
    if(switched&&image!==blank)performance.mark(label+(image===video?':frame':':poster'));
    texture.image=image;
    texture.needsUpdate=true;
    if(switched||notify)changed();
  }
  function fail(){
    if(disposed||failed)return;
    failed=true;
    performance.mark(label+':failed');
    video.pause();
    if(texture.image===video)display(poster.naturalWidth?poster:blank);
  }
  function update(){
    if(disposed||failed)return;
    if(video.error)return fail();
    if(video.seeking){seeking=true;return}
    const duration=video.duration;
    if(!Number.isFinite(duration)||duration<=0)return;
    const target=time%duration;
    // Always seek against the latest song time, even if the previous request
    // completed after a backwards jump or a long stay in another song.
    const tolerance=playing&&!blocked ? .12 : 1/120;
    if(Math.abs(video.currentTime-target)>tolerance){
      try{video.currentTime=target}
      catch{return}
      seeking=true;
      if(video.seeking)return;
    }
    if(video.readyState<2||!video.videoWidth)return;
    if(seeking||uploaded!==video.currentTime||texture.image!==video){
      uploaded=video.currentTime;
      const settled=seeking&&!playing;
      seeking=false;
      display(video,settled);
    }
  }
  function sync(t,running,rate=1){
    if(disposed||failed)return;
    time=Math.max(0,t);
    playing=running&&rate>0;
    if(!playing){
      if(!video.paused)video.pause();
      blocked=false;
    }else if(!blocked){
      try{
        if(video.playbackRate!==rate)video.playbackRate=rate;
        if(video.paused&&!starting){
          starting=true;
          Promise.resolve(video.play()).catch(()=>{
            // When autoplay is denied, drive the muted screen by seeking.
            if(!disposed&&playing)blocked=true;
          }).finally(()=>{starting=false});
        }
      }catch{starting=false;blocked=true}
    }
    // Cached media can already be usable without dispatching loadeddata.
    update();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    poster.onload=null;
    poster.removeAttribute('src');
    video.onloadeddata=video.oncanplay=video.onseeked=video.onerror=null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    texture.dispose();
  }
  poster.onload=()=>{if(!disposed&&texture.image!==video)display(poster)};
  performance.mark(label+':start');
  poster.src=new URL(path+'_first.png',base).href;
  video.loop=video.muted=video.playsInline=true;
  video.preload='auto';
  video.onloadeddata=video.oncanplay=video.onseeked=update;
  video.onerror=fail;
  video.src=new URL(path+'.mp4',base).href;
  return {texture,video,sync,dispose};
}
