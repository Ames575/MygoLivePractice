((source)=>{
'use strict';
const entries=new WeakMap();
function unpack(data,Type){
 const src=atob(data), b=new Uint8Array(src.length);
 for(let j=0;j<b.length;j++)b[j]=src.charCodeAt(j);
 const x=fflate.unzlibSync(b);
 return new Type(x.buffer,x.byteOffset,x.byteLength/Type.BYTES_PER_ELEMENT);
}
function setup(kit){
 const chair=kit.getObjectByName('chair');
 if(!chair)return null;
 const parts=[];
 for(const [name,info] of Object.entries(source.skin)){
   const mesh=kit.getObjectByName(name);if(!mesh)continue;
   const buf=mesh.geometry.attributes.position.data;
   const base=buf.array.slice();
   const delta=unpack(info.delta,Int16Array), smp=source.n*12;
   for(let j=0;j<info.n;j++)for(let k=j*smp+12;k<(j+1)*smp;k++)delta[k]+=delta[k-12];
   const weights=unpack(info.vertices,Float32Array);
   const pose=new Float32Array(info.n*12);
   buf.setUsage(THREE.DynamicDrawUsage);
   mesh.frustumCulled=false;
   parts.push({buf,base,delta,weights,pose});
 }
 return {chair,parts,chairXYZ:unpack(source.chair,Float32Array)};
}
const to=new THREE.Vector3();
window.animateKit=function(kit,a,b,u){
 if(!entries.has(kit))entries.set(kit,setup(kit));
 const rig=entries.get(kit);if(!rig)return;
 rig.chair.position.fromArray(rig.chairXYZ,a*3).lerp(to.fromArray(rig.chairXYZ,b*3),u);
 for(const {buf,base,delta,weights,pose} of rig.parts){
   for(let j=0;j<pose.length;j+=12){
     const x=j*source.n+12*a,y=j*source.n+12*b;
     for(let k=0;k<12;k++)pose[j+k]=(delta[x+k]*(1-u)+delta[y+k]*u)/15000;
   }
   const out=buf.array;
   for(let j=0;j<weights.length;j+=4){
     const v=weights[j]*8,j0=weights[j+1]*12,j1=weights[j+2]*12,w=weights[j+3],u2=1-w;
     for(let k=0;k<3;k++){
       const i=j0+4*k,h=j1+4*k;
       const x=pose[i]*w+pose[h]*u2,y=pose[i+1]*w+pose[h+1]*u2,z=pose[i+2]*w+pose[h+2]*u2;
       out[v+k]=x*base[v]+y*base[v+1]+z*base[v+2]+pose[i+3]*w+pose[h+3]*u2;
       out[v+3+k]=x*base[v+3]+y*base[v+4]+z*base[v+5];
     }
   }
   buf.needsUpdate=true;
 }
};

})(DATA);
