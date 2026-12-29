// Ordinary-view corrections for the supplied 60 Hz stage packages. Distances
// are metres. Always start from the newly sampled and blended pose, including
// on pause or backwards seeks. Never run these on the monitor's camera pass.
export function createStageContacts(T,cast,show){
  if(show.frames===6229&&cast.Anon)return createSkirtGuard(T,cast.Anon);
  if(show.frames!==8276||!cast.Rinko)return null;
  const keyboard=createKeyboardGuard(T,cast.Rinko),drums=createDrumGuard(T,cast.Ako);
  const stand=createStandGuard(T,cast.Yukina),strings=createStringGuard(T,cast);
  return frame=>{
    keyboard(frame);
    stand(frame);
    drums();
    strings(frame);
  };
}

// The front folds of Anon's skirt swing through the low edge of the guitar
// when she leans forward. Measure the cloth in the guitar's moving frame.
function createSkirtGuard(T,c){
  const waist=c.byName.Skirt_Ctrl;
  const fold=i=>c.byName['Sm_PDSkirt_Skirt_Smesh_'+i+'_0'];
  const front=fold(0),right=fold(7),left=fold(1);
  const relative=new T.Matrix4(),pitch=new T.Quaternion(),axis=new T.Vector3(1,0,0);
  function tilt(bone,angle){
    bone.quaternion.premultiply(pitch.setFromAxisAngle(axis,angle));
    bone.updateMatrixWorld(true);
  }
  return ()=>{
    // Two points on the front pleat, in waist space. The inverse transform
    // puts their depths along the guitar normal, independent of stage marks.
    const m=relative.copy(c.prop.matrixWorld).invert().multiply(waist.matrixWorld).elements;
    const z=m[14]-.087*m[2]+Math.max(.19*m[10]-.32*m[6],.20*m[10]-.40*m[6]);
    if(z<=-.02)return;
    // Angle the right fold back most, tapering across the front so the
    // left knee stays clear. All three roots are resampled every pose.
    const weight=T.MathUtils.smoothstep(z,-.02,.135);
    tilt(right,.50*weight);
    tilt(front,.35*weight);
    tilt(left,.12*weight);
  };
}

// The singer's sweeping left arm must pass in front of the fixed upright.
// The small third arc also covers the lead-in to the borrowed hand gesture.
const sweeps=[
  [3890,3908,3921,3935,.15],
  [5408,5421,5428,5440,.43],
  [6577,6585,6587,6595,.135],
  [6883,6896,6906,6916,.46]
];
function createStandGuard(T,c){
  const arm=c.byName.LArm,axis=new T.Vector3(),turn=new T.Quaternion();
  const smooth=T.MathUtils.smoothstep;
  return frame=>{
    for(const [start,inAt,outAt,end,angle] of sweeps){
      if(frame<=start||frame>=end)continue;
      const weight=smooth(frame,start,inAt)-smooth(frame,outAt,end);
      arm.parent.getWorldQuaternion(turn).invert();
      axis.set(0,1,0).applyQuaternion(turn);
      arm.quaternion.premultiply(turn.setFromAxisAngle(axis,angle*weight));
      arm.updateMatrixWorld(true);
    }
  };
}

// 187's lower keyboard has a fixed playing surface. Finger animation is
// still authored in the moving shot's coordinates. Lift each forearm only
// while a fingertip is over the keys, leaving the waving hand free.
function createKeyboardGuard(T,c){
  const p=new T.Vector3(),pivot=new T.Vector3(),axis=new T.Vector3(),origin=new T.Vector3();
  const q=new T.Quaternion(),rotation=new T.Quaternion();
  const arms=['L','R'].map(side=>({
    fore:c.byName[side+'ForeArm'],
    tips:['Thumb','Index','Middle','Ring','Pinky'].map(name=>c.byName[side+name+'3'])
  }));
  const smooth=T.MathUtils.smoothstep;
  function bend(bone,angle){
    bone.parent.getWorldQuaternion(q).invert();
    axis.set(-1,0,0).applyQuaternion(q);
    bone.quaternion.premultiply(rotation.setFromAxisAngle(axis,angle));
    bone.updateMatrixWorld(true);
  }
  return frame=>{
    c.group.getWorldPosition(origin);
    // Draw the elbow back to make room for the opening underhand arc.
    const back=.26*(smooth(frame,65,77)-smooth(frame,82,93));
    if(back)bend(c.byName.RArm,-back);
    for(const {fore,tips} of arms){
      fore.getWorldPosition(pivot).sub(origin);
      fore.updateWorldMatrix(false,true);
      // The right hand twice returns to the keys from below. Start lifting
      // before the fingertips reach the front edge, then release into the IK.
      let lift=fore===c.byName.RForeArm
        ? 1.05*(smooth(frame,67,82)-smooth(frame,82,95))
          +.84*(smooth(frame,2414,2430)-smooth(frame,2433,2447))
        : 0;
      for(const bone of tips){
        // Sample both ends of the distal phalanx. Include the finger pad
        // and ease in over the front lip of the white keys, in metres.
        for(const x of [0,.023]){
          p.set(x,0,0).applyMatrix4(bone.matrixWorld).sub(origin);
          const target=1.033+.008*smooth(p.z,.276,.296)+.015*smooth(p.z,.35,.385);
          if(p.y>=target||p.z<=.11)continue;
          // On the return from a wave the hand approaches from below.
          // Solve the full arc so the fingers clear the lip on the way up.
          const y=p.y-pivot.y,z=p.z-pivot.z;
          const angle=Math.asin(T.MathUtils.clamp((target-pivot.y)/Math.hypot(y,z),-1,1))-Math.atan2(y,z);
          lift=Math.max(lift,smooth(p.z,.11,.19)*angle);
        }
      }
      if(!lift)continue;
      bend(fore,Math.min(lift,1.05));
    }
  };
}

