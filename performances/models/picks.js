((items)=>{
'use strict';
const T=THREE,cache=new WeakMap(),p=new T.Vector3(),q=new T.Quaternion();
function bytes(text){
 const v=atob(text),a=new Uint8Array(v.length);for(let i=0;i<v.length;i++)a[i]=v.charCodeAt(i);return a;
}
function create(c){
 const parent=c.byName.RIndex2,src=items[c.id],body=c.prop.getObjectByName('body_Base_obj');
 if(!src||!parent||!body)return null;
 const geo=new T.BufferGeometry(),b=bytes(src.geometry);
 const ab=new T.InterleavedBuffer(new Float32Array(b.buffer,0,src.n*8),8);
 geo.setAttribute('position',new T.InterleavedBufferAttribute(ab,3,0));
 geo.setAttribute('normal',new T.InterleavedBufferAttribute(ab,3,3));
 geo.setAttribute('uv',new T.InterleavedBufferAttribute(ab,2,6));
 geo.setIndex(new T.BufferAttribute(new Uint16Array(b.buffer,src.n*32,src.k),1));
 const mesh=new T.Mesh(geo,body.material);mesh.name='pick_Base_obj';parent.add(mesh);
 const r=fflate.unzlibSync(bytes(src.clip)),a=new Int16Array(r.buffer,r.byteOffset,r.byteLength/2);
 for(let i=7;i<a.length;i++)a[i]+=a[i-7];
 return {mesh,values:a};
}
window.animatePick=(c,a,b,u,enabled=true)=>{
 if(!cache.has(c))cache.set(c,create(c));
 const pick=cache.get(c);if(!pick)return;
 const {mesh,values:d}=pick;mesh.visible=c.prop.visible&&enabled;
 mesh.position.fromArray(d,a*7).lerp(p.fromArray(d,b*7),u).multiplyScalar(.000002);
 mesh.quaternion.fromArray(d,a*7+3).normalize().slerp(q.fromArray(d,b*7+3).normalize(),u);
};

})(DATA);
