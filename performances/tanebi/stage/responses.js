// Cues live on the concert clock. One set of entries drives preparation,
// delivery and release, even if the editor has cut to a different player.
responses=function(T,root,cast){
 const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),wp=o=>o.getWorldPosition(V()),wq=o=>o.getWorldQuaternion(Q());
 const up=V(0,1,0),stage=new T.Group();root.add(stage);
 const steel=new T.MeshStandardMaterial({color:0x30313d,roughness:.5,metalness:.24});
 const grille=new T.MeshStandardMaterial({color:0x878c98});
 const ss=T.MathUtils.smoothstep;
 const specs={
   Anon:{offset:.032,point:[.086,1.285,.251],yaw:.34,parts:[[76.56,78.3],[86.58,88.05],[125.49,126.93],[222.2,227],[244.51,246.34],[254.31,255.49],[264.8,267]]},
   Raana:{offset:.068,point:[-.096,1.281,.243],yaw:-.35,parts:[[75.19,76.14],[96.65,97.62],[118.26,120.79],[217,222.16],[242.82,244.5],[255.54,256.64],[267,270.5]]},
   Taki:{offset:0,point:[.148,1.158,.122],yaw:.85,parts:[[227.1,231.58],[241.39,242.72],[256.58,257.5]]}
 };
 function make(c){
   const {id,byName:b}=c,drum=id==='Taki',side=drum?1:-1;
   const {point,yaw,offset,parts}=specs[id];
   for(const shift of [0,70.737])for(const [a,z] of [[57.22,59.57],[62.88,65.04],[67.41,70.35]])
     if(!(shift && id==='Anon'&&a===57.22))parts.push([a+shift+offset,z+shift+offset]);
   const gate=(t,before,after,hold=0)=>{
     let strength=0;
     for(const [a,z] of parts)
       strength=Math.max(strength,ss(t,a-before,a-hold)-ss(t,z+hold,z+after));
     return strength;
   };
   const approach=t=>gate(t,drum?.50:.66,drum?.50:.63,.09);
   const voice=t=>gate(t,.075,.117);
   // Geometry has no per-frame updates. All components are stage children.
   const stand=new T.Group();stand.name=id+' microphone stand';stage.add(stand);
   const mount=(name,geo,mat,at)=>{
     const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.position.copy(at);stand.add(mesh);return mesh;
   };
   function line(name,r,a,z){
     const tube=mount(name,new T.CylinderGeometry(r,r,a.distanceTo(z),12),steel,a.clone().lerp(z,.5));
     tube.quaternion.setFromUnitVectors(up,z.clone().sub(a).normalize());
   }
   const base=c.mark.clone().add(V(side*(drum?.79:.575),0,drum?.035:.52));
   const top=base.clone().add(V(0,drum?1.18:1.045,0));
   line('pole',.009,base,top);
   for(let i=0;i<3;i++){
     const a=i*Math.PI*2/3;
     line('foot'+i,.007,base.clone().add(V(0,.09,0)),base.clone().add(V(.235*Math.cos(a),.007,.235*Math.sin(a))));
   }
   mount('joint',new T.SphereGeometry(.024,12,8),steel,top);
   const anchor=c.mark.clone().add(V(...point));
   const handle=anchor.clone().add(V(Math.sin(yaw)*.158,-.061,Math.cos(yaw)*.158));
   const head=mount('grille',new T.SphereGeometry(.022,16,10),grille,anchor);
   line('boom',.006,top,handle);line('handle',.016,handle,anchor);
   stand.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});
   function align(t,w){
     if(!w)return;
     const spin=yaw+.032*Math.sin(4.7*t),front=V(Math.sin(spin),.032+.045*Math.sin(t*6.1),Math.cos(spin)).normalize();
     const left=front.clone().cross(up).normalize();
     const face=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(left.clone().cross(front),front.clone().negate(),left));
     const goal=wq(b.Head).slerp(face,w);
     // UTeeth is just behind the lip. Use its actual offset in the supplied head rig.
     const lip=wp(b.UTeeth).sub(wp(b.Head)).applyQuaternion(wq(b.Head).invert()).applyQuaternion(face);
     const headGoal=anchor.clone().addScaledVector(front,-.078-.004*Math.sin(5*t)).add(V(0,drum?.027:.035,0)).sub(lip);
     const turn=(bone,axis,w)=>{
       const rot=Q().slerp(axis,w);
       const parent=wq(bone.parent);
       bone.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
       return rot;
     };
     if(!drum){
       // Tilt the torso and instrument as one before both fretting and picking IK.
       const pivot=wp(b.Spine),neckGoal=headGoal.clone().sub(V(.012*Math.sin(yaw),.076,.019));
       const q=turn(b.Spine,Q().setFromUnitVectors(wp(b.Neck).sub(pivot).normalize(),neckGoal.sub(pivot).normalize()),w);
       pivot.applyMatrix4(c.inv);
       c.prop.position.sub(pivot).applyQuaternion(q).add(pivot);
       c.prop.quaternion.premultiply(q);
     }
     // The drummer stays seated. Turn the neck and head independently of the stick solver.
     const neck=wp(b.Neck);
     turn(b.Neck,Q().setFromUnitVectors(wp(b.Head).sub(neck).normalize(),headGoal.sub(neck).normalize()),w);
     b.Head.quaternion.copy(wq(b.Head.parent).invert().multiply(goal));
   }
   c.backing={stand,head,approach,voice,align};
   return t=>{
    const phase=voice(t);
    // Master mix energy, softened over 25 ms frames. Keep a distinct
    // lead/lag for each mouth. This is a vowel approximation, not stems.
    const f=(t+(drum?.038:c.id==='Anon'?.016:-.008))*40,i=Math.floor(f);
    const [energy,bright]=liveVoice.map(a=>((a[i]||0)*(1-f+i)+(a[i+1]||0)*(f-i))*.01);
    const level=phase*(.37+.58*energy);
    const vowel=[level*(.96-.24*bright),level*.13*bright,level*.13*(1-bright),
                 level*.22*bright,level*.19*(1-bright)];
    for(const {skin,active} of c.faces)active.forEach((k,i)=>{
      if(k>=14&&k<=18)skin.morphTargetInfluences[i]=vowel[k-14];
    });
   };
 }
 const trio=[make(cast.Raana),make(cast.Anon),make(cast.Taki)];
 return (t,enabled)=>{stage.visible=enabled;if(enabled)for(const player of trio)player(t)};
};
