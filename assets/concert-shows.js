// Song packages supply scene factories and tracks. The host retains the audio,
// renderer, player camera, audience, room clock and animation loop.
import {createBandRenderer,createCastPass,showBase} from './concert-renderer.js';
import {makeConcertStage} from './concert-stage.js?v=1';
import {practiceCuts,practiceScreens,roseliaPractice} from './concert-practice.js?v=3';
import {createStageContacts} from './concert-contacts.js?v=contacts-2';

async function loadTracks(T,track){
  const base=showBase(track);
  const read=async(name,type='arrayBuffer')=>{
    const response=await fetch(new URL('data/'+name,base));
    if(!response.ok)throw Error('Missing performance track '+name);
    return response[type]();
  };
  const mygo=track.performance==='mayoiuta';
  const [factory,show,raw,near,hair]=await Promise.all([
    import(new URL('show.js',base).href),read('show.json','json'),read('camera.bin'),
    mygo&&read('near.bin'),mygo&&read('hair.bin'),import('./GLTFLoader.js')
  ]);
  if(raw.byteLength!==show.frames*32||mygo&&(near.byteLength!==show.frames*4||
      hair.byteLength!==show.names.length*show.frames*12))throw Error('Invalid performance tracks');
  return {show,base,tools:factory.createShowTools(T,base.href),track:new Float32Array(raw),
    near:mygo&&new Float32Array(near),hair:mygo&&new Float32Array(hair)};
}

// Only required parts participate in readiness. A missing stage reports the
// exact phase and leaves the common set usable until a user-initiated retry.
// Never start a second full GLB decode while the first one is still running.
async function loadPart(id,part,task){
  const label=id+':'+part;
  const start=performance.now();
  performance.mark(label+':start');
  let timer;
  try{
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('timed out')),60000);
    });
    return await Promise.race([task,deadline]);
  }catch(error){
    performance.mark(label+':failed');
    throw new Error(label+' '+error.message,{cause:error});
  }finally{
    clearTimeout(timer);
    performance.measure(label,{start});
  }
}

// 489 uses the simulator's original five rigs. Attach the extra microphones
// only while this set is on stage, even if the package finished loading late.
async function mygoBand(T,world,tools,effects,show,hair,cast,root,sampleMotion){
  const floor={Tomori:-.026,Soyo:-.024,Anon:-.025,Raana:-.001,Taki:0};
  const people=show.names.map((id,index)=>{
    const c=cast[id],mark=new T.Vector3(...window.liveMarks[id]).add(new T.Vector3(...show.origin));
    mark.y+=floor[id];
    return {c,mark,anchor:new T.Group(),start:index*show.frames*3,
      strands:c.bones.filter(b=>b.parent?.name==='Head'&&/^Sl_(Hair|Twintail|Earring)/i.test(b.name))};
  });
  const sockets=Object.fromEntries(people.map(({c,anchor})=>[c.id,{group:anchor}]));
  const stands=await tools.makeStands(world,sockets,effects);
  // The old instrument rig uses unlit display colors. In the linear HDR
  // pass its emissive layer must be reduced to preserve the drum textures.
  const props=[],textures=new Map();
  for(const {c,anchor} of people)for(const group of [c.prop,...(c.sticks||[]),anchor]){
    group.traverse(node=>{
      if(!node.isMesh||!node.material.map)return;
      const original=node.material,lit=original.clone();
      lit.emissive.setRGB(.18,.18,.18);
      lit.color.setRGB(.66,.66,.66);
      lit.specular.setRGB(.04,.04,.04);
      lit.shininess=42;
      textures.set(lit.map,lit.map.encoding);
      props.push({node,original,lit});
    });
  }
  const v=new T.Vector3(),other=new T.Vector3(),q=new T.Quaternion();
  const drum=new T.Vector3(),chair=cast.Taki.prop.getObjectByName('chair');
  function enter(){
    for(const [texture] of textures)texture.encoding=T.sRGBEncoding;
    for(const {node,lit} of props)node.material=lit;
    for(const {c,mark,anchor} of people){
      c.group.visible=true;
      world.add(c.group);
      world.add(anchor);
      anchor.position.copy(mark);
      c.mark.copy(mark);
      c.mesh.position.setScalar(0);
    }
    window.applyLivePose(0,cast);
    drum.copy(cast.Taki.prop.position);
  }
  function leave(){
    for(const [texture,encoding] of textures)texture.encoding=encoding;
    for(const {node,original} of props)node.material=original;
    for(const {c,anchor,strands} of people){
      world.remove(anchor);
      root.add(c.group);
      c.mark.fromArray(window.liveMarks[c.id]);
      for(const b of strands)b.quaternion.copy(b.userData.restQ);
    }
  }
  function update(t,a,b,u,clock,idle,directed,practice){
    for(const {c,mark} of people){
      c.group.position.copy(mark);
      c.group.updateMatrixWorld(true);
      c.inv.copy(c.group.matrixWorld).invert();
    }
    // Keep the native wrist, microphone and stick constraints for the whole
    // practice take. Directed shots and the monitor retain the authored pose.
    if(practice||idle||a<show.cuts[1])sampleMotion(clock,idle?null:t,null,true);
    else window.applyLivePose(t,cast);
    for(const {c,strands,start,mark} of people){
      if(practice&&!idle){
        // Foot targets and hand-held gear use the same local frame. Keep
        // their relative movement and remove the shot's common translation.
        const [left,right]=c.markers,goals=c.goals;
        v.fromArray(goals).lerp(other.fromArray(goals,4),.5);
        other.copy(left.v).lerp(right.v,.5).sub(mark);
        v.sub(other);
        // Two closeups lift the entire subject, including both shoes.
        v.y=c.id==='Taki'||c.id==='Soyo'?
          -Math.max(0,Math.min(left.v.y-mark.y-goals[1],right.v.y-mark.y-goals[5])):0;
        c.group.position.add(v);
        if(c.sticks){
          c.prop.position.copy(drum).sub(v);
          if(chair)chair.position.z=0;
        }
      }
      v.fromArray(hair,start+a*3).lerp(other.fromArray(hair,start+b*3),u);
      const angle=v.length();
      if(angle)v.divideScalar(angle);
      for(const bone of strands){
        const strength=/HairF/.test(bone.name)?.12:/_M_SHair/.test(bone.name)?.5:.78;
        q.setFromAxisAngle(v,angle*strength);
        bone.quaternion.copy(q).multiply(bone.userData.restQ);
      }
      c.group.updateMatrixWorld(true);
    }
    stands.update(practice?0:t);
  }
  const contacts=createStageContacts(T,cast,show);
  return {cast,update:practiceCuts(T,show,cast,update,contacts),enter,leave};
}

