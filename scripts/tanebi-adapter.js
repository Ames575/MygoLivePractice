// Included by import-tanebi.py inside the private concert closure.
window.createTanebi = function(T, cast, stageRoot, offset) {
  const score=songScore, delay=.038, original=false, {clamp}=T.MathUtils;
  const V=(...args)=>new T.Vector3(...args), correct=createMayoContacts(T);
  const camera=new T.PerspectiveCamera(36,1,.01,160);
  const extras=new T.Group();
  extras.name='焚音打';
  stageRoot.add(extras);
  const actors=Object.values(cast);
  // The native 489 rig has the same topology but omits unused expressions.
  // Extend the stage meshes only, leaving the audience clones intact.
  const colors=new Map(), rest=[];
  stageRoot.traverse(o=>{
    const color=o.isDirectionalLight?o.color:o.isSprite?o.material.color:null;
    if(color)colors.set(color,color.clone());
  });
  for(const c of actors){
    c.group.position.copy(c.mark);
    c.group.traverse(o=>{
      const p=o.position.clone(),q=o.quaternion.clone(),s=o.scale.clone(),visible=o.visible;
      rest.push(()=>{o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);o.visible=visible});
    });
    for(const f of c.faces){
      const g=f.skin.geometry, extra=faceExtra[c.id]?.[f.skin.name];
      if(!extra)continue;
      const k=g.attributes.position.count*3;
      const bytes=fflate.unzlibSync(Uint8Array.from(atob(extra.blob),ch=>ch.charCodeAt(0)));
      const buf=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
      if(buf.length!==k*extra.ids.length)throw new Error('Unexpected face geometry for '+c.id);
      extra.ids.forEach((id,i)=>{
        const target=new T.BufferAttribute(buf.subarray(i*k,(i+1)*k),3);
        target.name='tanebi'+id;
        g.morphAttributes.position.push(target);
      });
      f.active=f.active.concat(extra.ids);
      f.skin.updateMorphTargets();
    }
  }
  // LOAD_POSE
  // Practice mode uses the simulator's adjustable slots. The reference
  // stance stays fixed while the hands, turns and jump heights still animate.
  const anchors=new Map(actors.map(c=>[c,{
    origin:(c.sticks?c.prop.position:c.feet).clone(),height:0
  }]));
  const strings=createTanebiStrings(T,cast,score,strokes,left);
  const drums=createTanebiDrums(T,cast.Taki,score);
  const sing=createTanebiSinger(T,cast,score);
  const flowTurn=createTurnFlow(T,cast.Tomori), trialOutro=createCastOutro(T,cast);
  const stabilizeArms=createLimbRoll(T,cast), ensemble=responses(T,extras,cast);
  const rig=createLiveCamera(T,camera,cast,extras,score,stageRoot);
  // GROOVE
  const stands=actors.filter(c=>c.backing).map(c=>c.backing.stand);
  let previous=null, beat, shot, concert;
  function practice(c,m){
    const {origin,height}=anchors.get(c);
    const p=c.group.position.set(m.cx-origin.x,height,m.cz-origin.z);
    if(c.backing){
      // Translate the fixed stand by the same amount as its stage mark.
      const stand=c.backing.stand;
      stand.position.set(p.x-offset.x-c.mark.x,-c.mark.y,p.z-offset.z-c.mark.z);
      stand.updateMatrix();
    }
  }
  function sample(audioTime,aspect,performing=true) {
    if(previous===audioTime && camera.aspect===aspect && concert===performing)return;
    concert=performing;
    for(const stand of stands){
      stand.position.setScalar(0);
      stand.updateMatrix();
    }
    camera.aspect=aspect;
    extras.visible=true;
    // During the vocal break both of Raana's hands target the stand's
    // world-space grille. Keep it in the same space as the wrists until IK ends.
    extras.position.setScalar(0);
    const t=audioTime-delay;
    beat=grid(t);
    loadPose(207-16*Math.cos(beat*Math.PI/8));
    groove(beat,t);
    strings(t,beat);
    drums(t);
    sing(t,beat);
    flowTurn(audioTime);
    trialOutro(audioTime);
    ensemble(audioTime,true);
    stabilizeArms(true);
    liveExpressions(T,cast,audioTime);
    // The live edit mixes absolute points with bone targets. Resolve them
    // together in stage space, then move both camera and actors exactly once.
    shot=rig.live(audioTime);
    extras.position.copy(offset);
    camera.position.add(offset);
    camera.updateMatrixWorld();
    for(const c of actors){
      c.group.position.add(offset);
      anchors.get(c).height=c.group.position.y-c.mark.y;
    }
    previous=audioTime;
  }
  function light(update) {
    const cues=update(cast,Math.max(0,previous-delay)%(liveDuration-.1),concert,beat);
    rig.light(previous,beat,true,shot.wide||(shot.target==='All'&&shot.code!=='S'));
    return cues;
  }
  function reset(){
    extras.visible=false;
    ensemble(0,false);
    stabilizeArms(false);
    rig.light(0,0,false,false);
    for(const [color,value] of colors)color.copy(value);
    for(const restore of rest)restore();
    previous=null;
  }
  reset();
  return {duration:score.length,cuts:liveEdit.map(row=>row[0]/30),camera,sample,practice,light,reset,
          get shot(){return shot},get active(){return previous!==null}};
};
