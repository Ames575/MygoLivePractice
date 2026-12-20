((source)=>{
'use strict';
const T=THREE, cache=new Map(),loader=new T.TextureLoader();
const waits=[];
function getMap(key){
 if(cache.has(key))return cache.get(key);
 let value;
 waits.push(new Promise((ok,err)=>{value=loader.load('data:image/webp;base64,'+source.textures[key],ok,undefined,err)}));
 value.name=key;value.wrapS=value.wrapT=T.RepeatWrapping;value.anisotropy=4;value.encoding=T.LinearEncoding;
 cache.set(key,value);return value;
}
window.gameProp=function(id){
 const list=source.parts[id];
 if(!list)throw Error('Unknown prop '+id);
 const root=new T.Group(), child=new T.Group();
 root.name='GameProp_'+id;root.add(child);
 for(const m of list){
   const raw=atob(m.geometry),b=new Uint8Array(raw.length);
   for(let j=0;j<b.length;j++)b[j]=raw.charCodeAt(j);
   const bytes=fflate.unzlibSync(b),u=new Float32Array(bytes.buffer,bytes.byteOffset,m.n*8);
   const inter=new T.InterleavedBuffer(u,8);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.InterleavedBufferAttribute(inter,3,0));
   geo.setAttribute('normal',new T.InterleavedBufferAttribute(inter,3,3));
   geo.setAttribute('uv',new T.InterleavedBufferAttribute(inter,2,6));
   geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+m.n*32,m.k),1));
   const map=getMap(m.texture),mask=m.name.includes('_Mask_'),clear=m.name.includes('_Transparent_');
   const material=new T.MeshPhongMaterial({map,emissiveMap:map,emissive:0xb1b1b1,color:0x4c4c4c,
      specular:0x171717,shininess:46,side:T.DoubleSide,alphaTest:mask?.42:.001,
      transparent:clear,opacity:clear?.76:1,depthWrite:!clear});
   const part=new T.Mesh(geo,material);part.name=m.name;child.add(part);
 }
 return root;
};
window.readyGameProps=()=>Promise.all(waits);

})(DATA);
