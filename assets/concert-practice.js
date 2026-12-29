// The show packages are immutable. Keep the authored poses and LED cues for
// the director, including when that view is being relayed to the stage.
export function practiceScreens(stage){
  let main,stairs;
  stage.root.traverse(({material})=>{
    if(material?.name==='Main screen')main=material.uniforms;
    if(material?.name==='Stair screen')stairs=material.uniforms;
  });
  function panel(u){
    const keys=['mode','source','brightness','contrast','fade','scroll'].filter(k=>u[k]);
    const save=()=>({values:keys.map(k=>u[k].value),tint:u.tint.value.clone()});
    const apply=state=>{
      keys.forEach((k,i)=>u[k].value=state.values[i]);
      u.tint.value.copy(state.tint);
    };
    const opening=save();
    let original=null;
    return {
      restore(){if(original){apply(original);original=null}},
      override(){original=save()},
      showOpening(){original=save();apply(opening)}
    };
  }
  const screen=panel(main),steps=panel(stairs);
  return {
    // The package only rewrites uniforms on a cue change. Restore even when
    // switching view on a paused frame or seeking within the same cue.
    restore(){screen.restore();steps.restore()},
    fill(){
      const {r,g,b}=stairs.tint.value;
      if(stairs.mode.value===0&&Math.max(r,g,b)<=.1)steps.showOpening();
    },
    useDirector(){
      // Same settings as the packages' MainCamera cues. Remove the authored
      // solid tint, which would multiply a camera image by black in 489.
      screen.override();
      main.mode.value=2;
      main.tint.value.setRGB(1,1,1);
      main.brightness.value=.2;
      main.contrast.value=0;
      main.source.value=stage.feed;
    }
  };
}

function heldBones(actor){
  const held=[];
  actor.byName.Hips.traverse(node=>{
    if(node.isBone&&!actor.byName[node.name])held.push(node);
  });
  return held;
}

// The 489 microphone is animated as a sibling of the rig. A straight blend
// in stage space cuts through the palm when the wrist swings in an arc.
function microphoneGrip(T,{byName:{LHand},prop}){
  const grip=new T.Matrix4(),inverse=new T.Matrix4(),scale=new T.Vector3();
  const pose=()=>({p:new T.Vector3(),q:new T.Quaternion()});
  const saved={before:pose(),after:pose(),current:pose()};
  function read(side){
    grip.copy(LHand.matrixWorld).invert().multiply(prop.matrixWorld);
    grip.decompose(saved[side].p,saved[side].q,scale);
  }
  function blend(side,weight){
    const {p,q}=saved.current;
    grip.compose(p.lerp(saved[side].p,weight),q.slerp(saved[side].q,weight),scale);
    LHand.updateWorldMatrix(true,false);
    grip.premultiply(LHand.matrixWorld).premultiply(inverse.copy(prop.parent.matrixWorld).invert());
    grip.decompose(prop.position,prop.quaternion,scale);
  }
  return {read,blend};
}

