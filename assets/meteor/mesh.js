// Preserve skin indices, facial morphs and the original normals.
(() => {
'use strict';
const api=window.MygoMeteor ||= {};
function smoothShell(T, g, materialName = '') {
  const {position:p, normal:n} = g.attributes;
  const geom = /face_Base/i.test(materialName);
  const out = new Float32Array(3*p.count), welds = new Map(), vectors = [];
  const q = x => Math.round(x*1e5);
  for(let i=0; i<p.count; ++i) {
    const key = [q(p.getX(i)), q(p.getY(i)), q(p.getZ(i))].join(',');
    if (!welds.has(key)) welds.set(key,new T.Vector3());
    const s=welds.get(key);
    if (!geom) { s.x+=n.getX(i); s.y+=n.getY(i); s.z+=n.getZ(i); }
    vectors.push(s);
  }
  if (geom) {
    // Face lighting normals are artist-edited. Approximate the separate outline directions
    // by a corner-angle weighted, seam-welded sum of geometric unit normals.
    const ix=g.index, count=ix? ix.count : p.count;
    const read=i=>ix ? ix.getX(i) : i;
    const a=new T.Vector3(), b=a.clone(), c=a.clone(), e=a.clone(), f=a.clone(), normal=a.clone();
    for (let i=0; i<count; i+=3) {
      const ia=read(i), ib=read(i+1), ic=read(i+2);
      a.fromBufferAttribute(p,ia); b.fromBufferAttribute(p,ib); c.fromBufferAttribute(p,ic);
      e.subVectors(b,a); f.subVectors(c,a);
      normal.crossVectors(e,f);
      const length=normal.length();
      if (length<1e-14) continue;
      normal.divideScalar(length);
      const A = Math.atan2(length,e.dot(f));
      const B = Math.atan2(length,e.subVectors(a,b).dot(f.subVectors(c,b)));
      vectors[ia].addScaledVector(normal,A);
      vectors[ib].addScaledVector(normal,B);
      vectors[ic].addScaledVector(normal,Math.max(0,Math.PI-A-B));
    }
  }
  for(const s of welds.values()) {
    if(s.lengthSq()>1e-8) s.normalize();
    else s.set(0,0,0);
  }
  const tmp=new T.Vector3();
  for(let i=0;i<p.count;i++) {
    const s=vectors[i];
    (s.lengthSq() ? s : tmp.fromBufferAttribute(n,i).normalize()).toArray(out,i*3);
  }
  g.setAttribute('inkNormal',new T.BufferAttribute(out,3));
  return g.attributes.inkNormal;
}

async function rebuildTangents(T,g,Mikk) {
  if(g.attributes.tangent) return g.attributes.tangent;
  const {position,normal,uv}=g.attributes;
  if (!position || !normal || !uv) return null;
  if (!Mikk || !(await Mikk.ready.then(()=>true,()=>false))) {
    if (g.index) g.computeTangents();
    return g.attributes.tangent ?? null;
  }
  // Expand only the three Mikk inputs. Preserve original indices, weights and morphs.
  const ix=g.index, count=ix ? ix.count : position.count;
  function expand(src) {
    const dim=src.itemSize, dst=new Float32Array(dim*count);
    for(let j=0;j<count;++j){
      const i=ix ? ix.getX(j) : j;
      dst[j*dim]=src.getX(i); dst[j*dim+1]=src.getY(i);
      if(dim>2) dst[j*dim+2]=src.getZ(i);
    }
    return dst;
  }
  const corners=Mikk.generateTangents(expand(position),expand(normal),expand(uv));
  const result=ix ? new Float32Array(4*position.count) : corners;
  if(ix) {
    // This already splits mirrored seams. Use the first representative of each index.
    const seen=new Uint8Array(position.count);
    for(let j=0;j<count;j++) {
      const i=ix.getX(j);
      if(seen[i]) continue;
      seen[i]=1;
      result.set(corners.subarray(j*4,j*4+4),i*4);
    }
  }
  // Mirrored X and flipped V cancel for the sign. Map green is flipped once by the shader.
  g.setAttribute('tangent',new T.BufferAttribute(result,4));
  return g.attributes.tangent;
}
api.mesh=Object.freeze({smoothShell,rebuildTangents});
})();