async function roseliaBand(T,world,tools,effects,show,renderer,track){
  const cast=await tools.makeCast(world,show);
  const actors=Object.values(cast);
  const [props,pass]=await Promise.all([
    tools.makeProps(world,cast,effects),createCastPass({T,cast,renderer},track)
  ]);
  const profiles=actors.map((actor,i)=>{
    const lids=[];
    for(const mesh of actor.skins){
      for(const key of ['close_l','close_r']){
        const index=mesh.morphTargetDictionary?.[key];
        if(index!==undefined)lids.push({mesh,index});
      }
    }
    return {actor,lids,layout:roseliaPractice(T,actor,show,props),
      period:[4.6,4.1,5.2,3.8,4.9][i],phase:i*1.83};
  });
  const tilt=new T.Quaternion(),undo=new T.Quaternion(),angles=new T.Euler();
  let lastIdle=null;
  function update(t,a,b,u,clock,idle,directed,practice){
    if(idle)lastIdle=clock;
    const rest=lastIdle===null?0:1-T.MathUtils.smoothstep(t,0,.7);
    for(const {actor,layout,lids,period,phase} of profiles){
      let gap;
      if(practice||idle)gap=layout.pose(a,b,u,practice);
      else actor.update(a,b,u);
      if(!directed||idle)actor.group.visible=true;
      const weight=gap ? .6*Math.min(1,(a+u-gap.from)/15,(gap.to-a-u)/15) : rest;
      if(!weight)continue;
      const beat=((gap?0:lastIdle)+t)*2*Math.PI/period+phase;
      const look=Math.sin(beat*.53+phase)*weight;
      const {Hips,LUpLeg,RUpLeg,Neck,Head}=actor.byName;
      // Move torso, arms and instruments together. Cancel the tilt at both
      // thighs so the feet stay planted, also on the seated drummer.
      const sway=Math.sin(beat*.72+phase)*weight;
      const reach=actor.name==='Ako'||actor.name==='Rinko' ? .45 : 1;
      tilt.setFromEuler(angles.set(.04*Math.sin(beat)*weight*reach,.045*look*reach,.078*sway*reach));
      undo.copy(Hips.quaternion);
      Hips.quaternion.premultiply(tilt);
      undo.premultiply(tilt.copy(Hips.quaternion).invert());
      LUpLeg.quaternion.premultiply(undo);
      RUpLeg.quaternion.premultiply(undo);
      Neck.rotateX(.11*look);
      Head.rotateY(.045*sway);
      Head.rotateZ(.066*Math.sin(beat-.55)*weight);
      const blink=1-T.MathUtils.smoothstep(Math.abs(beat%(2*Math.PI)-Math.PI),.012,.145);
      for(const {mesh,index} of lids){
        const values=mesh.morphTargetInfluences;
        values[index]=T.MathUtils.lerp(values[index],blink,weight);
      }
      actor.group.updateMatrixWorld(true);
    }
    props.update(t);
    if(practice||idle)for(const {layout} of profiles)layout.fixtures();
  }
  const contacts=createStageContacts(T,cast,show);
  return {cast,pass,update:practiceCuts(T,show,cast,update,contacts),leave:()=>pass.suspend()};
}