// In FIRE BIRD the snare is fixed, but the camera takes move the drummer
// relative to it. Lift each forearm with its hand and stick still attached.
function createDrumGuard(T,c){
  const kit=c.group.getObjectByName('PR_Dr_root_jnt');
  const arms=['L','R'].map(side=>({
    elbow:c.byName[side+'ForeArm'],stick:c.group.getObjectByName('Stick_'+side)
  }));
  const origin=new T.Vector3(),pivot=new T.Vector3(),start=new T.Vector3(),shaft=new T.Vector3();
  const axis=new T.Vector3(),inverse=new T.Quaternion(),turn=new T.Quaternion();
  function lift(stick){
    // Both stick meshes extend slightly behind their grip pivot.
    start.set(0,0,-.00427).applyMatrix4(stick.matrixWorld).sub(origin);
    shaft.set(0,0,.39421).applyMatrix4(stick.matrixWorld).sub(origin).sub(start);
    let angle=0;
    for(let i=0;i<=20;i++){
      const u=i/20,x=start.x+shaft.x*u,y=start.y+shaft.y*u,z=start.z+shaft.z*u;
      const radius=Math.hypot(x,z);
      const height=.231*z+.011*T.MathUtils.smoothstep(radius,.15,.174)+.00743
        -1.4*Math.max(0,radius-.19);
      if(height>y)angle=Math.max(angle,(height-y)/Math.max(.15,z-pivot.z));
    }
    return angle;
  }
  return function clearSnare(){
    kit.getWorldPosition(origin);
    // Measured on the SN mesh in metres from PR_Dr_root_jnt. The head
    // rises towards the audience and the outer hoop sits 11 mm above it.
    origin.y+=.6096;
    origin.z+=.410;
    for(const {elbow,stick} of arms){
      stick.updateWorldMatrix(true,false);
      pivot.setFromMatrixPosition(elbow.matrixWorld).sub(origin);
      // The tip moves forward as it rises. Recheck the near edge of the
      // hoop after lifting a steeply angled stick.
      for(let pass=0;pass<2;pass++){
        const angle=lift(stick);
        if(angle<1e-5)break;
        elbow.parent.getWorldQuaternion(inverse).invert();
        axis.set(-1,0,0).applyQuaternion(inverse);
        elbow.quaternion.premultiply(turn.setFromAxisAngle(axis,Math.min(.48,angle*1.08)));
        elbow.updateMatrixWorld(true);
      }
    }
  };
}

// FIRE BIRD, 60 Hz. Only guard the takes where the picking palm sinks
// through the pickups. The neck hand is free to release during backing vocals.
function createStringGuard(T,cast){
  const players=[
    [cast.Lisa,'PR_bass_body_root_jnt',.058,[[6729,6887],[7014,7064],[7669,7683]]],
    [cast.Sayo,'PR_guitar_jnt_root',.055,[[4506,4566],[4802,4811],[5036,5047],[6027,6320]]]
  ].map(([actor,name,depth,ranges])=>({
    body:actor.group.getObjectByName(name),fore:actor.byName.RForeArm,
    palm:actor.byName.RMiddle1,index:actor.byName.RIndex3,depth,ranges
  }));
  const point=new T.Vector3(),arm=new T.Vector3(),axis=new T.Vector3();
  const inverse=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion();
  const smooth=T.MathUtils.smoothstep;
  return frame=>{
    for(const {body,fore,palm,index,depth,ranges} of players){
      let weight=0;
      for(const [a,b] of ranges)weight+=smooth(frame,a-8,a)-smooth(frame,b,b+8);
      if(!weight)continue;
      body.updateWorldMatrix(true,false);
      inverse.copy(body.matrixWorld).invert();
      palm.getWorldPosition(point).applyMatrix4(inverse);
      // Local Y runs along the strings. Taper near the bridge and neck
      // so a flourish beyond the body keeps its original arc.
      weight*=smooth(point.y,.08,.14)*(1-smooth(point.y,.36,.42))
        *(1-smooth(Math.abs(point.x),.09,.14));
      if(!weight)continue;
      // The last downstroke rolls onto the index finger as the palm rises.
      // Keep the pad clear of the pickup even at this steeper wrist angle.
      index.getWorldPosition(arm).applyMatrix4(inverse);
      const clearance=Math.max(depth-point.z,.033-arm.z);
      if(clearance<=0)continue;
      fore.getWorldPosition(arm).applyMatrix4(inverse);
      arm.subVectors(point,arm);
      const radius=Math.hypot(arm.x,arm.y);
      if(radius<1e-5)continue;
      // Rotate the entire forearm, fingers and pick towards body-local +Z.
      // The pose is sampled anew each frame, including on backwards seeks.
      const angle=Math.min(.22,clearance/radius)*weight;
      fore.parent.getWorldQuaternion(q).invert();
      axis.set(arm.y,-arm.x,0).transformDirection(body.matrixWorld).applyQuaternion(q);
      fore.quaternion.premultiply(turn.setFromAxisAngle(axis,angle));
      fore.updateMatrixWorld(true);
    }
  };
}
