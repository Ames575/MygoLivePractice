// The gesture solvers specify palm targets. A palm direction does not fix the
// roll of either link. Transfer twist along the actual parent-to-child axes.
// The inverse applied to each child keeps its world rotation and joint centre.
createLimbRoll=function(T,cast){
 const Q=()=>new T.Quaternion();
 const sides=[],helpers=[],bands=[];
 // Interpose the rig's own half-angle helper where an elbow mixes two
 // rotations. A straight matrix blend between opposing rotations can map
 // an entire ring of vertices to a line. Preserve total weight and the
 // first moment of the weights, and leave unrelated influences untouched.
 for(const c of Object.values(cast))for(const s of c.skins){
   const bones=s.skeleton.bones,g=s.geometry,{skinIndex:ix,skinWeight:wt}=g.attributes;
   let fresh;
   for(const side of ['L','R']){
     const [a,e,m]=['Arm','ForeArm','ForeArm_Twist'].map(n=>bones.indexOf(c.byName[side+n]));
     if(Math.min(a,e,m)<0)continue;
     for(let k=0;k<ix.array.length;k+=4){
       let l=0,r=0,h=0;
       for(let j=k;j<k+4;j++){
         const i=ix.array[j],w=wt.array[j];
         if(i===a)l+=w;else if(i===e)r+=w;else if(i===m)h+=w;
       }
       if(l+r+h<.99999||Math.min(l,r)<.001)continue;
       if(!fresh){fresh=[ix.clone(),wt.clone()];bands.push({g,old:[ix,wt],fresh})}
       const share=.90*Math.min(l,r);
       fresh[0].setXYZW(k/4,a,e,m,0);
       fresh[1].setXYZW(k/4,l-share,r-share,h+2*share,0);
     }
   }
 }
 let active=false;
 for(const [id,c] of Object.entries(cast))for(const side of ['L','R']){
   const bone=name=>c.byName[side+name],a=bone('Arm'),e=bone('ForeArm'),h=bone('Hand');
   if(id==='Tomori'||id==='Raana'&&side==='R')sides.push([a,e,h,e.position.clone().normalize(),h.position.clone().normalize(),id==='Tomori']);
   for(const [joint,name] of [[a,'Arm'],[e,'ForeArm'],[h,'Wrist']]){
     const helper=bone(name+'_Twist_dmy');
     if(helper)helpers.push([joint,helper]);
   }
 }
 const twist=n=>{
   const q=n.quaternion.clone().multiply(n.userData.restQ.clone().invert());
   return 2*Math.atan2(q.w<0?-q.x:q.x,Math.abs(q.w));
 };
 function share(parent,child,axis,angle){
   const r=Q().setFromAxisAngle(axis,angle);
   parent.quaternion.multiply(r);child.quaternion.premultiply(r.invert());
 }
 return function(live){
   if(live!==active){
     active=live;
     for(const {g,old,fresh} of bands){
       const [ix,wt]=live?fresh:old;
       g.setAttribute('skinIndex',ix);g.setAttribute('skinWeight',wt);
     }
   }
   if(!live)return;
   for(const [arm,elbow,hand,upper,lower,singer] of sides){
     const a=twist(arm),e=twist(elbow),h=twist(hand);
     const w=singer?1:T.MathUtils.smoothstep(Math.abs(h),.95,1.68);
     share(elbow,hand,lower,w*(-.28*e+.58*h-.1*a));
     share(arm,elbow,upper,w*(.43*e+.20*h-.25*a));
   }
   // Helpers inherited from the standing performance are no longer valid
   // after IK. Halfway from the parent bind frame to the new distal frame.
   for(const [joint,helper] of helpers){
     const back=joint.quaternion.clone().invert().multiply(joint.userData.restQ);
     helper.quaternion.identity().slerp(back,.5).multiply(helper.userData.restQ);
   }
 };
};