async function loadStage(host,track,renderer){
  const {T,offset,cast,root,views}=host;
  const id=track.performance,mygo=id==='mayoiuta';
  const step=(part,task)=>loadPart(id,part,task);
  const {base,tools,show,track:frames,near,hair}=await step('tracks',loadTracks(T,track));
  const world=new T.Scene();
  world.name=id+' stage';
  const stage=await makeConcertStage(T,base,world,id,step);
  const screens=practiceScreens(stage);
  let effects,band,crowd;
  try{
    effects=await step('effects',tools.makeEffects(world,stage));
    crowd=await step('audience',tools.makeAudience(world));
    band=await step('band',mygo?mygoBand(T,world,tools,effects,show,hair,cast,root,host.sampleMotion):
      roseliaBand(T,world,tools,effects,show,renderer,track));
  }catch(error){
    stage.dispose();
    throw error;
  }
  const main=new T.PerspectiveCamera(35,16/9,.01,240);
  const director=new T.PerspectiveCamera(),spectator=new T.PerspectiveCamera();
  const origin=mygo?new T.Vector3(...show.origin):band.cast.Yukina.base;
  const shift=offset.clone().sub(origin),vec=new T.Vector3(),quat=new T.Quaternion();
  const cuts=new Set(show.cuts),seconds=show.cuts.map(f=>f/60);
  const audio=document.getElementById('bgmAudio');
  // The authored opening can be a tight, dark close-up. Frame both rows
  // from the same stage-relative angle until the transport actually starts.
  const idleTarget=origin.clone().add(new T.Vector3(0,.8,-1));
  const [end,fall]=show.fade,[intro,rise]=show.fadeIn||[1.85-.516667,.516667];
  let lastCue=null,lastRelay=-Infinity,revision=stage.revision;

  function enter(){
    performance.mark(id+':mounted');
    band.enter?.();
    root.visible=false;
    views.setCast(id,band.cast);
  }
  function leave(){
    screens.restore();
    lastCue=null;
    revision=stage.revision;
    stage.pause();
    if(world.parent)world.parent.remove(world);
    band.leave();
    root.visible=true;
    renderer.domElement.style.opacity='';
  }
  function prepare(scene,normal,position,pass,extras,clock,practice){
    const directed=views.directed;
    const idle=position===null,t=position??0;
    const f=Math.min(show.frames-1,t*60+1e-6),a=Math.floor(f);
    const b=cuts.has(a+1)?a:Math.min(a+1,show.frames-1),u=f-a;
    if(world.parent!==scene)scene.add(world);
    // Effects, shadows and secondary cameras operate in the package's local
    // coordinate system. Translate the completed stage and view as one unit.
    world.position.setScalar(0);
    world.updateMatrixWorld();
    screens.restore();
    const playing=!idle&&!audio.paused;
    stage.update(t,playing,audio.playbackRate);
    const mode=stage.cue.screen.mode;
    const fallback=practice&&!idle&&mode==='Color';
    const relay=fallback||mode==='MainCamera'||mode==='SubCamera';
    if(fallback)screens.useDirector();
    // A late poster, decoded frame or detail map changes the relay even
    // when the transport is paused. Refresh once, not on every idle draw.
    const shortSeek=!playing&&t!==lastRelay&&Math.abs(t-lastRelay)<1/30;
    if(relay&&(revision!==stage.revision||shortSeek))lastCue=null;
    revision=stage.revision;
    // The packages refresh the screen at 30 Hz. Skip the second pose and
    // effects pass when the monitor will reuse the same frame.
    const refresh=relay&&(stage.cue!==lastCue||Math.abs(t-lastRelay)>=1/30-1e-6);
    lastCue=relay?stage.cue:null;
    let camera,light;
    if(directed||refresh){
      // Render the monitor from the director's unmodified take, including
      // framing offsets and visibility. The package chooses its own sub shots.
      band.update(t,a,b,u,clock,idle,true);
      const source=director;
      let fov;
      if(idle){
        source.position.set(origin.x,origin.y+3.85,origin.z+11.3);
        source.lookAt(idleTarget);
        source.near=.01;
        fov=29;
      }else{
        const i=a*8,j=b*8;
        source.position.fromArray(frames,i).lerp(vec.fromArray(frames,j),u);
        source.quaternion.fromArray(frames,i+3).slerp(quat.fromArray(frames,j+3),u).normalize();
        source.near=near?near[a]:.01;
        fov=T.MathUtils.lerp(frames[i+7],frames[j+7],u);
      }
      source.aspect=normal.aspect;
      source.far=240;
      source.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov/2))*Math.max(1,16/9/source.aspect)));
      source.updateProjectionMatrix();
      source.updateMatrixWorld();
      effects.update(t,source);
      crowd?.update(t,source);
      if(crowd&&!extras)crowd.group.visible=false;
      light=pass?.update?.(t);
      if(refresh)stage.capture(renderer,source);
      if(refresh)lastRelay=t;
      if(directed){
        camera=main.copy(source);
        camera.position.add(shift);
      }
    }
    if(!directed){
      const source=spectator;
      band.update(t,a,b,u,clock,idle,false,practice);
      if(practice)screens.fill();
      if(views.member){
        source.copy(views.eyes(normal.aspect,position,practice?[]:seconds));
        camera=main.copy(source);
        camera.position.add(shift);
      }else{
        camera=normal;
        source.copy(normal);
        source.position.sub(shift);
      }
      source.updateMatrixWorld();
      effects.update(t,source);
      if(crowd)crowd.group.visible=false;
      light=pass?.update?.(t);
    }
    camera.updateMatrixWorld();
    // Camera-specific focus and lens distortion only fit the authored shot.
    if(light&&(idle||!directed))light.grade=false;
    world.position.copy(shift);
    world.updateMatrixWorld();
    const dark=directed&&!idle?T.MathUtils.clamp(Math.max(1-(t-intro)/rise,(t-end)/fall),0,1):0;
    renderer.domElement.style.opacity=dark?String(1-(mygo?dark*dark*(3-2*dark):dark)):'';
    const amount=Math.min(1,light?.intensity??.6);
    return {camera,t,cues:{house:amount,front:amount,rim:.6,side:.5,phase:t,ownStage:true}};
  }
  return {id,cast:band.cast,pass:band.pass,stage,enter,leave,prepare};
}

