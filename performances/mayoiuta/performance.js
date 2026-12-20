((assets)=>{
'use strict';
const T=THREE, V=T.Vector3,Q=T.Quaternion, M=T.Matrix4;
const unpack=txt=>{const x=atob(txt),a=new Uint8Array(x.length);for(let i=0;i<x.length;i++)a[i]=x.charCodeAt(i);return fflate.unzlibSync(a)};
const read=(v,Type=Float32Array)=>{const d=unpack(v);return new Type(d.buffer,d.byteOffset,d.byteLength/Type.BYTES_PER_ELEMENT)};
function delta(v,stride){const a=read(v,Int16Array);for(let i=stride;i<a.length;i++)a[i]+=a[i-stride];return a}
const maps={},loader=new T.TextureLoader();
function texture(key){
 if(!maps[key])maps[key]=new Promise((resolve,reject)=>{
  loader.load('data:image/webp;base64,'+assets.tex[key],t=>{
    t.name=key;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    t.encoding=T.LinearEncoding;resolve(t);delete assets.tex[key];
  },undefined,reject);
 });
 return maps[key];
}
async function person(id){
 const d=assets.actors[id],r=d.rig;
 const group=new T.Group(),mesh=new T.Group();
 mesh.name=id+'_Rig';group.add(mesh);group.name=id;
 const bones=r.names.map((nm,i)=>{
  const b=new T.Bone();b.name=nm;
  b.position.fromArray(r.t[i]);b.quaternion.fromArray(r.q[i]).normalize();b.scale.fromArray(r.s[i]);
  b.userData={rest:b.position.clone(),restQ:b.quaternion.clone(),restScale:b.scale.clone()};
  return b;
 });
 const byName={};
 bones.forEach((b,i)=>{byName[b.name]=b;(r.parents[i]<0?mesh:bones[r.parents[i]]).add(b)});
 mesh.updateMatrixWorld(true);
 const shoulderRest=new M().extractRotation(byName.LShoulder.matrixWorld).invert();
 const faces=[],skins=[];
 await Promise.all(d.meshes.map(async (m,i)=>{
   const g=new T.BufferGeometry(),attr=(n,a,k)=>g.setAttribute(n,new T.BufferAttribute(a,k));
   attr('position',read(m.xyz),3);attr('normal',read(m.normal),3);attr('uv',read(m.uv),2);
   attr('skinIndex',read(m.joints,Uint16Array),4);attr('skinWeight',read(m.weights),4);
   g.setIndex(new T.BufferAttribute(read(m.idx,Uint16Array),1));
   const morph=!!m.delta;
   if(morph){
     const buf=read(m.delta),k=g.attributes.position.count*3;
     g.morphTargetsRelative=true;g.morphAttributes.position=m.active.map((t,j)=>{
        const a=new T.BufferAttribute(buf.subarray(j*k,(j+1)*k),3);a.name=d.channels[t];return a;
     });
   }
   const mats=await Promise.all(m.parts.map(async (part,k)=>{
      const [tex,shade]=await Promise.all([texture(part.texture),texture(part.shade)]);
      const mask=part.alpha==='MASK',blend=part.alpha==='BLEND';
      const mat=new T.MeshPhongMaterial({name:part.material,skinning:true,morphTargets:morph,
         map:tex,specular:0x000000,alphaTest:mask?.48:0,transparent:blend,depthWrite:!blend,side:part.cull===0?T.DoubleSide:T.FrontSide});
      mat.onBeforeCompile=(program)=>{
        program.uniforms.inkTone={value:shade};
        program.uniforms.celInfo={value:new T.Vector4(...part.cel)};
        program.uniforms.skinTint={value:/^face|^eye/i.test(m.name)?0.39:1};
        program.fragmentShader='uniform sampler2D inkTone;uniform vec4 celInfo;uniform float skinTint;\n'+program.fragmentShader.replace('#include <envmap_fragment>',`
          vec3 src=diffuseColor.rgb;
          vec3 low=texture2D(inkTone,vUv).rgb;
          vec3 L=normalize(mat3(viewMatrix)*vec3(-0.53,0.83,0.42));
          float nl=dot(L,normal);
          float d=max(0.015,celInfo.y);
          float light=smoothstep(celInfo.x-d,celInfo.x+d,nl);
          vec3 color=mix(src,low,(1.0-light)*0.79*skinTint);
          color*=0.965+0.052*max(0.0,nl);
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
          float rim=smoothstep(celInfo.w-.14,celInfo.w+.08,1.0-facing);
          color+=vec3(.41,.61,.83)*celInfo.z*rim*(.3+.7*max(nl,0.0));
          color*=1.0-.23*skinTint*(1.0-smoothstep(.0,.105,facing));
          outgoingLight=clamp(color,0.,1.);
        `);
      };
      return mat;
   }));
   m.parts.forEach((p,j)=>g.addGroup(p.start,p.count,j));
   const skin=new T.SkinnedMesh(g,mats.length===1?mats[0]:mats);
   skin.name=m.name;skin.frustumCulled=false;
   const ib=read(m.bind),nodes=r.skins[i].map(j=>bones[j]);
   const skeleton=new T.Skeleton(nodes,nodes.map((b,k)=>new M().fromArray(ib,16*k)));
   skin.bind(skeleton,new M());mesh.add(skin);skins.push(skin);
   if(morph)faces.push({skin,active:m.active});
 }));
 const path=d.targets.map(k=>byName[k]),stride=3+4*path.length,alt=d.alt.map(j=>path[j]);
 const c={group,mesh,id,bones,byName,aliases:r.names,skins,faces,shoulderRest,
          path,alt,stride,pose:delta(d.pose,stride),off:delta(d.off,4*alt.length),
          high:d.high.map(n=>byName[n]),facial:read(d.facial,Uint16Array),goals:read(d.goals),
          markers:Array.from({length:4},()=>({v:new V(),w:0}))};
 delete assets.actors[id];
 return c;
}
window.bandFactory={person};
const meta=assets.meta,track=read(assets.track);delete assets.track;
const cutSet=new Set(meta.cuts);
const frame=t=>{const f=Math.max(0,Math.min(meta.N-1,t*60)),lo=Math.floor(f),hi=Math.min(meta.N-1,lo+1);return [lo,hi,cutSet.has(hi)?0:f-lo]};
window.liveDuration=meta.N/60;window.liveCuts=meta.cuts.map(n=>n/60);
window.liveProps=true;window.liveMarks=meta.marks;window.liveStart=0;window.ikOn=true;
const tmp=new Q(),P=new V();
function gear(o,j,a,b,u){
 const k=(j*meta.N+a)*8,l=(j*meta.N+b)*8;
 o.position.fromArray(track,k).lerp(P.fromArray(track,l),u);
 o.quaternion.fromArray(track,k+3).slerp(tmp.fromArray(track,l+3),u).normalize();
 return track[k+7];
}
window.liveCamera=function(t,cam){
 const [a,b,u]=frame(t),f=gear(cam,7,a,b,u);
 cam.near=.01;cam.far=160;cam.zoom=1;cam.clearViewOffset();
 cam.fov=360/Math.PI*Math.atan(Math.tan(Math.PI*f/360)*Math.max(1,1.77778/cam.aspect));
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
};
window.applyLivePose=function(t,actors){
 const [a,b,u]=frame(t),visible=document.getElementById('gear').getAttribute('aria-pressed')!=='false';
 for(let s=0;s<5;s++){
   const c=actors[meta.names[s]],arr=c.pose,i=a*c.stride,j=b*c.stride;
   c.byName.Hips.position.fromArray(arr,i).lerp(P.fromArray(arr,j),u).multiplyScalar(.0001);
   const setQ=(x,q,k,l)=>q.fromArray(x,k).normalize().slerp(tmp.fromArray(x,l).normalize(),u);
   for(let r=0;r<c.path.length;r++)setQ(arr,c.path[r].quaternion,i+3+r*4,j+3+r*4);
   if(!window.ikOn)for(let r=0;r<c.alt.length;r++)setQ(c.off,c.alt[r].quaternion,4*(a*c.alt.length+r),4*(b*c.alt.length+r));
   const val=r=>(c.facial[a*32+r]*(1-u)+c.facial[b*32+r]*u)/32000;
   for(const f of c.faces)for(let r=0;r<f.active.length;r++)f.skin.morphTargetInfluences[r]=val(f.active[r]);
   for(const h of c.high)h.scale.setScalar(val(31));
   for(let k=0;k<4;k++){
      const x=16*a+k*4,y=16*b+k*4,v=c.markers[k];
      v.v.fromArray(c.goals,x).lerp(P.fromArray(c.goals,y),u).add(c.mark);
      v.w=c.goals[x+3]*(1-u)+c.goals[y+3]*u;
   }
   if(s===4){
      gear(c.prop,6,a,b,u);window.animateKit?.(c.prop,a,b,u);
      for(let r=0;r<2;r++)c.sticks[r].visible=gear(c.sticks[r],(window.ikOn?4:8)+r,a,b,u)>.5;
   }else{
      c.prop.visible=gear(c.prop,s,a,b,u)>.5;
      if(s>0){
        window.animatePick(c,a,b,u,visible);
        c.prop.updateMatrix();updateStrap(c);
      }
   }
 }
};
})(window.nativeSource);
delete window.nativeSource;
