 function loadPose(f) {
   for(const c of Object.values(cast)){
     c.group.rotation.y=0;
     c.group.position.copy(c.mark);c.mesh.position.setScalar(0);
     c.group.updateWorldMatrix(true,false);c.inv.copy(c.group.matrixWorld).invert();
   }
   applyLivePose(f/60,cast);
   for(const c of Object.values(cast))c.feet.copy(c.markers[0].v).lerp(c.markers[1].v,.5).sub(c.mark);
   correct(cast,f/60);
   for(const c of Object.values(cast)){
     c.group.position.y+=c.ground;c.group.updateWorldMatrix(true,false);c.inv.copy(c.group.matrixWorld).invert();
   }
 }
 const left=captureFretting(T,cast);
 const strokes=captureStrokes(T,cast);
 loadPose(0);loadPose(205);