// Bridge two takes in song time, never relative to the last rendered frame.
// This keeps pause, backwards seeks and clients with different FPS in sync.
export function practiceCuts(T,show,cast,sample,contacts){
  const cuts=show.cuts.filter(f=>f>0&&f<show.frames);
  const windows=cuts.map((cut,i)=>{
    const radius=Math.min(10,(cut-(cuts[i-1]??0)-1)/2,((cuts[i+1]??show.frames)-cut-1)/2);
    return {cut,start:cut-1-radius,end:cut+radius};
  });
  const poses=Object.values(cast).map(c=>{
    const {Hips,Head,LHand,RHand,LFoot,RFoot}=c.byName;
    const held=c.path?[c.prop,...(c.sticks??[])]:heldBones(c);
    const nodes=[c.group,Hips,...(c.path??c.bones),c.pickMesh,...held];
    const transforms=[...new Set(nodes.filter(Boolean))].map(node=>({
      node,before:{p:node.position.clone(),q:node.quaternion.clone()},
      after:{p:node.position.clone(),q:node.quaternion.clone()}
    }));
    // Metres per source frame. A normal drum stroke is faster than a step.
    const roots=held.filter(n=>c.path||[Hips,LHand,RHand].includes(n.parent));
    const probes=[[Hips,.018],[Head,.025],[LFoot,.03],[RFoot,.03],[LHand,.08],[RHand,.08],
      ...roots.map(node=>[node,node===c.prop||node.parent===Hips ? .045 : .08])]
      .filter(([node])=>node).map(([node,limit])=>({node,limit,p:new T.Vector3()}));
    return {c,transforms,probes,mic:c.id==='Tomori'?microphoneGrip(T,c):null};
  });
  const point=new T.Vector3();
  let cached=null;
  function endpoints(seam,clock){
    // Cache just one cut. Only bridge a performer whose take actually jumps,
    // leaving the other musicians' picking, fingering and timing intact.
    for(const side of ['before','after']){
      const frame=side==='before'?seam.cut-1:seam.cut;
      sample((frame+1e-6)/60,frame,frame,0,clock,false,false,true);
      for(const pose of poses){
        if(side==='before'){
          for(const {node,p} of pose.probes)node.getWorldPosition(p);
        }else{
          pose.bridge=pose.probes.some(({node,p,limit})=>node.getWorldPosition(point).distanceTo(p)>limit);
          if(!pose.bridge)continue;
        }
        pose.mic?.read(side);
        for(const entry of pose.transforms){
          entry[side].p.copy(entry.node.position);
          entry[side].q.copy(entry.node.quaternion);
        }
      }
    }
    cached=seam;
  }
  function update(t,a,b,u,clock,idle,directed,practice=false){
    const f=a+u;
    const seam=practice&&!idle&&windows.find(w=>w.start<f&&f<w.end);
    if(seam&&seam!==cached)endpoints(seam,clock);
    sample(t,a,b,u,clock,idle,directed,practice);
    if(seam)bridgeCut(seam,f);
    if(practice)contacts?.(f);
  }
  function bridgeCut(seam,f){
    const fraction=T.MathUtils.smoothstep(f,seam.start,seam.end);
    const weight=f<seam.cut?fraction:1-fraction;
    const side=f<seam.cut?'after':'before';
    for(const {c,transforms,bridge,mic} of poses){
      if(!bridge)continue;
      mic?.read('current');
      for(const entry of transforms){
        const {node}=entry,{p,q}=entry[side];
        node.position.lerp(p,weight);
        node.quaternion.slerp(q,weight);
      }
      mic?.blend(side,weight);
      c.group.updateMatrixWorld(true);
    }
  }
  return update;
}

// Continuous takes from the 187 export, in 60 Hz source frames. Use complete
// two- or four-beat phrases. Keep each player's own grip and playing style.
const phrases={
  Lisa:[[5139,96],[5353,96]],
  Sayo:[[5131,96],[6923,96]],
  Ako:[[3341,192]],
  Rinko:[[3368,192]]
};
// Only replace the singer's hidden transitions. Preserve the open palms
// in the next shot at 1068 and keep her expressions on the song clock.
const vocals=new Map([[845,[461,684]],[1305,[3274,3534]],[6593,[6026,6136]]]);
function playingFrames(T,name,gap,f){
  if(name==='Yukina'&&gap){
    const start=gap.from+1,span=vocals.get(start);
    if(!span)return null;
    const at=span[0]+(f-start)*(span[1]-span[0])/(gap.to-start);
    const frame=Math.floor(at);
    return [frame,frame+1,at-frame];
  }
  if(!gap||gap.to-gap.from<=2||!phrases[name])return null;
  if(gap.to<=2468){
    // Keyboard intro. The guitars and drums have not entered yet.
    if(name!=='Rinko'||gap.to!==1440)return null;
    const frame=Math.floor(f)+576;
    return [frame,frame+1,f%1];
  }
  const takes=phrases[name];
  const [start,length]=takes[gap.from>=4800?takes.length-1:0];
  const phase=T.MathUtils.euclideanModulo(f-start,length);
  // Ease across the loop seam, keeping the original downbeats on the clock.
  const edge=5;
  if(phase<edge||phase>=length-edge){
    const x=phase<edge?phase:phase-length;
    return [start+length-edge,start+edge,T.MathUtils.smoothstep(x,-edge,edge)];
  }
  const frame=start+Math.floor(phase);
  return [frame,frame+1,phase%1];
}

