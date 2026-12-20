// Tomori, last turn and cues. Keys use the 7th presentation frame clock.
// XYZ are wrist offsets from the shoulder in millimetres, before stage travel.
// The opening swing is inferred under the close-up. F9342–65 and F9374–90
// are distinct beats: first foreshortened toward the lens, then toward the kit.
(()=>{
 const fromFrames=rows=>rows.map(([f,...v])=>[f/30,...v]);
 // Retain a little weight in the mic. The lower arm follows a turn,
 // passes the vertical, then reverses after the torso has already stopped.
 const mic=fromFrames([
   [9184, 86,-366,114, 1], [9195, 88,-378,69, 0],
   [9203,116,-373,21,-6], [9212,145,-352,-41,-13],
   [9220,125,-366,21,-6], [9229,85,-364,141,9],
   [9238, 84,-384,46, 1], [9246,94,-367,-41,-10],
   [9256, 88,-369,120, 5],[9266,96,-379,13,-4],
   [9276, 86,-376,84,4],[9287,85,-381,39,-2],
   [9298, 82,-375,78,1],[9312,76,-380,55,-1],
   [9327, 98,-372,16,-3],[9339,104,-372,69,4],
   [9349, 84,-383,39,0],[9363,76,-378,73,1],
   [9373,93,-373,8,-4],[9382,106,-368,-52,-11],
   [9392,100,-376,31,-4],[9401,84,-378,80,4],
   [9412, 82,-385,33,-1],[9428,81,-380,52,1],
   [9449, 84,-383,42,0],[9471,86,-381,58,1],[9487,84,-383,53,0]
 ]);
 // Wrist XYZ, elbow-pole lateral weight, palm roll (deg), finger closure.
 const free=fromFrames([
   [9184,-75,-365,97,.48,-97,.38],[9195,-78,-377,48,.50,-101,.36],
   [9203,-92,-369,107,.57,-100,.41],[9212,-78,-334,175,.56,-110,.50],
   [9221,-92,-373,87,.51,-102,.43],[9230,-110,-358,-43,.43,-94,.35],
   [9239,-75,-365,75,.54,-102,.39],[9247,-77,-343,155,.61,-106,.46],
   [9256,-97,-377,-4,.47,-96,.35],[9266,-72,-362,122,.55,-106,.42],
   [9276,-89,-380,28,.51,-98,.35],[9287,-83,-368,88,.54,-102,.38],
   [9303,-77,-376,68,.51,-101,.35],[9319,-93,-370,26,.51,-97,.32],
   [9331,-86,-356,109,.58,-99,.42],[9337,-52,-214,174,.81,-91,.60],
   [9342, 103,-59,194,1.35,-86,.76],[9345,146,-42,258,1.48,-110,.88],
   [9350,210, 24,315,1.32,-149,.96],[9354,229,19,302,1.25,-155,.99],
   [9362,232, 28,294,1.2,-156,.96],[9368,191,20,271,1.11,-151,.94],
   [9374,93,30,164,.81,-97,.88],[9378,90,-24,178,.85,-102,.93],
   [9382,64, 52,213,1.57,-116,.98],[9385,37, 89,301,1.86,-133,1],
   [9389, 8, 77,394,1.66,-162,1],[9393,4,66,392,1.48,-166,.99],
   [9400, 5, 69,392,1.42,-165,.98],[9411,7,72,394,1.3,-165,.99],
   [9427,9,63,392,1.26,-163,.97],[9445,9,57,393,1.28,-161,.96],
   [9461,10,61,392,1.30,-162,.98],[9479,8,72,393,1.28,-164,.99],
   [9487,9,70,393,1.29,-164,.98]
 ]);
 const fingers=new WeakMap();
 outroArmKeys=(T,c,t,{V,Q,ss,wp,wq,rotate,solve,curve})=>{
   if(t<=306.16)return;
   const blend=ss(t,306.16,307.33),b=c.byName,rad=Math.PI/180;
   const [lx,ly,lz,lag]=curve(mic,t),[rx,ry,rz,pole,roll,curl]=curve(free,t);
   const basis=(x,z)=>{
     x.normalize();z.projectOnPlane(x).normalize();
     return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z));
   };
   // Solve the hand and the mic as one grip. Limit the angle of the
   // metacarpals to the forearm through the change from swing to arrest.
   c.prop.updateWorldMatrix(true,false);b.LHand.updateWorldMatrix(true,false);
   const grip=b.LHand.matrixWorld.clone().invert().multiply(c.prop.matrixWorld);
   const left=wp(b.LArm).addScaledVector(V(lx,ly,lz),.001);
   const orientation=basis(V(-.271,.286,-.919),V(-.576,.716,.393))
      .multiply(Q().setFromRotationMatrix(grip).invert())
      .premultiply(Q().setFromAxisAngle(V(1,0,0),-lag*rad));
   solve(b.LArm,b.LForeArm,b.LHand,wp(b.LHand).lerp(left,blend),
     V(.72,-1,-.54),wq(b.LHand).slerp(orientation,blend));
   const fore=wp(b.LHand).sub(wp(b.LForeArm)).normalize();
   const knuckle=wp(b.LMiddle1).sub(wp(b.LHand)).normalize(),bend=knuckle.angleTo(fore);
   if(bend>32*rad)rotate(b.LHand,Q().slerp(Q().setFromUnitVectors(knuckle,fore),blend*(1-32*rad/bend)));
   b.LHand.updateWorldMatrix(true,false);
   c.prop.parent.matrixWorld.clone().invert().multiply(b.LHand.matrixWorld).multiply(grip)
     .decompose(c.prop.position,c.prop.quaternion,c.prop.scale);

   const dest=wp(b.RArm).addScaledVector(V(rx,ry,rz),.001);
   const src=wq(b.RHand);
   solve(b.RArm,b.RForeArm,b.RHand,wp(b.RHand).lerp(dest,blend),V(-pole,-1,-.48),src);
   // Pronation belongs in the forearm. The hand follows its axis, so the
   // wrist never folds to compensate for the shortening of the upper arm.
   const dir=wp(b.RHand).sub(wp(b.RForeArm)).normalize();
   const target=basis(dir,V(1,0,0).applyAxisAngle(dir,roll*rad));
   rotate(b.RForeArm,Q().slerp(target.clone().multiply(wq(b.RForeArm).invert()),blend));
   b.RHand.quaternion.copy(wq(b.RForeArm).invert().multiply(src.slerp(target,blend)));
   if(!fingers.has(c)){
     const key=(f,i)=>Q().fromArray(c.pose,f*c.stride+3+i*4).normalize();
     fingers.set(c,c.path.flatMap((node,i)=>/^R(Thumb|Index|Middle|Ring|Pinky)/.test(node.name)
       ?[[node,key(3761,i),key(4940,i)]]:[]));
   }
   for(const [node,open,closed] of fingers.get(c))
     node.quaternion.slerp(open.clone().slerp(closed,curl),blend);
   return true;
 };
})();