export function createConcertShows(host,onChange,onError){
  const tracks=new Map(window.BGM_LIST.filter(t=>t.show).map(t=>[t.performance,t]));
  const band=createBandRenderer({T:host.T,cast:host.cast,headRest:host.headRest},tracks.get('mayoiuta'));
  const ready=new Map(),pending=new Map();
  let current=null,renderer;
  function load(id){
    if(!renderer||!tracks.has(id)||ready.has(id)||pending.has(id))return;
    const task=loadStage(host,tracks.get(id),renderer).then(value=>ready.set(id,value))
      .catch(error=>onError(id,error)).finally(()=>{pending.delete(id);onChange()});
    pending.set(id,task);
    onChange();
  }
  function select(id){
    const next=ready.get(id)||null;
    if(current===next)return;
    current?.leave();
    current=next;
    if(current?.pass)band.suspend();
    if(current)current.enter();
    else host.views.setCast('mayoiuta',host.cast);
  }
  function start(target,id){
    renderer=target;
    band.start(renderer,id!=='firebird');
    load(id);
  }
  function suspend(){
    select(null);
    band.suspend();
  }
  return {start,select,suspend,band,load,loading:id=>pending.has(id),duration:id=>tracks.get(id)?.show.duration,
    get current(){return current}};
}