// Hidden Roselia tracks hold one frame from either side of a gap and jump
// halfway through it. Recover the intervals from the original visibility mask.
export function roseliaPractice(T,actor,show,props){
  const {group,byName,base,name}=actor;
  const {Head,Hips,LFoot,RFoot}=byName;
  const headScale=Head.scale.clone();
  const stand=group.getObjectByName('MicStand_'+name);
  const instruments=group.children.filter(o=>o.isBone);
  const fixed=[stand,...stand.children,...instruments];
  const anchors=fixed.map(node=>({node,p:node.position.clone(),q:node.quaternion.clone(),s:node.scale.clone()}));
  const left=new T.Vector3(),right=new T.Vector3();
  function stance(){
    LFoot.getWorldPosition(left);
    RFoot.getWorldPosition(right);
    return group.worldToLocal(left.lerp(right,.5));
  }
  function reset(){
    group.visible=true;
    group.position.copy(base);
    group.scale.setScalar(1);
    Head.scale.copy(headScale);
  }
  const gaps=[];
  let start=null;
  for(const frame of show.cuts){
    actor.update(frame,frame,0);
    if(!group.visible)start??=frame;
    else if(start!==null){
      gaps.push({from:Math.max(0,start-1),to:frame});
      start=null;
    }
  }
  // In the 187 export the leg solve at 70.300 s is corrupt for a single
  // frame. The other two performers are already bridging a longer gap here.
  if(show.frames===8276&&['Yukina','Sayo','Ako'].includes(name)){
    gaps.push({from:4217,to:4219});
  }
  // The package can only sample props for the whole band. Cache the local
  // transforms we borrow, then restore this player's part after the normal
  // song-time prop pass. Include straps, sticks, pedals and moving keys.
  const held=heldBones(actor);
  for(const root of instruments)root.traverse(node=>{
    if(node!==root&&node.isBone)held.push(node);
  });
  const gear=new Map(),p=new T.Vector3(),q=new T.Quaternion();
  function gearAt(frame){
    if(gear.has(frame))return gear.get(frame);
    const data=new Float32Array(held.length*7);
    actor.update(frame,frame,0);
    reset();
    props.update((frame+1e-6)/60);
    held.forEach((node,i)=>{
      node.position.toArray(data,i*7);
      node.quaternion.toArray(data,i*7+3);
    });
    gear.set(frame,data);
    return data;
  }
  const faces=actor.skins.filter(mesh=>mesh.morphTargetInfluences).map(mesh=>({
    values:mesh.morphTargetInfluences,saved:new Float32Array(mesh.morphTargetInfluences.length)
  }));
  actor.update(0,0,0);
  reset();
  const home=stance().clone();
  const intro={from:79,to:1440};
  let first,last,blend;
  return {
    pose(a,b,u,practice){
      const f=a+u;
      const gap=gaps.find(g=>g.from<f&&f<g.to);
      const original=gap?[gap.from,gap.to,T.MathUtils.smoothstep(f,gap.from,gap.to)]:[a,b,u];
      // The opening has Lisa's palm inside the bass, even in the two
      // neighbouring takes. Use her first closed grip until the verse.
      const ready=practice&&show.frames===8276&&name==='Lisa'&&a<intro.to;
      const take=ready?[1440,1440,0]:show.frames===8276&&gap&&a>gap.from&&playingFrames(T,name,gap,f);
      const frames=take||original;
      first=last=null;
      if((take||gap)&&held.length){
        first=gearAt(frames[0]);
        last=gearAt(frames[1]);
        blend=frames[2];
      }
      if(take){
        // Keep expressions and mouth shapes on the original timeline.
        actor.update(...original);
        for(const {values,saved} of faces)saved.set(values);
      }
      actor.update(...frames);
      if(take)for(const {values,saved} of faces){
        for(let i=0;i<values.length;i++)values[i]=saved[i];
      }
      reset();
      const feet=stance();
      Hips.position.x+=home.x-feet.x;
      Hips.position.z+=home.z-feet.z;
      if(ready)return a>intro.from?intro:null;
      return take?null:gap;
    },
    fixtures(){
      if(first)for(let i=0;i<held.length;i++){
        const at=i*7;
        held[i].position.fromArray(first,at).lerp(p.fromArray(last,at),blend);
        held[i].quaternion.fromArray(first,at+3).slerp(q.fromArray(last,at+3),blend);
      }
      // Stands, drum and keyboard have independent framing tracks. Preserve
      // the animated children (keys, cymbals and pedals) of the fixed roots.
      for(const {node,p,q,s} of anchors){
        node.position.copy(p);
        node.quaternion.copy(q);
        node.scale.copy(s);
      }
    }
  };
}
