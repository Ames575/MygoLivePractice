/* One probe so the UI can tell "no relay here" (static Pages) from a real
   connection error. `null` means the probe has not finished yet. */
window.__mygoBackend = null;
if(/^https?:$/.test(location.protocol)){
  window.__mygoBackendProbe=fetch("/healthz",{cache:"no-store"}).then(response=>{
    window.__mygoBackend=response.ok;
  }).catch(()=>{
    window.__mygoBackend=false;
  });
}else{
  window.__mygoBackend=false;
}

(function(){const v=document.createElement("link").relList;if(v&&v.supports&&v.supports("modulepreload"))return;for(const E of document.querySelectorAll('link[rel="modulepreload"]'))dt(E);new MutationObserver(E=>{for(const M of E)if(M.type==="childList")for(const $ of M.addedNodes)$.tagName==="LINK"&&$.rel==="modulepreload"&&dt($)}).observe(document,{childList:!0,subtree:!0});function It(E){const M={};return E.integrity&&(M.integrity=E.integrity),E.referrerPolicy&&(M.referrerPolicy=E.referrerPolicy),E.crossOrigin==="use-credentials"?M.credentials="include":E.crossOrigin==="anonymous"?M.credentials="omit":M.credentials="same-origin",M}function dt(E){if(E.ep)return;E.ep=!0;const M=It(E);fetch(E.href,M)}})();const Ln=15,Vi=20,Wi=24,Qt=["#ff8899","#ffdd88","#77bbdd","#7777aa","#77dd77","#4aa8ff","#6dffa0","#b48aff","#ff4d4d","#ff9838","#ffffff","#7fe3ff","#b6f23c","#1fd1a5","#8a5cff"],Sn=()=>({v:1,group:"MyGO!!!!!",members:[{color:"#ff8899",name:__T("千早愛音")},{color:"#ffdd88",name:__T("長崎そよ")},{color:"#77bbdd",name:__T("高松燈")},{color:"#7777aa",name:__T("椎名立希")},{color:"#77dd77",name:__T("要楽奈")}],oshi:2}),Xi=/^#[0-9a-f]{6}$/i,Xa=(r,v)=>typeof r=="string"?[...r.replace(/[\u0000-\u001f\u007f]/g,"")].slice(0,v).join(""):"";function Gt(r){if(!r||typeof r!="object")return null;let v=r.members;if(!Array.isArray(v)&&Array.isArray(r.m)&&(v=r.m.map(E=>Array.isArray(E)?{color:"#"+E[0],name:E[1]}:null)),!Array.isArray(v)||!v.length)return null;const It=v.slice(0,Ln).map((E,M)=>({color:E&&typeof E.color=="string"&&Xi.test(E.color)?E.color.toLowerCase():Qt[M%Qt.length],name:Xa(E&&E.name,Vi)})),dt=Number.isInteger(r.oshi)?r.oshi:Number.isInteger(r.o)?r.o:0;return{v:1,group:Xa(r.group!==void 0?r.group:r.g,Wi).trim(),members:It,oshi:dt>=0&&dt<It.length?dt:0}}const qi=r=>({v:1,...r.group?{g:r.group}:{},o:r.oshi,m:r.members.map(v=>v.name?[v.color.slice(1),v.name]:[v.color.slice(1)])});(function(){const r=t=>document.getElementById(t);function v(t,e){try{typeof gtag=="function"&&gtag("event",t,e||{})}catch{}}const It={},dt={};function E(t,e){clearTimeout(It[t]),It[t]=setTimeout(()=>v("setting_change",e===void 0?{setting:t}:{setting:t,value:e}),1500)}function M(t){dt[t]||(dt[t]=1,v("feature_use",{feature:t}))}const $=r("view");if(!window.THREE){r("err").style.display="grid";return}let Yt;try{Yt=new THREE.WebGLRenderer({antialias:!0,alpha:!0,powerPreference:"high-performance"})}catch{r("err").style.display="grid";return}Yt.setPixelRatio(Math.min(window.devicePixelRatio||1,1)),Yt.setClearColor(0x050a14,1),$.appendChild(Yt.domElement);const Je=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches,P=new THREE.Scene;P.fog=new THREE.FogExp2(0x050a14,.038);const G=new THREE.PerspectiveCamera(52,1,.1,80),x=(t,e,a)=>new THREE.Vector3(t,e,a),I=(t,e)=>new THREE.MeshLambertMaterial(Object.assign({color:t},e||{})),xt=(t,e)=>new THREE.MeshBasicMaterial(Object.assign({color:t},e||{}));function D(t,e,a,i,o,c,s){const f=new THREE.Mesh(new THREE.BoxGeometry(t,e,a),i);return f.position.set(o,c,s),P.add(f),f}const te=t=>t-Math.floor(t),Rn=(t,e)=>te(Math.sin(t*12.9898+e*78.233)*43758.5453),nt=(t,e,a)=>(a=Math.min(1,Math.max(0,(a-t)/(e-t))),a*a*(3-2*a)),at=1,Ft=.62,mt=.2,ee=1.1;D(40,.1,40,I(0x070d19),0,-.05,2);
const deckStart=P.children.length;
const _stageDeck=[D(12.4,at,6,I(0x0d1626),0,at/2,-4.5),D(12.4,.04,6,I(0x16243b),0,at+.02,-4.5)];D(22,9,.3,I(0x050912),0,4.5,-7.8),D(.3,9,24,I(0x070e1b),-9.5,4.5,3),D(.3,9,24,I(0x070e1b),9.5,4.5,3);const _stageSpk=[];[-3.6,3.6].forEach(sx=>{_stageSpk.push(D(.95,.85,.52,I(0x141923),sx,at+.45,-5.3),D(.85,.72,.04,I(0x283244),sx,at+.45,-5.03),D(.88,.32,.46,I(0x10151e),sx,at+1.04,-5.3),D(.12,.04,.02,xt(0x77bbdd,{fog:!1}),sx-.28,at+1.05,-5.06))});_stageSpk.push(D(.86,1.15,.55,I(0x151a24),-1.95,at+.6,-5.35),D(.76,.98,.04,I(0x2c3648),-1.95,at+.6,-5.06));[-2.35,0,2.35].forEach(mx=>{const mw=D(.52,.2,.34,I(0x121822),mx,at+.11,-1.82);mw.rotation.x=.38;_stageSpk.push(mw)});
const deckObjects=P.children.slice(deckStart);
const ye=I(9080216),qa=D(15,.07,.07,ye,0,ee,mt),$a=D(15,.05,.05,ye,0,.55,mt);D(15,.05,.05,ye,0,.12,mt);for(let t=-7.2;t<=7.21;t+=1.2)D(.06,ee,.06,ye,t,ee/2,mt);
const backdropStart=P.children.length;
const Ve=I(2301995);const _trusses=[-1.8,-6.6].map(t=>D(13.5,.28,.28,Ve,0,5.3,t)),_rearTruss=_trusses[1],_frontFrame=[_trusses[0],D(.28,5.3,.28,Ve,-6.75,2.65,-1.8),D(.28,5.3,.28,Ve,6.75,2.65,-1.8)];[-1,1].forEach(t=>{_stageSpk.push(D(1.1,1.9,1,I(789264),t*6.9,at+.95,-2.3),D(1.1,.9,1,I(1118230),t*6.9,.45,-2.3))});const ne=256,Mt=84,be=document.createElement("canvas");be.width=ne,be.height=Mt;const Cn=be.getContext("2d"),we=new THREE.CanvasTexture(be);we.magFilter=THREE.LinearFilter,we.minFilter=THREE.LinearFilter;const _inGeoDef=new THREE.PlaneGeometry(11.6,3.85),_inGeoVid=new THREE.PlaneGeometry(9.6,5.4),_inMatDef=xt(16777215,{map:we,fog:!1}),_inMatHole=new THREE.MeshBasicMaterial({color:0,opacity:0,transparent:!0,blending:THREE.NoBlending,fog:!1});const In=new THREE.Mesh(_inGeoDef,_inMatDef);In.position.set(0,at+2.25,-7.55),P.add(In);window.__biliOn=!1;window.__hideBand=!1;window.__biliScale=1.3;window.__biliYOff=0;window.__hideLights=!1;window.__hideStage=!1;window.__setBili3D=(on,hideB,sc,yOff,hideL,hideS)=>{window.__biliOn=!!on;if(hideB!==void 0)window.__hideBand=!!hideB;if(sc!==void 0)window.__biliScale=sc;if(yOff!==void 0)window.__biliYOff=yOff;if(hideL!==void 0)window.__hideLights=!!hideL;if(hideS!==void 0)window.__hideStage=!!hideS;const sV=window.__biliScale,cy=1.06+2.7*sV+window.__biliYOff;In.geometry=on?_inGeoVid:_inGeoDef;In.material=on?_inMatHole:_inMatDef;In.renderOrder=on?-10:0;if(on){In.scale.set(sV,sV,1);In.position.set(0,cy,-7.55)}else{In.scale.set(1,1,1);In.position.set(0,at+2.25,-7.55)}const big=on&&sV>1.05,noL=on&&window.__hideLights;_rearTruss.visible=!on;_frontFrame.forEach(m=>{m.visible=!big});if(typeof _n!=="undefined")_n.forEach(o=>{if(o.g)o.g.visible=!noL});if(typeof On!=="undefined")On.forEach(o=>{o.g.visible=o.lamp.visible=on?(!noL&&!(o.rear&&(o.k===1||o.k===2))):!0});if(typeof ke!=="undefined")ke.visible=showStagePerformers();if(typeof U!=="undefined")U.forEach(u=>{u.g.visible=showStagePerformers()});_stageSpk.forEach(m=>{m.visible=!window.__hideBand});_stageDeck.forEach(m=>{m.visible=!(on&&window.__hideStage)})};const Hn=xt(0x77bbdd,{fog:!1});_stageDeck.push(D(12.4,.07,.04,Hn,0,at-.06,-1.48));const _rainN=84,_rainPos=new Float32Array(_rainN*3),_rainG=new THREE.BufferGeometry();for(let i=0;i<_rainN;i++){_rainPos[i*3]=(Math.random()-.5)*14;_rainPos[i*3+1]=.5+Math.random()*6;_rainPos[i*3+2]=-7.2+Math.random()*8.5}_rainG.setAttribute("position",new THREE.BufferAttribute(_rainPos,3));const _rainPts=new THREE.Points(_rainG,new THREE.PointsMaterial({color:0x9bd4f5,size:.055,transparent:!0,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:!1}));P.add(_rainPts);const _n=[];[-1,1].forEach(t=>{for(let e=0;e<4;e++){const a=xt(16777215,{fog:!1});const _nm=D(.1,4.2,.1,a,t*(6.35+e*.02),at+2.1,-6.9+e*1.25);_n.push({m:a,g:_nm,i:e,s:t})}});const zn=[[.56,.97],[.56,.67],[.33,.12],[.55,.1],[.97,.67]],it=new THREE.Color,ft=new THREE.Color,Nn=new THREE.ConeGeometry(1,10,10,1,!0);Nn.translate(0,-5,0);const On=[];for(let t=0;t<6;t++){const e=t<4,a=xt(16777215,{transparent:!0,opacity:.1,blending:THREE.AdditiveBlending,depthWrite:!1,side:THREE.DoubleSide,fog:!1}),i=new THREE.Mesh(Nn,a),o=e?4:2,c=e?t:t-4;i.position.set(-5.5+11*(c/(o-1)),5.1,e?-6.6:-1.8);const s=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),xt(16777215,{fog:!1}));s.position.copy(i.position),P.add(i,s),On.push({g:i,m:a,lamp:s,rear:e,k:c})}P.add(new THREE.HemisphereLight(5918584,657424,.6));const Pn=new THREE.PointLight(16770800,1.15,16);Pn.position.set(0,4.6,-.6),P.add(Pn);const Ee=new THREE.PointLight(16777215,1,13);Ee.position.set(-4,4.2,-4.2),P.add(Ee);const xe=new THREE.PointLight(16777215,1,13);xe.position.set(4,4.2,-4.2),P.add(xe);const Me=new THREE.PointLight(16777215,.6,18);Me.position.set(0,4.6,4.5),P.add(Me);
// Keep the room and controls alive while the scene is being prepared.
const retryStage=r('stageRetry');
// Retry just the missing stage scripts in their original dependency order.
// The room, video and main animation loop keep running throughout recovery.
retryStage.onclick=async()=>{
  retryStage.disabled=true;
  try{
    for(const tag of document.querySelectorAll('script[data-stage-export]')){
      const name=tag.dataset.stageExport;
      if(typeof window[name]==='function')continue;
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=tag.src;
        script.onload=()=>{script.remove();resolve()};
        script.onerror=()=>{script.remove();reject(new Error('Cannot load '+name))};
        document.head.appendChild(script);
      });
      if(typeof window[name]!=='function')throw new Error('Missing stage export '+name);
    }
    retryStage.hidden=true;
  }catch(error){
    console.warn('Stage retry failed',error);
  }finally{retryStage.disabled=false}
};
let firstStageFrame=true;
window.__stageLoadFailed=()=>{
  $.removeAttribute('aria-busy');
  retryStage.textContent=__T('ステージを再読み込み');
  retryStage.hidden=false;
};
const originalSet=new THREE.Group();
originalSet.add(...deckObjects,...P.children.slice(backdropStart));
// The transparent opening for the CSS video belongs to both stage layouts.
P.add(originalSet,In);
const Dn=new THREE.PointLight(16777215,.7,6);Dn.position.set(.6,2.7,2.3),P.add(Dn);const gt=[],U=[],Ht={
  leg:new THREE.CylinderGeometry(.036,.033,.5,6),
  skirt:new THREE.ConeGeometry(.27,.38,14),
  body:new THREE.CylinderGeometry(.105,.12,.37,10),
  vest:new THREE.CylinderGeometry(.112,.126,.34,10),
  head:new THREE.SphereGeometry(.115,12,10),
  hair:new THREE.SphereGeometry(.128,12,10,0,Math.PI*2,0,Math.PI*.64),
  longH:new THREE.BoxGeometry(.22,.34,.08),
  arm:new THREE.CylinderGeometry(.028,.026,.44,6),
  gBody:new THREE.BoxGeometry(.34,.23,.048),
  gPick:new THREE.BoxGeometry(.16,.12,.054),
  gNeck:new THREE.BoxGeometry(.56,.038,.026),
  bNeck:new THREE.BoxGeometry(.74,.04,.026),
  gHead:new THREE.BoxGeometry(.11,.052,.028),
  strap:new THREE.BoxGeometry(.032,.48,.02),
  micPole:new THREE.CylinderGeometry(.012,.012,1.18,6),
  micBase:new THREE.CylinderGeometry(.13,.15,.025,10),
  micCap:new THREE.CylinderGeometry(.022,.016,.09,8),
  riser:new THREE.BoxGeometry(1.65,.22,1.32),
  kick:new THREE.CylinderGeometry(.32,.32,.34,16),
  kickF:new THREE.CircleGeometry(.30,16),
  snare:new THREE.CylinderGeometry(.16,.16,.12,12),
  tom:new THREE.CylinderGeometry(.13,.13,.14,12),
  ftom:new THREE.CylinderGeometry(.18,.18,.28,12),
  cym:new THREE.CylinderGeometry(.22,.22,.008,14),
  cymS:new THREE.CylinderGeometry(.16,.16,.008,12),
  stand:new THREE.CylinderGeometry(.01,.01,.95,6),
  dStick:new THREE.CylinderGeometry(.008,.01,.32,5)
},jt={
  jacket:I(0x1b2538),
  white:I(0xeaf2fc),
  skin:I(16769231),
  chrome:I(0x9fb0c7),
  dark:I(0x121722),
  drum:I(0x282640),
  drumH:xt(0xeef4ff),
  brass:I(0xe8c468,{emissive:0x553c10,emissiveIntensity:.25}),
  neck:I(0x3b281c),
  wood:I(0xe6cfa8)
};
function _mkGuitar(isBass,colHex){
  const g=new THREE.Group,bm=I(colHex,{emissive:colHex,emissiveIntensity:.15});
  const bd=new THREE.Mesh(Ht.gBody,bm);g.add(bd);
  const pk=new THREE.Mesh(Ht.gPick,jt.white);pk.position.set(.02,-.02,.002);g.add(pk);
  const nk=new THREE.Mesh(isBass?Ht.bNeck:Ht.gNeck,jt.neck);nk.position.set(isBass?.45:.36,.01,0);g.add(nk);
  const hd=new THREE.Mesh(Ht.gHead,bm);hd.position.set(isBass?.84:.66,.015,0);g.add(hd);
  const st=new THREE.Mesh(Ht.strap,jt.dark);st.position.set(.06,.22,-.04);st.rotation.z=-.55;g.add(st);
  g.position.set(-.04,.84,.155);g.rotation.set(.08,-.12,.38);
  return{grp:g,mat:bm}
}
function _mkMic(){
  const g=new THREE.Group;
  const bs=new THREE.Mesh(Ht.micBase,jt.dark);bs.position.set(0,.015,.26);g.add(bs);
  const pl=new THREE.Mesh(Ht.micPole,jt.chrome);pl.position.set(0,.6,.26);g.add(pl);
  const cp=new THREE.Mesh(Ht.micCap,jt.chrome);cp.position.set(0,1.21,.19);cp.rotation.x=-.75;g.add(cp);
  return g
}
function _mkDrums(trimMat){
  const g=new THREE.Group,add=(geo,mat,px,py,pz,rx,rz)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,py,pz);rx&&(m.rotation.x=rx);rz&&(m.rotation.z=rz);g.add(m);return m};
  add(Ht.riser,jt.dark,0,.11,.06);
  const tr=new THREE.Mesh(new THREE.BoxGeometry(1.66,.035,.04),trimMat);tr.position.set(0,.21,.72);g.add(tr);
  add(Ht.snare,jt.dark,0,.38,-.16);
  const kk=add(Ht.kick,jt.drum,0,.54,.35,Math.PI/2);
  const kf=add(Ht.kickF,jt.drumH,0,.54,.522);
  add(Ht.tom,jt.drum,-.15,.92,.26,-.35);
  add(Ht.tom,jt.drum,.15,.92,.26,-.35);
  add(Ht.snare,jt.chrome,.26,.76,.08,-.12);
  add(Ht.ftom,jt.drum,-.31,.64,.08);
  add(Ht.stand,jt.chrome,.44,.68,.12);
  add(Ht.stand,jt.chrome,.38,.88,.28);
  add(Ht.stand,jt.chrome,-.42,.84,.24);
  const hh=add(Ht.cymS,jt.brass,.44,1.04,.12,.08);
  const cr=add(Ht.cym,jt.brass,.38,1.36,.28,-.22,-.15);
  const rd=add(Ht.cym,jt.brass,-.42,1.28,.24,-.18,.14);
  return{grp:g,kick:kk,kickF:kf,cr:cr,rd:rd,hh:hh}
}
function Za(){
  const t=new THREE.Group,
    e=I(16777215,{emissive:16777215,emissiveIntensity:.28}),
    hMat=I(0x8c7882),
    bodyG=new THREE.Group;
  t.add(bodyG);
  const a=(o,c,s,f,h)=>{const d=new THREE.Mesh(o,c);return d.position.set(s,f,h),bodyG.add(d),d};
  const legL=a(Ht.leg,jt.dark,-.07,.25,0),legR=a(Ht.leg,jt.dark,.07,.25,0);
  a(Ht.skirt,e,0,.64,0);
  a(Ht.body,jt.white,0,.97,0);
  a(Ht.vest,jt.jacket,0,.98,-.005);
  a(Ht.head,jt.skin,0,1.3,0);
  a(Ht.hair,hMat,0,1.32,-.015);
  const longH=a(Ht.longH,hMat,0,1.16,-.075);longH.visible=!1;
  const sticks=[];
  const i=[-1,1].map(o=>{
    const c=new THREE.Group;c.position.set(o*.13,1.12,0);
    const s=new THREE.Mesh(Ht.arm,jt.skin);s.position.y=-.22;c.add(s);
    const st=new THREE.Mesh(Ht.dStick,jt.wood);st.position.set(0,-.44,.12);st.rotation.x=1.25;st.visible=!1;c.add(st);sticks.push(st);
    bodyG.add(c);return c
  });
  const gtObj=_mkGuitar(!1,0x246b9e),baObj=_mkGuitar(!0,0xd99b4e),micObj=_mkMic(),drObj=_mkDrums(e);
  bodyG.add(gtObj.grp,baObj.grp);t.add(micObj,drObj.grp);
  return{g:t,bodyG:bodyG,legL:legL,legR:legR,arms:i,sticks:sticks,col:e,hMat:hMat,longH:longH,gtObj:gtObj,baObj:baObj,micObj:micObj,drObj:drObj,role:"vo",bx:0,bz:0,cx:0,cz:0,i:0,fresh:!0}
}
function _cfgBandMember(u,mem,idx,tot){
  const nm=(mem&&mem.name||"").toLowerCase();
  let role="vo",hair=0x967e86,long=!1,gCol=0x246b9e;
  if(/立希|taki/.test(nm)||(!nm&&tot>=4&&idx===3)){role="dr";hair=0x241f34;long=!0}
  else if(/そよ|爽世|素世|soyo/.test(nm)||(!nm&&tot>=3&&idx===1)){role="ba";hair=0x855c43;long=!0}
  else if(/愛音|爱音|anon/.test(nm)||(!nm&&tot>=2&&idx===0)){role="gt2";hair=0xf39cb4;long=!0;gCol=0xff7d95}
  else if(/楽奈|乐奈|rana/.test(nm)||(!nm&&tot>=5&&idx===4)){role="gt1";hair=0xdfe3ee;long=!1;gCol=0x246b9e}
  else if(/燈|灯|tomori/.test(nm)||idx===Math.floor(tot/2)){role="vo";hair=0x967e86;long=!1}
  else{
    const pool=["gt1","ba","gt2","vo"];role=pool[idx%pool.length];
    gCol=parseInt((mem&&mem.color||"#77bbdd").slice(1),16);
    hair=idx%2?0x855c43:0x332c42;long=idx%2===1
  }
  u.role=role;u.hMat.color.setHex(hair);u.longH.visible=long;
  u.gtObj.grp.visible=role==="gt1"||role==="gt2";
  if(u.gtObj.grp.visible){u.gtObj.mat.color.setHex(gCol);u.gtObj.mat.emissive.setHex(gCol)}
  u.baObj.grp.visible=role==="ba";
  u.micObj.visible=role==="vo";
  u.drObj.grp.visible=role==="dr";
  u.sticks.forEach(st=>st.visible=role==="dr");
  u.bodyG.position.set(0,role==="dr"?.16:0,role==="dr"?-.16:0);
  u.legL.rotation.x=u.legR.rotation.x=role==="dr"?-.55:0;
  u.legL.position.z=u.legR.position.z=role==="dr"?.1:0
}
function Bn(t){
  if(t===5)return[
    {x:-2.45,z:-3.05,row:0},
    {x:-1.15,z:-4.05,row:1},
    {x:0,z:-2.55,row:0},
    {x:1.05,z:-4.65,row:1},
    {x:2.45,z:-3.05,row:0}
  ];
  const e=t<=4?1:t<=10?2:3,a=[];
  if(e===1){for(let s=0;s<t;s++){const f=s-(t-1)/2;a.push({x:f*1.7,z:f===0?-2.65:-3.25,row:0})}return a}
  const i=t%2===1,o=i?(t-1)/2:t/2,c=Math.min(.85,5.3/o);
  for(let s=-o;s<=o;s++){if(s===0&&!i)continue;const f=Math.abs(s),h=(i?f:f-1)%e;a.push({x:s*c,z:s===0?-2.65:-3.25-h*1.1,row:h})}
  return a
}const ae=x(0,at+1.34,-2.7),ke=new THREE.Mesh(new THREE.RingGeometry(.34,.42,28),xt(16777215,{fog:!1,side:THREE.DoubleSide}));ke.rotation.x=-Math.PI/2,P.add(ke);const _t=[];for(let t=-5.8;t<=5.81;t+=1.35)Math.abs(t)>1.2&&_t.push({x:t,z:Ft+.02,front:!0});_t.push({x:-.82,z:Ft+.02,front:!0},{x:.82,z:Ft+.02,front:!0});for(let t=0;t<4;t++){const e=1.6+t*1.45;for(let a=-5.4+t%2*.75;a<=5.4;a+=1.55){const i=a+(Math.random()-.5)*.25,o=e+(Math.random()-.5)*.25;Math.abs(i)<.6&&o<4.1||Math.abs(i)<.5&&o<2||_t.push({x:i,z:o,baseX:a,baseZ:e})}}window.__circleCrowdPoints=_t.filter(o=>!o.front).map(o=>({x:o.baseX,z:o.baseZ}));const ve=_t.length;{let t=null,e=null;_t.forEach(a=>{a.front&&(a.x<0&&(!t||a.x>t.x)&&(t=a),a.x>0&&(!e||a.x<e.x)&&(e=a))}),t&&(t.lf=-1),e&&(e.lf=1)}const Te=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.2,1.3,6),I(16777215),ve),Se=new THREE.InstancedMesh(new THREE.SphereGeometry(.11,6,4),I(16777215),ve),Jt=new THREE.InstancedMesh(new THREE.BoxGeometry(.04,.34,.04),xt(16777215),ve),kt=new THREE.Color;_t.forEach((t,e)=>{t.h=1.08+Math.random()*.16,t.ph=Math.random(),t.side=Math.random()<.5?-1:1,t.pen=Math.random()<.8,t.jump=Math.random(),t.fav=Math.random(),kt.setHSL(.7+Math.random()*.1,.15,.07+Math.random()*.1),Te.setColorAt(e,kt),kt.setHSL(.06,.3,.32+Math.random()*.2),Se.setColorAt(e,kt),kt.setHex(16777215),Jt.setColorAt(e,kt)});
const audience = new THREE.Group();
audience.add(Te, Se, Jt);
const poseCrowd=buildCrowdLimbs(audience,ve,Te,Se,Jt);
P.add(audience);
const J=new THREE.Object3D;function Qa(t,e){const only=!audience.visible;if(only)return;const a=Math.floor(t/8),wallTime=window.RoomClock.now();for(let i=0;i<ve;i++){const o=_t[i];let s=Rn(i,a)<(o.front?.5:.22)?Math.abs(Math.sin(Math.PI*(t/2+o.ph)))*.3:Math.abs(Math.sin(Math.PI*(t+o.ph*.15)))*.05,spot=window.mygoWotagei?.crowdPlace(o,wallTime)??o,f=spot.x,h=spot.z;const _kg=o.lf&&!n.wLift&&!window.mygoWotagei?.circleSway?.(u.myPid)?n.kg:0,_kS=_kg>.01?Math.sin(n.kataPh):0,_kDy=_kg>.01?-Math.abs(Math.cos(n.kataPh))*.06*_kg:0;
const _face=_kg>.01?(ie.circleFacing??0):0,_cf=Math.cos(_face),_sf=Math.sin(_face);
const _side=(x0,z0)=>[n.x+x0*_cf-z0*_sf,n.z+x0*_sf+z0*_cf];if(T&&!(o.lf&&(n.lift>.02||_kg>.02))&&oe.some(d=>Math.abs(f-d.x)<.55&&Math.abs(h-d.z)<.65)&&(s=-9),o.lf){const d=n.lift;if(d>.01){f+=(n.x+o.lf*.36-f)*d,h+=(n.z+.1-h)*d,s*=1-d}else if(_kg>.01){const [sx,sz]=_side(o.lf*.5+_kS*.19,.02);f+=(sx-f)*_kg,h+=(sz-h)*_kg,s=s*(1-_kg)+(n.y+_kDy)*_kg}const k=Zn[o.lf<0?0:1];k.visible=d>.15||_kg>.15;if(k.visible){if(d>.15){N.set(f-o.lf*.1,1.3*o.h,h-.05),vt(k,N,ai[o.lf<0?0:1].T)}else{const bx=-o.lf*.1+_kS*.04*_kg;
N.set(f+bx*_cf-.04*_sf,1.26*o.h+s,h+bx*_sf+.04*_cf);
const [hx,hz]=_side(Fn.x-n.x+o.lf*.15,Fn.z-n.z+.06);
Jn.set(hx,Fn.y-.04,hz),vt(k,N,Jn)}}}if(J.rotation.set(0,-_face,_kg>.01?-_kS*.15*_kg:0,"YXZ"),J.scale.set(1,o.h,1),J.position.set(f,.65*o.h+s,h),J.updateMatrix(),Te.setMatrixAt(i,J.matrix),J.rotation.set(0,0,0),J.scale.set(1,1,1),J.position.set(f+_kS*.11*_kg*_cf,1.45*o.h+s,h+_kS*.11*_kg*_sf),J.updateMatrix(),Se.setMatrixAt(i,J.matrix),o.pen&&!(o.lf&&(n.lift>.2||_kg>.2))){
// Swing from the arm. Keep the thumb end above the grip and ease into the next beat.
const phase=te(t+o.ph*.1),d=phase<.8?1-nt(0,.8,phase):nt(.8,1,phase);
J.position.set(f+o.side*.24,1.725*o.h+s-.027*d,h-.28-.173*d);
J.rotation.set(.33-.52*d,0,o.side*-.15);
}else J.position.set(0,-5,0);J.updateMatrix(),Jt.setMatrixAt(i,J.matrix);poseCrowd(i,o,f,h,s,J.position.y>0)}Te.instanceMatrix.needsUpdate=Se.instanceMatrix.needsUpdate=Jt.instanceMatrix.needsUpdate=!0}const zt=x(0,1,0),ot=x(0,0,0),L=x(0,0,0),Y=x(0,0,0);function Z(t,e){const a=new THREE.Mesh(t,e);return P.add(a),a}function vt(t,e,a){ot.subVectors(a,e);const i=ot.length()||1e-4;t.position.addVectors(e,a).multiplyScalar(.5),t.scale.set(t.userData.sx||1,i,t.userData.sz||1),t.quaternion.setFromUnitVectors(zt,ot.multiplyScalar(1/i))}function Kn(t,e,a,i,o,c,s){L.subVectors(e,t);const f=L.length()||1e-4,h=Math.min(Math.max(f,.06),a+i-.003);L.multiplyScalar(1/f);const d=(a*a-i*i+h*h)/(2*h),k=Math.sqrt(Math.max(0,a*a-d*d));Y.copy(o).addScaledVector(L,-o.dot(L)),Y.lengthSq()<1e-6&&Y.set(0,0,1),Y.normalize(),c.copy(t).addScaledVector(L,d).addScaledVector(Y,k),s.copy(t).addScaledVector(L,h)}const yt=t=>new THREE.CylinderGeometry(t,t,1,10),rt={torso:yt(.15),head:new THREE.SphereGeometry(.115,14,12),hair:new THREE.SphereGeometry(.125,14,12,0,Math.PI*2,0,Math.PI*.55),thigh:yt(.075),shin:yt(.058),foot:new THREE.BoxGeometry(.1,.07,.25),upper:yt(.05),fore:yt(.04),hand:new THREE.SphereGeometry(.05,8,8),finger:yt(.014),pen:yt(.022),penGlow:yt(.048),uoStick:yt(.022),uoGlow:yt(.058),uoHalo:yt(.115),uoRing:new THREE.CylinderGeometry(.105,.233,.315,24,1,!0),fanArc:new THREE.RingGeometry(.65,1.03,32,1,Math.PI/2-.866,1.572)},Le=I(15780014),Un=I(1710628),ti=I(15329776),ei=I(1578012);function _mkCapG(r,y0,y1,seg){const pts=[],n=6;for(let i=0;i<=n;i++){const a=-Math.PI/2+Math.PI/2*(i/n);pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r),y0+r+Math.sin(a)*r))}for(let i=0;i<=n;i++){const a=Math.PI/2*(i/n);pts.push(new THREE.Vector2(Math.max(1e-4,Math.cos(a)*r),y1-r+Math.sin(a)*r))}return new THREE.LatheGeometry(pts,seg||14)}
const _uoTex=(function(){
  const mk=(w,h,fn)=>{const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);const tx=new THREE.CanvasTexture(c);tx.minFilter=THREE.LinearFilter;tx.magFilter=THREE.LinearFilter;return tx};
  const glow=mk(128,128,(x,w,h)=>{
    const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,"rgba(255,255,248,1)");
    g.addColorStop(.12,"rgba(255,235,168,.92)");
    g.addColorStop(.28,"rgba(255,146,28,.58)");
    g.addColorStop(.52,"rgba(255,74,4,.22)");
    g.addColorStop(.78,"rgba(210,32,0,.055)");
    g.addColorStop(1,"rgba(0,0,0,0)");
    x.fillStyle=g;x.fillRect(0,0,w,h);
  });
  const streak=mk(256,64,(x,w,h)=>{
    x.save();x.translate(w/2,h/2);x.scale(1,.22);
    const g=x.createRadialGradient(0,0,0,0,0,w/2);
    g.addColorStop(0,"rgba(255,255,240,1)");
    g.addColorStop(.18,"rgba(255,214,120,.72)");
    g.addColorStop(.48,"rgba(255,112,18,.24)");
    g.addColorStop(.82,"rgba(230,45,0,.05)");
    g.addColorStop(1,"rgba(0,0,0,0)");
    x.fillStyle=g;x.fillRect(-w/2,-w/2,w,w);
    x.restore();
  });
  const ring=mk(32,128,(x,w,h)=>{
    const g=x.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"rgba(255,110,16,0)");
    g.addColorStop(.18,"rgba(255,130,24,.75)");
    g.addColorStop(.5,"rgba(255,175,60,1)");
    g.addColorStop(.82,"rgba(255,105,12,.7)");
    g.addColorStop(1,"rgba(255,70,0,0)");
    x.fillStyle=g;x.fillRect(0,0,w,h);
  });
  return{glow,streak,ring};
})();
function _mkUoVolMat(exp,cIn,cOut){
  return new THREE.ShaderMaterial({
    uniforms:{
      uA:{value:0},
      uExp:{value:exp},
      uIn:{value:new THREE.Color(cIn)},
      uOut:{value:new THREE.Color(cOut)}
    },
    vertexShader:"varying vec3 vN,vV;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.0);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform float uA,uExp;uniform vec3 uIn,uOut;varying vec3 vN,vV;void main(){float r=clamp(abs(dot(normalize(vN),normalize(vV))),0.0001,1.0);float g=pow(r,uExp)*uA;vec3 col=mix(uOut,uIn,pow(r,1.6));gl_FragColor=vec4(col*g,g);}",
    transparent:!0,depthWrite:!1,blending:THREE.AdditiveBlending,fog:!1
  });
}
const _uoG={
  tube:_mkCapG(.0165,.018,.268,16),
  amp:_mkCapG(.0105,.032,.252,12),
  glow:_mkCapG(.038,-.002,.292,14),
  halo:_mkCapG(.082,-.03,.325,14),
  chemGrip:new THREE.CylinderGeometry(.0185,.0162,.092,6),
  chemRing:new THREE.TorusGeometry(.019,.0028,6,14),
  chemHook:new THREE.TorusGeometry(.0105,.003,6,12),
  chemCap:new THREE.CylinderGeometry(.0155,.0135,.016,6),
  elecGrip:new THREE.CylinderGeometry(.0188,.0172,.11,16),
  elecBand:new THREE.CylinderGeometry(.0198,.0198,.012,16),
  elecTail:new THREE.CylinderGeometry(.0172,.0155,.016,16),
  elecBtn:new THREE.BoxGeometry(.009,.018,.008),
  palm:new THREE.SphereGeometry(.032,10,8),
  fRing:new THREE.TorusGeometry(.0215,.0066,6,10,Math.PI*1.38),
  thumb:new THREE.CylinderGeometry(.0076,.0086,.038,8),
  thumbTip:new THREE.SphereGeometry(.0076,6,6),
  fTube:_mkCapG(.016,-.04,.17,12),
  fCap:new THREE.CylinderGeometry(.0182,.016,.092,6),
  fGlow:_mkCapG(.034,-.05,.185,10),
  fPuddle:new THREE.PlaneGeometry(.62,.62)
};
const _uoM={
  chemGrip:I(0x522a12),
  chemRing:I(0x7c451e),
  elecGrip:I(0x1e2533),
  elecBand:I(0xc4d3e3),
  elecBtn:xt(0xff5a1f,{fog:!1})
};
function _mkUoRig(){
  const g=new THREE.Group();
  const ampMat=xt(0x4a2914,{fog:!1});
  const tubeMat=xt(0x74401c,{transparent:!0,opacity:.72,fog:!1});
  const glowMat=_mkUoVolMat(1.85,0xfff0c2,0xff6208);
  const haloMat=_mkUoVolMat(3.1,0xff8e24,0xc82400);
  const bloomMat=new THREE.SpriteMaterial({map:_uoTex.glow,color:0xffaa44,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const streakMat=new THREE.SpriteMaterial({map:_uoTex.streak,color:0xffbe66,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const amp=new THREE.Mesh(_uoG.amp,ampMat);
  const tube=new THREE.Mesh(_uoG.tube,tubeMat);
  const glow=new THREE.Mesh(_uoG.glow,glowMat);
  const halo=new THREE.Mesh(_uoG.halo,haloMat);
  const bloom=new THREE.Sprite(bloomMat);bloom.position.y=.145;bloom.visible=!1;
  const streak=new THREE.Sprite(streakMat);streak.position.y=.15;streak.visible=!1;
  const chemG=new THREE.Group();
  const cGrip=new THREE.Mesh(_uoG.chemGrip,_uoM.chemGrip);cGrip.position.y=-.022;
  const cRing=new THREE.Mesh(_uoG.chemRing,_uoM.chemRing);cRing.rotation.x=Math.PI/2;cRing.position.y=.023;
  const cCap=new THREE.Mesh(_uoG.chemCap,_uoM.chemRing);cCap.position.y=-.074;
  const cHook=new THREE.Mesh(_uoG.chemHook,_uoM.chemRing);cHook.position.y=-.088;
  chemG.add(cGrip,cRing,cCap,cHook);
  const elecG=new THREE.Group();
  const eGrip=new THREE.Mesh(_uoG.elecGrip,_uoM.elecGrip);eGrip.position.y=-.028;
  const eBand=new THREE.Mesh(_uoG.elecBand,_uoM.elecBand);eBand.position.y=.026;
  const eTail=new THREE.Mesh(_uoG.elecTail,_uoM.elecBand);eTail.position.y=-.088;
  const eBtn=new THREE.Mesh(_uoG.elecBtn,_uoM.elecBtn);eBtn.position.set(0,.004,.019);
  elecG.add(eGrip,eBand,eTail,eBtn);
  elecG.visible=!1;
  g.add(chemG,elecG,amp,tube,glow,halo,bloom,streak);
  P.add(g);
  return{g,chemG,elecG,amp,tube,glow,halo,bloom,streak,ampMat,tubeMat,glowMat,haloMat,bloomMat,streakMat};
}
function _mkGripHand(s){
  const g=new THREE.Group();
  const palm=new THREE.Mesh(_uoG.palm,Le);
  palm.scale.set(.86,1.15,.68);
  palm.position.set(s*.017,-.005,.016);
  g.add(palm);
  for(let k=0;k<4;k++){
    const f=new THREE.Mesh(_uoG.fRing,Le);
    f.rotation.set(Math.PI/2,0,s>0?-.55:Math.PI-.83);
    const sc=1-.045*k;
    f.scale.set(sc,sc,1-.04*k);
    f.position.set(0,.018-k*.0145,0);
    g.add(f);
  }
  const thG=new THREE.Group();
  const th=new THREE.Mesh(_uoG.thumb,Le);
  const thT=new THREE.Mesh(_uoG.thumbTip,Le);thT.position.y=.019;
  thG.add(th,thT);
  thG.position.set(-s*.012,.024,.015);
  thG.rotation.set(.25,0,s*.78);
  g.add(thG);
  g.visible=!1;
  P.add(g);
  return g;
}
function _mergePkGeos(geos){
  const pos=[],nrm=[];
  for(const src of geos){
    const g=src.index?src.toNonIndexed():src;
    const pa=g.attributes.position,na=g.attributes.normal;
    for(let i=0;i<pa.count;i++){
      pos.push(pa.getX(i),pa.getY(i),pa.getZ(i));
      if(na)nrm.push(na.getX(i),na.getY(i),na.getZ(i));
      else nrm.push(0,0,1);
    }
    if(g!==src)g.dispose();
    src.dispose();
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  out.setAttribute("normal",new THREE.Float32BufferAttribute(nrm,3));
  return out;
}
const _pkTex=(function(){
  const mk=(w,h,fn)=>{const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);const tx=new THREE.CanvasTexture(c);tx.minFilter=THREE.LinearFilter;tx.magFilter=THREE.LinearFilter;return tx};
  const glow=mk(128,128,(x,w,h)=>{
    const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,"rgba(255,255,255,1)");
    g.addColorStop(.14,"rgba(255,255,255,.86)");
    g.addColorStop(.34,"rgba(255,255,255,.42)");
    g.addColorStop(.64,"rgba(255,255,255,.11)");
    g.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=g;x.fillRect(0,0,w,h);
  });
  const fan=mk(256,256,(x,w,h)=>{
    const cx=128,cy=146;
    const bg=x.createRadialGradient(cx,cy,6,cx,cy,126);
    bg.addColorStop(0,"rgba(255,255,255,1)");
    bg.addColorStop(.38,"rgba(255,255,255,.92)");
    bg.addColorStop(.68,"rgba(255,255,255,.52)");
    bg.addColorStop(.88,"rgba(255,255,255,.18)");
    bg.addColorStop(1,"rgba(255,255,255,0)");
    x.save();
    x.beginPath();
    x.moveTo(cx,cy+14);
    x.arc(cx,cy,126,Math.PI*1.02,Math.PI*1.98,!1);
    x.closePath();
    x.fillStyle=bg;
    x.fill();
    x.restore();
    for(let k=0;k<12;k++){
      const ang=(-5.5+k)*(15*Math.PI/180);
      x.save();
      x.translate(cx,cy);
      x.rotate(ang);
      const rg=x.createLinearGradient(0,-14,0,-122);
      rg.addColorStop(0,"rgba(255,255,255,.95)");
      rg.addColorStop(.55,"rgba(255,255,255,1)");
      rg.addColorStop(.86,"rgba(255,255,255,.72)");
      rg.addColorStop(1,"rgba(255,255,255,0)");
      x.fillStyle=rg;
      x.beginPath();
      x.ellipse(0,-68,15.5,56,0,0,Math.PI*2);
      x.fill();
      x.restore();
    }
  });
  return{glow,fan};
})();
const _pkG=(function(){
  const hubList=[
    new THREE.CylinderGeometry(.066,.066,.014,22,1,!1,-Math.PI/2,Math.PI).rotateX(-Math.PI/2),
    new THREE.BoxGeometry(.114,.022,.014).translate(0,-.009,0),
    new THREE.BoxGeometry(.054,.019,.006).translate(0,.005,-.009),
    new THREE.CylinderGeometry(.0135,.0145,.092,10).translate(0,-.008,.024)
  ];
  const colList=[],tubList=[],beadList=[],haloList=[];
  for(let k=0;k<12;k++){
    const ang=(-5.5+k)*(15*Math.PI/180);
    colList.push(
      new THREE.CylinderGeometry(.0066,.0072,.022,8).translate(0,.074,0).rotateZ(-ang),
      new THREE.CylinderGeometry(.0084,.0084,.0065,8).translate(0,.068,0).rotateZ(-ang)
    );
    tubList.push(
      new THREE.CylinderGeometry(.0065,.0065,.204,8).translate(0,.186,0).rotateZ(-ang),
      new THREE.SphereGeometry(.0065,8,5).translate(0,.288,0).rotateZ(-ang)
    );
    beadList.push(new THREE.CylinderGeometry(.0027,.0027,.194,6).translate(0,.185,0).rotateZ(-ang));
    for(let j=0;j<11;j++){
      beadList.push(new THREE.BoxGeometry(.0062,.0054,.0062).translate(0,.096+j*.0174,0).rotateZ(-ang));
    }
    haloList.push(new THREE.CylinderGeometry(.026,.024,.236,8,1,!0).translate(0,.188,0).rotateZ(-ang));
  }
  return{
    hub:_mergePkGeos(hubList),
    collars:_mergePkGeos(colList),
    tubes:_mergePkGeos(tubList),
    beads:_mergePkGeos(beadList),
    halos:_mergePkGeos(haloList),
    led:new THREE.SphereGeometry(.0026,6,6).translate(0,.021,-.0085)
  };
})();
const _pkM={
  hub:I(0x1b1e28),
  collar:I(0x323846),
  led:xt(0x48ff88,{fog:!1})
};
const _pkTmpCol=new THREE.Color(),_pkUoOrange=new THREE.Color(0xff6e0a),_pkUoWarm=new THREE.Color(0xffc63a),_pkWhite=new THREE.Color(0xffffff),_pkX=new THREE.Vector3(),_pkY=new THREE.Vector3(),_pkZ=new THREE.Vector3(),_pkBack=new THREE.Vector3(),_pkMat4=new THREE.Matrix4();
function _mkPeacockRig(){
  const g=new THREE.Group();
  const hub=new THREE.Mesh(_pkG.hub,_pkM.hub);
  const collars=new THREE.Mesh(_pkG.collars,_pkM.collar);
  const led=new THREE.Mesh(_pkG.led,_pkM.led);
  const tubeMat=xt(0xfff4d0,{transparent:!0,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const beadMat=xt(0xffffff,{fog:!1});
  const haloMat=xt(0xff9820,{transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,side:THREE.DoubleSide,fog:!1});
  const fanMat=new THREE.SpriteMaterial({map:_pkTex.fan,color:0xffe28a,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const coreMat=new THREE.SpriteMaterial({map:_pkTex.glow,color:0xfff6dc,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const glareMat=new THREE.SpriteMaterial({map:_uoTex.glow,color:0xff7610,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const streakMat=new THREE.SpriteMaterial({map:_uoTex.streak,color:0xffcf68,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const tubes=new THREE.Mesh(_pkG.tubes,tubeMat);
  const beads=new THREE.Mesh(_pkG.beads,beadMat);
  const halos=new THREE.Mesh(_pkG.halos,haloMat);
  const fanSpr=new THREE.Sprite(fanMat);fanSpr.position.set(0,.055,-.006);fanSpr.scale.set(1.05,1.02,1);fanSpr.visible=!1;
  const coreSpr=new THREE.Sprite(coreMat);coreSpr.position.set(0,.15,-.015);coreSpr.scale.set(1.45,1.25,1);coreSpr.visible=!1;
  const glareSpr=new THREE.Sprite(glareMat);glareSpr.position.set(0,.16,-.025);glareSpr.scale.set(2.8,2.5,1);glareSpr.visible=!1;
  const streakSpr=new THREE.Sprite(streakMat);streakSpr.position.set(0,.165,-.03);streakSpr.scale.set(3.2,.65,1);streakSpr.visible=!1;
  g.add(hub,collars,led,tubes,beads,halos,glareSpr,fanSpr,coreSpr,streakSpr);
  g.visible=!1;
  P.add(g);
  return{g,tubeMat,beadMat,haloMat,fanMat,coreMat,glareMat,streakMat,halos,fanSpr,coreSpr,glareSpr,streakSpr,pulse:0};
}
function _applyPeacockRig(pk,bri,t){
  const b=Math.max(200,Math.min(1600,bri||900)),bn=b/240,ex=Math.max(0,Math.min(1,(b-350)/850));
  const ph=((t*15.1)%1+1)%1;
  const on=ph<.52;
  const pulse=on?(.95+.05*Math.sin(ph/.52*Math.PI)):Math.max(.05,Math.exp(-(ph-.52)*15)*.45);
  const eff=pulse*bn;
  pk.pulse=pulse;
  pk.beadMat.color.copy(_pkUoOrange).lerp(_pkWhite,Math.min(1,.38+.62*Math.min(1,eff*.55)));
  pk.tubeMat.color.copy(_pkUoWarm).lerp(_pkWhite,Math.min(1,.42+.55*pulse+.2*ex));
  pk.tubeMat.opacity=Math.min(1,.42+.58*Math.min(1.1,eff*.55));
  pk.haloMat.color.copy(_pkUoOrange).lerp(_pkUoWarm,.45+.38*ex);
  pk.haloMat.opacity=Math.min(1,.72*Math.min(1.4,eff*.55));
  pk.halos.visible=eff>.04;
  pk.fanMat.color.copy(_pkUoWarm).lerp(_pkWhite,Math.min(.92,.48+.36*ex+.16*pulse));
  pk.fanMat.opacity=Math.min(1,.88*Math.min(1.25,eff*.55));
  pk.fanSpr.visible=eff>.04;
  const fs=.82+.24*Math.min(2.2,eff*.55);
  pk.fanSpr.scale.set(fs*1.08,fs,1);
  pk.coreMat.color.copy(_pkUoWarm).lerp(_pkWhite,.68+.28*ex);
  pk.coreMat.opacity=Math.min(1,.78*Math.pow(pulse,1.15)*Math.min(1.35,bn*.45));
  pk.coreSpr.visible=eff>.08;
  const cs=1.18+.46*Math.min(2.2,eff*.55);
  pk.coreSpr.scale.set(cs*1.16,cs*.96,1);
  pk.glareMat.color.copy(_pkUoOrange).lerp(_pkUoWarm,.25*ex);
  pk.glareMat.opacity=Math.min(.94,.56*Math.min(1.7,eff*.48));
  pk.glareSpr.visible=eff>.05;
  const gs=2.15+.95*Math.min(2.4,eff*.5);
  pk.glareSpr.scale.set(gs*1.12,gs*.98,1);
  pk.streakMat.color.copy(_pkUoWarm).lerp(_pkWhite,.38+.3*ex);
  pk.streakMat.opacity=Math.min(.88,.48*Math.pow(pulse,1.2)*Math.min(1.7,bn*.48));
  pk.streakSpr.visible=eff>.12;
  const sw=2.3+1.25*Math.min(2.2,eff*.5),sh=.46+.24*Math.min(2.0,eff*.5);
  pk.streakSpr.scale.set(sw,sh,1);
}
function Gn(opts){const _tN=opts&&opts.lite?4:8,t=I(16052735),e=Z(rt.torso,t);e.userData.sx=1.3,e.userData.sz=.85;const a={shirt:t,torso:e,headM:Z(rt.head,Le),hairM:Z(rt.hair,ei),limbs:[-1,1].map(i=>({s:i,thigh:Z(rt.thigh,Un),shin:Z(rt.shin,Un),foot:Z(rt.foot,ti),upper:Z(rt.upper,t),fore:Z(rt.fore,Le),hand:Z(rt.hand,Le),gripG:_mkGripHand(i),finger:Z(rt.finger,Le),H:x(0,0,0),F:x(0,0,0),K:x(0,0,0),S:x(0,0,0),T:x(0,0,0),E:x(0,0,0),W:x(0,0,0),tip:x(0,0,0),idle:x(0,0,0),pt:x(0,0,0)})),hip:x(0,0,0),chest:x(0,0,0),pMats:[0,1].map(()=>xt(0x77bbdd,{fog:!1})),pgMats:[0,1].map(()=>xt(0x77bbdd,{transparent:!0,opacity:.36,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1})),uoRigs:[0,1].map(()=>_mkUoRig()),peacocks:[null,_mkPeacockRig()],uoRings:[0,1].map(()=>Z(rt.uoRing,xt(0xff781c,{map:_uoTex.ring,transparent:!0,opacity:.28,blending:THREE.AdditiveBlending,depthWrite:!1,side:THREE.DoubleSide,fog:!1}))),aim:x(0,at+1.34,-2.7)};a.pMat=a.pMats[1];a.pgMat=a.pgMats[1];a.pens=[0,1].map(i=>Z(rt.pen,a.pMats[i]));a.penGlows=[0,1].map(i=>Z(rt.penGlow,a.pgMats[i]));a.pen=a.pens[1];a.fanMat=xt(16777215,{transparent:!0,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:!1,side:THREE.DoubleSide,fog:!1});a.fanMesh=Z(rt.fanArc,a.fanMat);a.uoSpark=(function(){const g=new THREE.Group(),m1=new THREE.SpriteMaterial({map:_uoTex.glow,color:0xffdd88,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1}),m2=new THREE.SpriteMaterial({map:_uoTex.streak,color:0xffc060,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1}),s1=new THREE.Sprite(m1),s2=new THREE.Sprite(m2);g.add(s1,s2);g.visible=!1;g.userData={s1,s2,m1,m2};P.add(g);return g})();a.uoTrails=[0,1].map(()=>Array.from({length:_tN},(_,k)=>{const _c=k===0?0xffe49e:k===1?0xffa938:k<4?0xff6c12:0xd93600,m=Z(rt.uoGlow,xt(_c,{transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1}));m.userData.sx=m.userData.sz=1.12-k*(.68/_tN);return m}));a.uoHist=[0,1].map(()=>Array.from({length:_tN+1},()=>({t:x(0,0,0),on:!1})));const _utFlat=[...a.uoTrails[0],...a.uoTrails[1]];const _urGs=a.uoRigs.map(r=>r.g),_pkGs=[a.peacocks[1].g];return [...a.pens,...a.penGlows,..._urGs,..._pkGs,...a.uoRings,..._utFlat,a.fanMesh,a.uoSpark].forEach(i=>i.visible=!1),a.meshes=[a.torso,a.headM,a.hairM,...a.pens,...a.penGlows,..._urGs,..._pkGs,...a.uoRings,..._utFlat,a.fanMesh,a.uoSpark],a.limbs.forEach(i=>a.meshes.push(i.thigh,i.shin,i.foot,i.upper,i.fore,i.hand,i.gripG,i.finger)),a}function Yn(t){if(t.surfKey){const sg=surfGroups.get(t.surfKey);sg?.parent?.remove(sg);surfGroups.delete(t.surfKey)}t.circleRoot?.parent?.remove(t.circleRoot);t.meshes.forEach(e=>(e.parent||P).remove(e)),t.shirt.dispose(),t.pMats.forEach(m=>m.dispose()),t.pgMats.forEach(m=>m.dispose()),t.fanMat.dispose(),t.uoSpark&&t.uoSpark.userData&&(t.uoSpark.userData.m1.dispose(),t.uoSpark.userData.m2.dispose()),t.uoRigs&&t.uoRigs.forEach(r=>{r.ampMat.dispose();r.tubeMat.dispose();r.glowMat.dispose();r.haloMat.dispose();r.bloomMat.dispose();r.streakMat.dispose()}),t.peacocks&&t.peacocks.forEach(p=>{if(!p)return;p.tubeMat.dispose();p.beadMat.dispose();p.haloMat.dispose();p.fanMat.dispose();p.coreMat.dispose();p.glareMat&&p.glareMat.dispose();p.streakMat&&p.streakMat.dispose()}),[...t.uoRings,...(t.uoTrails?t.uoTrails[0]:[]),...(t.uoTrails?t.uoTrails[1]:[])].forEach(e=>e.material.dispose())}const ie=Gn();window.__makeRig=Gn;window.__scene=P;window.__playerRig=ie;
// Resolve the light after the pose has placed both hands, including the circle root transform.
// Keep the original light budget roughly unchanged by splitting its output
// between the two visible rods, rather than lighting an empty space above them.
const heldUoLights=[Dn,new THREE.PointLight(0xffffff,0,6)];
P.add(heldUoLights[1]);
function updateHeldUoLight(now){
  const active=n.uoLit>.01&&(n.uoBri||0)>2;
  const count=active?ie.uoRigs.reduce((sum,rod)=>sum+Number(rod.g.visible),0):0;
  const pk=ie.peacocks&&ie.peacocks[1];
  const pkOn=!count&&!!(pk&&pk.g.visible);
  const extra=heldUoLights[1];
  extra.intensity=0;
  if(count<2&&extra.parent!==P)P.add(extra);
  if(!count&&!pkOn){
    if(Dn.parent!==P)P.add(Dn);
    Dn.position.set(.6,2.7,2.3);
    Dn.color.setHex(0xffffff);
    Dn.intensity=.7;
    Dn.distance=6;
    return;
  }
  if(pkOn){
    const b=Math.max(200,Math.min(1600,n.pkBri||900)),bn=b/240,ex=Math.max(0,Math.min(1,(b-350)/850));
    const l0=heldUoLights[0],l1=heldUoLights[1];
    if(l0.parent!==pk.g)pk.g.add(l0);
    if(l1.parent!==pk.g)pk.g.add(l1);
    l0.position.set(0,.16,-.06);
    l0.color.setRGB(1,.58+.22*ex*pk.pulse,.16+.28*ex*pk.pulse);
    l0.intensity=.45+7.8*pk.pulse*bn;
    l0.distance=16+6*Math.min(2.2,pk.pulse*bn*.6);
    l1.position.set(0,.42,-.34);
    l1.color.setRGB(1,.44+.14*ex,.05+.12*ex);
    l1.intensity=.25+5.2*pk.pulse*bn;
    l1.distance=24;
    return;
  }
  const ex=Math.max(0,((n.uoBri||0)-350)/250), k=Math.min(1,n.uoLit);
  let i=0;
  for(const rod of ie.uoRigs){
    if(!rod.g.visible)continue;
    const light=heldUoLights[i++];
    if(light.parent!==rod.g)rod.g.add(light);
    light.position.set(0,.265,0);
    light.color.setRGB(1,1-(.56-.14*ex)*k,1-(.95-.18*ex)*k);
    light.intensity=(.7+n.uoLit*(2.6+.32*Math.sin(now*34)+.16*Math.cos(now*53)))/count;
    light.distance=6.5+6.5*Math.min(1.4,n.uoLit);
  }
}
const _UO_CFG_K="masai.uo.v1",_UO_MAX_CAP=120;
let _uoFloorMax=30;
const _fUos=[],_fObj=new THREE.Object3D,_fCol=new THREE.Color;
let _fDirty=!1,_fColT=0;
const _fUoCore=new THREE.InstancedMesh(_uoG.fTube,xt(0xffffff,{fog:!1}),_UO_MAX_CAP);
const _fUoCap=new THREE.InstancedMesh(_uoG.fCap,_uoM.chemGrip,_UO_MAX_CAP);
const _fUoGlow=new THREE.InstancedMesh(_uoG.fGlow,xt(0xffffff,{transparent:!0,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1}),_UO_MAX_CAP);
const _fUoPuddle=new THREE.InstancedMesh(_uoG.fPuddle,xt(0xffffff,{map:_uoTex.glow,transparent:!0,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1}),_UO_MAX_CAP);
_fObj.rotation.order="YXZ";_fCol.setHex(0x6e3c1a);_fUoCore.setColorAt(0,_fCol);_fCol.setRGB(0,0,0);_fUoGlow.setColorAt(0,_fCol);_fUoPuddle.setColorAt(0,_fCol);_fUoCore.count=0;_fUoCap.count=0;_fUoGlow.count=0;_fUoPuddle.count=0;_fUoCore.frustumCulled=!1;_fUoCap.frustumCulled=!1;_fUoGlow.frustumCulled=!1;_fUoPuddle.frustumCulled=!1;
P.add(_fUoCore,_fUoCap,_fUoGlow,_fUoPuddle);

function _calcUoBri(tp,age){
  if(age==null||age<0)return 0;
  if(tp==="elec"){
    if(age<.5)return 400*(age/.5);
    if(age<=10.5)return 400;
    if(age<12)return 400-100*((age-10.5)/1.5);
    return 300;
  }
  if(tp==="ex"){
    if(age<.2)return 600*(age/.2);
    if(age<=10.2)return 600;
    const d=1-(age-10.2)/35;
    return d>0?600*d:0;
  }
  if(age<.3)return 400*(age/.3);
  if(age<=30.3)return 400;
  const d=1-(age-30.3)/90;
  return d>0?400*d:0;
}
function _uoMaxBri(tp){return tp==="ex"?600:400}
function _uoCoreRGB(bri,out){
  const bn=Math.max(0,Math.min(600,bri||0))/350,u=Math.min(1,bn),ex=Math.max(0,(bri-350)/250);
  out.setRGB(.32+.68*Math.pow(u,.55),.17+.72*u+.11*ex,.08+.52*u*u+.4*ex);
}
function _applyUoRig(uR,tp,bri,fl,aMul){
  const isE=tp==="elec";
  uR.chemG.visible=!isE;uR.elecG.visible=isE;
  const b=Math.max(0,Math.min(600,bri||0)),bn=b/350,u=Math.min(1,bn),ex=Math.max(0,(b-350)/250);
  if(b<=2){
    uR.ampMat.color.setHex(isE?0x3a4352:0x3f2210);
    uR.tubeMat.color.setHex(isE?0x8fa0b2:0x78441e);
    uR.tubeMat.opacity=isE?.62:.72;
    uR.glow.visible=uR.halo.visible=uR.bloom.visible=uR.streak.visible=!1;
    return 0;
  }
  // Incandescent blackbody core + rich translucent orange shell
  uR.ampMat.color.setRGB(1,.76+.24*Math.min(1,u+.15),.38+.52*u+.1*ex);
  uR.tubeMat.color.setRGB(1,.42+.44*u+.14*ex,.05+.38*u*u+.52*ex);
  uR.tubeMat.opacity=.82+.18*u;
  // Fresnel-softened volumetric inner glow & outer atmospheric aura (zero hard silhouette!)
  uR.glow.visible=uR.halo.visible=uR.bloom.visible=!0;
  const gs=.84+.3*bn,hs=.88+.58*bn;
  uR.glow.scale.set(gs,1.02,gs);
  uR.halo.scale.set(hs,1.04+.1*bn,hs);
  uR.glowMat.uniforms.uA.value=Math.min(1.15,bn*.92*fl*aMul);
  uR.glowMat.uniforms.uIn.value.setRGB(1,.9+.1*ex,.68+.32*ex);
  uR.haloMat.uniforms.uA.value=Math.min(.88,bn*.48*fl*aMul);
  // Radial Gaussian camera bloom sprite (photographic exponential falloff)
  const bs=(.34+.28*u+.26*ex)*(.96+.04*fl);
  uR.bloom.scale.set(bs,bs*1.12,1);
  uR.bloomMat.opacity=Math.min(.92,(.28+.44*u+.24*ex)*fl*aMul);
  uR.bloomMat.color.setRGB(1,.64+.2*ex,.22+.26*ex);
  // Subtle anamorphic horizontal lens flare when ultra-bright (EX 600 / high boost!)
  const stA=Math.max(0,(b-310)/290);
  uR.streak.visible=stA>.02;
  if(uR.streak.visible){
    const sw=.42+.62*stA,sh=.12+.1*stA;
    uR.streak.scale.set(sw,sh,1);
    uR.streakMat.opacity=Math.min(.78,stA*.72*fl*aMul);
  }
  return bn;
}
function _trimFloorUos(){
  let ch=!1;
  while(_fUos.length>_uoFloorMax){_fUos.shift();ch=!0}
  if(ch){_fDirty=!0;_updFloorUi()}
}
function _spawnFloorUoPair(px,pz,tp,burnAge){
  if(_uoFloorMax<=0||tp==="elec")return;
  const now=_();
  for(const s of[-1,1]){
    _fUos.push({
      sx:px+s*.22,sy:1.3,sz:pz-.26,
      ex:px+s*(.2+Math.random()*.46)+(Math.random()-.5)*.14,
      ez:pz+(Math.random()-.5)*.68,
      yaw:Math.random()*Math.PI*2,
      spin:(Math.random()-.5)*11,
      tp:tp==="std"?"std":"ex",
      baseAge:Math.max(0,burnAge||0),
      t0:now,dur:.34+Math.random()*.08,done:!1
    });
  }
  while(_fUos.length>_uoFloorMax)_fUos.shift();
  _fDirty=!0;_updFloorUi();
}
function _clearFloorUos(){
  _fUos.length=0;_fUoCore.count=0;_fUoCap.count=0;_fUoGlow.count=0;_fUoPuddle.count=0;_fDirty=!1;_updFloorUi();
}
function _updFloorUi(){
  const v=r("uoMaxFloorV");
  if(v)v.textContent=_uoFloorMax+__T("本（床 ")+_fUos.length+__T("本）");
}
function _updFloorUos(t){
  const len=_fUos.length;
  if(!len){if(_fUoCore.count){_fUoCore.count=0;_fUoCap.count=0;_fUoGlow.count=0;_fUoPuddle.count=0}return}
  let moving=!1,anyLit=!1;
  for(let i=0;i<len;i++){if(!_fUos[i].done){moving=!0;break}}
  if(_fDirty||moving){
    _fUoCore.count=len;_fUoCap.count=len;_fUoGlow.count=len;_fUoPuddle.count=len;
    for(let i=0;i<len;i++){
      const d=_fUos[i],p=Math.min(1,(t-d.t0)/d.dur);
      if(p>=1)d.done=!0;
      const xP=d.sx+(d.ex-d.sx)*p,zP=d.sz+(d.ez-d.sz)*p;
      const yP=p<1?(d.sy*(1-p)+.018*p+Math.sin(p*Math.PI)*.32):.018;
      const tilt=p<1?(Math.PI*.5*p+Math.sin(p*Math.PI)*.6):(Math.PI*.5);
      const yaw=d.yaw+(p<1?d.spin*(1-p):0);
      _fObj.position.set(xP,yP,zP);
      _fObj.rotation.set(tilt,yaw,0);
      _fObj.scale.set(1,1,1);
      _fObj.updateMatrix();
      _fUoCore.setMatrixAt(i,_fObj.matrix);
      _fUoGlow.setMatrixAt(i,_fObj.matrix);
      _fObj.translateY(-.085);
      _fObj.updateMatrix();
      _fUoCap.setMatrixAt(i,_fObj.matrix);
      // Soft floor glow puddle lying flat right under the stick
      const ps=p<1?Math.max(.35,1-.45*yP):1;
      _fObj.position.set(xP,.006,zP);
      _fObj.rotation.set(-Math.PI/2,yaw,0);
      _fObj.scale.set(ps,ps*1.25,1);
      _fObj.updateMatrix();
      _fUoPuddle.setMatrixAt(i,_fObj.matrix);
    }
    _fUoCore.instanceMatrix.needsUpdate=!0;
    _fUoCap.instanceMatrix.needsUpdate=!0;
    _fUoGlow.instanceMatrix.needsUpdate=!0;
    _fUoPuddle.instanceMatrix.needsUpdate=!0;
  }
  if(_fDirty||t-_fColT>=.1){
    _fColT=t;
    for(let i=0;i<len;i++){
      const d=_fUos[i],bri=_calcUoBri(d.tp,d.baseAge+Math.max(0,t-d.t0));
      _uoCoreRGB(bri,_fCol);
      _fUoCore.setColorAt(i,_fCol);
      if(bri>2){
        anyLit=!0;
        const f=Math.min(1.5,bri/350);
        _fCol.setRGB(Math.min(1,f),Math.min(1,.44*f),Math.min(1,.06*f));
        _fUoGlow.setColorAt(i,_fCol);
        const pf=Math.min(1,f*.62);
        _fCol.setRGB(pf,pf*.48,pf*.08);
        _fUoPuddle.setColorAt(i,_fCol);
      }else{
        _fCol.setRGB(0,0,0);
        _fUoGlow.setColorAt(i,_fCol);
        _fUoPuddle.setColorAt(i,_fCol);
      }
    }
    if(_fUoCore.instanceColor)_fUoCore.instanceColor.needsUpdate=!0;
    if(_fUoGlow.instanceColor)_fUoGlow.instanceColor.needsUpdate=!0;
    if(_fUoPuddle.instanceColor)_fUoPuddle.instanceColor.needsUpdate=!0;
    _fDirty=!1;
    if(!anyLit)_fColT=t+999;
  }
}
function _stepUoState(s,e,isLocal,stepTime){
  if(s.uoSt===1){
    s.uoCrkT+=e;
    const p=Math.min(1,s.uoCrkT/.46);
    if(!s.uoIgn&&p>=.5){
      s.uoIgn=!0;s.uoAge=0;
      if(isLocal){Fe(.28,.36,35);window.__syncPres&&window.__syncPres()}
    }
    if(s.uoIgn)s.uoAge+=e;
    s.uoBri=s.uoIgn?_calcUoBri(s.uoType,s.uoAge):0;
    s.uoCrkW=p<.22?nt(0,.22,p):p>.84?1-nt(.84,1,p):1;
    if(p>=1){
      s.uoSt=2;s.uoCrkW=0;
      if(s.uoWantSpin){
        s.uoWantSpin=!1;
        s.uoT=stepTime??_();s.uoV=Math.max(s.uoV,16);
        if(isLocal){
          s.uoRev=0;s.uoSeg=0;s.uoDriftA=0;s.uoDriftC=0;s.uoDriftY=0;s.uoDriftZ=0;s.uoDriftR=1;s.uoDriftOx=0;s.uoDriftOy=0;s.uoDriftOz=0;_uoPickWalk();
        }
      }
    }
  }else if(s.uoSt===2){
    s.uoCrkW=0;s.uoAge+=e;s.uoBri=_calcUoBri(s.uoType,s.uoAge);
  }else{
    s.uoCrkW=0;s.uoBri=0;s.uoAge=-1;
  }
}ie.aim=ae;const{torso:$i,headM:We,hairM:ni,limbs:ai,hip:ii,chest:Fn,pen:oi}=ie,jn=x(0,0,-1),Jn=x(0,0,0),N=x(0,0,0),Re=x(0,0,0),Ce=x(0,0,0),Vn=x(0,0,0),Wn=x(0,0,0),Xn=x(0,0,0),qn=x(0,0,0),$n=x(0,0,0),Zn=[Z(yt(.05),I(1446940)),Z(yt(.05),I(1446940))];audience.add(...Zn);
Object.assign(audience.userData.avatars,{helpers:Zn,rail:ye,update:Qa});
Zn.forEach(t=>t.visible=!1);const Qn=4,ta=8.5,si=32,ri=12.5,n={tate:!1,tatePend:!1,tateT0:0,bob:0,pump:0,gl:0,gr:0,gLh:!1,gRh:!1,gLk:!1,gRk:!1,lock:!1,lockT:1/0,launchT:0,relT:null,lastHold:1/0,y:0,z:Ft,vy:0,ground:!0,crouch:0,buf:-9,held:!1,auto:!1,pl:0,pr:0,wL:!1,wR:!1,ul:0,ur:0,rL:!1,rR:!1,swTL:-9,swTR:-9,swDL:.42,swDR:.42,swVL:0,swVR:0,hiL:0,hiR:0,hiHL:!1,hiHR:!1,hiStL:0,hiStR:0,hiQL:!1,hiQR:!1,hiTL:-9,hiTR:-9,hiRL:-9,hiRR:-9,hiUL:0,hiUR:0,hiPL:0,hiPR:0,power:1,init:null,initT:0,arch:0,amp:1,dur:.6,charge:0,shake:0,shakeOn:!1,armUp:!1,kc:0,wave:!1,pen:!1,itemL:0,itemR:0,pkOn:!1,pkBri:900,pkDur:0,uoLit:0,oshiI:2,wBack:!1,grip:1,wLift:!1,lift:0,kata:!1,kataV:0,kataPh:0,kataEnd:0,kataT:-9,kg:0,hbT:-9,hbH:!1,hbSt:0,hbP:!1,hbA:0,ai:!1,clap:!1,clT:-9,clD:.19,clGap:1,clHit:-9,uo:!1,uoV:0,uoPh:0,uoT:-9,uoType:"ex",uoSt:0,uoCrkT:0,uoCrkW:0,uoIgn:!1,uoAge:-1,uoBri:0,uoWantSpin:!1,uoRev:0,uoSeg:0,uoDriftA:0,uoDriftC:0,uoDriftY:0,uoDriftZ:0,uoDriftR:1,uoDriftOx:0,uoDriftOy:0,uoDriftOz:0,uoWalkA:0,uoWalkC:0,uoWalkY:0,uoWalkZ:0,uoWalkR:0,uoWalkOx:0,uoWalkOy:0,uoWalkOz:0,fan:!1,fanV:0,fanPh:0,fanT:-9,fanHold:.34,prSt:0,prPh:0,prEnd:0,prV:0,prT:-9,prW:0,prAng:0,aa:0,cl:0,clGap:1,ug:0,fg:0,x:0,bamiI:3,bamiX:0,bamiZ:Ft,surf:0,surfX:0,surfZ:0,surfT:0,surfDir:0,surfSpeed:0,surfRoll:0,surfYaw:0,surfTop:1.5,surfOff:0,landOn:0,landT:0,landZ:0,surfSign:1,surfFlipAt:0,surfPhase:0,surfPhase2:0,wSit:!1,sit:0,peek:0,kickOn:!1,kickT:null,kickHit:-9,ku:-1,kshake:0};let T=!1;const oe=[];
// Keep spatial shoulder joints inside the actual torso cap while preserving the arm pose.
function attachSpatialShoulder(torso,chest,limb){
  const rotation=torso.quaternion;
  const local=limb.S.clone().sub(chest).applyQuaternion(rotation.clone().invert());
  const radius=torso.geometry.parameters.radiusTop;
  const xRadius=.90*radius*torso.scale.x;
  const zRadius=.90*radius*torso.scale.z;
  const distance=Math.max(1,Math.hypot(local.x/xRadius,local.z/zRadius));
  local.set(local.x/distance,-.045,local.z/distance);
  const offset=local.applyQuaternion(rotation).add(chest).sub(limb.S);
  limb.S.add(offset);
  limb.E.add(offset);
  limb.W.add(offset);
}
const poseBendAxis=new THREE.Vector3();
const fistButton=r("tomoriFist");
let fistCue=null;
function labelFist(){
  fistButton.textContent=fistCue?.cue.id?__T('🤜 グータッチ'):__T('✊ 拳を上げる');
}
function updateFistCue(stage){
  const time=stage?.time||0;
  const windows=window.concertCatalog.fistWindows[window.practiceMusic?.performance];
  const cue=!_photo.st&&windows?.find(c=>time>=c.show-.35&&time<c.end);
  if(!cue){
    if(fistCue){
      fistButton.hidden=true;
      fistButton.setAttribute("aria-pressed","false");
      fistButton.classList.remove("contact");
      fistCue=null;
    }
    return;
  }
  if(fistCue?.cue!==cue||fistCue.time-time>.25||
      (fistCue.time>=cue.hide&&time<cue.hide)||(fistCue.time>=cue.show&&time<cue.show)){
    fistCue={cue,starts:new WeakMap()};
    labelFist();
    fistButton.setAttribute("aria-pressed","false");
  }
  fistCue.time=time;
  const hidden=time<cue.show||time>=cue.hide;
  if(fistButton.hidden!==hidden)fistButton.hidden=hidden;
  // Tomori fills the automatic close-up. A pulse confirms contact even
  // when the player is outside the shot, without switching their camera.
  const contact=!!cue.id&&time>=cue.meet&&time<cue.hide&&fistCue.starts.has(n);
  fistButton.classList.toggle("contact",contact);
}
fistButton.addEventListener("click",()=>{
  if(!fistCue||fistButton.hidden||fistCue.starts.has(n))return;
  fistCue.starts.set(n,_());
  fistButton.setAttribute("aria-pressed","true");
  const id=fistCue.cue.id;
  if(id)window.__emitAct?.("fistbump",{cue:id});
  else window.__emitAct?.("fist");
});
const bumpAim=new THREE.Vector3();
function followTomori(t,state,rig,arm){
  const {cue,time,starts}=fistCue;
  const start=starts.get(state);
  if(start===undefined||time<cue.show)return false;
  const weight=nt(0,.16,t-start)*(1-nt(cue.hide,cue.end,time));
  if(weight<=0)return false;
  const {S,E,W,pt,idle}=arm;
  if(cue.id&&window.mayo?.cast?.Tomori){
    // Close by the chest on an early tap. Reach toward the singer on
    // her downbeat, independent of camera choice and player seating.
    const reach=nt(cue.send,cue.meet,time);
    window.mayo.cast.Tomori.byName.RHand.getWorldPosition(bumpAim);
    rig.torso.parent?.worldToLocal(bumpAim);
    bumpAim.sub(S);
    const yaw=Math.max(-.85,Math.min(.85,Math.atan2(bumpAim.x,Math.max(.1,-bumpAim.z))));
    const lift=cue.id===1?.15:.19;
    // Keep a small bend at full reach, consistent with Kn's reach limit.
    const span=.35+.34-.003;
    const length=Math.sqrt(span*span-lift*lift);
    arm.bumpWeight=weight;
    arm.bumpReach=reach;
    bumpAim.set(S.x+Math.sin(yaw)*length,S.y+lift,S.z-Math.cos(yaw)*length);
    pt.set(S.x-.085,S.y-.085,S.z-.28).lerp(bumpAim,reach);
    pt.y+=.036*Math.sin(Math.PI*reach);
    Jn.set(.55,-1,.05);
  }else{
    const down=nt(4691/60,4812/60,time);
    pt.set(S.x+.06,S.y+.66-.32*down,S.z-.13-.20*down);
    Jn.set(.88,-.28,.20);
  }
  idle.copy(W).lerp(pt,weight);
  Kn(S,idle,.35,.34,Jn,E,W);
  vt(arm.upper,S,E);vt(arm.fore,E,W);
  arm.gripG.name="Tomori fist";
  arm.gripG.position.copy(W);
  arm.gripG.quaternion.setFromUnitVectors(zt,Re.subVectors(W,E).normalize());
  // Extend beyond the wrist with the knuckles across the forearm.
  arm.gripG.translateY(.041).rotateZ(-Math.PI/2);
  arm.gripG.visible=true;
  // Keep equipment selections intact. The normal pose restores them on exit.
  arm.hand.visible=arm.finger.visible=rig.fanMesh.visible=false;
  rig.pens[1].visible=rig.penGlows[1].visible=false;
  rig.uoRigs[1].g.visible=rig.uoRings[1].visible=false;
  if(rig.peacocks?.[1])rig.peacocks[1].g.visible=false;
  if(rig.uoSpark)rig.uoSpark.visible=false;
  for(const trail of rig.uoTrails?.[1]||[])trail.visible=false;
  return true;
}
function bendPoseJoint(joint,pivot,axis,angle){
  const [x,y,z]=pivot;
  joint.x-=x;joint.y-=y;joint.z-=z;
  joint.applyAxisAngle(axis,-angle);
  joint.x+=x;joint.y+=y;joint.z+=z;
}
// These actions reuse the ordinary arm IK and attach effects to its wrists.
function liveUpperArm(state, side){
  return Math.max(state.ug||0,state.uoCrkW||0,state.cl||0,state.aa||0,
    side<0?state.pl||0:state.pr||0,side<0?state.gl||0:state.gr||0,
    side<0?state.ul||0:state.ur||0,side<0?state.hiL||0:state.hiR||0,
    side>0?state.fg||0:0,side>0?state.prW||0:0,state.kc||0,side>0&&state.pkOn?1:0)>.025;
}
function ea(t,e,a){
  const waveTime=e.wave&&window.RoomClock?.synced ? window.RoomClock.now()/1000 : t;
  const{torso:i,headM:o,hairM:c,limbs:s,hip:f,chest:h,pen:d}=a,k=a.aim,S=(t-Vt)/Nt(),p=!e.ground,wallPose=a.circlePose?.wall?a.circlePose:null,wallX=(wallPose?.armRaise??0)>.015,
    g=wallPose?wallPose.hip[1]-1.1:e.y+e.lift*.85+e.bob,y=e.z,K=g+1.1-e.crouch*.19;const _sway=a.circleSway,_phase=_sway?.phase??e.kataPh??0,_kg=!e.wLift&&e.init!=="flip"?(_sway?.amt??e.kg??0):0,_kS=_kg>.001?Math.sin(_phase):0,_kDy=_kg>.001?-Math.abs(Math.cos(_phase))*.06*_kg:0;f.set(e.x+_kS*.13*_kg,K+_kDy,y+e.crouch*.05);const _hb=!e.init?(e.hbA||0):0,_ht=_hb*.56;h.set(e.x+_kS*.23*_kg,K+.58*Math.cos(_ht)+_kDy,y-.02-.58*Math.sin(_ht)-(p?.035:0)-e.crouch*.04-e.kc*.09),s.forEach(l=>l.F.set(e.x+l.s*(.11+.05*_kg)+_kS*.035*_kg,g+.05,y+(p?.03:0)));let X=p?.5:0;if(e.peek=0,!wallPose&&e.sit>.001){const l=nt(0,1,e.sit),w=te(t/5);e.peek=nt(0,.07,w)*(1-nt(.2,.3,w));const C=.5-.3*e.peek+.025*Math.sin(t*1.7);Xn.set(e.x,.15,y),Wn.set(e.x,.15+.5*Math.cos(C),y-.5*Math.sin(C)),h.lerp(Wn,l),f.lerp(Xn,l),s.forEach(O=>{qn.set(e.x+O.s*.17,.05,y-.6),O.F.lerp(qn,l)})}let At=0;if(!wallPose&&e.ku>=0){const l=e.ku,w=nt(0,.14,l)*(1-nt(.62,1,l)),C=nt(.3,.5,l),O=s[0];$n.set(e.x-.12,.34+.2*C,(y+.3)*(1-C)+(mt+.22)*C),O.F.lerp($n,w),h.z+=.09*w*C,h.y-=.02*w,f.z-=.05*w*C,At=w*(.9*C-.6*(1-C))}if(!wallPose&&e.arch>0){const l=e.arch,w=nt(0,.3,l),C=l*2,O=l*2.35;Re.set(e.x,1.27+.08*l,Ft-.16*l),Ce.set(e.x,Re.y-.5*Math.cos(C),Re.z+.5*Math.sin(C)),h.lerp(Re,w),f.lerp(Ce,w),s.forEach(lt=>{Vn.set(e.x+lt.s*.11,Ce.y-.9*Math.cos(O),Ce.z+.9*Math.sin(O)),lt.F.lerp(Vn,w)}),X=l*2.2}let R=null,j=0;if(e.yaw=0,!wallPose&&e.init==="flip"){const l=e.flipT;const _fz=(a.hadCircleSeat||a.circleActor)?e.z-Ft:0;if(R=pi(l),e.yaw=R[10],h.set(e.x,R[1]*1.16,R[2]+_fz),f.set(e.x,R[3]*1.16,R[4]+_fz),s[0].F.set(e.x-.11,R[5]*1.12,R[6]+_fz),s[1].F.set(e.x+.11,R[7]*1.12,R[8]+_fz),X=0,j=nt(Qe,Qe+.2,l)*(1-nt(ia-.3,ia,l)),j>0){const w=Math.sin(l*8.5)*.14*j;h.x=e.x+w,f.x=e.x-w*.5,h.y+=Math.abs(Math.sin(l*8.5))*.05*j,s.forEach(C=>{const O=j*(.6+.4*Math.sin(l*6+C.s*1.3));C.F.y+=.32*O,C.F.z+=.42*O,C.F.x+=w*.6})}}else if(!wallPose&&e.landOn){const l=e.landT+LAND_OFF,rl=piLand(l),zc=e.landZ+.5,zh=e.landZ,za=e.landZ-.64,zb=e.landZ-.68,w=Math.sin(l*8.5)*.14;h.set(e.x+w,rl[1]*1.16,zc),f.set(e.x-w*.5,rl[3]*1.16,zh),s[0].F.set(e.x-.11,rl[5]*1.12,za),s[1].F.set(e.x+.11,rl[7]*1.12,zb),s.forEach(C=>{const O=.6+.4*Math.sin(l*6+C.s*1.3);C.F.y+=.32*O;C.F.z+=.42*O;C.F.x+=w*.6}),e.yaw=rl[10],X=0}const livePose=(wallPose?a.circleUpperPose:a.circlePose)
  ??(a===ie?window.mygoWotagei?.pose(t*1000,e.x,g,y):(a.wotPid?window.mygoWotagei?.peerPose?.(a.wotPid,e.x,g,y,t*1000):null));
const liveTorso=wallPose&&(liveUpperArm(e,-1)||liveUpperArm(e,1)||Math.abs(_hb)>.002);
const artPose=wallX?wallPose:livePose??(liveTorso?null:wallPose);
const legPose=wallPose??artPose;
let poseBend=0,posePitch=0,wallDx=0,wallDy=0,wallDz=0;
if(artPose){
  f.set(...artPose.hip);h.set(...artPose.chest);e.yaw=artPose.yaw;
  if(Math.abs(_hb)>.002){
    const cy=Math.cos(e.yaw),sy=Math.sin(e.yaw);
    poseBendAxis.set(cy,0,sy);
    posePitch=Math.atan2((h.x-f.x)*sy-(h.z-f.z)*cy,h.y-f.y);
    poseBend=Math.min(_ht,Math.max(0,1.31-posePitch));
    bendPoseJoint(h,artPose.hip,poseBendAxis,poseBend);
  }
  if(_sway){f.x+=_kS*.13*_kg;h.x+=_kS*.23*_kg;f.y+=_kDy;h.y+=_kDy}
}
if(wallPose&&artPose!==wallPose){
  // Pivot the moving upper body at the pelvis of this hop.
  wallDx=wallPose.hip[0]-f.x;wallDy=wallPose.hip[1]-f.y;wallDz=wallPose.hip[2]-f.z;
  h.x+=wallDx;h.y+=wallDy;h.z+=wallDz;
  f.set(...wallPose.hip);
}
if(jn.set(Math.sin(e.yaw)*.5,j*.9+e.sit*3,-Math.cos(e.yaw)),vt(i,f,h),N.subVectors(h,f).normalize(),e.sit>.001){const l=e.sit*(1-e.peek);N.z-=.6*l,N.y-=.15*l,N.normalize()}if(Math.abs(_hb)>.002){
  if(artPose){
    // The chest already took part of the swing; the head adds the rest
    // around the same lateral axis without replacing the underlying pose.
    const neck=Math.min(_hb-poseBend,Math.max(0,1.80-posePitch-poseBend));
    N.applyAxisAngle(poseBendAxis,-neck).normalize();
  }else{
    const _hn=Math.hypot(N.y,N.z)||1;
    N.y=_hn*Math.cos(_hb);N.z=-_hn*Math.sin(_hb);N.normalize();
  }
}o.position.copy(h).addScaledVector(N,.23),c.position.copy(h).addScaledVector(N,.245),c.quaternion.setFromUnitVectors(zt,N);const circleStance=a.hadCircleSeat||a.circleActor,Ut=circleStance?0:Math.max(nt(.12,.42,g),1-e.grip);s.forEach(l=>{const w=l.s,armPose=wallPose&&!wallX&&liveUpperArm(e,w)?null:artPose;
if(legPose?(l.H.set(...legPose.points[w<0?6:7]),l.K.set(...legPose.points[w<0?8:9]),l.T.set(...legPose.points[w<0?10:11])):(l.H.set(w*.09+f.x,f.y,f.z),Kn(l.H,l.F,.545,.545,jn,l.K,l.T)),vt(l.thigh,l.H,l.K),vt(l.shin,l.K,l.T),l.foot.position.set(l.T.x-.06*Math.sin(legPose?.yaw||0),l.T.y-.015,l.T.z-.06*Math.cos(legPose?.yaw||0)),l.foot.rotation.x=legPose?0:X+(w<0?At:0),l.foot.rotation.y=legPose?.yaw||0,l.S.set(w*.2+h.x,h.y-.05+(w>0&&!R?.06*(e.fg||0)+.045*(l._pkW||0):0),h.z),(circleStance?l.idle.set(l.S.x+w*.04,l.S.y-.665,l.S.z+.025):l.idle.set(e.x+w*.24,ee+.03,mt+.02+e.shake)),e.armUp?l.pt.set(e.x+w*.27,l.S.y+.5,l.S.z-.12):l.pt.set(e.x+w*.27,l.S.y-.3,l.S.z-.28),l.idle.lerp(l.pt,Ut),e.sit>.001&&(w<0?l.pt.set(e.x+.04,.3,y-.52):l.pt.set(e.x+.38+.05*Math.cos(t*2.6),.14,y-.4+.05*Math.sin(t*2.6)),l.idle.lerp(l.pt,nt(0,1,e.sit))),R&&(l.pt.set(e.x+w*.5,.08,h.z+.12),j>0&&(l.idle.copy(o.position),l.idle.x+=w*.1,l.idle.y+=.06,l.pt.lerp(l.idle,j)),l.idle.set(e.x+w*.24,ee+.03,mt+.02),l.pt.lerp(l.idle,R[9]),l.idle.copy(l.pt)),l.tip.subVectors(k,l.S).normalize(),!R&&e.aa>.01){const pt=Math.sin(S*Math.PI*4)*.32;l.pt.set(e.x+w*.1+pt,l.S.y+.85,l.S.z-.15),l.idle.lerp(l.pt,e.aa)}if(!R&&e.cl>.01){const cg=e.clGap!=null?e.clGap:1;l.pt.set(e.x+w*(.024+.165*cg),l.S.y+.01+.02*(1-cg),l.S.z-.31-.025*(1-cg)),l.idle.lerp(l.pt,e.cl)}if(!R&&w>0&&e.fg>.01){const fP=.08+Math.sin(e.fanPh||0)*.786,fC=Math.cos(fP);l.pt.set(l.S.x+Math.sin(fP)*.68,l.S.y+fC*.9359*.68,l.S.z-fC*.3523*.68),l.idle.lerp(l.pt,e.fg)}const crkW=R?0:(e.uoCrkW||0);if(!R&&e.ug>.01){const _uA=(e.uoPh||0)+(w>0?Math.PI+(e.uoDriftA||0):0),_uR=.105*(e.uoDriftR||1),_cX=e.x+w*.18+(e.uoDriftOx||0)*w,_cY=l.S.y+.48+(e.uoDriftOy||0)*(w>0?1:-.7),_cZ=l.S.z-.3+(e.uoDriftOz||0)*(w>0?1:-.7);l.pt.set(_cX,_cY+Math.cos(_uA)*_uR,_cZ-Math.sin(_uA)*_uR),l.idle.lerp(l.pt,e.ug)}if(crkW>.01){const _cp=Math.min(1,(e.uoCrkT||0)/.46),_sep=_cp<.3?.23:_cp<.52?.23-.175*nt(.3,.52,_cp):.055+.165*nt(.52,.84,_cp),_cy=_cp<.52?.05+.04*nt(.3,.52,_cp):.09+.07*nt(.52,.84,_cp);l.pt.set(e.x+w*_sep,l.S.y+_cy,l.S.z-.38),l.idle.lerp(l.pt,crkW)}const C=R?0:w<0?e.pl:e.pr;e.wave?l.pt.set(w*.2+Math.sin(waveTime*11+w)*.22,.55,-.2).normalize().multiplyScalar(.6).add(l.S):l.pt.copy(l.tip).multiplyScalar(.6).add(l.S),l.idle.lerp(l.pt,C);const O=R?0:w<0?e.gl:e.gr;O>.01&&(l.pt.set(l.S.x+w*(.14*e.pump-.1),l.S.y-.2+.46*e.pump,l.S.z-.31+.05*e.pump),l.idle.lerp(l.pt,O));const lt=R?0:w<0?e.ul:e.ur,bSw=w<0?(e.swVL!=null?e.swVL:0):(e.swVR!=null?e.swVR:0),hlt=R?0:w<0?(e.hiL||0):(e.hiR||0),hUp=w<0?(e.hiUL||0):(e.hiUR||0),hPn=w<0?(e.hiPL||0):(e.hiPR||0);if(lt>.01&&(l.pt.set(l.S.x+w*.04,l.S.y-.06-.12*bSw,l.S.z-.24-.15*bSw),l.idle.lerp(l.pt,lt)),hlt>.01&&(l.pt.set(l.S.x+w*(.04+.02*hUp-.01*hPn),l.S.y-.06+.3*hUp-.05*hPn,l.S.z-.24-.14*hPn),l.idle.lerp(l.pt,hlt)),e.kc>.01){const pt=.5-.5*Math.cos(t*2.4);l.pt.copy(l.tip),l.pt.y+=-.6+.85*pt,l.pt.x+=w*.08,l.pt.normalize().multiplyScalar(.6).add(l.S),l.idle.lerp(l.pt,e.kc)}const prW=R||w<0?0:(e.prW||0);if(prW>.01){const _pa=e.prAng||0;l.pt.set(l.S.x,l.S.y+Math.sin(_pa)*.69,l.S.z-Math.cos(_pa)*.69),l.idle.lerp(l.pt,prW)}!R&&!_sway&&_kg>.01&&(l.pt.set(e.x+w*.55+_kS*.24*_kg,g+1.5+_kDy,y+.05),l.idle.lerp(l.pt,_kg));Jn.set(w*(.7-.3*_kg),-1+.6*_kg,.25+.55*_kg);
const _hasPk=w>0&&!R&&e.sit<.5&&!(e.ug>.05)&&!(crkW>.05)&&!!e.pkOn,_busyPk=Math.max(e.aa||0,e.cl||0,e.fg||0,C,O,lt,hlt,e.kc||0,prW,_sway?0:_kg),_pkTgt=_hasPk?Math.max(0,1-_busyPk*1.25):0;
l._pkW=(l._pkW||0)+(_pkTgt-(l._pkW||0))*.22;
if(!armPose&&l._pkW>.005){const _pb=.012*Math.sin(t*3.4);Re.set(l.S.x+.16,l.S.y+.609+_pb,l.S.z-.1);l.idle.lerp(Re,l._pkW);Jn.lerp(Ce.set(.88,-.25,.2),l._pkW)}
if(armPose){l.S.set(...armPose.points[w<0?0:1]);l.E.set(...armPose.points[w<0?2:3]);l.W.set(...armPose.points[w<0?4:5]);
if(poseBend){
  bendPoseJoint(l.S,artPose.hip,poseBendAxis,poseBend);
  bendPoseJoint(l.E,artPose.hip,poseBendAxis,poseBend);
  bendPoseJoint(l.W,artPose.hip,poseBendAxis,poseBend);
}
if(_sway){for(const joint of [l.S,l.E,l.W]){joint.x+=_kS*.23*_kg;joint.y+=_kDy}}
if(wallPose){for(const joint of [l.S,l.E,l.W]){joint.x+=wallDx;joint.y+=wallDy;joint.z+=wallDz}}
if(armPose.spatial)attachSpatialShoulder(i,h,l);
}else{if(e.landOn&&e.landT<2.3)l.idle.set(o.position.x+w*.13,o.position.y-.05,o.position.z-.02);Kn(l.S,l.idle,.35,.34,Jn,l.E,l.W)}
if(_sway&&_kg>.01){
  const facing=a.circleFacing??0,cf=Math.cos(facing),sf=Math.sin(facing);
  let near=null;
  for(const buddy of [_sway.left,_sway.right]){
    if(!buddy)continue;
    const dx=buddy.x-e.x,dz=buddy.z-e.z, ax=cf*dx+sf*dz, az=-sf*dx+cf*dz;
    if(ax*w>0&&(!near||Math.abs(ax)<Math.abs(near.ax)))near={ax,az};
  }
  if(near){
    l.pt.set(e.x+near.ax-w*.14+_kS*.23*_kg,h.y-.035,e.z+near.az+.035);
    const distance=l.pt.distanceTo(l.S);
    if(distance<.73){
      l.idle.copy(l.W).lerp(l.pt,_kg*(1-nt(.62,.73,distance)));
      Kn(l.S,l.idle,.35,.34,Jn,l.E,l.W);
    }
  }
}
l.bumpWeight=0;
if(fistCue&&w>0&&!wallPose&&!R&&followTomori(t,e,a,l))return;
if(l.gripG.name==="Tomori fist")l.gripG.name="";
vt(l.upper,l.S,l.E),vt(l.fore,l.E,l.W),l.hand.position.copy(l.W);const z=Math.max(C,e.kc,lt),H=!R&&e.aa>.3,q=w>0&&e.sit>.6&&C<.3&&lt<.3&&O<.3&&e.aa<.3&&e.cl<.3&&e.kc<.3;const uIdx=w<0?0:1,hiShow=!armPose&&!R&&!(e.ug>.05)&&hlt>.15&&e.sit<.5,swShow=!armPose&&!R&&!(e.ug>.05)&&!hiShow&&lt>.15&&e.sit<.5,fShow=!armPose&&w>0&&!R&&!(e.ug>.05)&&!hiShow&&!swShow&&e.fg>.05&&e.sit<.5,rawItem=uIdx===0?(e.itemL||0):(e.pkOn?3:(e.itemR||0)),hItem=fShow?(rawItem>=2?rawItem:1):rawItem,crkShow=!wallX&&!R&&crkW>.05&&e.sit<.5,uShow=!wallX&&!R&&!crkShow&&e.ug>.05&&e.sit<.5,canHold=!wallX&&e.sit<.5&&!uShow&&!crkShow,pSt=a.pens[uIdx],pGl=a.penGlows[uIdx],uRig=a.uoRigs[uIdx],uRg=a.uoRings[uIdx],pkRig=a.peacocks&&a.peacocks[uIdx];if(pkRig)pkRig.g.visible=!1;w>0&&(a.fanMesh.visible=!1);const uTr=a.uoTrails&&a.uoTrails[uIdx],uHs=a.uoHist&&a.uoHist[uIdx],prShow=!wallX&&!R&&w>0&&!uShow&&!fShow&&!hiShow&&!swShow&&prW>.15&&e.sit<.5;
// Ordinary waves keep the light above the thumb. Spinning and authored
// poses still drive their own grip, including inverted sticks.
l.uprightGrip=canHold&&!armPose&&!prShow&&!fShow;
l.clap=!armPose&&!R?e.cl||0:0;
const swingPitch = hiShow ? .05-.45*hUp+.72*hPn : .05+.66*bSw;
l.finger.visible=!crkShow&&!uShow&&!fShow&&!swShow&&!hiShow&&!(canHold&&hItem>0)&&(prShow||H||q||!e.wave&&C>.6&&lt<.3&&O<.3&&e.kc<.3&&e.cl<.3),l.finger.visible&&(prShow?l.tip.set(0,Math.sin(e.prAng||0),-Math.cos(e.prAng||0)):H?l.tip.set(0,1,0):q&&l.tip.set(0,-1,0),l.tip.multiplyScalar(.12).add(l.W),vt(l.finger,l.W,l.tip));if(crkShow){pSt.visible=pGl.visible=uRg.visible=!1;uRig.g.visible=!0;l.hand.visible=!1;l.gripG.visible=!0;if(uHs&&uTr){const _tN=uTr.length;for(let _k=0;_k<_tN;_k++)uTr[_k].visible=!1;for(let _k=0;_k<=_tN;_k++)uHs[_k].on=!1}const _cp=Math.min(1,(e.uoCrkT||0)/.46),fl=.92+.08*Math.sin(t*48+w);N.set(-w*.62,.72,-.3).normalize();uRig.g.position.copy(l.W);uRig.g.quaternion.setFromUnitVectors(zt,N);l.gripG.position.copy(l.W);l.gripG.quaternion.copy(uRig.g.quaternion);_applyUoRig(uRig,e.uoType,e.uoBri||0,fl,1);if(w>0&&a.uoSpark){const _sp=_cp>=.48&&_cp<=.82&&(e.uoBri||0)>5;a.uoSpark.visible=_sp;if(_sp){const _sf=Math.pow(1-(_cp-.48)/.34,1.35),_bm=Math.min(1.75,(e.uoBri||350)/350),_ud=a.uoSpark.userData;a.uoSpark.position.copy(l.W).addScaledVector(N,.22);const other=a.uoRigs[0].g;Jn.set(0,.22,0).applyQuaternion(other.quaternion).add(other.position);a.uoSpark.position.lerp(Jn,.5);const _r=.42+.55*(1-_sf)*_bm;_ud.s1.scale.set(_r,_r,1);_ud.m1.opacity=Math.min(1,_sf*1.05*_bm);_ud.s2.scale.set(_r*2.4,_r*.45,1);_ud.m2.opacity=Math.min(.95,_sf*.9*_bm)}}}else if(uShow){if(w>0&&a.uoSpark)a.uoSpark.visible=!1;pSt.visible=pGl.visible=!1;uRig.g.visible=!0;l.hand.visible=!1;l.gripG.visible=!0;const uA=(e.uoPh||0)+(w>0?Math.PI+(e.uoDriftA||0):0),uSpd=Math.min(1.35,Math.max(.25,(e.uoV||20)/34)),fl=.88+.12*Math.sin(uA*2+w),_cAng=.384+(e.uoDriftC||0)*(w>0?1:.85),_cS=Math.sin(_cAng),_cC=Math.cos(_cAng),_dY=(e.uoDriftY||0)*(w>0?1:-.8),_dZ=(e.uoDriftZ||0)*(w>0?1:-.8),_uRs=e.uoDriftR||1;N.set(-w*_cC,Math.cos(uA)*_cS+_dY*.45,-Math.sin(uA)*_cS+_dZ*.45).normalize();uRig.g.position.copy(l.W);uRig.g.quaternion.setFromUnitVectors(zt,N);l.gripG.position.copy(l.W);l.gripG.quaternion.copy(uRig.g.quaternion);const _bn=_applyUoRig(uRig,e.uoType,e.uoBri||0,fl,e.ug*(.88+.18*uSpd));Jn.copy(l.W).addScaledVector(N,.265);const _lit=_bn>.01;uRg.visible=_lit;if(uHs&&uTr){const _tN=uTr.length;if(_lit){for(let _k=_tN;_k>0;_k--){uHs[_k].t.copy(uHs[_k-1].t);uHs[_k].on=uHs[_k-1].on}uHs[0].t.copy(Jn);uHs[0].on=!0;for(let _k=0;_k<_tN;_k++){const _m=uTr[_k],_ok=uHs[_k].on&&uHs[_k+1].on&&uHs[_k].t.distanceToSquared(uHs[_k+1].t)>1e-5;_m.visible=_ok;if(_ok){vt(_m,uHs[_k].t,uHs[_k+1].t);_m.material.opacity=Math.min(.92,Math.pow(1-_k/_tN,1.35)*(.62+.14*fl)*e.ug*uSpd*Math.min(1.65,_bn))}}}else{for(let _k=0;_k<_tN;_k++)uTr[_k].visible=!1;for(let _k=0;_k<=_tN;_k++)uHs[_k].on=!1}}if(_lit){uRg.position.copy(Jn);uRg.rotation.set(_dZ*.45,_dY*.45,-w*Math.PI/2+_dY*.22);uRg.scale.set(_uRs,.75+.25*e.ug,_uRs);uRg.material.opacity=Math.min(.42,e.ug*uSpd*(.16+.05*Math.sin(uA*1.5+w))*Math.min(1.65,_bn))}}else{if(w>0&&a.uoSpark)a.uoSpark.visible=!1;uRg.visible=!1;if(uHs&&uTr){const _tN=uTr.length;for(let _k=0;_k<_tN;_k++)uTr[_k].visible=!1;for(let _k=0;_k<=_tN;_k++)uHs[_k].on=!1}const zAim=Math.max(C,e.kc,lt,O*.55,e.aa*.45);if(canHold&&hItem===1){uRig.g.visible=!1;pSt.visible=pGl.visible=!0;(hiShow||swShow?N.set(w*.1,Math.cos(swingPitch),-Math.sin(swingPitch)):prShow?N.set(0,Math.sin(e.prAng||0),-Math.cos(e.prAng||0)):fShow?N.subVectors(l.W,l.S):N.subVectors(l.W,l.E).normalize().multiplyScalar(zAim).addScaledVector(zt,1-zAim)).normalize();l.hand.visible=!1;l.gripG.visible=!0;l.gripG.position.copy(l.W);l.gripG.quaternion.setFromUnitVectors(zt,N);Jn.copy(l.W).addScaledVector(N,-.03);N.multiplyScalar(.35).add(l.W);vt(pSt,Jn,N);vt(pGl,l.W,N)}else if(canHold&&hItem===2){pSt.visible=pGl.visible=!1;uRig.g.visible=!0;l.hand.visible=!1;l.gripG.visible=!0;const fl=.9+.1*Math.sin(t*42+w);(hiShow||swShow?N.set(w*.1,Math.cos(swingPitch),-Math.sin(swingPitch)):prShow?N.set(0,Math.sin(e.prAng||0),-Math.cos(e.prAng||0)):fShow?N.subVectors(l.W,l.S):N.subVectors(l.W,l.E).normalize().multiplyScalar(zAim).addScaledVector(zt,1-zAim)).normalize();uRig.g.position.copy(l.W);uRig.g.quaternion.setFromUnitVectors(zt,N);l.gripG.position.copy(l.W);l.gripG.quaternion.copy(uRig.g.quaternion);_applyUoRig(uRig,e.uoType,e.uoBri||0,fl,1)}else if(canHold&&w>0&&hItem===3&&pkRig){pSt.visible=pGl.visible=uRig.g.visible=!1;pkRig.g.visible=!0;l.hand.visible=!1;l.gripG.visible=!0;(hiShow||swShow?N.set(w*.1,Math.cos(swingPitch),-Math.sin(swingPitch)):prShow?N.set(0,Math.sin(e.prAng||0),-Math.cos(e.prAng||0)):fShow?N.subVectors(l.W,l.S):N.subVectors(l.W,l.E).normalize().multiplyScalar(zAim).addScaledVector(zt,1-zAim)).normalize();const _pw=armPose?0:(l._pkW||0);_pkY.set(.06,.995,-.07).normalize().multiplyScalar(_pw).addScaledVector(N,1-_pw).normalize();const _yw=e.yaw||0;_pkBack.set(-Math.sin(_yw),0,Math.cos(_yw));_pkX.crossVectors(_pkY,_pkBack);if(_pkX.lengthSq()<1e-4)_pkX.set(Math.cos(_yw),0,Math.sin(_yw));_pkX.normalize();_pkZ.crossVectors(_pkX,_pkY).normalize();_pkMat4.makeBasis(_pkX,_pkY,_pkZ);pkRig.g.quaternion.setFromRotationMatrix(_pkMat4);pkRig.g.position.copy(l.W).addScaledVector(_pkZ,-.024).addScaledVector(_pkY,.01);l.gripG.position.copy(l.W);l.gripG.quaternion.copy(pkRig.g.quaternion);_applyPeacockRig(pkRig,e.pkBri||900,t)}else{pSt.visible=pGl.visible=uRig.g.visible=!1;l.hand.visible=!0;l.gripG.visible=!1}}});
if(window.mayo?.enabled)window.mayo.fans?.player(a,e.yaw,a.wotPid||a.avatarKey||(a===ie&&T?window.__myPid:null));
}let bt=140,Vt=0;window.__resetBeat=(seconds=0)=>{Vt=_()-seconds};const _=()=>performance.now()/1e3,Nt=()=>60/bt;let V=null;function ci(t){V||(V={n:0,land:t}),V.n++}function li(t){V&&(V.land=t)}function fi(){V=null}function Ae(t,e){n.jumps=(n.jumps||0)+1,M("jump"),n.vy=Qn*n.power,n.ground=!1,n.launchT=t,n.relT=null,n.simT=e??null,n.live=e==null&&n.held,ci(t),!n.lock&&window.__emitAct&&window.__emitAct("j0",{p:+n.power.toFixed(2),d:e==null?null:+e.toFixed(3)})}const Wt=()=>n.wSit||n.sit>.08,wt=()=>n.wLift||Wt()||!!n.surf||!!n.landOn;function Xe(t){const e=n.pre;return n.pre=null,!e||wt()?!1:(Ae(t,e.dur),!0)}function Ot(t){t&&(wt()||n.init==="flip")||(t&&M("lock"),t&&n.tate&&st(!1),n.lock=t,r("bJ").classList.toggle("lock",t),r("bJt").textContent=t?__T("LOCK"):__T("JUMP"),t&&(n.pre=null,n.lockT=V&&V.n>1&&isFinite(n.lastHold)?n.lastHold:1/0,n.ground&&!n.init&&Ae(_(),null)),window.__emitAct&&window.__emitAct("lk",{v:t?1:0,lt:isFinite(n.lockT)?+n.lockT.toFixed(3):99}))}function Xt(t,e){e&&M("guts_lock"),n[t<0?"gLk":"gRk"]=e,r(t<0?"bL":"bR").classList.toggle("glock",e),window.__emitAct&&window.__emitAct("gt",{s:t<0?-1:1,v:e?1:0})}function st(t){t&&(wt()||n.init)||(t&&M("tate"),t&&Ot(!1),n.tate=t,n.tatePend=!1,t?(n.tateT0=_(),n.pre=null,n.nx=null):(n.bob=0,Xt(-1,!1),Xt(1,!1),n.gLh=n.gRh=!1,r("bL").classList.remove("on"),r("bR").classList.remove("on")),r("bJ").classList.toggle("tate",t),r("bJt").textContent=t?__T("縦揺れ"):__T("JUMP"),r("bLt").textContent=t?__T("ガッツ"):__T("左上げ振り"),r("bRt").textContent=t?__T("ガッツ"):__T("右上げ振り"),r("bLe").textContent=t?__T("→ 固定"):"",r("bRe").textContent=t?__T("← 固定"):""),window.__emitAct&&window.__emitAct("tt",{v:t?1:0})}function qe(){if(n.wSit){Ie();return}if(n.lock){Ot(!1);return}if(n.tate&&st(!1),n.held=!0,r("bJ").classList.add("on"),wt())return;const t=_();n.ground&&!n.init?Ae(t,null):n.pre={t0:t,dur:null}}function se(){const t=_(),wasLive=n.live;n.pre&&n.pre.dur==null&&n.held?n.pre.dur=t-n.pre.t0:n.live&&(n.live=!1,n.relT=t),n.held=!1,r("bJ").classList.remove("on"),wasLive&&window.__emitAct&&window.__emitAct("j1")}function ui(t,e){}function ptR(e){n.wR!==e&&(e&&(n.init==="arch"||n.init==="flip")||(n.wR=e,e&&M("point"),r("cPoint").classList.toggle("on",e),window.__emitAct&&window.__emitAct("pt",{v:e?1:0})))}function na(t,e,a){t.addEventListener("pointerdown",i=>{i.preventDefault();try{t.setPointerCapture(i.pointerId)}catch{}e()}),["pointerup","pointercancel","lostpointercapture"].forEach(i=>t.addEventListener(i,o=>{a()})),t.addEventListener("contextmenu",i=>i.preventDefault())}const $e=.4,aa=.8;function Ze(t,e){if(t>aa){M("flip"),n.init="flip",n.initT=e,n.flipT=0,n.flipHit=!1,n.arch=0,window.__emitAct&&window.__emitAct("ar",{fl:1});return}const a=t/aa;n.amp=.35+.65*a,n.dur=.42+.28*a,n.init="arch",n.initT=e,M("shodo"),window.__emitAct&&window.__emitAct("ar",{fl:0,a:+n.amp.toFixed(2),d:+n.dur.toFixed(2)})}const qt=Math.PI,Qe=1.02,ia=2.9,$t=[[0,1.43,.6,.93,.62,.05,.62,.05,.62,1,0],[.28,1.35,.46,1.56,.91,2.19,1.55,2.19,1.55,1,0],[.5,1.45,.22,1.95,.24,2.85,.27,2.85,.27,1,0],[.68,1.3,-.02,1.66,-.36,1.98,-1.2,1.98,-1.2,1,0],[.88,.62,-.25,.55,-.74,1.05,-1.45,.95,-1.45,.3,0],[1.02,.24,-.32,.17,-.82,.42,-1.46,.3,-1.5,0,0],[2.9,.24,-.32,.17,-.82,.1,-1.6,.1,-1.62,0,0],[3.35,.8,-.38,.4,-.62,.05,-.95,.05,-.9,.3,.4],[3.8,1.43,-.34,.93,-.36,.05,-.36,.05,-.36,1,qt],[4.02,1.62,-.08,1.15,-.05,.2,-.3,1.35,.05,1,qt],[4.2,1.72,.14,1.24,.2,.5,-.12,.62,.56,1,qt],[4.55,1.74,.26,1.26,.22,.52,-.1,.45,.62,1,qt],[4.9,1.62,.52,1.14,.5,1.25,.22,.05,.62,1,qt],[5.25,1.43,.62,.93,.62,.05,.62,.05,.62,.2,qt],[5.75,1.43,.6,.93,.62,.05,.62,.05,.62,1,0]],hi=$t[$t.length-1][0],oa=new Array(11);function pi(t){let e=0;for(;e<$t.length-2&&t>=$t[e+1][0];)e++;const a=$t[e],i=$t[e+1],o=Math.min(1,Math.max(0,(t-a[0])/(i[0]-a[0])));for(let c=1;c<11;c++)oa[c]=a[c]+(i[c]-a[c])*o;return oa}
// Ground half of the flip above, rebased so t=0 is the touchdown pose.
// Columns match $t: chestY/Z, hipY/Z, leg A Y/Z, leg B Y/Z, arm weight, yaw.
const LAND_T = [
  [0, .24, -.32, .17, -.82, .42, -1.46, .3, -1.5, 0, 0],
  [1.88, .24, -.32, .17, -.82, .1, -1.6, .1, -1.62, 0, 0],
  [2.33, .8, -.38, .4, -.62, .05, -.95, .05, -.9, .3, .4],
  [2.78, 1.43, -.34, .93, -.36, .05, -.36, .05, -.36, 1, Math.PI],
  [3, 1.62, -.08, 1.15, -.05, .2, -.3, 1.35, .05, 1, Math.PI],
  [3.18, 1.72, .14, 1.24, .2, .5, -.12, .62, .56, 1, Math.PI],
  [3.53, 1.74, .26, 1.26, .22, .52, -.1, .45, .62, 1, Math.PI],
  [3.88, 1.62, .52, 1.14, .5, 1.25, .22, .05, .62, 1, Math.PI],
  [4.23, 1.43, .62, .93, .62, .05, .62, .05, .62, .2, Math.PI],
  [4.73, 1.43, .6, .93, .62, .05, .62, .05, .62, 1, 0],
];
const LAND_END = 4.73;
const LAND_OFF = .147, LAND_LEN = 1.633;
const landOa = new Array(11);
function piLand(t) {
  let e = 0;
  for (; e < LAND_T.length - 2 && t >= LAND_T[e + 1][0];) e++;
  const a = LAND_T[e], i = LAND_T[e + 1], o = Math.min(1, Math.max(0, (t - a[0]) / (i[0] - a[0])));
  for (let c = 1; c < 11; c++) landOa[c] = a[c] + (i[c] - a[c]) * o;
  return landOa;
}
function sa(){if(wt()||n.lock||n.wBack)return;n.tate&&st(!1);const t=_();n.ground&&!n.init?(n.init="charge",n.initT=t,n.charge=0,window.__emitAct&&window.__emitAct("ch")):(n.init==="arch"||!n.ground)&&(n.nx={t0:t,c:null})}function tn(t){const e=n.nx;return n.nx=null,!e||wt()||n.wBack||n.lock?!1:(e.c==null?(n.init="charge",n.initT=e.t0,n.charge=0):n.swipe?(n.init="charge",n.initT=t,n.charge=e.c):Ze(e.c,t),!0)}function en(){if(n.nx&&n.nx.c==null){n.nx.c=Math.min(1,(_()-n.nx.t0)/$e);return}n.init==="charge"&&Ze(n.charge,_())}function Tt(){}const ra=.5,ca=()=>n.ground&&!n.init&&!wt()&&!n.tate;function Pt(){}function nn(){}function an(){M("wave"),n.wave=!n.wave,r("mHand").textContent=n.wave?__T("手振り"):__T("指差し"),window.__emitAct&&window.__emitAct("wv",{v:n.wave?1:0}),window.__syncPres&&window.__syncPres()}function on(){}function sn(){if(Wt()||n.init==="flip")return;window.mygoWotagei?.stopTechnique?.();M("clap");const now=_(),dt=now-n.clT;n.clT=now;n.clD=dt>.07&&dt<.32?Math.max(.11,dt*.92):.19;n.clGap=.72;window.__emitActTh&&window.__emitActTh("cl",90,"cl",{d:+n.clD.toFixed(2)})}function _uoPickWalk(){n.uoWalkA=(Math.random()-.5)*.09;n.uoWalkC=(Math.random()-.5)*.026;n.uoWalkY=(Math.random()-.5)*.034;n.uoWalkZ=(Math.random()-.5)*.034;n.uoWalkR=(Math.random()-.5)*.022;n.uoWalkOx=(Math.random()-.5)*.01;n.uoWalkOy=(Math.random()-.5)*.01;n.uoWalkOz=(Math.random()-.5)*.009}function _startUoCrack(wantSpin,dropOld){
  const hadOld=dropOld&&n.uoType!=="elec"&&(n.uoSt===2||(n.uoSt===1&&n.uoIgn));
  const oldAge=hadOld?Math.max(0,n.uoAge):0;
  if(hadOld)_spawnFloorUoPair(n.x,n.z,n.uoType,oldAge);
  n.uoSt=1;n.uoCrkT=0;n.uoIgn=!1;n.uoAge=-1;n.uoBri=0;n.uoV=0;n.uo=!1;n.uoWantSpin=!!wantSpin;
  window.__emitAct&&window.__emitAct("uc",{tp:n.uoType,dr:hadOld?1:0,da:+oldAge.toFixed(2),sp:wantSpin?1:0});
}
function uoFn(){
  if(Wt()||n.init==="flip")return;
  M("uo_guruguru");
  if(n.uoSt===1){n.uoWantSpin=!0;return}
  if(n.uoSt===0){_startUoCrack(!0,!1);return}
  if(n.uoType!=="elec"&&n.uoBri<=0){_startUoCrack(!0,!0);return}
  const now=_(),dt=now-n.uoT;n.uoT=now;
  const tgt=dt<.85?Math.min(58,7+4.6/Math.max(.072,dt)):15;
  if(n.uoV<2){n.uoV=15;n.uoRev=0;n.uoSeg=0;n.uoDriftA=0;n.uoDriftC=0;n.uoDriftY=0;n.uoDriftZ=0;n.uoDriftR=1;n.uoDriftOx=0;n.uoDriftOy=0;n.uoDriftOz=0;_uoPickWalk()}
  else{n.uoV=Math.min(58,n.uoV*.45+tgt*.55+3.5)}
  window.__emitActTh&&window.__emitActTh("uo",95,"uo",{v:+n.uoV.toFixed(1)});
}
function uoActFn(){
  if(Wt()||n.init==="flip")return;
  if(n.uoType==="elec"){
    if(n.uoSt===2||(n.uoSt===1&&n.uoIgn)){
      n.uoSt=0;n.uoCrkT=0;n.uoCrkW=0;n.uoIgn=!1;n.uoAge=-1;n.uoBri=0;n.uoV=0;n.uo=!1;n.uoWantSpin=!1;
      window.__emitAct&&window.__emitAct("ux");window.__syncPres&&window.__syncPres();
      tt(__T("電化UOを消灯しました"));
    }else if(n.uoSt===0){
      _startUoCrack(!1,!1);
    }
  }else{
    if(n.uoSt===1&&!n.uoIgn)return;
    _startUoCrack(n.uoV>2,!0);
  }
}
function _updUoUi(){
  const m=r("mUoAct"),b=r("cUoAct"),st=r("uoStatTxt"),fl=r("uoStatFill");
  const bri=Math.round(n.uoBri||0),mx=_uoMaxBri(n.uoType);
  if(m){
    if(n.uoType==="elec"){
      m.textContent=n.uoSt===1?__T("点灯中…"):n.uoSt===2?(__T("消灯")+"("+bri+")"):__T("点灯");
    }else{
      m.textContent=n.uoSt===1?__T("折り中…"):n.uoSt===2?(bri>0?(__T("折り直し")+"("+bri+")"):__T("消灯・折り直し")):__T("UOを折る");
    }
  }
  if(b)b.classList.toggle("on",n.uoSt===1||(n.uoSt===2&&bri>0));
  if(st){
    const tn=n.uoType==="elec"?__T("電化UO"):n.uoType==="ex"?__T("大閃光極"):__T("通常UO");
    st.textContent=tn+" · "+(n.uoSt===0?__T("未点灯"):(__T("輝度")+" "+bri+" / "+mx));
  }
  if(fl)fl.style.width=Math.round(Math.min(100,(n.uoBri||0)/mx*100))+"%";
}function pressFn(){if(Wt()||n.init==="arch"||n.init==="flip")return;M("arm_press");const now=_(),dt=now-n.prT,TAU=Math.PI*2;n.prT=now;const tgt=dt<1.8?Math.min(24,Math.max(4.5,(TAU*.75)/Math.max(.19,dt))):7.5;n.prV=n.prSt===0||n.prSt===3?tgt:Math.min(24,n.prV*.45+tgt*.55);if(n.prSt===0||n.prSt===3){n.prSt=1;n.prPh=0;n.prEnd=TAU*2}else if(n.prSt===1){n.prEnd=Math.max(n.prEnd,TAU*2)}else{n.prEnd=Math.max(n.prEnd,Math.ceil((n.prPh+TAU*1.5)/TAU)*TAU)}window.__emitActTh&&window.__emitActTh("pr",95,"pr",{v:+n.prV.toFixed(1)})}function fanFn(){if(Wt()||n.init==="flip")return;n.itemR===0&&(n.itemR=1,_updPenUI());M("fan_wave");const now=_(),dt=now-n.fanT;n.fanT=now;n.fanHold=dt<1.1?Math.min(.52,Math.max(.22,dt*.85)):.34;const tgt=dt<1.1?Math.min(26.4,Math.max(5.4,(Math.PI*1.2)/Math.max(.14,dt))):9;n.fanV=n.fanV<1?(n.fanPh=0,tgt):Math.min(26.4,n.fanV*.18+tgt*.82);window.__emitActTh&&window.__emitActTh("fn",95,"fn",{v:+n.fanV.toFixed(1),h:+n.fanHold.toFixed(2)})}const _pNames=["素手","ペンラ","UO"];function _updPenUI(){[["L",n.itemL],["R",n.itemR]].forEach(([k,v])=>{const B=r("cPen"+k),L=r("mPen"+k);L&&(L.textContent=__T(_pNames[v]||_pNames[0]));B&&(B.classList.toggle("on",v===1),B.classList.toggle("uo",v===2))});const PB=r("cPeacock");PB&&PB.classList.toggle("pk",!!n.pkOn);n.pen=!!(n.itemL||n.itemR||n.pkOn)}function _onEquipUo(){if(n.uoSt===0)_startUoCrack(!1,!1);else if(n.uoSt===2&&n.uoType!=="elec"&&n.uoBri<=0)_startUoCrack(!1,!0)}function rnL(){Wt()||(M("penlight_l"),n.itemL=(n.itemL+1)%3,_updPenUI(),n.itemL===2&&_onEquipUo(),window.__emitEquip&&window.__emitEquip())}function rnR(){Wt()||(M("penlight_r"),n.pkOn=!1,n.pkDur=0,n.itemR=(n.itemR+1)%3,_updPenUI(),n.itemR===2&&_onEquipUo(),window.__emitEquip&&window.__emitEquip())}function peacockFn(){if(Wt()||_photo.st!==0||_photo.ejected)return;M("peacock");n.pkOn=!n.pkOn;n.pkDur=0;_updPenUI();window.__emitEquip&&window.__emitEquip()}function cn(t){t=Math.max(0,Math.min(gt.length-1,t|0)),n.oshiI=t,b.oshi=t;const e=gt[t],a=b.members[t];ke.material.color.setHex(e),r("oshiDot").style.background=a.color,r("oshiName").textContent=displayMember(a)||__T("推し"),xi(),Sa(),window.__emitAct&&window.__emitAct("os",{i:t}),window.__syncPres&&window.__syncPres()}(function(){const K="masai.penCol.v1",PRESETS=["#ff8899","#ffdd88","#77bbdd","#7777aa","#77dd77","#ff2a4a","#ff7b1c","#ffe135","#22dd66","#38c6ff","#265cff","#a64dff","#ff55b8","#ffffff"];let st={l:"#77bbdd",r:"#77bbdd"},mode="b";try{const sv=JSON.parse(localStorage.getItem(K)||"null");if(sv&&/^#[0-9a-f]{6}$/i.test(sv.l||"")&&/^#[0-9a-f]{6}$/i.test(sv.r||""))st=sv}catch(e){}const pop=r("penColPop"),btn=r("cPenCol"),grid=r("pcGrid"),pick=r("penColPick"),hexEl=r("penColHex"),dL=r("pcDotL"),dR=r("pcDotR"),mB=r("pcModeB"),mL=r("pcModeL"),mR=r("pcModeR");function apply(){const cL=parseInt(st.l.slice(1),16),cR=parseInt(st.r.slice(1),16);ie.pMats[0].color.setHex(cL);ie.pgMats[0].color.setHex(cL);ie.pMats[1].color.setHex(cR);ie.pgMats[1].color.setHex(cR);const dot=r("penColDot");if(dot)dot.style.background=st.l.toLowerCase()===st.r.toLowerCase()?st.l:`linear-gradient(90deg,${st.l} 50%,${st.r} 50%)`;const cur=mode==="l"?st.l:st.r;if(pick)pick.value=cur;if(hexEl)hexEl.textContent=cur.toUpperCase();if(dL)dL.style.background=st.l;if(dR)dR.style.background=st.r;if(grid)grid.querySelectorAll(".pcSw").forEach(el=>el.classList.toggle("on",el.dataset.c===cur.toLowerCase()));window.__penCol={l:st.l,r:st.r};try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}}function setCol(c){if(!/^#[0-9a-f]{6}$/i.test(c))return;c=c.toLowerCase();if(mode==="b"){st.l=c;st.r=c}else if(mode==="l"){st.l=c}else{st.r=c}apply();window.__emitEquip&&window.__emitEquip()}function setMode(m){mode=m;mB&&mB.classList.toggle("on",m==="b");mL&&mL.classList.toggle("on",m==="l");mR&&mR.classList.toggle("on",m==="r");apply()}if(grid){PRESETS.forEach(c=>{const b=document.createElement("button");b.type="button";b.className="pcSw";b.dataset.c=c;b.style.background=c;b.style.color=c;b.title=c.toUpperCase();b.addEventListener("click",()=>setCol(c));grid.appendChild(b)})}pick&&pick.addEventListener("input",()=>setCol(pick.value));mB&&mB.addEventListener("click",()=>setMode("b"));mL&&mL.addEventListener("click",()=>setMode("l"));mR&&mR.addEventListener("click",()=>setMode("r"));const close=()=>{pop&&pop.classList.remove("open");btn&&btn.classList.remove("on")};r("pcClose")&&r("pcClose").addEventListener("click",close);btn&&btn.addEventListener("click",ev=>{ev.stopPropagation();const o=!pop.classList.contains("open");pop.classList.toggle("open",o);btn.classList.toggle("on",o)});document.addEventListener("pointerdown",ev=>{if(pop&&pop.classList.contains("open")&&!pop.contains(ev.target)&&ev.target!==btn&&!(btn&&btn.contains(ev.target)))close()});window.addEventListener("langchange",()=>apply());apply()})();function ln(){M("oshi_switch"),cn((n.oshiI+1)%gt.length)}function fn(){n.init||wt()||(M("fence_release"),n.wBack=!n.wBack,r("mGrip").textContent=n.wBack?__T("柵離し"):__T("柵持ち"),window.__emitAct&&window.__emitAct("bk",{v:n.wBack?1:0}),window.__syncPres&&window.__syncPres())}function Ie(){}function setHb(on){if(on){if(n.init==="arch"||n.init==="flip")return;M("headbang");const ch=!n.hbH;n.hbH=!0;if(n.hbSt===2&&n.hbA>0){n.hbP=!0}else{n.hbSt=1;n.hbP=!1;n.hbT=_()}ch&&window.__emitAct&&window.__emitAct("hb",{v:1})}else{const ch=n.hbH;n.hbH=!1;ch&&window.__emitAct&&window.__emitAct("hb",{v:0})}}function kataFn(){if(wt()||n.init)return;M("katagumi");if(window.mygoWotagei?.toggleCircleSway?.())return;const now=_(),dt=now-n.kataT,TAU=Math.PI*2;n.kataT=now;if(n.kataV<=0||n.kataPh>=n.kataEnd){n.kataPh=0;n.kataEnd=TAU;n.kataV=5.2}else{const tgt=dt<1.3?Math.min(14.5,Math.max(4.6,1.85/Math.max(.13,dt)+1.2)):5.2;n.kataV=Math.min(14.5,n.kataV*.5+tgt*.5+.45);n.kataEnd=Math.max(n.kataEnd,Math.ceil((n.kataPh+Math.PI*1.1)/TAU)*TAU)}window.__emitActTh&&window.__emitActTh("kt",95,"kt",{v:+n.kataV.toFixed(1)})}function un(){!n.wLift&&(!n.ground||n.init||Wt())||(Ot(!1),st(!1),n.pre=null,n.nx=null,n.kataV=0,n.kataEnd=0,n.kataPh=0,n.kata=!1,n.wLift=!n.wLift,n.wLift&&M("lift"),r("cLift").classList.toggle("on",n.wLift),window.__emitAct&&window.__emitAct("lf",{v:n.wLift?1:0}),window.__syncPres&&window.__syncPres())}function hn(){if(T)return;const t=+r("bamiDir").value,e=Math.max(1,Math.min(10,+r("bamiN").value||1));n.bamiX=t===0?0:t*e*.7}function Et(t,e){t.addEventListener("pointerdown",a=>{a.preventDefault(),e()}),t.addEventListener("contextmenu",a=>a.preventDefault())}na(r("cPoint"),()=>ptR(!0),()=>ptR(!1)),Et(r("cWave"),an),Et(r("cClap"),sn),Et(r("cUo"),uoFn),Et(r("cUoAct"),uoActFn),Et(r("cPeacock"),peacockFn),Et(r("cFan"),fanFn),Et(r("cPress"),pressFn),Et(r("cPenL"),rnL),Et(r("cPenR"),rnR),Et(r("cOshi"),ln),Et(r("cBack"),fn),na(r("cHb"),()=>setHb(!0),()=>setHb(!1)),Et(r("cKata"),kataFn),Et(r("cLift"),un),Et(r("cPhoto"),()=>_photoBtnClick()),(function(){const t=r("bJ");let e=0,a=0,i="",o="",c=null,s=300;function f(){s=Math.min(560,Math.max(140,r("big").getBoundingClientRect().top-70)),r("ig").style.height=s+"px"}addEventListener("resize",f),f();const h=p=>Math.min(1,Math.max(0,(-p-14)/s));function d(){n.y=0,n.vy=0,n.ground=!0,n.live=!1,V&&(V.n--,V.n<=0&&(V=null))}function k(){const p=_();if(i="done",n.held=!1,t.classList.remove("on"),!(wt()||n.init)){if(n.ground){st(!0);return}if(n.live&&p-n.launchT<.35&&n.y<.14){d(),st(!0);return}n.live&&p-n.launchT<.35&&(n.vy=Math.min(n.vy,-4)),n.live=!1,n.pre=null,n.tatePend=!0}}function S(p){const g=_(),y=h(p);i="init",!(wt()||n.wBack||n.lock)&&(n.pre?(n.pre=null,n.nx={t0:g,c:y},n.swipe=!0):n.live&&g-n.launchT<.35?n.y<.14?(d(),n.init="charge",n.initT=g,n.charge=y,n.swipe=!0):(n.vy=Math.min(n.vy,-4),n.live=!1,n.nx={t0:g,c:y},n.swipe=!0):(!n.ground||n.init==="arch")&&(n.nx={t0:g,c:y},n.swipe=!0),n.held=!1,t.classList.remove("on"))}t.addEventListener("pointerdown",p=>{p.preventDefault();try{t.setPointerCapture(p.pointerId)}catch{}c=p.pointerId,e=p.clientY,a=p.clientX,i=n.lock?"done":"jump",o="",f(),qe()}),t.addEventListener("pointermove",p=>{if(p.pointerId!==c)return;const g=p.clientY-e,y=p.clientX-a;if(i==="jump")y>40&&y>Math.abs(g)*1.3?o="tate":g>40&&g>Math.abs(y)*1.1?o="lock":(g<-14&&-g>Math.abs(y)&&S(g),o="");else if(i==="init"){const K=h(g);n.swipe&&n.init==="charge"?n.charge=K:n.nx&&n.nx.c!=null&&(n.nx.c=K)}}),["pointerup","pointercancel","lostpointercapture"].forEach(p=>t.addEventListener(p,()=>{if(c!=null){if(c=null,i==="jump"&&o==="tate"){k(),o="",i="";return}if(i==="jump"&&o==="lock"){i="done",Ot(!0),se(),o="";return}i==="init"&&n.swipe&&(n.swipe=!1,n.init==="charge"&&Ze(n.charge,_())),i="",o="",se()}})),t.addEventListener("contextmenu",p=>p.preventDefault())})();function trigSw(t){if(Wt()||n.init==="arch"||n.init==="flip")return;const L=t<0;L?(n.hiHL=n.hiQL=!1,n.hiStL=0,n.hiTL=-9,n.hiRL=-9,n.hiUL=n.hiPL=0):(n.hiHR=n.hiQR=!1,n.hiStR=0,n.hiTR=-9,n.hiRR=-9,n.hiUR=n.hiPR=0);M("raise");const now=_(),p=L?n.swTL:n.swTR,dt=now-p,d=dt>.11&&dt<.78?Math.max(.18,Math.min(.68,dt*1.08)):.42;L?(n.swTL=now,n.swDL=d):(n.swTR=now,n.swDR=d);window.__emitActTh&&window.__emitActTh(L?"swL":"swR",90,"sw",{s:L?-1:1,d:+d.toFixed(2)})}function setHi(t,on){const L=t<0;if(on){if(Wt()||n.init==="arch"||n.init==="flip")return;if(L){n.swTL=-9;if(!n.hiHL){n.hiHL=!0;M("hi_swing");if(n.hiStL===2&&(n.hiUL>0||n.hiPL>0)){n.hiQL=!0}else if(n.hiStL===0){n.hiStL=1;n.hiQL=!1;n.hiTL=_()}window.__emitAct&&window.__emitAct("hi",{s:-1,v:1})}}else{n.swTR=-9;if(!n.hiHR){n.hiHR=!0;M("hi_swing");if(n.hiStR===2&&(n.hiUR>0||n.hiPR>0)){n.hiQR=!0}else if(n.hiStR===0){n.hiStR=1;n.hiQR=!1;n.hiTR=_()}window.__emitAct&&window.__emitAct("hi",{s:1,v:1})}}}else{const was=L?n.hiHL:n.hiHR;L?(n.hiHL=!1):(n.hiHR=!1);was&&window.__emitAct&&window.__emitAct("hi",{s:L?-1:1,v:0})}}function St(t,e){if(e&&(n.init==="arch"||n.init==="flip"))return;setHi(t,e===1);e===2?trigSw(t):e===3&&M("guts");const a=r(t<0?"bL":"bR");const _pg=n[t<0?"gLh":"gRh"],_ng=e===3;n[t<0?"gLh":"gRh"]=_ng,_pg!==_ng&&n.tate&&window.__emitAct&&window.__emitAct("gt",{s:t<0?-1:1,v:_ng?1:0}),_ng?a.classList.add("on"):e===0&&n.tate&&a.classList.remove("on")}function la(t,e){let a=0,i=0,o=0,c=1,s=null;t.addEventListener("pointerdown",f=>{f.preventDefault();try{t.setPointerCapture(f.pointerId)}catch{}if(s=f.pointerId,a=f.clientY,i=f.clientX,n.tate&&n[e<0?"gLk":"gRk"]){Xt(e,!1),o=-1;return}c=n.tate?3:1,o=c,St(e,c)}),t.addEventListener("pointermove",f=>{if(f.pointerId!==s||o<=0)return;const h=f.clientY-a,d=(f.clientX-i)*-e;if(o===3&&d>26&&d>Math.abs(h)){Xt(e,!0),o=-1,St(e,0);return}}),["pointerup","pointercancel","lostpointercapture"].forEach(f=>t.addEventListener(f,h=>{if(!o)return;const d=o;o=0,s=null,d>0&&St(e,0)})),t.addEventListener("contextmenu",f=>f.preventDefault())}la(r("bL"),-1),la(r("bR"),1),Et(r("bUL"),()=>trigSw(-1)),Et(r("bUR"),()=>trigSw(1));const A={l:!1,r:!1,ul:!1,ur:!1,lastL:0,lastR:0};function Dt(t){const e=t<0?A.l:A.r,a=t<0?A.ul:A.ur,i=t<0?A.lastL:A.lastR;let o=i===2&&a?2:i===1&&e?1:a?2:e?1:0;o===1&&n.tate&&(o=3),St(t,o)}

const actionShortcutStorage = 'mygo.action-keys.v1';
const callAction = (targetId) => {
  const button = r(targetId);
  if (button && !button.hidden && !button.disabled) button.click();
};

function pressActionArm(side, event) {
  if (n.tate && event?.shiftKey) {
    Xt(side, !n[side < 0 ? 'gLk' : 'gRk']);
    return false;
  }
  Rt(side, 1, true);
}

const sceneActions = [
  { id: 'jump', category: 'movement', zh: '跳跃', ja: 'ジャンプ', targetId: 'bJ',
    keys: ['Space', 'ArrowUp', 'KeyW'], press: qe, release: se },
  { id: 'charge', category: 'movement', zh: '蓄力', ja: '初動',
    keys: ['KeyS', 'ArrowDown'], press: sa, release: en },
  { id: 'lock', category: 'movement', zh: '锁定连续跳跃', ja: 'ジャンプをロック',
    keys: ['KeyQ'], press: () => Ot(!n.lock) },
  { id: 'sway', category: 'movement', zh: '纵摇', ja: '縦揺れ',
    keys: ['KeyV'], press: () => { if (n.tate) st(false); else if (n.ground) st(true); } },
  { id: 'grip', category: 'movement', zh: '扶栏杆', ja: '柵持ち切替', targetId: 'cBack',
    keys: ['KeyX'], press: fn },
  { id: 'lift', category: 'movement', zh: '架起', ja: 'リフト', targetId: 'cLift',
    keys: ['KeyL'], press: un },
  { id: 'crowd-surf', category: 'movement', zh: '冲浪', ja: 'サーフ', targetId: 'crowdSurf',
    press: () => callAction('crowdSurf') },
  { id: 'arm-left', category: 'hands', zh: '左手举挥', ja: '左上げ振り', targetId: 'bL', badge: ':scope > span',
    keys: ['KeyF', 'ArrowLeft', 'KeyA'], press: event => pressActionArm(-1, event), release: () => Rt(-1, 1, false) },
  { id: 'arm-right', category: 'hands', zh: '右手举挥', ja: '右上げ振り', targetId: 'bR', badge: ':scope > span',
    keys: ['KeyJ', 'ArrowRight', 'KeyD'], press: event => pressActionArm(1, event), release: () => Rt(1, 1, false) },
  { id: 'wave-left', category: 'hands', zh: '左手挥棒', ja: '左手振り', targetId: 'bUL', badge: ':scope > span',
    keys: ['KeyR'], press: () => trigSw(-1) },
  { id: 'wave-right', category: 'hands', zh: '右手挥棒', ja: '右手振り', targetId: 'bUR', badge: ':scope > span',
    keys: ['KeyU'], press: () => trigSw(1) },
  { id: 'point', category: 'hands', zh: '指推', ja: '指差し', targetId: 'cPoint',
    keys: ['KeyE'], press: () => ptR(true), release: () => ptR(false) },
  { id: 'point-wave', category: 'hands', zh: '指推／挥手切换', ja: '指差し・手振り切替', targetId: 'cWave',
    keys: ['KeyG'], press: an },
  { id: 'item-left', category: 'hands', zh: '左手持物', ja: '左手の持ち物', targetId: 'cPenL',
    keys: ['KeyN'], press: rnL },
  { id: 'item-right', category: 'hands', zh: '右手持物', ja: '右手の持ち物', targetId: 'cPenR',
    keys: ['KeyP'], press: rnR },
  { id: 'peacock', category: 'hands', zh: '孔雀', ja: '孔雀', targetId: 'cPeacock',
    keys: ['Digit9', 'Numpad9'], press: peacockFn },
  { id: 'glow-color', category: 'hands', zh: '棒色', ja: 'ペン色', targetId: 'cPenCol',
    press: () => callAction('cPenCol'), closeOnPress: true },
  { id: 'oshi', category: 'hands', zh: '换推', ja: '推し切替', targetId: 'cOshi',
    keys: ['KeyO'], press: ln },
  { id: 'clap', category: 'performance', zh: '拍手', ja: 'クラップ', targetId: 'cClap',
    keys: ['KeyB'], press: sn },
  { id: 'uo-spin', category: 'performance', zh: 'UO 转圈', ja: 'UOグルグル', targetId: 'cUo',
    keys: ['KeyT'], press: uoFn },
  { id: 'uo-break', category: 'performance', zh: '敲化棒', ja: 'UOを折る', targetId: 'cUoAct',
    keys: ['KeyI'], press: uoActFn },
  { id: 'fan', category: 'performance', zh: '扇形挥棒', ja: 'ワイパー', targetId: 'cFan',
    keys: ['KeyM'], press: fanFn },
  { id: 'arm-press', category: 'performance', zh: '下压手臂', ja: '押し下げ', targetId: 'cPress',
    keys: ['KeyZ'], press: pressFn },
  { id: 'headbang', category: 'performance', zh: '甩头', ja: 'ヘドバン', targetId: 'cHb',
    keys: ['KeyY'], press: () => setHb(true), release: () => setHb(false) },
  { id: 'shoulder', category: 'performance', zh: '搭肩摇', ja: '肩組み', targetId: 'cKata',
    keys: ['KeyK'], press: kataFn },
  { id: 'techniques', category: 'performance', zh: '地下艺', ja: 'ヲタ芸', targetId: 'wotageiToggle',
    press: () => callAction('wotageiToggle') },
  { id: 'oad', category: 'performance', zh: 'OAD', ja: 'OAD', targetId: 'wotageiOad',
    press: () => callAction('wotageiOad') },
  { id: 'stop-technique', category: 'performance', zh: '停止地下艺', ja: 'ヲタ芸を止める', targetId: 'wotageiStop',
    press: () => window.mygoWotagei?.stopTechnique() },
  { id: 'camera', category: 'view', zh: '切换视角', ja: '視点切替', targetId: 'cam',
    keys: ['KeyC'], press: () => Ne(), keepVisible: true },
  { id: 'reset-view', category: 'view', zh: '重置视角', ja: '視点リセット', press: Ea },
  { id: 'fullscreen', category: 'view', zh: '切换全屏', ja: '全画面切替', press: () => callAction('fsBtn'),
    closeOnPress: true },
  { id: 'hud', category: 'view', zh: '切换界面显示', ja: '表示切替', targetId: 'hudBtn',
    keys: ['KeyH'], press: mn, keepVisible: true, closeOnPress: true },
  { id: 'photo', category: 'view', zh: '拍照', ja: '撮影', targetId: 'cPhoto',
    press: _photoBtnClick, closeOnPress: true },
  { id: 'bgm', category: 'room', zh: 'BGM', ja: 'BGM', press: () => callAction('bgmBtn'), closeOnPress: true },
  { id: 'video', category: 'room', zh: '背景视频', ja: '背景動画', press: () => callAction('vidBtn'), closeOnPress: true },
  { id: 'room-panel', category: 'room', zh: '联机', ja: 'ルーム', press: () => callAction('roomBtn'),
    closeOnPress: true },
  { id: 'chat', category: 'room', zh: '聊天', ja: 'チャット', press: () => callAction('chatBtn'), closeOnPress: true },
  { id: 'circle', category: 'room', zh: '开圈／入圈／加人', ja: 'サークルを開く・参加・追加',
    targetId: 'wotageiCircle', press: () => callAction('wotageiCircle') },
  { id: 'leave-circle', category: 'room', zh: '退圈', ja: 'サークルから退出',
    press: () => window.mygoWotagei?.activateCircleButton?.(true) },
  { id: 'dissolve-circle', category: 'room', zh: '散圈', ja: 'サークルを解散', targetId: 'wotageiDissolve',
    press: () => callAction('wotageiDissolve') },
  { id: 'deathwall', category: 'room', zh: '死墙', ja: 'デスウォール', targetId: 'wotageiWall',
    press: () => callAction('wotageiWall') },
];
const sceneActionById = new Map(sceneActions.map(action => [action.id, action]));
const keyOverrides = new Map();
const activeActionInputs = new Map();
const keyDownActions = new Map();

function isAssignableActionKey(code) {
  return /^(?:Key[A-Z]|Digit[1-9]|Space|Arrow(?:Up|Down|Left|Right)|Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal)|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Equal|Backquote)$/.test(code);
}

try {
  const stored = JSON.parse(localStorage.getItem(actionShortcutStorage) || '{}');
  for (const [id, code] of Object.entries(stored)) {
    if ((sceneActionById.has(id) || id.startsWith('technique:')) &&
        typeof code === 'string' && (code === '' || isAssignableActionKey(code))) keyOverrides.set(id, code);
  }
} catch {}

function techniqueActions() {
  return (window.mygoWotagei?.catalog?.() ?? []).map(({ id, label, zh, ja, category, hold }) => ({
    id: 'technique:' + id, category: category === 'call' ? 'call' : 'performance',
    zh: zh ?? label, ja: ja ?? label,
    press: hold ? () => window.mygoWotagei.pressTechnique(id) : () => window.mygoWotagei.triggerTechnique(id),
    release: hold ? () => window.mygoWotagei.releaseTechnique(id) : undefined,
  }));
}

function sceneAction(id) {
  if (typeof id !== 'string') return undefined;
  return sceneActionById.get(id) ?? (id.startsWith('technique:') ? techniqueActions().find(action => action.id === id) : undefined);
}

function actionKeys(id, bindings = keyOverrides) {
  if (bindings.has(id)) {
    const code = bindings.get(id);
    return code ? [code] : [];
  }
  const keys = sceneActionById.get(id)?.keys ?? [];
  if (id !== 'peacock' || !bindings.size) return keys;
  const assigned = new Set(bindings.values());
  return keys.filter(code => !assigned.has(code));
}

function actionShortcutName(code) {
  return code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '').replace(/^Numpad/, 'Num ');
}

function refreshActionKeyBadges() {
  for (const action of sceneActions) {
    if (!action.targetId || !action.keys || action.id === 'jump') continue;
    const badge = r(action.targetId)?.querySelector(action.badge ?? 'kbd');
    if (!badge) continue;
    badge.textContent = actionShortcutName(actionKeys(action.id)[0] ?? '');
    badge.hidden = !badge.textContent;
  }
  const jumpBadge = r('bJ')?.querySelector(':scope > span');
  if (jumpBadge) {
    const labels = [
      ['jump', ''], ['lock', ' ' + __T('ロック')], ['sway', ' ' + __T('縦揺れ')],
    ];
    jumpBadge.textContent = labels.flatMap(([id, label]) => {
      const key = actionKeys(id)[0];
      return key ? [actionShortcutName(key) + label] : [];
    }).join('・');
    jumpBadge.hidden = !jumpBadge.textContent;
  }
  const photoBadge = r('cPhoto')?.querySelector('kbd');
  if (photoBadge) {
    const customKey = actionKeys('photo')[0];
    photoBadge.textContent = customKey ? '0 - / ' + actionShortcutName(customKey) : '0 -';
  }
}

function storeActionKeys() {
  try { localStorage.setItem(actionShortcutStorage, JSON.stringify(Object.fromEntries(keyOverrides))); } catch {}
  refreshActionKeyBadges();
}

function beginAction(action, source, event) {
  if (!action) return false;
  if (!action.release) {
    action.press(event);
    return true;
  }
  let active = activeActionInputs.get(action.id);
  if (!active) {
    if (action.press(event) === false) return false;
    active = { release: action.release, sources: new Set() };
    activeActionInputs.set(action.id, active);
  }
  active.sources.add(source);
  return true;
}

function endAction(id, source) {
  const active = activeActionInputs.get(id);
  if (!active?.sources.delete(source) || active.sources.size) return;
  activeActionInputs.delete(id);
  active.release();
}

function releaseShortcutActions(id) {
  for (const [code, pressedId] of keyDownActions) {
    if (id && pressedId !== id) continue;
    keyDownActions.delete(code);
    endAction(pressedId, code);
  }
}

function releaseAllActions() {
  keyDownActions.clear();
  for (const [id, active] of activeActionInputs) {
    activeActionInputs.delete(id);
    active.release();
  }
}

function isActionTyping(target) {
  return target instanceof Element && (target.isContentEditable || !!target.closest(
    'textarea, select, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), dialog[open]',
  ));
}

window.mygoActionControls = {
  draftKeys: () => new Map(keyOverrides),
  lookupKeys: actionKeys,
  validKey: isAssignableActionKey,
  releaseAll: releaseAllActions,
  commitKeys(bindings) {
    releaseAllActions();
    keyOverrides.clear();
    for (const [id, code] of bindings) keyOverrides.set(id, code);
    storeActionKeys();
  },
  items() {
    return [...sceneActions, ...techniqueActions()].map(action => ({
      id: action.id, category: action.category, zh: action.zh, ja: action.ja, hold: !!action.release,
      targetId: action.targetId, keepVisible: action.keepVisible, closeOnPress: action.closeOnPress,
    }));
  },
  keyFor: id => actionKeys(id)[0] ?? '',
  aliasesFor: id => id === 'photo' ? ['Digit0', 'Minus'] : actionKeys(id).slice(1),
  setKey(id, code) {
    if (!sceneAction(id) || typeof code !== 'string') return { ok: false, reason: 'invalid' };
    if (code && !isAssignableActionKey(code)) return { ok: false, reason: 'reserved' };
    const conflict = code && [...sceneActions, ...techniqueActions()]
      .find(action => action.id !== id && actionKeys(action.id).includes(code));
    if (conflict) return { ok: false, reason: 'conflict', conflictId: conflict.id };
    releaseShortcutActions(id);
    keyOverrides.set(id, code);
    storeActionKeys();
    return { ok: true };
  },
  resetKeys() {
    releaseAllActions();
    keyOverrides.clear();
    storeActionKeys();
  },
  releaseKeys: () => releaseShortcutActions(),
  press: (id, source = 'panel') => beginAction(sceneAction(id), source),
  release: (id, source = 'panel') => endAction(id, source),
};

addEventListener('keydown', event => {
  if (r('siteNotice') && !r('siteNotice').hidden) return;
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey ||
      isActionTyping(event.target) || document.querySelector('dialog[open]')) return;
  if (_photoOnKey(event)) return;
  if (freeCamera.keyDown(event)) {
    event.preventDefault();
    return;
  }
  let action = sceneActions.find(item => actionKeys(item.id).includes(event.code));
  if (!action) {
    for (const [id, code] of keyOverrides) {
      if (code !== event.code || !id.startsWith('technique:')) continue;
      action = sceneAction(id);
      if (action) break;
    }
  }
  if (!action) return;
  event.preventDefault();
  if (event.repeat || keyDownActions.has(event.code)) return;
  if (beginAction(action, event.code, event) && action.release) keyDownActions.set(event.code, action.id);
});
addEventListener('keyup', event => {
  const id = keyDownActions.get(event.code);
  if (!id) return;
  keyDownActions.delete(event.code);
  endAction(id, event.code);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseAllActions();
});
addEventListener('blur', () => {
  releaseAllActions();
  se(); A.l = A.r = A.ul = A.ur = false; St(-1, 0); St(1, 0);
  ptR(false); setHb(false); en(); Tt(false); Pt(false);
});
refreshActionKeyBadges();

const freeCamera=createFreeCamera(THREE, r('view'), isActionTyping, () =>
  Bt[He]===freeCamera.view && !window.mayo?.ownCamera && !_photo.st && !window.mygoWotagei?.circleCameraOn?.()
);
const Bt=[{k:"tpp",get n(){return __T("TPP 背後")},t:"tpp"},{k:"fpp",get n(){return __T("FPP 主観")},t:"fpp"},{k:"side",get n(){return __T("横")},p:x(-2.7,1.55,-.75),l:x(0,1.35,.55),f:.35,sy:.5},{k:"stage",get n(){return __T("ステージ側")},p:x(.3,2.35,-2.3),l:x(0,1.45,.6),f:.3},{k:"oshi",get n(){return __T("推しメン")},t:"oshi"},{k:"wide",get n(){return __T("引き")},p:x(0,3.4,9.2),l:x(0,2,-3),f:0},freeCamera.view];let He=0,ua=!1,_e=0,pn=8,ha=!1,re=!1;const ut=x(0,2.3,Ft+2.5),ce=x(0,1.8,-2.5),di=x(0,at+1.5,-3.2);function pa(){return G.aspect<1?70:52}function mi(){const t=G.aspect;return t>=1?2*Math.atan(Math.tan(Math.PI/3)/t)*180/Math.PI:120}const le=x(0,1,0),ze=x(0,0,-1),da=x(0,1,0);function gi(t,e){if(ha&&(re=!0),He=t,W.yaw=W.pitch=0,r("camName").textContent=__T(Bt[t].n),e)return;E("view",Bt[t].k);const a=new URL(location.href);t?a.searchParams.set("view",Bt[t].k):a.searchParams.delete("view");try{history.replaceState(null,"",a.pathname+a.search+a.hash)}catch{}}
window.addEventListener("langchange",()=>{
  if(!window.mayo?.enabled)r("camName").textContent=Bt[He].n;
  retryStage.textContent=__T("ステージを再読み込み");
  labelFist();
  r("bJt").textContent=n.lock?__T("LOCK"):n.tate?__T("縦揺れ"):__T("JUMP");
  r("bLt").textContent=n.tate?__T("ガッツ"):__T("左上げ振り");
  r("bRt").textContent=n.tate?__T("ガッツ"):__T("右上げ振り");
  r("bLe").textContent=n.tate?__T("→ 固定"):"";
  r("bRe").textContent=n.tate?__T("← 固定"):"";
  r("mHand").textContent=n.wave?__T("手振り"):__T("指差し");
  r("mGrip").textContent=n.wBack?__T("柵離し"):__T("柵持ち");
  _updPenUI();
  _updPhotoHudLang();
  _updUoUi();
  _updFloorUi();
  refreshActionKeyBadges();
  updateMemberLabels();
  pe();
  Ct();
});
window.practiceViews={
  options:Bt,
  get key(){return Bt[He].k},
  get stability(){return _fppStab},
  get yaw(){return W.yaw+(m.yaw+m.cYaw)*yi},
  get pitch(){return W.pitch+(m.pitch+m.cPitch)*yi},
  set(index,snap){
    W.yaw=W.pitch=0;
    if(index>=0){gi(index,true);if(snap)re=true}
    _e=ma();
  }
};
function Ne(t){
  if(window.mygoWotagei?.circleCameraOn?.()){
    if(t!==true)window.mygoWotagei.toggleCircleCamera();
    return;
  }
  if(t!==true&&window.mayo?.enabled&&window.mayo.views.next())return;
  // Only manual cycling may enter the free camera.
  gi((He+1)%(t===true ? Bt.length-1 : Bt.length),t===true);
  if(window.mayo?.enabled)r("viewSelect").value=Bt[He].k;
}{const t=new URLSearchParams(location.search).get("view"),e=Bt.findIndex(a=>a.k===t);e>0&&(He=e,re=!0,r("camName").textContent=__T(Bt[e].n))}const ma=()=>Math.floor((_()-Vt)/Nt()/pn);r("autoCam").addEventListener("change",t=>{ua=t.target.checked,_e=ma()}),r("autoN").addEventListener("change",t=>{pn=+t.target.value,_e=ma()}),r("camCut").addEventListener("change",t=>{ha=t.target.value==="1"}),r("bamiDir").addEventListener("change",hn),r("bamiN").addEventListener("input",hn),r("cam").addEventListener("click",Ne);const m={on:!1,yaw:0,pitch:0,tYaw:0,tPitch:0,cYaw:0,cPitch:0,oYaw:0,oPitch:0,mul:1,baseB:null,baseG:null},ga=.09,Oe=Math.PI/10,ya=3,yi=.35/.09;function ba(t){if(!m.on)return;const e=t.beta,a=t.gamma;if(e==null||a==null)return;if(m.baseB==null){m.baseB=e,m.baseG=a;return}const i=(e-m.baseB)*Math.PI/180*ga,o=(a-m.baseG)*Math.PI/180*ga;m.tPitch=Math.max(-Oe,Math.min(Oe,i)),m.tYaw=Math.max(-Oe,Math.min(Oe,o)),m.oPitch=i-m.tPitch,m.oYaw=o-m.tYaw}async function bi(t){if(t){try{if(typeof DeviceOrientationEvent<"u"&&typeof DeviceOrientationEvent.requestPermission=="function"&&await DeviceOrientationEvent.requestPermission()!=="granted"){r("gyro").checked=!1;return}}catch{r("gyro").checked=!1;return}m.on=!0,m.baseB=null,m.baseG=null,m.yaw=0,m.pitch=0,M("gyro"),addEventListener("deviceorientation",ba,!0)}else m.on=!1,m.yaw=0,m.pitch=0,m.cYaw=0,m.cPitch=0,m.oYaw=0,m.oPitch=0,m.mul=1,removeEventListener("deviceorientation",ba,!0)}r("gyro").addEventListener("change",t=>{bi(t.target.checked),E("gyro",t.target.checked?"on":"off")});function Ea(){if(freeCamera.active)freeCamera.reset();M("look_reset"),m.cYaw=m.cPitch=m.yaw=m.pitch=m.tYaw=m.tPitch=m.oYaw=m.oPitch=0,m.baseB=m.baseG=null,W.yaw=W.pitch=0}r("lookReset").addEventListener("click",Ea);let xa=!1;
let hudMode=0;
function mn(){
  M("hud_hide");
  hudMode=(hudMode+1)%3;
  document.body.classList.toggle("hud2",hudMode!==0);
  document.body.classList.toggle("hud-names",hudMode===1);
  queueViewportResize();
  r("panel").classList.remove("open");
  r("roomPanel").classList.remove("open");
}
r("hudBtn").addEventListener("click",mn),r("setBtn").addEventListener("click",()=>{const t=r("panel").classList.toggle("open");r("setBtn").setAttribute("aria-expanded",t),r("roomPanel").classList.remove("open")}),(function(){
  const sel=r("uoTypeSel"),rng=r("uoMaxFloor"),clr=r("uoClearFloor"),pkR=r("pkBri"),pkV=r("pkBriV");
  try{
    const sv=JSON.parse(localStorage.getItem(_UO_CFG_K)||"null");
    if(sv&&typeof sv==="object"){
      if(sv.type==="elec"||sv.type==="ex"||sv.type==="std")n.uoType=sv.type;
      if(Number.isFinite(+sv.maxFloor))_uoFloorMax=Math.max(0,Math.min(_UO_MAX_CAP,+sv.maxFloor|0));
      if(sv.pkV===2&&Number.isFinite(+sv.pkBri))n.pkBri=Math.max(200,Math.min(1600,+sv.pkBri|0));
    }
  }catch{}
  if(sel)sel.value=n.uoType;
  if(rng)rng.value=String(_uoFloorMax);
  if(pkR)pkR.value=String(n.pkBri);
  if(pkV)pkV.textContent=String(n.pkBri);
  const saveUo=()=>{try{localStorage.setItem(_UO_CFG_K,JSON.stringify({type:n.uoType,maxFloor:_uoFloorMax,pkBri:n.pkBri,pkV:2}))}catch{}};
  sel&&sel.addEventListener("change",()=>{
    const v=sel.value;
    if(v!=="elec"&&v!=="ex"&&v!=="std")return;
    n.uoType=v;n.uoSt=0;n.uoCrkT=0;n.uoCrkW=0;n.uoIgn=!1;n.uoAge=-1;n.uoBri=0;n.uoV=0;n.uo=!1;n.uoWantSpin=!1;
    saveUo();_updUoUi();
    window.__emitAct&&window.__emitAct("ux",{tp:v});
    window.__syncPres&&window.__syncPres();
  });
  pkR&&pkR.addEventListener("input",()=>{
    n.pkBri=Math.max(200,Math.min(1600,+pkR.value|0));
    if(pkV)pkV.textContent=String(n.pkBri);
  });
  pkR&&pkR.addEventListener("change",()=>{
    saveUo();
    window.__emitEquip&&window.__emitEquip();
  });
  rng&&rng.addEventListener("input",()=>{_uoFloorMax=Math.max(0,Math.min(_UO_MAX_CAP,+rng.value|0));_trimFloorUos();_updFloorUi()});
  rng&&rng.addEventListener("change",saveUo);
  clr&&clr.addEventListener("click",()=>{_clearFloorUos();tt(__T("床のUOを片付けました"))});
  _updUoUi();_updFloorUi();
})();let _fppStab="med";(function(){const K="masai.fppStab.v1",el=r("fppStab");try{const v=localStorage.getItem(K);if(v==="high"||v==="med"||v==="off")_fppStab=v}catch{}if(el){el.value=_fppStab;el.addEventListener("change",()=>{const v=el.value;if(v==="high"||v==="med"||v==="off"){_fppStab=v;try{localStorage.setItem(K,v)}catch{}}})}})();r("bpm").addEventListener("input",t=>{const e=_(),a=(e-Vt)/Nt();bt=+t.target.value,Vt=e-a*Nt(),r("bpmV").textContent=bt,T&&!u.applying&&(za(),bn())}),r("power").addEventListener("input",t=>{n.power=t.target.value/100,r("powerV").textContent=t.target.value+"%"}),(function(){const t="masai.panel.tab",e=[...document.querySelectorAll("#panel .tab")],a=[...document.querySelectorAll("#panel .tabp")];function i(c){e.some(s=>s.dataset.tab===c)||(c=e[0].dataset.tab),e.forEach(s=>{const f=s.dataset.tab===c;s.classList.toggle("on",f),s.setAttribute("aria-selected",f)}),a.forEach(s=>s.classList.toggle("on",s.dataset.tab===c));try{localStorage.setItem(t,c)}catch{}}e.forEach(c=>c.addEventListener("click",()=>i(c.dataset.tab)));let o="";try{o=localStorage.getItem(t)||""}catch{}i(o)})(),(function(){const t="masai.prefs.v1",e=["autoCam","autoN","camCut","bamiDir","bamiN","bpm","power"],a=c=>c.type==="checkbox"?c.checked:c.value;let i=null;try{i=JSON.parse(localStorage.getItem(t))}catch{}i&&typeof i=="object"&&e.forEach(c=>{if(!(c in i))return;const s=r(c);if(s.type==="checkbox")s.checked=!!i[c];else{if(s.tagName==="SELECT"&&![...s.options].some(f=>f.value===String(i[c])))return;s.value=i[c]}s.dispatchEvent(new Event("input")),s.dispatchEvent(new Event("change"))});const o=()=>{if(T)return;const c={};e.forEach(s=>{c[s]=a(r(s))});try{localStorage.setItem(t,JSON.stringify(c))}catch{}};e.forEach(c=>r(c).addEventListener("change",o)),e.forEach(c=>r(c).addEventListener("change",()=>E(c,String(a(r(c))))))})();const Ma="masai.config.mygo.v2";// Only built-in member labels follow the UI language. Keep custom names,
 // the saved configuration and shared links independent of translation.
const presetNames=new Set(["千早愛音","千早爱音","長崎そよ","长崎爽世","高松燈","高松灯","椎名立希","要楽奈","要乐奈"]);
const editedNames=new WeakSet();
function displayMember(member){
  const name=member?.name||"";
  return !editedNames.has(member)&&presetNames.has(name)?__T(name):name;
}
let b=Sn(),Q=b.members.slice(),ka=0,va=0,Pe=null;const Ta=(t,e)=>JSON.stringify(t)===JSON.stringify(e);function tt(t,e,a){const i=r("toast");if(i.textContent=t,e){const o=document.createElement("button");o.type="button",o.textContent=e,o.addEventListener("click",()=>{i.classList.remove("show"),a()}),i.appendChild(o)}i.classList.add("show"),clearTimeout(va),va=setTimeout(()=>i.classList.remove("show"),e?7e3:2600)}function Sa(){T||(clearTimeout(ka),ka=setTimeout(()=>{try{localStorage.setItem(Ma,JSON.stringify(b))}catch{}},250))}function fe(){r("shareOut").hidden=!0}function Zt(){const t=b.members.length,e=Bn(t);for(gt.length=0,b.members.forEach(a=>gt.push(parseInt(a.color.slice(1),16)));U.length>t;){const a=U.pop();P.remove(a.g),a.col.dispose(),a.hMat.dispose(),a.gtObj.mat.dispose(),a.baObj.mat.dispose()}for(;U.length<t;){const a=Za();P.add(a.g),U.push(a)}U.forEach((a,i)=>{a.i=i,a.bx=e[i].x,a.bz=e[i].z,a.col.color.setHex(gt[i]),a.col.emissive.setHex(gt[i]),_cfgBandMember(a,b.members[i],i,t),a.fresh&&(a.fresh=!1,a.cx=a.bx,a.cz=a.bz)}),_t.forEach((a,i)=>{kt.setHex(gt[Math.floor(a.fav*t)]),Jt.setColorAt(i,kt)}),Jt.instanceColor.needsUpdate=!0,cn(b.oshi),T&&!u.applying&&bn()}const wi=[[""],[__T("前"),__T("後")],[__T("前"),__T("中"),__T("後")]],Ei=t=>{const e=parseInt(t.slice(1),16);return(e>>16)*.299+(e>>8&255)*.587+(e&255)*.114>150?"#16121f":"#fff"};function La(t,e){t.style.background=e.color,t.style.color=Ei(e.color)}function updateMemberLabels(){
  const count=b.members.length;
  const rows=Bn(count), names=wi[count<=4?0:count<=10?1:2];
  for(const row of r("memList").children){
    const i=Number(row.dataset.i), member=b.members[i];
    if(!member)continue;
    const name=displayMember(member);
    const input=row.querySelector('input[type=text]');
    if(input.value!==name)input.value=name;
    input.placeholder=__T("なまえ");
    input.setAttribute("aria-label",(i+1)+__T("番の名前"));
    row.querySelector('input[type=color]').setAttribute("aria-label",(i+1)+__T("番の色"));
    row.querySelector(".tag").textContent=__T(names[rows[i].row]);
    row.querySelector("label").lastChild.data=__T("推し");
    r("memMap").children[i].setAttribute("aria-label",(i+1)+__T("番")+(name?"（"+name+"）":"")+__T("。続けて別の番号を選ぶと立ち位置を交換"));
  }
  r("oshiName").textContent=displayMember(b.members[n.oshiI])||__T("推し");
}
function ue(){const t=b.members.length,e=Bn(t),a=wi[t<=4?0:t<=10?1:2],i=r("memList"),o=r("memMap");Lt=-1,r("memNV").textContent=t,r("memDec").disabled=t<=1,r("memInc").disabled=t>=Ln,r("grpName").value!==b.group&&(r("grpName").value=b.group),i.textContent="",o.textContent="",b.members.forEach((c,s)=>{const f=document.createElement("li");f.dataset.i=s;const h=document.createElement("span");h.className="no",h.textContent=s+1;const d=document.createElement("input");d.type="color",d.value=c.color,d.setAttribute("aria-label",s+1+__T("番の色"));const k=document.createElement("input");k.type="text",k.value=displayMember(c),k.maxLength=20,k.placeholder=__T("なまえ"),k.autocomplete="off",k.enterKeyHint="done",k.setAttribute("aria-label",s+1+__T("番の名前"));const S=document.createElement("span");S.className="tag",S.textContent=__T(a[e[s].row]);const p=document.createElement("label"),g=document.createElement("input");g.type="radio",g.name="memOshi",g.checked=s===b.oshi,p.append(g,__T("推し")),f.append(h,d,k,S,p),i.appendChild(f);const y=document.createElement("button");y.type="button",y.dataset.i=s,y.textContent=s+1,y.setAttribute("aria-pressed","false"),y.setAttribute("aria-label",s+1+__T("番")+(c.name?"（"+displayMember(c)+"）":"")+__T("。続けて別の番号を選ぶと立ち位置を交換")),y.style.left=50+e[s].x/5.6*46+"%",y.style.top=64-(-e[s].z-2.7)/2.8*48+"%",La(y,c),y.classList.toggle("oshi",s===b.oshi),o.appendChild(y)})}function xi(){document.querySelectorAll("#memList input[type=radio]").forEach((t,e)=>{t.checked=e===b.oshi}),document.querySelectorAll("#memMap button").forEach((t,e)=>t.classList.toggle("oshi",e===b.oshi))}function he(t){b=t,Q=t.members.slice(),Zt(),ue(),fe()}function Ra(t){if(t=Math.max(1,Math.min(Ln,t)),t!==b.members.length){for(;Q.length<t;){const e=Q.map(a=>a.color);Q.push({color:Qt.find(a=>!e.includes(a))||Qt[Q.length%Qt.length],name:""})}b.members=Q.slice(0,t),b.oshi=Math.min(b.oshi,t-1),Zt(),ue(),fe(),E("member_count",t)}}r("grpName").addEventListener("input",t=>{b.group=t.target.value,fe(),Sa(),T&&bn(),E("group_name")}),r("memDec").addEventListener("click",()=>Ra(b.members.length-1)),r("memInc").addEventListener("click",()=>Ra(b.members.length+1)),r("memList").addEventListener("input",t=>{const e=t.target.closest("li");if(!e)return;const a=+e.dataset.i,i=b.members[a];if(fe(),t.target.type==="radio"){cn(a),E("oshi");return}t.target.type==="color"?(i.color=t.target.value,La(r("memMap").children[a],i),E("member_color")):(i.name=t.target.value,editedNames.add(i),E("member_name")),Zt()});let Lt=-1,gn=!1;function Mi(){[...r("memMap").children].forEach((t,e)=>{t.classList.toggle("sel",e===Lt),t.setAttribute("aria-pressed",e===Lt)})}function Ca(t,e){t===e||t<0||e<0||([Q[t],Q[e]]=[Q[e],Q[t]],b.members=Q.slice(0,b.members.length),[U[t],U[e]]=[U[e],U[t]],b.oshi=b.oshi===t?e:b.oshi===e?t:b.oshi,Zt(),ue(),fe(),E("member_swap"))}r("memMap").addEventListener("click",t=>{const e=t.target.closest("button");if(!e||gn)return;const a=+e.dataset.i;Lt<0||Lt===a?(Lt=Lt===a?-1:a,Mi()):Ca(Lt,a)}),(function(){const t=r("memMap");let e=null;t.addEventListener("pointerdown",i=>{const o=i.target.closest("button");if(!(!o||e)){e={el:o,i:+o.dataset.i,id:i.pointerId,x0:i.clientX,y0:i.clientY,on:!1,to:-1};try{o.setPointerCapture(i.pointerId)}catch{}}}),t.addEventListener("pointermove",i=>{if(!e||i.pointerId!==e.id)return;const o=i.clientX-e.x0,c=i.clientY-e.y0;if(!e.on){if(o*o+c*c<64)return;e.on=!0,e.el.classList.add("drag")}e.el.style.transform="translate("+o+"px,"+c+"px)";let s=-1,f=676;[...t.children].forEach((h,d)=>{if(h.classList.remove("drop"),d===e.i)return;const k=h.getBoundingClientRect(),S=i.clientX-k.left-k.width/2,p=i.clientY-k.top-k.height/2,g=S*S+p*p;g<f&&(f=g,s=d)}),e.to=s,s>=0&&t.children[s].classList.add("drop")});const a=i=>{if(!e||i.pointerId!==e.id)return;const{el:o,i:c,on:s,to:f}=e;e=null,o.classList.remove("drag"),o.style.transform="",[...t.children].forEach(h=>h.classList.remove("drop")),s&&(gn=!0,setTimeout(()=>{gn=!1},60),f>=0&&i.type==="pointerup"&&Ca(c,f))};t.addEventListener("pointerup",a),t.addEventListener("pointercancel",a)})(),r("memReset").addEventListener("click",()=>{E("member_reset");const t=b;he(Sn()),tt(__T("メンバーを初期設定に戻しました"),__T("元に戻す"),()=>he(t))});const ki=t=>btoa(String.fromCharCode.apply(null,new TextEncoder().encode(t))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""),vi=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")),e=>e.charCodeAt(0)));async function Ti(){const t=JSON.stringify(Gt(b));if(Pe&&Pe.body===t)return Pe.url;let e;try{const a=await fetch("/api/share",{method:"POST",headers:{"content-type":"application/json"},body:t});if(!a.ok)throw 0;const i=await a.json();if(!i||!i.token)throw 0;e=location.origin+"/s/"+i.token}catch{e=location.origin+location.pathname+"#m="+ki(JSON.stringify(qi(Gt(b))))}return Pe={body:t,url:e},e}async function Si(t,e){try{return await navigator.clipboard.writeText(t),!0}catch{}try{const a=e||r("shareUrl");a.focus(),a.setSelectionRange(0,t.length);const i=document.execCommand("copy");return a.blur(),i}catch{return!1}}const yn=(t,e)=>Promise.race([Si(t,e),new Promise(a=>setTimeout(()=>a(!1),800))]);r("memShare").addEventListener("click",async()=>{const t=r("memShare");t.disabled=!0;const e=await Ti();t.disabled=!1,r("shareUrl").value=e,r("shareOut").hidden=!1,v("share_create",{method:/\/s\//.test(e)?"short_link":"embedded",members:b.members.length,named:b.members.filter(a=>a.name.trim()).length,has_group:b.group.trim()?1:0}),tt(await yn(e)?__T("共有URLをコピーしました"):__T("共有URLができました。「コピー」を押してね"))}),r("shareCopy").addEventListener("click",async()=>{tt(await yn(r("shareUrl").value)?__T("共有URLをコピーしました"):__T("コピーできませんでした。URLを長押ししてコピーしてね"))});{let t=null;try{t=Gt(JSON.parse(localStorage.getItem(Ma)))}catch{}t&&(b=t,Q=t.members.slice())}Zt(),ue();function Aa(){const t=new URL(location.href),e=t.pathname.match(/^\/s\/([^/]+)\/?$/),a=e?e[1]:t.searchParams.get("t"),i=(t.hash.match(/[#&]m=([\w-]+)/)||[])[1]||t.searchParams.get("m");if(!a&&!i)return;t.searchParams.delete("t"),t.searchParams.delete("m"),history.replaceState(null,"",location.pathname+t.search);const o=s=>{if(!s){tt(__T("共有されたメンバー設定を読み込めませんでした"));return}const f=b,h=!Ta(f,s)&&!Ta(f,Sn());he(s),v("share_open",{members:s.members.length,has_group:s.group?1:0}),tt((s.group?"「"+s.group+__T("」の"):__T("共有された"))+__T("メンバー設定を読み込みました"),h?__T("元に戻す"):"",()=>he(f))},c=e&&r("sharedCfg");if(c){let s=null;try{s=Gt(JSON.parse(c.textContent))}catch{}o(s)}else if(a){if(!/^[0-9a-z]{8,12}$/.test(a)){o(null);return}fetch("/api/load?t="+a).then(s=>s.ok?s.json():null).then(s=>o(Gt(s)),()=>o(null))}else{let s=null;try{s=Gt(JSON.parse(vi(i)))}catch{}o(s)}}Aa(),addEventListener("hashchange",Aa);
// setSize clears the drawing buffer. A ResizeObserver may run after drawing,
// so apply its changes just before the next frame, including HUD/chat toggles.
let viewportDirty=false;
function queueViewportResize(){viewportDirty=true}
function Ia(){
  viewportDirty=false;
  const width=$.clientWidth||innerWidth,height=$.clientHeight||innerHeight;
  Yt.setSize(width,height,false);
  G.aspect=width/height;
  G.fov=Bt[He].t==="fpp"?mi():pa();
  G.updateProjectionMatrix();
}
addEventListener("resize",queueViewportResize),Ia(),document.addEventListener("click",t=>{const e=t.target.closest&&t.target.closest("button");e&&e.blur()});const Ha="masai.me.v1",Li=.78;
const realPlayersOnly = r("realPlayersOnly");
const realPlayersOnlyKey = "masai.realPlayersOnly.v1";
let soloRealPlayersOnly = false;
let realPlayersRoomCode = null;
try { soloRealPlayersOnly = localStorage.getItem(realPlayersOnlyKey) === "true"; } catch {}
function applyRealPlayersOnly(enabled){
  realPlayersOnly.checked = enabled;
  audience.visible = !enabled;
}
applyRealPlayersOnly(soloRealPlayersOnly);
realPlayersOnly.addEventListener("change", () => {
  applyRealPlayersOnly(realPlayersOnly.checked);
  if(realPlayersRoomCode !== null)return;
  soloRealPlayersOnly = realPlayersOnly.checked;
  try { localStorage.setItem(realPlayersOnlyKey, String(soloRealPlayersOnly)); } catch {}
});
window.addEventListener("roommediachange", ({detail}) => {
  const code = detail.joined ? u.code : null;
  if(code === realPlayersRoomCode)return;
  realPlayersRoomCode = code;
  applyRealPlayersOnly(code !== null || soloRealPlayersOnly);
});
function showStagePerformers(){
  return !window.__hideBand && ((window.mayo?.enabled && window.mayo?.active) || !realPlayersOnly.checked);
}
function _roomPlayerId(){
  const key="masai.room.player";
  const id="p"+Array.from(crypto.getRandomValues(new Uint8Array(12)),byte=>byte.toString(16).padStart(2,"0")).join("");
  try{
    const current=sessionStorage.getItem(key);
    if(/^p[0-9a-f]{24}$/.test(current))return current;
    sessionStorage.setItem(key,id);
  }catch{}
  return id;
}
const u={
  code:"",want:"",ws:null,topic:"",myPid:_roomPlayerId(),joinExisting:false,
  joinedAt:0,seatOrd:null,mySeq:null,joined:!1,refN:0,
  pres:new Map,list:[],order:[],peers:new Map,ready:!1,maxPlayers:null,
  presT:0,t0:0,peak:0,applying:!1
};
const et={name:"",color:"#f4f1ff"};
{let t=null;try{t=JSON.parse(localStorage.getItem(Ha))}catch{}t&&typeof t=="object"&&(typeof t.name=="string"&&(et.name=t.name.slice(0,12)),/^#[0-9a-f]{6}$/i.test(t.color)&&(et.color=t.color))}
ie.shirt.color.set(et.color),r("meName").value=et.name,r("meColor").value=et.color;

const Ci=()=>({
  ground:!0,y:0,vy:0,launchT:0,relT:null,simT:null,live:!1,lock:!1,lockT:1/0,power:1,
  tate:!1,tateT0:0,bob:0,pump:0,gLh:!1,gRh:!1,gl:0,gr:0,
  init:null,initT:0,arch:0,amp:.6,dur:.5,charge:0,flipT:0,yaw:0,
  wBack:!1,grip:1,wLift:!1,lift:0,wSit:!1,sit:0,peek:0,ku:-1,
  z:Ft,x:0,crouch:0,shake:0,armUp:!1,kc:0,aa:0,
  wL:!1,wR:!1,pl:0,pr:0,wave:!1,
  swTL:-9,swTR:-9,swDL:.42,swDR:.42,swVL:0,swVR:0,rL:!1,rR:!1,ul:0,ur:0,
  hiL:0,hiR:0,hiHL:!1,hiHR:!1,hiStL:0,hiStR:0,hiQL:!1,hiQR:!1,hiTL:-9,hiTR:-9,hiRL:-9,hiRR:-9,hiUL:0,hiUR:0,hiPL:0,hiPR:0,
  hbT:-9,hbH:!1,hbSt:0,hbP:!1,hbA:0,
  kata:!1,kataV:0,kataPh:0,kataEnd:0,kataT:-9,kg:0,
  clap:!1,clT:-9,clD:.19,clGap:1,cl:0,
  uo:!1,uoV:0,uoPh:0,uoT:-9,uoType:"ex",uoSt:0,uoCrkT:0,uoCrkW:0,uoIgn:!1,uoAge:-1,uoBri:0,uoWantSpin:!1,ug:0,uoRev:0,uoSeg:0,uoDriftA:0,uoDriftC:0,uoDriftY:0,uoDriftZ:0,uoDriftR:1,uoDriftOx:0,uoDriftOy:0,uoDriftOz:0,
  fan:!1,fanV:0,fanPh:0,fanT:-9,fanHold:.34,fg:0,
  prSt:0,prPh:0,prEnd:0,prV:0,prT:-9,prW:0,prAng:0,
  pen:!1,itemL:0,itemR:0,pkOn:!1,pkBri:900,oshiI:2
});

const Be=()=>u.ws&&u.ws.readyState===1;
function za(){}
function bn(){}

// === 严格离散事件发射器（绝不每帧发坐标，连打强制 80-100ms 节流合并） ===
const _thLast=Object.create(null),_thPend=Object.create(null),_thTimer=Object.create(null);
function _clrTh(){for(const k in _thTimer){clearTimeout(_thTimer[k]);delete _thTimer[k]}for(const k in _thPend)delete _thPend[k]}
function updRoomStat(){
  const el=r("roomStat");
  if(!el||!T)return;
  const count=u.order.length;
  const occupancy=u.maxPlayers===null?String(count):count+"/"+u.maxPlayers;
  el.textContent="#"+u.code+" · "+occupancy+__T("人");
}
// Only timestamp avatar gestures. Circle/motion, media and chat own their protocol.
const timedActions=new Set([
  "j0","j1","lk","tt","gt","ch","ar","pt","wv","sw","hi","cl","hb","kt",
  "uc","ux","uo","fn","pr","lf","bk","ph","fist","fistbump","sf"
]);
function _sendAct(k,data,queuedAt){
  if(!T||!Be()||!u.joined)return;
  // Chat, circle commands and motion snapshots update server state even before a guest joins.
  if(u.order.length<=1&&k!=="msg"&&k!=="cintent"&&k!=="wmotion")return;
  const payload=Object.assign({f:u.myPid,k},data||null);
  if(timedActions.has(k)&&payload.at==null&&window.RoomClock?.synced){
    // Keep the time of the last input even if it waited in the rate limiter.
    const queuedMs=queuedAt==null?0:performance.now()-queuedAt;
    payload.at=Math.round(window.RoomClock.now()-queuedMs);
  }
  const ref=String(++u.refN);
  try{
    u.ws.send(JSON.stringify({topic:u.topic,event:"broadcast",payload:{type:"broadcast",event:"act",payload},ref}));
    return ref;
  }catch{return null}
}
window.__emitAct=(k,data)=>_sendAct(k,data);
window.__chatSys=txt=>roomChat.system(txt);
window.__inRoom=()=>!!T;
window.__toast=(message)=>tt(message);
window.__myPid=u.myPid;
window.__roomJoinAt=()=>u.joinedAt;
const localRelayCapabilities=["room_clock","chat_ack","action_batch","roster_delta","voice_v1","room_media","douyu_live","youtube_media","circle_v1","circle_v2","circle_wall_consent"];
window.__emitActTh=(key,ms,k,data)=>{
  if(!T||!Be()||!u.joined||u.order.length<=1)return;
  const now=performance.now(),rem=ms-(now-(_thLast[key]||0));
  if(rem<=0){
    if(_thTimer[key]){clearTimeout(_thTimer[key]);_thTimer[key]=0}
    _thPend[key]=null;_thLast[key]=now;_sendAct(k,data);
  }else{
    _thPend[key]={k,data,queuedAt:now};
    if(!_thTimer[key]){
      _thTimer[key]=setTimeout(()=>{
        _thTimer[key]=0;
        const p=_thPend[key];_thPend[key]=null;
        if(p){_thLast[key]=performance.now();_sendAct(p.k,p.data,p.queuedAt)}
      },rem);
    }
  }
};
function _curPenCol(){
  const pc=window.__penCol||{l:"#77bbdd",r:"#77bbdd"};
  return{l:/^#[0-9a-f]{6}$/i.test(pc.l||"")?pc.l.toLowerCase():"#77bbdd",r:/^#[0-9a-f]{6}$/i.test(pc.r||"")?pc.r.toLowerCase():"#77bbdd"};
}
function _trackPresence(){
  if(!Be()||!u.joined)return;
  const pc=_curPenCol();
  try{
    u.ws.send(JSON.stringify({
      topic:u.topic,event:"presence",
      payload:{type:"presence",event:"track",payload:{
        pid:u.myPid,n:et.name||__T("ゲスト"),c:et.color,avatar:ie.avatar,
        il:n.itemL|0,ir:n.itemR|0,pk:n.pkOn?1:0,pb:n.pkBri|0,cl:pc.l,cr:pc.r,o:n.oshiI|0,
        bk:n.wBack?1:0,lf:n.wLift?1:0,wv:n.wave?1:0,ut:n.uoType,us:n.uoSt===2?1:0,ua:n.uoSt===2?Math.round(Math.max(0,n.uoAge)):-1,
        ej:_photo.ejected?1:0,
        t0:u.joinedAt,ord:u.seatOrd===u.mySeq?null:u.seatOrd,...window.mygoWotagei?.roomPresence()
      }},
      ref:String(++u.refN)
    }));
  }catch{}
}
function Ai(){clearTimeout(u.presT);u.presT=setTimeout(_trackPresence,320)}
window.__syncPres=Ai;
window.__emitEquip=()=>{
  const pc=_curPenCol();
  window.__emitActTh("eq",95,"eq",{l:n.itemL|0,r:n.itemR|0,pk:n.pkOn?1:0,pb:n.pkBri|0,cl:pc.l,cr:pc.r});
  Ai();
};

function _setPeerCols(rig,cl,cr){
  const cL=parseInt((/^#[0-9a-f]{6}$/i.test(cl||"")?cl:"#77bbdd").slice(1),16);
  const cR=parseInt((/^#[0-9a-f]{6}$/i.test(cr||"")?cr:"#77bbdd").slice(1),16);
  rig.pMats[0].color.setHex(cL);rig.pgMats[0].color.setHex(cL);
  rig.pMats[1].color.setHex(cR);rig.pgMats[1].color.setHex(cR);
}

function Ii(){
  const total=u.order.length;
  const rowCount=total<=8?1:total<=20?2:Math.max(3,Math.ceil(total/12));
  const baseWidth=Math.floor(total/rowCount);
  const extraRows=total%rowCount;
  let seat=0;
  for(let row=0;row<rowCount;row++){
    const width=baseWidth+(row<extraRows?1:0);
    const spacing=row===0&&width>8?.74:Li;
    const stagger=row%2===1&&(rowCount>2||extraRows===0)?.28:0;
    const zPos=Ft+row*.96;
    for(let col=0;col<width;col++){
      const pid=u.order[seat++];
      const xPos=(col-(width-1)/2)*spacing+stagger;
      if(pid===u.myPid){n.bamiX=xPos;n.bamiZ=zPos}
      else{
        const o=u.peers.get(pid);
        if(o){o.seatX=xPos;o.seatZ=zPos;if(o.fresh){o.fresh=!1;o.S.x=xPos;o.S.z=zPos}}
      }
    }
  }
}

// Everybody has a seat number, and people stand in its order: the number the relay gave on
// entering, until two exchange theirs. Newcomers have the highest, so they come last.
const seatOf=m=>typeof m.ord==="number"?m.ord:Number.isInteger(m.seq)?m.seq:+m.t0||0;
let lastSwap=null;
function swapSeats(a,b){
  const first=u.pres.get(a)?.at(-1),second=u.pres.get(b)?.at(-1),now=_();
  if(!first||!second||a===b)return false;
  // Two people who press on each other at the same moment want one exchange, not two.
  if(lastSwap&&lastSwap.a===b&&lastSwap.b===a&&now-lastSwap.at<.6)return false;
  lastSwap={a,b,at:now};
  let mine=seatOf(first),theirs=seatOf(second);
  // The same number twice is left when several exchanged at once.
  if(mine===theirs)u.order.indexOf(a)<u.order.indexOf(b)?theirs+=.001:mine+=.001;
  first.ord=theirs;second.ord=mine;
  if(a===u.myPid)u.seatOrd=theirs;
  if(b===u.myPid)u.seatOrd=mine;
  _syncPeersFromPres();
  return true;
}

function _syncPeersFromPres(){
  const list=[];
  u.pres.forEach((metas,pid)=>{
    if(!metas||!metas.length)return;
    const m=metas[metas.length-1];
    list.push({
      pid:String(pid),
      name:String(m.n||__T("ゲスト")).slice(0,12),
      color:/^#[0-9a-f]{6}$/i.test(m.c||"")?m.c:"#f4f1ff",
      avatar:typeof m.avatar==="string"?m.avatar:null,
      il:Math.max(0,Math.min(2,m.il|0)),ir:Math.max(0,Math.min(2,m.ir|0)),
      pk:!!m.pk,pb:Math.max(200,Math.min(1600,+m.pb||900)),
      cl:m.cl||"#77bbdd",cr:m.cr||"#77bbdd",
      o:Math.max(0,Math.min(U.length-1,m.o|0)),
      bk:!!m.bk,lf:!!m.lf,wv:!!m.wv,ut:(m.ut==="elec"||m.ut==="std"||m.ut==="ex")?m.ut:"ex",us:!!m.us,ua:+m.ua||0,
      ej:!!m.ej,
      t0:+m.t0||0,seq:Number.isInteger(m.seq)?m.seq:null,seat:seatOf(m),round:m.round,motion:m.motion
    });
  });
  list.sort((a,b)=>{
    if(a.seat!==b.seat)return a.seat-b.seat;
    const qa=a.seq??1e9,qb=b.seq??1e9;
    if(qa!==qb)return qa-qb;
    if(a.t0!==b.t0)return a.t0-b.t0;
    return a.pid<b.pid?-1:1;
  });
  // Remembered, so that a lost connection does not cost anybody their place.
  const me=list.find(x=>x.pid===u.myPid);
  if(me){u.mySeq=me.seq;u.seatOrd??=me.seat}
  const keep=new Set(list.map(x=>x.pid));
  u.peers.forEach((p,pid)=>{
    if(!keep.has(pid)){clearTimeout(p.bubT);_rmCamFlashSpr(p.flashSpr);Yn(p.rig);p.tag.remove();u.peers.delete(pid);if(u.ready){tt(p.name+__T(" が退出しました"));const name=p.name;roomChat.system(()=>name+__T(" が退出しました"))}}
  });
  list.forEach(item=>{
    if(item.pid===u.myPid)return;
    let p=u.peers.get(item.pid);
    if(!p){
      const tag=document.createElement("div"),nmEl=document.createElement("span"),bubEl=document.createElement("span");
      tag.className="nameTag";bubEl.className="chatBub";tag.append(nmEl,bubEl);r("names").appendChild(tag);
      p={pid:item.pid,rig:Gn({lite:!0}),S:Ci(),seatX:0,seatZ:Ft,fresh:!0,tag,nmEl,bubEl,bubT:0,ej:item.ej,flashSpr:_mkCamFlashSpr(),flashT:-9,hideAt:0};
      u.peers.set(item.pid,p);
      if(u.ready){tt(item.name+__T(" が入りました"));const name=item.name;roomChat.system(()=>name+__T(" が入りました"))}
    }
    p.name=item.name;
    p.rig.shirt.color.set(item.color);
    p.rig.avatar=item.avatar;
    p.nmEl.textContent=item.name;
    p.tag.style.borderColor=item.color;
    p.S.itemL=item.il;p.S.itemR=item.ir;p.S.pkOn=item.pk;p.S.pkBri=item.pb;p.S.oshiI=item.o;
    p.S.wBack=item.bk;p.S.wLift=item.lf;p.S.wave=item.wv;p.S.uoType=item.ut;
    if(!(p.hideAt>_()))p.ej=item.ej;
    if(p.ej){_setRigHide(p.rig,!0);p.tag.style.display="none"}
    if(item.us&&p.S.uoSt===0){p.S.uoSt=2;p.S.uoIgn=!0;p.S.uoAge=Math.max(0,item.ua);p.S.uoBri=_calcUoBri(p.S.uoType,p.S.uoAge)}
    _setPeerCols(p.rig,item.cl,item.cr);
  });
  u.list=list.map(x=>[x.pid,x.name,x.color]);
  window.RoomVoice?.setPlayers(u.list);
  u.order=list.map(x=>x.pid);
  u.peak=Math.max(u.peak||0,list.length);
  u.ready=!0;
  Ii();window.mygoWotagei?.roomRoster(list.slice().sort((a,b)=>(a.seq??1e9)-(b.seq??1e9)||a.t0-b.t0||(a.pid<b.pid?-1:1)));pe();updRoomStat();
}

function _peerActionAge(act){
  if(!timedActions.has(act.k)||!Number.isFinite(act.at)||!window.RoomClock?.synced)return 0;
  // Bound catch-up work after a stalled tab and never start in the future.
  return Math.min(1,Math.max(0,(window.RoomClock.now()-act.at)/1000));
}
function _startPeerJump(s,t,age){
  s.vy=Qn*s.power;s.ground=!1;s.launchT=t;
  s.jumpStepAt=age>0?t:null;
  if(age>0)s.y=0;
}
// A late gesture must not advance any other limb or replay a continuous
// gesture on every rate update. Step only its initial phase, at most 60 ticks.
function _catchUpGesture(step,s,t,age){
  const frames=Math.ceil(age*60);
  for(let i=1;i<=frames;i++)step(s,t+age*i/frames,age/frames);
}
function _gestureBlend(value,target,speed,age){
  return age>0?target+(value-target)*Math.exp(-speed*age):value;
}
function _applyPeerAct(peer,act,t,age=0){
  const s=peer.S,k=act.k;
  if(k==="fist"||k==="fistbump"){
    const id=k==="fist"?0:act.cue;
    if(fistCue&&fistCue.cue.id===id&&!fistCue.starts.has(s))fistCue.starts.set(s,t);
  }else if(k==="j0"){
    if(!s.wLift){
      s.power=+act.p||1;
      _startPeerJump(s,t,age);
      s.simT=act.d==null?null:+act.d;s.live=act.d==null;s.relT=null;
    }
  }else if(k==="j1"){
    if(age>0&&s.live&&!s.ground&&!s.lock){
      // Release may arrive after simulating the held jump. Replay only this jump
      // with its actual hold duration, leaving simultaneous arm gestures alone.
      s.simT=Math.max(0,t-s.launchT);
      _startPeerJump(s,s.launchT,age);
    }
    s.live=!1;s.relT=t;
  }else if(k==="lk"){
    s.lock=!!act.v;s.lockT=act.lt&&act.lt<50?+act.lt:1/0;
    if(s.lock){s.tate=!1;if(s.ground&&!s.init&&!s.wLift){_startPeerJump(s,t,age);s.live=!1}}
  }else if(k==="tt"){
    s.tate=!!act.v;
    if(s.tate){s.lock=!1;s.tateT0=t}else{s.bob=0;s.pump=0;s.gLh=s.gRh=!1}
  }else if(k==="gt"){
    if(act.s<0){s.gLh=!!act.v;s.gl=_gestureBlend(s.gl,s.tate&&s.gLh?1:0,16,age)}
    else{s.gRh=!!act.v;s.gr=_gestureBlend(s.gr,s.tate&&s.gRh?1:0,16,age)}
  }else if(k==="ch"){
    if(s.ground&&!s.init){s.tate=!1;s.init="charge";s.initT=t;s.charge=0}
  }else if(k==="ar"){
    if(act.fl){s.init="flip";s.initT=t;s.flipT=0;s.arch=0}
    else{s.init="arch";s.initT=t;s.amp=+act.a||.6;s.dur=+act.d||.5;s.arch=0}
  }else if(k==="pt"){
    s.wR=!!act.v;s.pr=_gestureBlend(s.pr,s.wR?1:0,18,age);
  }else if(k==="wv"){
    s.wave=!!act.v;
  }else if(k==="sw"){
    const L=act.s<0,d=Math.max(.18,Math.min(.68,+act.d||.42));
    if(L){s.hiHL=s.hiQL=!1;s.hiStL=0;s.hiTL=-9;s.hiRL=-9;s.hiUL=s.hiPL=0;s.swTL=t;s.swDL=d;if(age<d+.15)s.ul=_gestureBlend(s.ul,1,22,age)}
    else{s.hiHR=s.hiQR=!1;s.hiStR=0;s.hiTR=-9;s.hiRR=-9;s.hiUR=s.hiPR=0;s.swTR=t;s.swDR=d;if(age<d+.15)s.ur=_gestureBlend(s.ur,1,22,age)}
  }else if(k==="hi"){
    const L=act.s<0,on=!!act.v;
    if(on){
      if(age>0&&(L?s.hiStL:s.hiStR)===0){
        const raise=Math.min(1,age*7.2),swing=Math.min(1,Math.max(0,age-.1)*10.5);
        if(L){s.hiUL=raise;s.hiPL=swing;s.hiL=_gestureBlend(s.hiL,1,22,age)}
        else{s.hiUR=raise;s.hiPR=swing;s.hiR=_gestureBlend(s.hiR,1,22,age)}
      }
      if(L){s.swTL=-9;s.hiHL=!0;if(s.hiStL===2&&(s.hiUL>0||s.hiPL>0))s.hiQL=!0;else if(s.hiStL===0){s.hiStL=1;s.hiQL=!1;s.hiTL=t}}
      else{s.swTR=-9;s.hiHR=!0;if(s.hiStR===2&&(s.hiUR>0||s.hiPR>0))s.hiQR=!0;else if(s.hiStR===0){s.hiStR=1;s.hiQR=!1;s.hiTR=t}}
    }else{L?(s.hiHL=!1):(s.hiHR=!1)}
  }else if(k==="cl"){
    s.clT=t;s.clD=Math.max(.11,Math.min(.32,+act.d||.19));s.clGap=.72;
    if(age<s.clD+.26&&s.init!=="flip")s.cl=_gestureBlend(s.cl,1,34,age);
  }else if(k==="hb"){
    const fresh=s.hbSt===0;
    if(act.v){s.hbH=!0;if(s.hbSt===2&&s.hbA>0)s.hbP=!0;else{s.hbSt=1;s.hbP=!1;s.hbT=t}}
    else{s.hbH=!1}
    if(fresh&&act.v)_catchUpGesture(_stepPeerHead,s,t,age);
  }else if(k==="kt"){
    const TAU=Math.PI*2,v=Math.max(4.6,Math.min(14.5,+act.v||5.2));
    s.kataT=t;
    if(s.kataV<=0||s.kataPh>=s.kataEnd){s.kataPh=0;s.kataEnd=TAU;s.kataV=v;_catchUpGesture(_stepPeerSway,s,t,age)}
    else{s.kataV=v;s.kataEnd=Math.max(s.kataEnd,Math.ceil((s.kataPh+Math.PI*1.1)/TAU)*TAU)}
  }else if(k==="uc"){
    const tp=(act.tp==="elec"||act.tp==="std"||act.tp==="ex")?act.tp:s.uoType;
    if(act.dr&&tp!=="elec")_spawnFloorUoPair(s.x,s.z,s.uoType,Math.max(0,+act.da||0));
    s.uoType=tp;s.uoSt=1;s.uoCrkT=0;s.uoIgn=!1;s.uoAge=-1;s.uoBri=0;s.uoV=0;s.uo=!1;s.uoWantSpin=!!act.sp;
    _catchUpGesture(_stepPeerUo,s,t,age);
  }else if(k==="ux"){
    if(act.tp==="elec"||act.tp==="std"||act.tp==="ex")s.uoType=act.tp;
    s.uoSt=0;s.uoCrkT=0;s.uoCrkW=0;s.uoIgn=!1;s.uoAge=-1;s.uoBri=0;s.uoV=0;s.uo=!1;s.uoWantSpin=!1;
  }else if(k==="uo"){
    const fresh=s.uoV===0;
    if(s.uoSt===0){s.uoSt=2;s.uoIgn=!0;s.uoAge=.5+age}
    s.uoT=t;s.uoV=Math.max(10,Math.min(58,+act.v||15));
    if(fresh)_catchUpGesture(_stepPeerSpin,s,t,age);
  }else if(k==="fn"){
    s.fanT=t;s.fanHold=Math.max(.22,Math.min(.55,+act.h||.34));
    const fresh=s.fanV<1;
    s.fanV=Math.max(5.4,Math.min(26.4,+act.v||9));
    if(fresh){s.fanPh=0;_catchUpGesture(_stepPeerFan,s,t,age)}
    if(s.itemR===0)s.itemR=1;
  }else if(k==="pr"){
    const TAU=Math.PI*2,v=Math.max(4.5,Math.min(24,+act.v||7.5));
    s.prT=t;s.prV=v;
    if(s.prSt===0||s.prSt===3){s.prSt=1;s.prPh=0;s.prEnd=TAU*2;_catchUpGesture(_stepPeerPress,s,t,age)}
    else if(s.prSt===1){s.prEnd=Math.max(s.prEnd,TAU*2)}
    else{s.prEnd=Math.max(s.prEnd,Math.ceil((s.prPh+TAU*1.5)/TAU)*TAU)}
  }else if(k==="lf"){
    s.wLift=!!act.v;s.lift=_gestureBlend(s.lift,s.wLift&&s.ground?1:0,4,age);
    if(s.wLift){s.kataV=0;s.kataEnd=0;s.kataPh=0;s.kata=!1;s.lock=!1;s.tate=!1}
  }else if(k==="bk"){
    s.wBack=!!act.v;s.grip=_gestureBlend(s.grip,s.wBack?0:1,10,age);
  }else if(k==="os"){
    s.oshiI=Math.max(0,Math.min(U.length-1,act.i|0));
  }else if(k==="eq"){
    s.itemL=Math.max(0,Math.min(2,act.l|0));
    s.itemR=Math.max(0,Math.min(2,act.r|0));
    if(act.pk!=null)s.pkOn=!!act.pk;
    if(act.pb!=null)s.pkBri=Math.max(200,Math.min(1600,+act.pb||900));
    _setPeerCols(peer.rig,act.cl,act.cr);
  }else if(k==="ph"){
    if(act.v){
      peer.flashT=t;peer.hideAt=t+.85;peer.ej=!1;_setRigHide(peer.rig,!1);
    }else{
      peer.flashT=-9;peer.hideAt=0;peer.ej=!1;_setRigHide(peer.rig,!1);
    }
  }
}

function _stepPeer(s,t,e){
  // 1. 跳跃重力与锁定连跳
  if(!s.ground){
    // Integrate from the event on the first frame, then only through new time.
    const timed=s.jumpStepAt!=null;
    const elapsed=timed?Math.min(1.25,Math.max(0,t-s.jumpStepAt)):e;
    if(timed)s.jumpStepAt=t;
    const sub=Math.ceil(elapsed/(timed?.008:.012)),dt=elapsed/Math.max(1,sub);
    for(let p=0;p<sub;p++){
      if(s.ground)break;
      const g=t-elapsed+dt*(p+1),hold=s.lock?g-s.launchT<s.lockT:s.simT!=null?g-s.launchT<s.simT:s.live;
      const Gv=s.vy>0?(hold?ta:si):ri;
      s.vy-=Gv*dt;s.y+=s.vy*dt;
      if(s.y<=0){
        s.y=0;s.crouch=Math.min(1,Math.abs(s.vy)/5.5);s.vy=0;s.ground=!0;s.live=!1;
        if(s.lock&&!s.wLift){s.vy=Qn*s.power;s.ground=!1;s.launchT=g;s.live=!1}
      }
    }
  }
  // 2. 纵摇 / 蓄力 / 反弓 / 后空翻
  if(s.tate){
    const p=(t-s.tateT0)/(Nt()*2),g=te(p),y=g/.5,K=Math.floor(p)%2===0;
    s.bob=y<1?1.04*y*(1-y):0;s.pump=K?Math.sin(Math.PI*Math.min(1,y)):0;
    if(y>=1)s.crouch=Math.max(s.crouch,.28*Math.sin(Math.PI*(g-.5)/.5));
  }else{s.bob=0;s.pump=0}
  s.gl+=((s.tate&&s.gLh?1:0)-s.gl)*Math.min(1,e*16);
  s.gr+=((s.tate&&s.gRh?1:0)-s.gr)*Math.min(1,e*16);
  if(s.init==="charge"){s.charge=Math.min(1,(t-s.initT)/$e);s.crouch=.55*s.charge}
  else if(s.init==="arch"){const p=(t-s.initT)/s.dur;s.crouch*=.8;s.arch=s.amp*Math.sin(Math.PI*Math.min(1,p));if(p>=1){s.init=null;s.arch=0}}
  else if(s.init==="flip"){s.crouch*=.8;s.flipT=t-s.initT;if(s.flipT>=hi)s.init=null}
  else{s.crouch+=(0-s.crouch)*Math.min(1,e*(s.ground?9:16))}
  // 3. 栅栏 / Lift / 指推
  s.lift+=((s.wLift&&s.ground?1:0)-s.lift)*Math.min(1,e*4);
  s.grip+=((s.wBack?0:1)-s.grip)*Math.min(1,e*10);
  s.pr+=((s.wR?1:0)-s.pr)*Math.min(1,e*18);
  // 4. 挥棒 (R/U)
  const eL=t-s.swTL,eR=t-s.swTR,aL=eL>=0&&eL<s.swDL+.15,aR=eR>=0&&eR<s.swDR+.15;
  s.swVL=eL>=0&&eL<s.swDL?(eL/s.swDL<.28?nt(0,.28,eL/s.swDL):1-nt(.28,1,eL/s.swDL)):0;
  s.swVR=eR>=0&&eR<s.swDR?(eR/s.swDR<.28?nt(0,.28,eR/s.swDR):1-nt(.28,1,eR/s.swDR)):0;
  s.ul+=((aL?1:0)-s.ul)*Math.min(1,e*(aL?22:11));
  s.ur+=((aR?1:0)-s.ur)*Math.min(1,e*(aR?22:11));
  // 5. 举挥 (F/J)
  const ok=!s.wLift&&!s.init;
  const stepH=(st,h,q,t0,tR,uV,pV)=>{
    if(!ok)return[0,!1,!1,tR,0,0,!1];
    if(st===1){if(h||(t-t0>=0&&t-t0<.22)){uV=Math.min(1,uV+e*7.2);if(uV>.72)pV=Math.min(1,pV+e*10.5)}else st=2}
    else if(st===2){pV=Math.max(0,pV-e*8.5);uV=Math.max(0,uV-e*7.2);if(uV<=0&&pV<=0){uV=pV=0;if(h||q){st=1;q=!1;t0=t}else{st=0;tR=t}}}
    return[st,q,t0,tR,uV,pV,st===1||st===2||(t-tR>=0&&t-tR<.5)];
  };
  let rL=stepH(s.hiStL,s.hiHL,s.hiQL,s.hiTL,s.hiRL,s.hiUL,s.hiPL);
  s.hiStL=rL[0];s.hiQL=rL[1];s.hiTL=rL[2];s.hiRL=rL[3];s.hiUL=rL[4];s.hiPL=rL[5];
  let rR=stepH(s.hiStR,s.hiHR,s.hiQR,s.hiTR,s.hiRR,s.hiUR,s.hiPR);
  s.hiStR=rR[0];s.hiQR=rR[1];s.hiTR=rR[2];s.hiRR=rR[3];s.hiUR=rR[4];s.hiPR=rR[5];
  s.hiL+=((rL[6]?1:0)-s.hiL)*Math.min(1,e*(rL[6]?22:5.9));
  s.hiR+=((rR[6]?1:0)-s.hiR)*Math.min(1,e*(rR[6]?22:5.9));
  // 6. 拍手 (B)
  const ec=t-s.clT,cAct=ec>=0&&ec<s.clD+.26&&s.init!=="flip";
  s.clGap=ec>=0&&ec<s.clD?(ec/s.clD<.26?.72*(1-nt(0,.26,ec/s.clD)):nt(.26,1,ec/s.clD)):1;
  s.cl+=((cAct?1:0)-s.cl)*Math.min(1,e*(cAct?34:11));
  _stepPeerHead(s,t,e);
  _stepPeerSway(s,t,e);
  _stepPeerUo(s,t,e);
  _stepPeerFan(s,t,e);
  _stepPeerPress(s,t,e);
}
function _stepPeerHead(s,t,e){
  // 7. 甩头 (Y)
  if(s.init){s.hbA=0;s.hbSt=0;s.hbH=s.hbP=!1}
  else if(s.hbSt===1){if(s.hbH||(t-s.hbT>=0&&t-s.hbT<.22))s.hbA=Math.min(1.4835,s.hbA+e*6.2);else s.hbSt=2}
  else if(s.hbSt===2){s.hbA-=e*6.4;if(s.hbA<=0&&(s.hbH||s.hbP)){s.hbA=0;s.hbSt=1;s.hbP=!1;s.hbT=t}else if(s.hbA<=-.1745){s.hbA=-.1745;s.hbSt=3}}
  else if(s.hbSt===3){s.hbA=Math.min(0,s.hbA+e*1.45);if(s.hbA>=0){s.hbA=0;s.hbSt=0}}
}
function _stepPeerSway(s,t,e){
  // 8. 搭肩摇 (K)
  if(s.wLift||s.init){s.kataV=0;s.kataEnd=0;s.kataPh=0;s.kata=!1}
  else if(s.kataV>0&&s.kataPh<s.kataEnd){
    if(s.kataV>4.6)s.kataV=Math.max(4.6,s.kataV*Math.exp(-(t-s.kataT<.68?.42:2.2)*e));
    s.kataPh+=s.kataV*e;
    if(s.kataPh>=s.kataEnd){s.kataPh=0;s.kataEnd=0;s.kataV=0;s.kata=!1}else s.kata=!0;
  }else{s.kataV=0;s.kataEnd=0;s.kata=!1}
  s.kg+=((s.kata?1:0)-s.kg)*Math.min(1,e*(s.kata?14:7));
}
function _stepPeerUo(s,t,e){
  // 9. 转 UO (T) + 对敲/亮度衰减
  _stepUoState(s,e,!1,t);
  _stepPeerSpin(s,t,e);
}
function _stepPeerSpin(s,t,e){
  if(s.uoV>0){s.uoV*=Math.exp(-(t-s.uoT<.18?.9:3.6)*e);if(s.uoV<1.5)s.uoV=0}
  s.uoPh=(s.uoPh+s.uoV*e)%2e4;s.uo=s.uoV>1.8&&s.uoSt!==1;
  s.ug+=((s.uo?1:0)-s.ug)*Math.min(1,e*(s.uo?18:9));
}
function _stepPeerFan(s,t,e){
  // 10. 扇形挥棒 (M)
  if(s.fanV>0){s.fanV*=Math.exp(-(t-s.fanT<(s.fanHold||.34)?.35:6.2)*e);if(s.fanV<1.2)s.fanV=0}
  s.fanPh=(s.fanPh+s.fanV*e)%2e4;s.fan=s.fanV>1.25;
  s.fg+=((s.fan?1:0)-s.fg)*Math.min(1,e*(s.fan?22:14));
}
function _stepPeerPress(s,t,e){
  // 11. 下压手臂 (Z)
  if(s.init==="arch"||s.init==="flip"){s.prSt=0;s.prPh=0;s.prEnd=0;s.prV=0;s.prW=0;s.prAng=0}
  else if(s.prSt===1){s.prW=Math.min(1,s.prW+e*Math.min(10,Math.max(4.5,s.prV*.6)));s.prAng=Math.PI/6;if(s.prW>=1)s.prSt=2}
  else if(s.prSt===2){s.prW=1;s.prPh+=s.prV*e;if(s.prPh>=s.prEnd){s.prPh=0;s.prEnd=0;s.prAng=Math.PI/6;s.prSt=3}else s.prAng=(Math.PI/6)*(.5+.5*Math.cos(s.prPh))}
  else if(s.prSt===3){s.prAng=Math.PI/6;s.prW=Math.max(0,s.prW-e*5.2);if(s.prW<=0){s.prW=0;s.prV=0;s.prSt=0}}
  else{s.prW=0;s.prAng=0;s.prV=0}
}

function _updRoomUrl(code){
  if(!/^https?:$/.test(location.protocol))return;
  try{
    const url=new URL(location.href);
    if(code)url.searchParams.set("room",code);
    else url.searchParams.delete("room");
    history.replaceState(null,"",url.pathname+url.search+url.hash);
  }catch{}
}
function _makeInviteUrl(code){
  const url=new URL(location.href);
  url.searchParams.set("room",code);
  return url.toString();
}

const roomChat=window.createRoomChat({
  sender:et,inRoom:()=>T,connected:()=>roomConnection.ready,
  submit:message=>_sendAct("msg",message),tell:tt,queueViewportResize
});

const roomMedia = window.createRoomMedia({room:u, connected:Be, toast:tt, chat:roomChat});

function joinedRoom(response){
  const first=!T;
  if(first)u.joinedAt=Math.round(window.RoomClock.now());
  const maxPlayers=response?.max_players;
  u.maxPlayers=Number.isSafeInteger(maxPlayers)&&maxPlayers>0?maxPlayers:null;
  T=!0;u.want="";u.joinExisting=response?.persistent===true;
  window.mygoWotagei?.useServerCircle?.(response?.capabilities);
  roomChat.join(response.capabilities);
  roomMedia.join(response);
  _updRoomUrl(u.code);
  u.mySeq=null;_trackPresence();
  const ws=u.ws;
  if(response?.voice_ticket){
    window.RoomVoice?.join({
      topic:u.topic,pid:u.myPid,socket:ws,ticket:response.voice_ticket,onKick:Ke,
      send(event,payload){
        if(u.ws!==ws||!u.joined||ws.readyState!==WebSocket.OPEN)return null;
        const ref=String(++u.refN);
        try{ws.send(JSON.stringify({topic:u.topic,event,payload,ref}))}catch{return null}
        return ref;
      }
    });
    window.RoomVoice?.setPlayers(u.list);
  }
  pe();updRoomStat();
  window.__onRoomStateChange&&window.__onRoomStateChange(!0);
  if(first){tt(__T("ルームに参加しました: #")+u.code);const code=u.code;roomChat.system(()=>__T("ルームに参加しました: #")+code);if(innerWidth>=720)roomChat.open(!0)}
}

function _onWsMsg(m){
  if(roomChat.reply(m))return;
  if(window.RoomVoice?.handle(m))return;
  if(roomMedia.handle(m))return;
  if(m.event==="presence_state"&&m.payload&&typeof m.payload==="object"){
    u.pres.clear();
    for(const[pid,obj]of Object.entries(m.payload)){
      if(obj&&Array.isArray(obj.metas)&&obj.metas.length)u.pres.set(pid,obj.metas.slice());
    }
    _syncPeersFromPres();
    return;
  }
  if(m.event==="players_delta"&&m.payload){
    const {upserts,removes}=m.payload;
    for(const pid of removes||[])u.pres.delete(pid);
    for(const player of upserts||[]){
      if(typeof player?.pid==="string")u.pres.set(player.pid,[player]);
    }
    _syncPeersFromPres();
    return;
  }
  if(m.event==="presence_diff"&&m.payload){
    const joins=m.payload.joins||{},leaves=m.payload.leaves||{};
    for(const[pid,obj]of Object.entries(joins)){
      if(!obj||!Array.isArray(obj.metas))continue;
      const cur=u.pres.get(pid)||[];
      u.pres.set(pid,cur.concat(obj.metas));
    }
    for(const[pid,obj]of Object.entries(leaves)){
      if(!obj||!Array.isArray(obj.metas))continue;
      const refs=new Set(obj.metas.map(x=>x.phx_ref));
      const cur=(u.pres.get(pid)||[]).filter(x=>!refs.has(x.phx_ref));
      if(cur.length)u.pres.set(pid,cur);else u.pres.delete(pid);
    }
    _syncPeersFromPres();
    return;
  }
  if(m.event==="player_actions"&&Array.isArray(m.payload?.actions)){
    for(const act of m.payload.actions)_onRoomAction(act);
  }else if(m.event==="broadcast"&&m.payload?.event==="act"){
    _onRoomAction(m.payload.payload);
  }
}

function _onRoomAction(act){
  if(!act||!act.f||act.f===u.myPid)return;
  // Convert the shared epoch once. The pose and physics code uses monotonic seconds.
  const age=_peerActionAge(act),started=_()-age;
  if(act.k==="sf"){
    const rider=u.peers.get(act.f), now=started;
    if(rider){
      const prev=rider.surf;
      if(act.ph===0)rider.surf=null;
      else{
        const nx=+act.x||0,nz=+act.z||0,nro=+act.ro||0,nyw=+act.yw||0;
        rider.sv=null;
        if(prev&&prev.ph===act.ph){
          const d=now-prev.ts;
          if(d>.03){
            const cl=(v,m)=>Math.max(-m,Math.min(m,v));
            rider.sv={x:cl((nx-prev.x)/d,4),z:cl((nz-prev.z)/d,4),
                      ro:cl((nro-prev.ro)/d,14),yw:cl((nyw-prev.yw)/d,2)};
          }
        }
        rider.surf={x:nx,z:nz,y:+act.y||0,yw:nyw,ro:nro,ph:act.ph|0,m:!!act.m,ts:now};
        if(!prev)rider.surfSnap=!0;
      }
    }
    return;
  }
  if(act.k==="swp"){
    // Everybody exchanges the two at once; the other one then confirms their own seat.
    if(act.a===act.f&&swapSeats(act.a,act.b)&&act.b===u.myPid)_trackPresence();
    return;
  }
  const peer=u.peers.get(act.f);window.mygoWotagei?.peerAct?.(act.f,act.k,act);
  if(act.k==="msg"){const nm=(peer&&peer.name)||act.n||__T("ゲスト"),cl=act.c||(peer&&peer.tag&&peer.tag.style.borderColor)||"#77bbdd";roomChat.add(nm,cl,act.m,!1);roomChat.showPeer(peer,act.m);return}
  if(act.k==="vcd")return;
  if(peer)_applyPeerAct(peer,act,started,age);
}

const roomConnection=window.createRoomConnection({
  room:u,capabilities:localRelayCapabilities,inRoom:()=>T,
  isAdmin:()=>directory.requiresSameOrigin,
  onJoin:joinedRoom,onMessage:_onWsMsg,
  onDisconnect(leave){
    roomChat.disconnect(leave);
    roomMedia.disconnect(leave);
    window.RoomVoice?.leave({reconnecting:!leave});
    if(T&&!leave)window.mygoWotagei?.roomDisconnected();
  },
  onRetry(){tt(__T("接続が切れました。再接続中…"))},
  onEnd(reason){
    if(reason==="room_closed"){Ke(__T("このルームは閉じられました"));directory.refresh();return}
    if(reason==="room_kicked"||reason==="kicked"){Ke(window.RoomVoice?.kickMessage?.());return}
    if(reason==="admin_session_ended"){
      directory.endSession();
      Ke(__T("管理者セッションが終了しました"));
      return;
    }
    if(reason==="room_full")Ke(__T("ルームが満員です"));
    else Ke(__T(reason==="disconnected"?"ルームとの接続が切れました":"ルームサーバーに接続できませんでした"));
  }
});

function wn(code,joinExisting=false){
  if(!/^https?:$/.test(location.protocol)){
    tt(__T("ルームを使うにはサーバーからページを開いてください"));
    return;
  }
  const _directEp=roomConnection.directEndpoint();
  if(!_directEp&&window.__mygoBackend===false){
    fetch("/healthz",{cache:"no-store"}).then(res=>{
      if(res.ok){window.__mygoBackend=true;wn(code,joinExisting)}
      else tt(__T("マルチプレイ用サーバーに接続できません（静的ページではソロ練習のみ利用できます）"));
    }).catch(()=>{
      tt(__T("マルチプレイ用サーバーに接続できません（静的ページではソロ練習のみ利用できます）"));
    });
    return;
  }
  code=String(code||"").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,12);
  if(code.length<4){tt(__T("4〜12文字のルーム番号（英数字）を入力してください"));return}
  roomConnection.close();
  window.RoomNativeVideo?.prime(code);
  u.code=code;
  u.joinExisting=joinExisting;
  u.topic="realtime:live_room_"+code;
  u.maxPlayers=null;
  u.refN=0;
  u.pres.clear();
  if(!T){u.seatOrd=null;u.t0=_();u.peak=1}
  tt(__T("ルーム接続中…"));
  roomConnection.start(_directEp);
}

function Ke(msg){
  if(T)window.mygoWotagei?.leaveRoom();
  _clrTh();clearTimeout(u.presT);
  roomConnection.close(true);
  window.RoomNativeVideo?.cancel();
  T=!1;u.joined=!1;u.want="";u.code="";u.topic="";u.joinExisting=false;u.seatOrd=null;u.maxPlayers=null;window.__onRoomStateChange&&window.__onRoomStateChange(!1);
  u.peers.forEach(p=>{clearTimeout(p.bubT);_rmCamFlashSpr(p.flashSpr);Yn(p.rig);p.tag.remove()});roomChat.reset();
  u.peers.clear();u.pres.clear();u.list=[];u.order=[];u.ready=!1;oe.length=0;
  n.bamiZ=Ft;
  _updRoomUrl("");
  pe();hn();
  msg&&tt(msg);
}

function Oa(){const el=r("roomTip");if(el)el.hidden=!0}

function pe(){
  Oa();
  const rb=r("roomBtn"),cb=r("chatBtn"),cc=r("chatCnt");
  if(rb){
    rb.textContent=T?(__T("👥 ルーム ")+u.order.length+__T("人")):__T("👥 ルーム");
    rb.classList.toggle("playing",T);
  }
  if(cb)cb.hidden=!T;
  if(cc)cc.textContent=T?("("+u.order.length+")"):"";
  r("roomOut").hidden=T||!!u.want;
  r("roomJoin").hidden=T||!u.want;
  r("roomIn").hidden=!T;
  const invite=r("roomMsg");
  invite.hidden=T||!u.want;
  invite.textContent=invite.hidden?"":__T("招待ルーム #")+u.want;
  r("bamiDir").disabled=r("bamiN").disabled=T;
  r("bamiRoom").hidden=!T;
  if(!T)return;
  r("roomUrl").value=_makeInviteUrl(u.code);
  updRoomStat();
  // Only drawn again when it changed: a button replaced while it is pressed does nothing.
  const ul=r("roomList"),shown=JSON.stringify([window.__I18N?.lang,u.list]);
  if(ul.dataset.shown===shown)return;
  ul.dataset.shown=shown;ul.textContent="";
  u.list.forEach(([pid,name,col])=>{
    const li=document.createElement("li"),ic=document.createElement("i"),sp=document.createElement("span");
    ic.style.background=col;sp.className="nm";sp.textContent=name+(pid===u.myPid?__T("（自分）"):"");
    li.append(ic,sp);
    if(pid!==u.myPid){
      const btEl=document.createElement("button");
      btEl.type="button";btEl.dataset.pid=pid;btEl.textContent=__T("場所を交換");
      li.appendChild(btEl);
    }
    ul.appendChild(li);
  });
}

// Use the same circle seat for local and peer rigs before evaluating their motion.
function stepAvatarSeat(state, rig, pid, normalX, normalZ, dt){
  const seat=window.mygoWotagei?.circleSeat(pid);
  const wall=seat&&window.mygoWotagei?.playerDeathwall(pid,state.x,state.z,rig.circleFacing??seat.facing);
  rig.circlePose=wall?.pose??null;
  rig.circleSway=seat&&!wall?window.mygoWotagei?.circleSway(pid):null;
  if(wall){
    state.x=wall.x;
    state.z=wall.z;
    rig.hadCircleSeat=true;
    rig.enteringCircle=false;
    faceAvatarSeat(state,rig,wall.yaw,dt,true,true);
    return;
  }
  const returning=rig.hadCircleSeat&&!seat;
  if(seat&&!rig.hadCircleSeat)rig.enteringCircle=true;
  if(!seat)rig.enteringCircle=false;
  rig.hadCircleSeat=!!seat||returning;
  let facing=seat?.facing??0;
  if(seat||returning){
    const dx=(seat?.x??normalX)-state.x,dz=(seat?.z??normalZ)-state.z;
    const distance=Math.hypot(dx,dz);
    const step=Math.min(1,dt*3.6/Math.max(distance,.65));
    state.x+=dx*step;
    state.z+=dz*step;
    if(returning&&distance<.01)rig.hadCircleSeat=false;
    if(seat?.arriving&&distance<.23)window.mygoWotagei?.arriveCircle?.(pid);
    if(rig.enteringCircle&&distance<.28)rig.enteringCircle=false;
    const center=seat&&window.mygoWotagei?.circleCenter();
    if(rig.enteringCircle)facing=Math.atan2(dx,-dz);
    else if(center)facing=Math.atan2(center.x-state.x,state.z-center.z);
  }else{
    const blend=Math.min(1,dt*6);
    state.x+=(normalX-state.x)*blend;
    state.z+=(normalZ-state.z)*blend;
  }
  faceAvatarSeat(state,rig,facing,dt,!!seat);
}
function faceAvatarSeat(state,rig,targetFacing,dt,makeRoot=true,initial=false){
  if(makeRoot&&!rig.circleRoot){
    rig.circleRoot=new THREE.Group();
    P.add(rig.circleRoot);
    rig.circleRoot.add(...rig.meshes);
  }
  if(rig.circleRoot){
    if(initial)rig.circleFacing=targetFacing;
    const from=rig.circleFacing??0, delta=targetFacing-from;
    const next=from+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*10);
    rig.circleFacing=Math.atan2(Math.sin(next),Math.cos(next));
    const facing=rig.circleFacing, c=Math.cos(facing), s=Math.sin(facing);
    // The rig writes positions in stage coordinates. Rotate the group around its
    // current anchor, without changing the coordinates that animation writes each frame.
    rig.circleRoot.rotation.y=-facing;
    rig.circleRoot.position.set(state.x-state.x*c+state.z*s,0,state.z-state.x*s-state.z*c);
  }
}

const circleActionFields=[
  'ug','uoV','uoPh','uoDriftA','uoDriftC','uoDriftY','uoDriftZ','uoDriftR',
  'uoDriftOx','uoDriftOy','uoDriftOz','uoType','uoSt','uoCrkT','uoCrkW','uoBri','pkOn','pkBri','fg','fanPh','cl','clGap',
  'swVL','swVR','hiL','hiR','hiUL','hiUR','hiPL','hiPR','ul','ur','itemL','itemR','hbA'
];
const wallUpperFields=['aa','pl','pr','gl','gr','pump','prW','prAng','kc','wave'];
const noCircleActions=Ci();
window.__circleActors={
  createState:Ci,
  draw(npc,pid,now,dt,pose,idlePose,initial,ownerPid=pid,upperPose=null){
    const state=npc.state,rig=npc.rig;
    const leaderPeer=u.peers.get(pid);
    const leader=(pid===u.myPid?n:leaderPeer?.S)||noCircleActions;
    const leaderRig=ownerPid===u.myPid?ie:u.peers.get(ownerPid)?.rig;
    if(leaderRig){
      for(let i=0;i<2;i++){
        rig.pMats[i].color.copy(leaderRig.pMats[i].color);
        rig.pgMats[i].color.copy(leaderRig.pgMats[i].color);
      }
    }
    for(const field of circleActionFields)state[field]=leader[field]??noCircleActions[field];
    for(const field of wallUpperFields)state[field]=(pose?.wall?leader[field]:undefined)??noCircleActions[field];
    state.x=npc.x;state.z=npc.z;
    rig.circleSway=pid&&!pose?.wall?window.mygoWotagei?.circleSway(npc.key):null;
    const moving=!!rig.circleSway||!!state.pkOn||Math.max(state.ug,state.uoCrkW,state.fg,state.cl,state.swVL,state.swVR,state.hiL,state.hiR,state.ul,state.ur)>.05;
    rig.circleActor=true;
    rig.avatarKey=npc.key;
    rig.circlePose=pose??(moving?null:idlePose?.());
    rig.circleUpperPose=upperPose;
    faceAvatarSeat(state,rig,npc.facing,dt,true,initial);
    ea(now/1000,state,rig);
  },
  remove:Yn
};


function zi(t,e){
  if(!T)return;
  oe.length=0;n.surf||oe.push({x:n.x,z:n.z});
  u.peers.forEach(c=>{
    const s=c.S, su=c.surf;
    let mode=0;
    if(su){
      const age=t-su.ts;
      if(su.ph===3)mode=(age<1.667&&!su.m)?2:0;
      else if(su.ph===2)mode=age<.9?1:0;
      else mode=age<.6?1:0;
    }
    if(mode===1){
      // predicted pose: last packet plus its measured velocity, evaluated every frame
      const dt=Math.min(.2,t-su.ts), sv=c.sv;
      const px=su.x+(sv?sv.x*dt:0), pz=su.z+(sv?sv.z*dt:0);
      if(c.surfSnap){ c.surfSnap=!1; s.x=px; s.z=pz; }
      else{
        const k=1-Math.exp(-e*22);
        s.x+=(px-s.x)*k; s.z+=(pz-s.z)*k;
      }
      // no packets arrive while falling, so let the peer drop on its own
      s.y=su.ph===2?Math.max(0,s.y-3.4*e):su.y;
      s.surfOn=1;
      s.surfYaw=su.yw+(sv?sv.yw*dt:0);
      s.surfRoll=su.ro+(sv?sv.ro*dt:0);
      s.surfTop=su.y; s.landOn=0;
    }else if(mode===2){
      s.x=su.x; s.z=su.z; s.y=0;
      s.surfOn=0; s.landOn=1; s.landT=Math.min(1.633,t-su.ts); s.landZ=su.z;
    }else{
      if(s.surfOn||s.landOn)s.y=0;
      s.surfOn=0; s.landOn=0;
    }
    if(!s.surfOn&&!s.landOn)
      stepAvatarSeat(s,c.rig,c.pid,c.seatX,(c.seatZ||Ft)+(s.wBack?.32:0)+(s.wLift?.3:0),e);
    oe.push({x:s.x,z:s.z});
    _stepCamFlashSpr(c.flashSpr,t-(c.flashT??-9),s.x,(c.rig.headM.position.y||1.62)-.04,s.z-.34);
    if(c.hideAt>0&&t>=c.hideAt){c.hideAt=0;c.ej=!0}
    if(c.ej){c.surf=null;c.sv=null;s.surfOn=0;s.landOn=0;surfDetach(c.rig,'p'+c.pid,s.x,s.z);_setRigHide(c.rig,!0);return}
    _setRigHide(c.rig,!1);
    _stepPeer(s,t,e);
    const tgt=(U[s.oshiI]||U[0]).g.position;
    c.rig.aim.set(tgt.x,tgt.y+1.3,tgt.z);
    (c.rig.wotPid=c.pid,ea(t,s,c.rig));
    if(s.surfOn) surfApply(c.rig,'p'+c.pid,s.surfYaw,s.surfRoll,s.surfTop,false,su&&su.ph===2);
    else if(s.landOn) surfApply(c.rig,'p'+c.pid,0,0,0,true,false);
    else surfDetach(c.rig,'p'+c.pid,s.x,s.z);
  });
}

function Ni(active=G){
  if(!T)return;
  const W=$.clientWidth||innerWidth,H=$.clientHeight||innerHeight;
  u.peers.forEach(a=>{
    if(a.ej){a.tag.style.display="none";return}
    a.rig.headM.getWorldPosition(L);L.y+=.27;L.project(active);
    const vis=Math.abs(L.z)<1&&Math.abs(L.x)<1.15&&Math.abs(L.y)<1.15;
    a.tag.style.display=vis?"":"none";
    vis&&(a.tag.style.transform="translate3d("+((L.x*.5+.5)*W).toFixed(1)+"px,"+((-L.y*.5+.5)*H).toFixed(1)+"px,0) translate(-50%,-100%)");
  });
  const mb=r("myBub");
  if(mb){
    if(roomChat.myBubOn&&We.visible){
      L.copy(We.position);L.y+=.32;L.project(active);
      const v2=Math.abs(L.z)<1&&Math.abs(L.x)<1.15&&Math.abs(L.y)<1.15;
      mb.style.display=v2?"":"none";
      v2&&(mb.style.transform="translate3d("+((L.x*.5+.5)*W).toFixed(1)+"px,"+((-L.y*.5+.5)*H).toFixed(1)+"px,0)");
    }else if(mb.style.display!=="none"){mb.style.display="none"}
  }
}

const directory = window.createRoomDirectory({
  canJoin: () => !T && !u.ws,
  join: code => wn(code, true),
  toast: message => tt(message),
});

r("roomBtn").addEventListener("click",()=>{
  const open=r("roomPanel").classList.toggle("open");
  r("roomBtn").setAttribute("aria-expanded",open);
  if(open){
    if(!T&&!u.ws)directory.refreshSession();
    r("panel").classList.remove("open");r("setBtn").setAttribute("aria-expanded","false");
    r("bgmPanel")&&r("bgmPanel").classList.remove("open");r("bgmBtn")&&r("bgmBtn").setAttribute("aria-expanded","false");
    r("vidPanel")&&r("vidPanel").classList.remove("open");r("vidBtn")&&r("vidBtn").setAttribute("aria-expanded","false");
  }
});
function Pa(){try{localStorage.setItem(Ha,JSON.stringify(et))}catch{}T&&Ai()}
r("meName").addEventListener("input",t=>{et.name=t.target.value.slice(0,12);Pa()});
r("meColor").addEventListener("input",t=>{et.color=t.target.value;ie.shirt.color.set(et.color);Pa()});

r("roomMake").addEventListener("click",()=>{
  const chars="abcdefghjkmnpqrstuvwxyz23456789";
  let code="";for(let i=0;i<6;i++)code+=chars[Math.floor(Math.random()*chars.length)];
  wn(code);
});
r("roomJoinCodeBtn")&&r("roomJoinCodeBtn").addEventListener("click",()=>{
  const c=(r("roomCodeIn").value||"").trim();
  wn(c);
});
r("roomCodeIn")&&r("roomCodeIn").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();wn((r("roomCodeIn").value||"").trim())}});
r("roomCodeIn")?.addEventListener("change",ev=>window.RoomNativeVideo?.prepare(ev.target.value.trim().toLowerCase()));
r("roomEnter").addEventListener("click",()=>{u.want&&!u.ws&&wn(u.want,true)});
r("roomCancel").addEventListener("click",()=>Ke(""));
r("roomLeave").addEventListener("click",()=>Ke(__T("ルームを退出しました")));
r("roomCopy").addEventListener("click",async()=>{
  tt(await yn(r("roomUrl").value,r("roomUrl"))?__T("ルームのURLをコピーしました"):__T("コピーできませんでした。URLを長押ししてコピーしてね"));
});
r("roomList").addEventListener("click",ev=>{
  const btEl=ev.target.closest("button");
  if(!btEl||!Be())return;
  const targetPid=btEl.dataset.pid;
  if(!swapSeats(u.myPid,targetPid))return;
  _sendAct("swp",{a:u.myPid,b:targetPid});_trackPresence();
  tt(__T("場所を交換しました"));
});
window.addEventListener("beforeunload",()=>{if(T&&u.ws){try{u.ws.close()}catch{}}});
{
  let code="";
  try{code=new URLSearchParams(location.search).get("room")||""}catch{}
  if(!code){const pm=location.pathname.match(/^\/r\/([a-z0-9]{4,12})\/?$/i);if(pm)code=pm[1]}
  code=code.toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,12);
  if(code.length>=4){u.want=code;r("roomPanel").classList.add("open");r("roomBtn").setAttribute("aria-expanded","true")}
}
pe();const Da="masai.pad.v1";function Rt(t,e,a){const i=t<0;if(e===2&&a&&n.tate){Xt(t,!n[i?"gLk":"gRk"]);return}e===1?(A[i?"l":"r"]=a,a&&(A[i?"lastL":"lastR"]=1)):(A[i?"ul":"ur"]=a,a&&(A[i?"lastL":"lastR"]=2)),Dt(t)}const Ue=[["jump","JUMP（長押しで高く）",qe,se],["init","初動（溜めて離す）",sa,en],["handL","左手 上げ振り",()=>Rt(-1,1,!0),()=>Rt(-1,1,!1)],["handR","右手 上げ振り",()=>Rt(1,1,!0),()=>Rt(1,1,!1)],["pointR","右手 指差し（単独）",()=>ptR(!0),()=>ptR(!1)],["upL","左手 前後振り",()=>n.tate?Xt(-1,!n.gLk):trigSw(-1)],["upR","右手 前後振り",()=>n.tate?Xt(1,!n.gRk):trigSw(1)],["lock","ロック",()=>Ot(!n.lock)],["tate","縦揺れ",()=>{n.tate?st(!1):n.ground&&st(!0)}],["hb","ヘドバン",()=>setHb(!0),()=>setHb(!1)],["kata","肩組み",kataFn],["lift","リフト",un],["clap","クラップ",sn],["uo","UOグルグル",uoFn],["uoAct","UO操作（消灯/折り直し）",uoActFn],["fan","ワイパー",fanFn],["press","押し下げ",pressFn],["penL","左手 持ち物切替",rnL],["penR","右手 持ち物切替",rnR],["wave","指差し⇄手振り",an],["oshi","推し切替",ln],["back","柵持ち⇄柵離し",fn],["cam","視点切替",()=>Ne()],["look","視点リセット",Ea],["hud","表示（ボタンを隠す）",mn]],En={jump:"b0",init:"b2",handL:"b6",handR:"b7",pointR:null,upL:"b4",upR:"b5",lock:"b13",tate:"b15",hb:null,kata:null,lift:"b14",cam:"b11",clap:"a1+",uo:null,fan:null,penL:null,penR:"a0-",wave:"a0+",oshi:"b8",hud:"b9",back:null,look:null},xn=["十字↑","十字↓","十字←","十字→"],Oi={xb:["A","B","X","Y","LB","RB","LT","RT","Select","Start","Lスティック押し","Rスティック押し",...xn,"Xboxボタン"],ps:["×","○","□","△","L1","R1","L2","R2","Create","Options","L3","R3",...xn,"PSボタン"],ns:["B","A","Y","X","L","R","ZL","ZR","−","＋","Lスティック押し","Rスティック押し",...xn,"HOME"]},Pi=t=>/054c|sony|dualsense|dualshock|playstation/i.test(t)?"ps":/057e|nintendo|joy-con|switch|pro controller/i.test(t)?"ns":"xb";let B=Object.assign({},En),Kt=!0,de=0,Ge="xb",Mn="",F=null,Ye=[];const me={};{let t=null;try{t=JSON.parse(localStorage.getItem(Da))}catch{}t&&typeof t=="object"&&(t.map&&typeof t.map=="object"&&Object.keys(En).forEach(e=>{const a=t.map[e];(a===null||typeof a=="string"&&/^(b\d{1,2}|a\d[+-])$/.test(a))&&(B[e]=a)}),t.vib===!1&&(Kt=!1))}function ge(){try{localStorage.setItem(Da,JSON.stringify({map:B,vib:Kt}))}catch{}}function kn(){const t=[];if(navigator.getGamepads)for(const e of navigator.getGamepads())e&&e.connected&&t.push(e);return t}const Ba=t=>!!t&&(t.pressed||t.value>.5);function Ka(t,e){const a=e[0]==="b",i=parseInt(e.slice(1),10),o=e.endsWith("+");for(const c of t)if(a){if(Ba(c.buttons[i]))return!0}else{const s=c.axes[i];if(s!=null&&(o?s>.6:s<-.6))return!0}return!1}function Ua(t){const e=[];for(const a of t)a.buttons.forEach((i,o)=>{Ba(i)&&e.push("b"+o)}),a.axes.forEach((i,o)=>{o===2||o===3||(i>.6?e.push("a"+o+"+"):i<-.6&&e.push("a"+o+"-"))});return e}function Di(t){if(!t)return __T("未割り当て");if(t[0]==="b"){const i=parseInt(t.slice(1),10);return (Oi[Ge][i]?__T(Oi[Ge][i]):__T("ボタン")+i)}const e=parseInt(t.slice(1),10),a=t.endsWith("+");return e===0?__T("左スティック")+(a?"→":"←"):e===1?__T("左スティック")+(a?"↓":"↑"):__T("軸")+e+(a?"＋":"−")}function Ct(){const t=r("padList");t.textContent="",Ue.forEach(([e,a])=>{const i=document.createElement("li"),o=document.createElement("span");o.className="nm",o.textContent=__T(a);const c=document.createElement("button");c.type="button",c.dataset.id=e,c.className="bind"+(F===e?" cap":"")+(B[e]?"":" none"),c.textContent=F===e?__T("ボタンを押して…"):Di(B[e]);const s=document.createElement("button");s.type="button",s.dataset.clr=e,s.className="clr",s.textContent="×",s.disabled=!B[e],s.setAttribute("aria-label",window.__I18N.lang==="ja"?__T(a)+"の割り当てを外す":"取消绑定："+__T(a)),i.append(o,c,s),t.appendChild(i)}),r("padState").textContent=de?__T("接続中：")+Mn:__T("コントローラーをつないで、ボタンを何か押すと認識されます。"),r("padVib").checked=Kt}function Ga(){Ue.forEach(([t,,,e])=>{me[t]&&(me[t]=!1,e&&e())})}r("padList").addEventListener("click",t=>{const e=t.target.closest("button");e&&(e.dataset.clr?(B[e.dataset.clr]=null,F=null,ge()):(F=F===e.dataset.id?null:e.dataset.id,Ye=Ua(kn()),Ga()),Ct())}),r("padVib").addEventListener("change",t=>{Kt=t.target.checked,E("pad_vibration",Kt?"on":"off"),ge(),Kt&&Fe(.6,.6,150)}),r("padReset").addEventListener("click",()=>{E("pad_reset");const t=B;B=Object.assign({},En),F=null,ge(),Ct(),tt(__T("コントローラーの割り当てを初期設定に戻しました"),__T("元に戻す"),()=>{B=t,ge(),Ct()})}),addEventListener("keydown",t=>{t.code==="Escape"&&F&&(F=null,Ct())});function Fe(t,e,a){if(!(!Kt||!de))for(const i of kn())try{const o=i.vibrationActuator;if(o&&o.playEffect){const c=o.playEffect("dual-rumble",{duration:a,strongMagnitude:t,weakMagnitude:e});c&&c.catch&&c.catch(()=>{})}else i.hapticActuators&&i.hapticActuators[0]&&i.hapticActuators[0].pulse&&i.hapticActuators[0].pulse(Math.max(t,e),a)}catch{}}const Ya=t=>Math.abs(t)<.15?0:(t-Math.sign(t)*.15)/.85,W={yaw:0,pitch:0},vn=x(0,0,0),Bi=document.querySelector('#panel .tabp[data-tab="pad"]');function Ki(t){if(_photo.st>=2)return;const e=kn(),a=e.length?e[0].id.replace(/\s*\(.*\)\s*$/,"")||__T("コントローラー"):"",i=e.length?Pi(e[0].id):Ge;if((e.length!==de||a!==Mn||i!==Ge)&&(e.length?de||M("gamepad_"+i):Ga(),de=e.length,Mn=a,Ge=i,Ct()),!e.length)return;if(F&&!(r("panel").classList.contains("open")&&Bi.classList.contains("on"))&&(F=null,Ct()),F){const s=Ua(e),f=s.find(h=>!Ye.includes(h));if(Ye=Ye.filter(h=>s.includes(h)),f){E("pad_remap");const h=Object.keys(B).find(d=>d!==F&&B[d]===f);h&&(B[h]=B[F]),B[F]=f,F=null,ge(),Ct(),Ue.forEach(([d])=>{me[d]=!!B[d]&&Ka(e,B[d])})}return}_photo.st===0&&Ue.forEach(([s,,f,h])=>{const d=B[s],k=!!d&&Ka(e,d);k!==!!me[s]&&(me[s]=k,k?f():h&&h())});let o=0,c=0;e.forEach(s=>{const f=s.axes[2]||0,h=s.axes[3]||0;Math.abs(f)>Math.abs(o)&&(o=f),Math.abs(h)>Math.abs(c)&&(c=h)}),W.yaw=Math.max(-1.2,Math.min(1.2,W.yaw-Ya(o)*1.6*t)),W.pitch=Math.max(-.6,Math.min(.6,W.pitch-Ya(c)*1.2*t))}Ct();const _myCols=["#77dd77","#ffdd88","#77bbdd","#7777aa","#ff8899"];
let _ledT=-1,_rainLast=0;
function Ui(t,e,a){
  const _now=performance.now(),dtR=Math.min(.05,(_now-_rainLast)/1e3);_rainLast=_now;
  for(let i=0;i<_rainN;i++){
    let ry=_rainPos[i*3+1]-dtR*(2.2+(i%5)*.35);
    if(ry<.2){ry=6.4;_rainPos[i*3]=(Math.random()-.5)*14}
    _rainPos[i*3+1]=ry
  }
  _rainG.attributes.position.needsUpdate=!0;
  if(_now-_ledT<66)return;_ledT=_now;
  const mode=Math.floor(t/16)%4,g=Cn.createLinearGradient(0,0,0,Mt);
  g.addColorStop(0,"#050c1a");g.addColorStop(.55,"#0b1d36");g.addColorStop(1,"#081324");
  Cn.fillStyle=g;Cn.fillRect(0,0,ne,Mt);
  if(mode===0){
    for(let i=0;i<36;i++){
      const rx=(i*37+Math.floor(t*14)*(1+i%2))%ne,ry=(i*23+t*48*(.7+(i%3)*.25))%(Mt+18)-9;
      Cn.fillStyle=_myCols[i%5];Cn.globalAlpha=.35+.45*e;
      Cn.fillRect(rx,ry,1.6,9+(i%3)*4)
    }
    Cn.globalAlpha=.18+.22*e;Cn.strokeStyle="#77bbdd";Cn.lineWidth=1;
    Cn.beginPath();Cn.arc(ne/2,Mt/2,26+4*e,0,Math.PI*2);Cn.stroke();
    Cn.beginPath();Cn.moveTo(ne/2-38,Mt/2);Cn.lineTo(ne/2+38,Mt/2);Cn.moveTo(ne/2,Mt/2-32);Cn.lineTo(ne/2,Mt/2+32);Cn.stroke()
  }else if(mode===1){
    for(let i=0;i<6;i++){
      const ph=te(t*.35+i*.17),rad=4+ph*54;
      Cn.strokeStyle=_myCols[i%5];Cn.globalAlpha=(1-ph)*(.55+.35*e);Cn.lineWidth=1.8;
      Cn.beginPath();Cn.ellipse(32+i*38,20+(i%3)*22,rad,rad*.42,0,0,Math.PI*2);Cn.stroke()
    }
  }else if(mode===2){
    const bars=30,bw=ne/bars;
    for(let i=0;i<bars;i++){
      const lv=(.2+.8*Rn(i,Math.floor(t*4)))*(.4+.6*e)*Mt*.78;
      Cn.fillStyle=_myCols[i%5];Cn.globalAlpha=.68;
      Cn.fillRect(i*bw+1.5,Mt-lv,bw-3,lv)
    }
  }else{
    Cn.strokeStyle="#77bbdd";Cn.lineWidth=.8;
    let px=0,py=0;
    for(let i=0;i<18;i++){
      const sx=(i*43+Math.sin(t*.4+i)*12+ne)%ne,sy=10+(i*19+Math.cos(t*.5+i)*8+64)%64;
      if(i%3>0){Cn.globalAlpha=.18;Cn.beginPath();Cn.moveTo(px,py);Cn.lineTo(sx,sy);Cn.stroke()}
      Cn.fillStyle=i%4===0?"#ffdd88":"#cbeaff";Cn.globalAlpha=.45+.5*Math.abs(Math.sin(t*2+i));
      Cn.beginPath();Cn.arc(sx,sy,1.2+(i%2)*.9,0,Math.PI*2);Cn.fill();
      px=sx;py=sy
    }
  }
  Cn.save();
  Cn.textAlign="center";Cn.textBaseline="middle";
  Cn.font="900 24px 'Trebuchet MS','Arial Black',sans-serif";
  Cn.shadowColor="#77bbdd";Cn.shadowBlur=10+10*e;
  Cn.globalAlpha=.88+.12*e;Cn.fillStyle="#eef8ff";
  Cn.fillText("MyGO!!!!!",ne/2,Mt/2-2);
  Cn.shadowBlur=0;Cn.font="700 8px sans-serif";Cn.fillStyle="#77bbdd";Cn.globalAlpha=.75;
  Cn.fillText("IT'S MYGO!!!!! LIVE",ne/2,Mt/2+17);
  Cn.restore();Cn.globalAlpha=1;
  we.needsUpdate=!0
}function Gi(t,e){const a=zn[Math.floor(t/32)%zn.length],i=Je?.25:1,o=e*i;Ui(t,Je?.6:e,a),it.setHSL(a[0],1,.55),ft.setHSL(a[1],1,.55),Ee.color.copy(it),xe.color.copy(ft),Ee.intensity=.9+.8*o,xe.intensity=.9+.8*o,Me.color.copy(Math.floor(t/4)%2?it:ft),Me.intensity=.45+.6*o,Hn.color.copy(it).multiplyScalar(.5+.5*o),_n.forEach(s=>{const f=(Math.floor(t*2)+s.i)%4===0;s.m.color.copy(s.s<0?it:ft).multiplyScalar(f?1:.12)});const c=Je?.25:1;On.forEach(s=>{const f=s.k;s.g.rotation.x=(s.rear?-.95:.32)+Math.sin(t*Math.PI/4+f*.9)*.33*c,s.g.rotation.z=Math.sin(t*Math.PI/8+f*1.7)*.55*c+(s.rear?0:(f-1.5)*-.12);const h=(f+Math.floor(t/4))%2?it:ft;s.m.color.copy(h),s.lamp.material.color.copy(h),s.m.opacity=(s.rear?.07:.05)+.1*o})}function Yi(t,e){
  const a=Math.min(1,e*4),beat=1-te(t),kickP=Math.pow(beat,3);
  U.forEach(o=>{
    const rl=o.role,ph=t+o.i*.35;
    o.cx+=(o.bx-o.cx)*a;o.cz+=(o.bz-o.cz)*a;
    if(rl==="dr"){
      o.g.position.set(o.cx,at+.02,o.cz);
      o.g.rotation.y=Math.sin(t*Math.PI/4)*.08;
      o.bodyG.position.y=.16+kickP*.03;
      o.arms[0].rotation.set(-.95-.55*Math.sin(t*Math.PI*2),0,-.18);
      o.arms[1].rotation.set(-.95+.55*Math.sin(t*Math.PI*2),0,.18);
      const dk=1+kickP*.07;o.drObj.kick.scale.set(dk,1,dk);o.drObj.kickF.scale.setScalar(dk);
      o.drObj.cr.rotation.x=-.22-kickP*.18;o.drObj.rd.rotation.x=-.18+Math.sin(t*Math.PI*2)*.08
    }else if(rl==="vo"){
      o.g.position.set(o.cx+Math.sin(t*Math.PI/4)*.1,at+.04+Math.abs(Math.sin(Math.PI*t))*.045,o.cz);
      o.g.rotation.y=Math.sin(t*Math.PI/4)*.16;
      o.arms[0].rotation.set(-1.15+.08*Math.sin(t*Math.PI),0,.28);
      o.arms[1].rotation.set(-.85-.65*(.5+.5*Math.sin(t*Math.PI/2)),0,.35+.25*Math.sin(t*Math.PI/2))
    }else{
      const ener=rl==="gt1"?1.25:rl==="gt2"?1.1:.75;
      o.g.position.set(o.cx+Math.sin(t*Math.PI/2+o.i)*.14*ener,at+.04+Math.abs(Math.sin(Math.PI*t))*.055*ener,o.cz);
      o.g.rotation.y=Math.sin(t*Math.PI/4+o.i)*.24*ener;
      const strum=Math.sin(t*Math.PI*(rl==="ba"?2:4));
      o.arms[0].rotation.set(-.62+.22*strum,0,.22+.12*strum);
      o.arms[1].rotation.set(-.72+.08*Math.sin(ph*Math.PI/2),0,-.48+.1*Math.sin(ph*Math.PI/2))
    }
  });
  if(window.mayo?.enabled&&window.mayo?.active){
    for(const member of U){
      member.g.position.set(member.cx,at+.04,member.cz);
      member.g.rotation.set(0,0,0);
    }
  }
  const cur=U[n.oshiI]||U[0],i=cur.g.position;
  ae.set(i.x,i.y+(cur.role==="dr"?1.46:1.3),i.z+(cur.role==="dr"?-.14:0));
  ke.position.set(i.x,at+.07,i.z)
}const Fa={};function ht(t,e){Fa[t]!==e&&(Fa[t]=e,r(t).classList.toggle("off",!e))}function Fi(){const t=!n.wBack,e=n.init==="arch"||n.init==="flip";ht("bJ",!n.wLift&&n.init!=="flip"),ht("bL",!e),ht("bR",!e),ht("bUL",!e),ht("bUR",!e);const a=Wt();ht("cPoint",!e),ht("cPenL",!a),ht("cPenR",!a),ht("cUo",!a),ht("cUoAct",!a),ht("cPeacock",!a),ht("cFan",!a),ht("cPress",!a),ht("cBack",!n.init&&!a),ht("cHb",!e),ht("cKata",!n.init&&!n.wLift),ht("cLift",n.wLift||n.ground&&!n.init&&!a)}{let t=_(),e=0;document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="hidden")return;const a=(n.jumps||0)-e;a<=0||(v("play_summary",{jumps:a,seconds:Math.round(_()-t)}),e=n.jumps,t=_())})}const _photo={
  st:0,ejected:!1,reasonKind:"",k0At:-9e4,kMinAt:-9e4,t0:0,prevCam:0,prevAutoCam:!1,
  side:1,whistled:!1,timeoutCaught:!1,caughtDate:null,eventTitle:"",prevFocus:null,
  actx:null,flashSpr:null,phoneG:null,staff:null,lastUiSec:-1,lastWarn:!1
};
function _setRigHide(rig,hide){
  if(!rig)return;
  if(hide){
    rig._hid=!0;
    rig.meshes.forEach(m=>{m.visible=!1});
  }else if(rig._hid){
    rig._hid=!1;
    rig.torso.visible=rig.headM.visible=rig.hairM.visible=!0;
    rig.limbs.forEach(l=>{l.thigh.visible=l.shin.visible=l.foot.visible=l.upper.visible=l.fore.visible=!0});
  }
}
function _mkCamFlashSpr(){
  const m=new THREE.SpriteMaterial({map:_uoTex.glow,color:0xf2f8ff,transparent:!0,opacity:0,blending:THREE.AdditiveBlending,depthWrite:!1,fog:!1});
  const s=new THREE.Sprite(m);
  s.visible=!1;
  P.add(s);
  return s;
}
function _rmCamFlashSpr(s){
  if(!s)return;
  P.remove(s);
  s.material&&s.material.dispose();
}
const _photoReducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
function _stepCamFlashSpr(spr,dt,px,py,pz){
  if(!spr)return;
  if(!_photoReducedMotion.matches&&dt>=0&&dt<.44){
    const k=Math.pow(1-dt/.44,2),sc=.9+1.6*(1-k);
    spr.visible=!0;
    spr.position.set(px,py,pz);
    spr.scale.set(sc*1.35,sc,1);
    spr.material.opacity=Math.min(1,k*1.15);
  }else if(spr.visible){
    spr.visible=!1;
  }
}
function _escHtml(str){
  return String(str??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function _photoLangJa(){
  return document.documentElement.lang==="ja";
}
function _playPhotoSfx(kind){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return;
    if(!_photo.actx)_photo.actx=new Ctx();
    const ctx=_photo.actx;
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    const now=ctx.currentTime;
    if(kind==="shutter"){
      const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.09),ctx.sampleRate);
      const ch=buf.getChannelData(0);
      for(let i=0;i<ch.length;i++){
        const env=i<ctx.sampleRate*.018?Math.exp(-i/(ctx.sampleRate*.004)):(i>ctx.sampleRate*.038&&i<ctx.sampleRate*.065?Math.exp(-(i-ctx.sampleRate*.038)/(ctx.sampleRate*.005))*.85:0);
        ch[i]=(Math.random()*2-1)*env;
      }
      const src=ctx.createBufferSource(),flt=ctx.createBiquadFilter(),gn=ctx.createGain();
      flt.type="bandpass";flt.frequency.value=1850;flt.Q.value=.9;
      gn.gain.value=.32;
      src.buffer=buf;src.connect(flt);flt.connect(gn);gn.connect(ctx.destination);
      src.start(now);
    }else if(kind==="whistle"){
      [[0,.15],[.2,.28]].forEach(([ofs,dur])=>{
        const o1=ctx.createOscillator(),o2=ctx.createOscillator(),lfo=ctx.createOscillator(),lfoG=ctx.createGain(),gn=ctx.createGain();
        o1.type="sine";o2.type="triangle";
        o1.frequency.setValueAtTime(2820,now+ofs);
        o2.frequency.setValueAtTime(3090,now+ofs);
        lfo.frequency.value=44;lfoG.gain.value=120;
        lfo.connect(lfoG);lfoG.connect(o1.frequency);lfoG.connect(o2.frequency);
        gn.gain.setValueAtTime(.0001,now+ofs);
        gn.gain.linearRampToValueAtTime(.08,now+ofs+.015);
        gn.gain.setValueAtTime(.08,now+ofs+dur-.025);
        gn.gain.exponentialRampToValueAtTime(.0001,now+ofs+dur);
        o1.connect(gn);o2.connect(gn);gn.connect(ctx.destination);
        o1.start(now+ofs);o2.start(now+ofs);lfo.start(now+ofs);
        o1.stop(now+ofs+dur+.01);o2.stop(now+ofs+dur+.01);lfo.stop(now+ofs+dur+.01);
      });
    }
  }catch{}
}
function _ensurePhoneAndStaff(){
  if(!_photo.flashSpr)_photo.flashSpr=_mkCamFlashSpr();
  if(!_photo.phoneG){
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(.078,.152,.009),I(0x181d26));
    const scr=new THREE.Mesh(new THREE.PlaneGeometry(.068,.138),xt(0x9bd7ff,{fog:!1}));
    scr.position.z=.0051;
    const lens=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,.003,12),xt(0xdce8f8,{fog:!1}));
    lens.rotation.x=Math.PI/2;lens.position.set(.021,.054,-.0055);
    g.add(body,scr,lens);g.visible=!1;P.add(g);
    _photo.phoneG=g;
  }
  if(!_photo.staff){
    const rig=Gn({lite:!0});
    rig.shirt.color.setHex(0x131720);
    const cv=document.createElement("canvas");cv.width=256;cv.height=128;
    const cx=cv.getContext("2d");
    cx.fillStyle="#0a0d12";cx.fillRect(0,0,256,128);
    cx.fillStyle="#d92b3a";cx.fillRect(0,0,256,30);
    cx.strokeStyle="#eef4ff";cx.lineWidth=6;cx.strokeRect(3,3,250,122);
    cx.fillStyle="#ffffff";cx.textAlign="center";cx.textBaseline="middle";
    cx.font="900 54px 'Arial Black',sans-serif";cx.fillText("STAFF",128,78);
    const tx=new THREE.CanvasTexture(cv);
    const badge=new THREE.Mesh(new THREE.PlaneGeometry(.155,.078),xt(0xffffff,{map:tx,fog:!1,side:THREE.DoubleSide}));
    badge.visible=!1;P.add(badge);
    rig.meshes.push(badge);
    _setRigHide(rig,!0);
    _photo.staff={rig,badge,H:x(0,0,0),C:x(0,0,0),kn:x(0,0,-1),el:x(0,0,1)};
  }
}
function _updPhotoHudLang(){
  const ja=_photoLangJa();
  const cBtn=r("phCancelBtn"),hint=r("phKeyHint"),pat=r("phPatrolLbl"),warn=r("staffWarn"),ret=r("ejectReturnBtn");
  if(cBtn)cBtn.textContent=ja?"しまう (Esc)":"收起 (Esc)";
  if(hint)hint.textContent=ja?"0 / - で撮影":"按 0 / - 拍照";
  if(pat&&_photo.st===1){
    pat.textContent=_photo.lastWarn?(ja?"⚠️ スタッフがこちらに気づいた！":"⚠️ 工作人员已注意到这边！"):(ja?"👀 スタッフ巡回中…":"👀 工作人员巡逻中…");
  }
  if(warn){
    warn.textContent=_photo.reasonKind==="peacock"
      ?(ja?"🚨 係員：「お客様！高輝度改造ペンライト（クジャク）の使用は禁止です！ただちにご退場願います！」":"🚨 工作人员：「这位观众！演出期间严禁使用强光改造应援棒（孔雀）！请立即配合离场！」")
      :(ja?"🚨 係員：「お客様！公演中の撮影は禁止です！ただちにご退場願います！」":"🚨 工作人员：「这位观众！演出期间严禁拍照！请立即配合离场！」");
  }
  if(ret){
    ret.textContent=ja?(T?"ここをクリックしてルームに戻る":"ここをクリックして会場に戻る"):(T?"点此返回房间":"点此返回会场");
  }
  const sav=r("ejectSaveBtn");
  if(sav)sav.textContent=ja?"💾 通知書を画像保存":"💾 保存通知书图片";
  if(_photo.st===3)_renderEjectDoc();
}
function _stopActiveMovesForPhoto(){
  releaseAllActions();
  Ot(!1);st(!1);se();
  A.l=A.r=A.ul=A.ur=!1;
  St(-1,0);St(1,0);ptR(!1);setHb(!1);en();
  n.init=null;n.arch=0;n.pre=null;n.nx=null;
  surfCancel();
  if(n.pkOn){n.pkOn=!1;n.pkDur=0;_updPenUI();window.__emitEquip&&window.__emitEquip()}
  window.mygoWotagei?.stopTechnique?.();
  ["panel","bgmPanel","vidPanel","roomPanel"].forEach(id=>{const el=r(id);el&&el.classList.remove("open")});
  const pop=r("penColPop");pop&&pop.classList.remove("open");
}
function _photoOpen(){
  if(_photo.st!==0)return;
  const hero=r("hero"),tut=r("tut");
  if((hero&&hero.classList.contains("show"))||(tut&&tut.classList.contains("show")))return;
  _ensurePhoneAndStaff();
  _stopActiveMovesForPhoto();
  _photo.reasonKind="photo";
  _photo.prevCam=He;
  _photo.prevAutoCam=ua;
  _photo.prevFocus=document.activeElement;
  ua=!1;
  if(He!==1){re=!0;gi(1,!0)}
  _photo.st=1;
  _photo.t0=_();
  _photo.lastUiSec=-1;
  _photo.lastWarn=!1;
  const hud=r("photoHud"),pat=r("phPatrolLbl"),tm=r("phTimer"),chip=r("cPhoto");
  if(pat)pat.classList.remove("warn");
  if(tm)tm.textContent="00:00 · 1.0x";
  _updPhotoHudLang();
  if(hud)hud.hidden=!1;
  if(chip)chip.classList.add("on");
  document.body.classList.add("photo-mode");
  r("phShutBtn")?.focus({preventScroll:true});
}
function _photoCancel(){
  if(_photo.st!==1)return;
  _photo.st=0;
  document.body.classList.remove("photo-mode");
  if(_photo.phoneG)_photo.phoneG.visible=!1;
  const hud=r("photoHud"),chip=r("cPhoto");
  if(hud)hud.hidden=!0;
  if(chip)chip.classList.remove("on");
  ua=_photo.prevAutoCam;
  if(He!==_photo.prevCam){re=!0;gi(_photo.prevCam,!0)}
  _photo.prevFocus?.focus({preventScroll:true});
}
function _photoSnap(fromTimeout){
  if(_photo.st!==1)return;
  _ensurePhoneAndStaff();
  _photo.st=2;
  _photo.t0=_();
  _photo.whistled=!1;
  _photo.timeoutCaught=!!fromTimeout;
  _photo.caughtDate=new Date();
  _photo.side=n.x>.25?-1:1;
  _photo.eventTitle=window.__getEventTitle?window.__getEventTitle():"MyGO!!!!! Special LIVE";
  if(window.__resolveEventTitle){
    const snapDate=_photo.caughtDate;
    window.__resolveEventTitle().then(title=>{
      if(_photo.caughtDate===snapDate&&title){
        _photo.eventTitle=title;
        if(_photo.st===3)_renderEjectDoc();
      }
    }).catch(()=>{});
  }
  const hud=r("photoHud"),chip=r("cPhoto"),fl=r("photoFlash");
  if(hud)hud.hidden=!0;
  if(chip)chip.classList.remove("on");
  if(fl&&!_photoReducedMotion.matches)fl.style.opacity="0.85";
  _playPhotoSfx("shutter");
  Fe(.45,.55,90);
  _sendAct("ph",{v:1});
}
function _peacockEject(){
  if(_photo.st!==0||_photo.ejected)return;
  _ensurePhoneAndStaff();
  _stopActiveMovesForPhoto();
  _photo.reasonKind="peacock";
  _photo.prevCam=He;
  _photo.prevAutoCam=ua;
  _photo.prevFocus=document.activeElement;
  ua=!1;
  if(He!==1){re=!0;gi(1,!0)}
  _photo.st=2;
  _photo.t0=_();
  _photo.whistled=!1;
  _photo.timeoutCaught=!1;
  _photo.caughtDate=new Date();
  _photo.side=n.x>.25?-1:1;
  _photo.eventTitle=window.__getEventTitle?window.__getEventTitle():"MyGO!!!!! Special LIVE";
  if(window.__resolveEventTitle){
    const snapDate=_photo.caughtDate;
    window.__resolveEventTitle().then(title=>{
      if(_photo.caughtDate===snapDate&&title){
        _photo.eventTitle=title;
        if(_photo.st===3)_renderEjectDoc();
      }
    }).catch(()=>{});
  }
  if(_photo.phoneG)_photo.phoneG.visible=!1;
  const hud=r("photoHud"),chip=r("cPhoto"),fl=r("photoFlash");
  if(hud)hud.hidden=!0;
  if(chip)chip.classList.remove("on");
  if(fl)fl.style.opacity="0";
  _sendAct("ph",{v:1});
}
function _getEjectDocData(){
  const ja=_photoLangJa();
  const d=_photo.caughtDate||new Date();
  const Y=d.getFullYear(),M=d.getMonth()+1,D=d.getDate();
  const hh=String(d.getHours()).padStart(2,"0"),mm=String(d.getMinutes()).padStart(2,"0");
  const rawName=(et.name||"").trim()||(ja?"ご来場のお客様":"迷子观众");
  const venue="LIVE HOUSE RiNG"+(T&&u.code?("（Room #"+u.code+"）"):"");
  const evName=_photo.eventTitle||"MyGO!!!!! Special LIVE";
  const reason=_photo.reasonKind==="peacock"
    ?(ja?"公演中における高輝度改造ペンライト（クジャク）の連続使用および周囲への著しい光害行為":"演出进行中持续使用高亮度改造应援器材（孔雀）造成严重光害并干扰周围观众及演出秩序")
    :(ja
      ?(_photo.timeoutCaught?"公演中の無許可撮影企図およびフラッシュ誤発光":"公演中における無許可撮影およびフラッシュの使用")
      :(_photo.timeoutCaught?"演出进行中未经许可举起摄影设备企图拍摄并触发闪光灯":"演出进行中未经许可使用摄影设备拍照及开启闪光灯"));
  return{ja,d,Y,M,D,hh,mm,rawName,venue,evName,reason};
}
function _renderEjectDoc(){
  const paper=r("ejectPaper"),ret=r("ejectReturnBtn"),sav=r("ejectSaveBtn");
  if(!paper)return;
  const info=_getEjectDocData();
  const {ja,Y,M,D,hh,mm,reason}=info;
  const dispName=_escHtml(info.rawName);
  const venue=_escHtml(info.venue);
  const evName=_escHtml(info.evName);
  if(ret)ret.textContent=ja?(T?"ここをクリックしてルームに戻る":"ここをクリックして会場に戻る"):(T?"点此返回房间":"点此返回会场");
  if(sav)sav.textContent=ja?"💾 通知書を画像保存":"💾 保存通知书图片";
  if(ja){
    paper.innerHTML=
      '<div class="ejTop">'+
        '<div class="ejTo"><span class="ejFill">'+dispName+'</span> 様</div>'+
        '<div class="ejRight"><div>'+Y+'年 '+M+'月 '+D+'日</div><div>LIVE HOUSE RiNG 運営事務局</div></div>'+
      '</div>'+
      '<h2 class="ejTitle" id="ejectDocTitle">通知書</h2>'+
      '<p class="ejLead">貴殿は、当会場が主催または運営するイベントにおいて、下記の行為を行いました。</p>'+
      '<div class="ejSec">【行為内容】</div>'+
      '<div class="ejField">日時：<span class="ejLine">'+Y+'年 '+M+'月 '+D+'日 '+hh+'時 '+mm+'分 頃</span></div>'+
      '<div class="ejField">場所：<span class="ejLine">'+venue+'</span></div>'+
      '<div class="ejField">公演名：<span class="ejLine">'+evName+'</span></div>'+
      '<div class="ejField">内容：</div>'+
      '<ul class="ejChecks">'+
        '<li><span class="ejBox"></span>イベント係員、観客その他の関係者に対する暴力または傷害行為<div class="ejSub">（被害者：＿＿＿＿＿＿＿＿　行為内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</div></li>'+
        '<li><span class="ejBox"></span>当会場の業務を妨害する行為<div class="ejSub">（行為内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</div></li>'+
        '<li><span class="ejBox">✓</span>当会場が定める禁止事項に違反する行為<div class="ejSub">（ <span class="ejBlank">'+reason+'</span> ）</div></li>'+
        '<li><span class="ejBox"></span>その他の行為：（＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</li>'+
      '</ul>'+
      '<p class="ejBody">上記により、当事務局は貴殿に対し、今後 LIVE HOUSE RiNG ならびに関連運営主体が主催または運営する一切のイベント（ライブ公演、お渡し会、朗読会、舞台公演など形態・名称を問わない全ての催事）への入場および参加を禁止することを通知いたします。</p>'+
      '<div class="ejEnd ja">以上</div>'+
      '<hr class="ejHr">'+
      '<h3 class="ejConfirmTitle">確認書</h3>'+
      '<div class="ejField">LIVE HOUSE RiNG 運営事務局 御中</div>'+
      '<p class="ejLead" style="margin-top:10px">私は、上記通知書の内容を確認し、理解いたしました。</p>'+
      '<div class="ejSign">'+
        '<div>'+Y+'年 '+M+'月 '+D+'日</div>'+
        '<div>席番：<span class="ejLine">LIVE HOUSE RiNG 最前エリア</span></div>'+
        '<div>氏名：<span class="ejLine">'+dispName+'</span></div>'+
      '</div>';
  }else{
    paper.innerHTML=
      '<div class="ejTop">'+
        '<div class="ejTo"><span class="ejFill">'+dispName+'</span> 先生/女士</div>'+
        '<div class="ejRight"><div>'+Y+'年 '+M+'月 '+D+'日</div><div>LIVE HOUSE RiNG 运营事务局</div></div>'+
      '</div>'+
      '<h2 class="ejTitle" id="ejectDocTitle">通知书</h2>'+
      '<p class="ejLead">您在本会场主办或运营的活动中实施了下列行为：</p>'+
      '<div class="ejSec">【行为内容】</div>'+
      '<div class="ejField">时间：<span class="ejLine">'+Y+'年 '+M+'月 '+D+'日 '+hh+'时 '+mm+'分左右</span></div>'+
      '<div class="ejField">地点：<span class="ejLine">'+venue+'</span></div>'+
      '<div class="ejField">活动名称：<span class="ejLine">'+evName+'</span></div>'+
      '<div class="ejField">内容：</div>'+
      '<ul class="ejChecks">'+
        '<li><span class="ejBox"></span>对活动工作人员、观众或其他人员实施暴力或伤害行为<div class="ejSub">（受害者：＿＿＿＿＿＿＿＿　行为内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</div></li>'+
        '<li><span class="ejBox"></span>妨碍本会场业务之行为<div class="ejSub">（行为内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</div></li>'+
        '<li><span class="ejBox">✓</span>违反本会场规定的禁止事项的行为<div class="ejSub">（ <span class="ejBlank">'+reason+'</span> ）</div></li>'+
        '<li><span class="ejBox"></span>其他行为：（＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）</li>'+
      '</ul>'+
      '<p class="ejBody">据此，本事务局特此通知，今后禁止您进入及参加由 LIVE HOUSE RiNG 及相关演出运营方所主办或运营的一切活动（包括但不限于现场公演、签名会、朗读会、舞台演出等各种形式及名称的活动）。</p>'+
      '<div class="ejEnd">此致</div>'+
      '<hr class="ejHr">'+
      '<h3 class="ejConfirmTitle">确认书</h3>'+
      '<div class="ejField">致：LIVE HOUSE RiNG 运营事务局</div>'+
      '<p class="ejLead" style="margin-top:10px">本人已确认并理解上述通知书的内容。</p>'+
      '<div class="ejSign">'+
        '<div>'+Y+'年 '+M+'月 '+D+'日</div>'+
        '<div>席位：<span class="ejLine">LIVE HOUSE RiNG 最前管理区域</span></div>'+
        '<div>姓名：<span class="ejLine">'+dispName+'</span></div>'+
      '</div>';
  }
}
function _photoEnterEjected(){
  _photo.st=3;
  _photo.ejected=!0;
  if(_photo.phoneG)_photo.phoneG.visible=!1;
  if(_photo.flashSpr)_photo.flashSpr.visible=!1;
  if(_photo.staff)_setRigHide(_photo.staff.rig,!0);
  _setRigHide(ie,!0);
  const fl=r("photoFlash"),cur=r("ejectCurtain"),warn=r("staffWarn"),ov=r("ejectOverlay");
  if(fl)fl.style.opacity="0";
  if(cur)cur.style.opacity="0";
  if(warn)warn.hidden=!0;
  window.__setEjectMuteBgm&&window.__setEjectMuteBgm(!0);
  window.__setEjectMuteVideo&&window.__setEjectMuteVideo(!0);
  window.RoomVoice&&window.RoomVoice.setSuspended&&window.RoomVoice.setSuspended(!0);
  _trackPresence();
  _renderEjectDoc();
  if(ov){
    ov.hidden=!1;
    ov.scrollTop=0;
    r("ejectReturnBtn")?.focus({preventScroll:true});
  }
}
function _photoReturn(){
  if(_photo.st!==3)return;
  _photo.st=0;
  _photo.ejected=!1;
  _photo.reasonKind="";
  document.body.classList.remove("photo-mode");
  const ov=r("ejectOverlay"),cur=r("ejectCurtain"),fl=r("photoFlash"),warn=r("staffWarn");
  if(ov)ov.hidden=!0;
  if(cur)cur.style.opacity="0";
  if(fl)fl.style.opacity="0";
  if(warn)warn.hidden=!0;
  _setRigHide(ie,!1);
  ua=_photo.prevAutoCam;
  re=!0;
  gi(_photo.prevCam,!0);
  window.__setEjectMuteBgm&&window.__setEjectMuteBgm(!1);
  window.__setEjectMuteVideo&&window.__setEjectMuteVideo(!1);
  window.RoomVoice&&window.RoomVoice.setSuspended&&window.RoomVoice.setSuspended(!1);
  _sendAct("ph",{v:0});
  _trackPresence();
  _photo.prevFocus?.focus({preventScroll:true});
}
function _photoBtnClick(){
  if(_photo.st===0)_photoOpen();
  else if(_photo.st===1)_photoSnap(!1);
}
function _photoOnKey(ev){
  if(_photo.st===2){
    ev.preventDefault();
    return!0;
  }
  if(_photo.st===1||_photo.st===3){
    const notice=_photo.st===3;
    const buttons=(notice?["ejectSaveBtn","ejectReturnBtn"]:["phShutBtn","phCancelBtn"]).map(r);
    if(ev.code==="Escape"){
      ev.preventDefault();
      if(notice)_photoReturn();else _photoCancel();
      return!0;
    }
    if(ev.code==="Tab"){
      const position=buttons.indexOf(document.activeElement);
      const next=position===-1?(ev.shiftKey?buttons.length-1:0):
        (position+(ev.shiftKey?-1:1)+buttons.length)%buttons.length;
      ev.preventDefault();
      buttons[next]?.focus({preventScroll:true});
      return!0;
    }
    if((ev.code==="Enter"||ev.code==="Space")&&buttons.includes(document.activeElement))return!0;
    if(!notice&&!ev.repeat&&(ev.code==="Digit0"||ev.code==="Minus"||actionKeys('photo').includes(ev.code))){
      ev.preventDefault();
      _photoSnap(!1);
      return!0;
    }
    if(!notice&&!/^F\d+$/.test(ev.code))ev.preventDefault();
    return!0;
  }
  if(!ev.repeat&&(ev.code==="Digit0"||ev.code==="Minus")){
    const now=performance.now();
    if(ev.code==="Digit0"){
      _photo.k0At=now;
      if(now-_photo.kMinAt<=850){_photo.k0At=_photo.kMinAt=-9e4;ev.preventDefault();_photoOpen();return!0}
    }else{
      _photo.kMinAt=now;
      if(now-_photo.k0At<=850){_photo.k0At=_photo.kMinAt=-9e4;ev.preventDefault();_photoOpen();return!0}
    }
  }
  return!1;
}
function _stepStaffRig(el){
  const st=_photo.staff;
  if(!st)return;
  const rig=st.rig;
  _setRigHide(rig,!1);
  st.badge.visible=!0;
  const pRun=1-Math.pow(1-Math.min(1,el/.42),3);
  const sx=n.x+_photo.side*1.38+(1-pRun)*_photo.side*.15,tx=n.x+_photo.side*.04;
  const sz=n.z-1.92,tz=n.z-.54;
  const px=sx+(tx-sx)*pRun,pz=sz+(tz-sz)*pRun;
  const stride=el<.42?Math.sin(el*32):0;
  const bob=el<.42?Math.abs(Math.cos(el*32))*.055:0;
  st.H.set(px,1.08+bob,pz);
  st.C.set(px,1.64+bob,pz+.05);
  vt(rig.torso,st.H,st.C);
  N.subVectors(st.C,st.H).normalize();
  rig.headM.position.copy(st.C).addScaledVector(N,.23);
  rig.hairM.position.copy(st.C).addScaledVector(N,.245);
  rig.hairM.quaternion.setFromUnitVectors(zt,N);
  st.badge.position.set(px,1.46+bob,pz+.2);
  st.badge.rotation.set(-.08,0,0);
  st.kn.set(0,0,1);
  const pBlk=nt(.22,.48,el);
  const wave=Math.sin(el*24)*.07*pBlk;
  rig.limbs.forEach(l=>{
    const w=l.s;
    l.H.set(px+w*.1,st.H.y,st.H.z);
    const fz=pz+(el<.42?stride*w*.24:0);
    const fy=.05+(el<.42?Math.max(0,stride*w)*.12:0);
    l.F.set(px+w*.12,fy,fz);
    Kn(l.H,l.F,.54,.54,st.kn,l.K,l.T);
    vt(l.thigh,l.H,l.K);vt(l.shin,l.K,l.T);
    l.foot.position.set(l.T.x,l.T.y-.015,l.T.z+.06);
    l.foot.rotation.set(0,Math.PI,0);
    l.S.set(px+w*.2,st.C.y-.05,st.C.z);
    l.idle.set(px+w*.26,1.18+bob,pz+.18-stride*w*.18);
    const camDist=.26;
    l.pt.set(
      ut.x+w*(.085-.03*pBlk)+wave*(w>0?1:-1),
      ut.y-.02+Math.abs(wave)*.35,
      ut.z-camDist
    );
    l.idle.lerp(l.pt,pBlk);
    st.el.set(w*.55,-.9,-.35);
    Kn(l.S,l.idle,.35,.34,st.el,l.E,l.W);
    vt(l.upper,l.S,l.E);vt(l.fore,l.E,l.W);
    l.hand.visible=!0;l.gripG.visible=!1;l.finger.visible=!1;
    l.hand.position.copy(l.W);
  });
}
function _stepPhotoScene(t,e){
  if(_photo.st===0)return;
  if(_photo.st===1){
    if(He!==1){re=!0;gi(1,!0)}
    const el=t-_photo.t0;
    if(el>=3.8){_photoSnap(!0);return}
    const sec=Math.floor(el);
    if(sec!==_photo.lastUiSec){
      _photo.lastUiSec=sec;
      const tm=r("phTimer");
      if(tm)tm.textContent="00:0"+Math.min(9,sec)+" · 1.0x";
    }
    const warn=el>=2.15;
    if(warn!==_photo.lastWarn){
      _photo.lastWarn=warn;
      const pat=r("phPatrolLbl");
      if(pat){
        pat.classList.toggle("warn",warn);
        pat.textContent=warn?(_photoLangJa()?"⚠️ スタッフがこちらに気づいた！":"⚠️ 工作人员已注意到这边！"):(_photoLangJa()?"👀 スタッフ巡回中…":"👀 工作人员巡逻中…");
      }
    }
    const swX=Math.sin(t*2.4)*.014+Math.sin(t*6.1)*.003*(warn?2.4:1);
    const swY=Math.cos(t*1.9)*.012+Math.cos(t*5.3)*.003*(warn?2.4:1);
    if(!_photoReducedMotion.matches){vn.x+=swX*3;vn.y+=swY*3;}
    if(_photo.phoneG){
      _photo.phoneG.visible=!0;
      ot.subVectors(vn,ut).normalize();
      _photo.phoneG.position.copy(ut).addScaledVector(ot,.32);
      _photo.phoneG.position.y-=.21;
      _photo.phoneG.lookAt(ut);
    }
    return;
  }
  if(_photo.st===2){
    if(He!==1){re=!0;gi(1,!0)}
    const el=t-_photo.t0;
    const isPk=_photo.reasonKind==="peacock";
    const fl=r("photoFlash"),cur=r("ejectCurtain"),warn=r("staffWarn");
    if(fl){
      const fo=!isPk&&!_photoReducedMotion.matches&&el<.44?Math.pow(1-el/.44,2.1)*.85:0;
      fl.style.opacity=fo>.004?fo.toFixed(3):"0";
    }
    if(isPk){
      if(_photo.flashSpr)_photo.flashSpr.visible=!1;
      if(_photo.phoneG)_photo.phoneG.visible=!1;
    }else{
      _stepCamFlashSpr(_photo.flashSpr,el,ut.x,ut.y-.04,ut.z-.38);
      if(_photo.phoneG){
        if(el<.45){
          _photo.phoneG.visible=!0;
          const drop=nt(.18,.45,el);
          ot.subVectors(vn,ut).normalize();
          _photo.phoneG.position.copy(ut).addScaledVector(ot,.32-.06*drop);
          _photo.phoneG.position.y-=.21+.26*drop;
          _photo.phoneG.lookAt(ut);
        }else _photo.phoneG.visible=!1;
      }
    }
    if(!_photo.whistled&&el>=(isPk?.12:.26)){
      _photo.whistled=!0;
      _playPhotoSfx("whistle");
      Fe(.85,.7,260);
      _updPhotoHudLang();
      if(warn)warn.hidden=!1;
    }
    const push=nt(.34,1.38,el);
    const jolt=!_photoReducedMotion.matches&&el>.3?Math.sin(el*36)*.032*(1-Math.min(1,(el-.3)/1.1)):0;
    ut.z+=.48*push;
    ut.x+=jolt;
    ut.y-=.06*push;
    G.position.copy(ut);
    vn.x=ut.x+_photo.side*.03*(1-push)+jolt*1.5;
    vn.y=ut.y-.04-.12*push;
    vn.z=ut.z-1.2;
    _stepStaffRig(el);
    if(cur){
      const co=nt(1.06,1.42,el);
      cur.style.opacity=co>.004?co.toFixed(3):"0";
    }
    if(el>=1.45)_photoEnterEjected();
  }
}
function _downloadEjectPng(){
  const info=_getEjectDocData();
  const {ja,Y,M,D,hh,mm,rawName,venue,evName,reason}=info;
  const W=1240,H=1754,MX=116,RW=W-MX*2;
  const cv=document.createElement("canvas");
  cv.width=W;cv.height=H;
  const c=cv.getContext("2d");
  const serif='"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun","Yu Mincho","Hiragino Mincho ProN","MS PMincho",serif';

  c.fillStyle="#faf8f3";
  c.fillRect(0,0,W,H);
  const gH=c.createLinearGradient(0,H*.494,0,H*.506);
  gH.addColorStop(0,"rgba(0,0,0,0)");
  gH.addColorStop(.42,"rgba(0,0,0,.048)");
  gH.addColorStop(.55,"rgba(255,255,255,.6)");
  gH.addColorStop(1,"rgba(0,0,0,0)");
  c.fillStyle=gH;c.fillRect(0,H*.494,W,H*.012);
  const gV=c.createLinearGradient(W*.496,0,W*.504,0);
  gV.addColorStop(0,"rgba(0,0,0,0)");
  gV.addColorStop(.5,"rgba(0,0,0,.03)");
  gV.addColorStop(1,"rgba(0,0,0,0)");
  c.fillStyle=gV;c.fillRect(W*.496,0,W*.008,H);
  c.strokeStyle="rgba(0,0,0,.1)";c.lineWidth=2;c.strokeRect(1,1,W-2,H-2);

  const wrapLines=(text,maxW,firstIndent)=>{
    const lines=[];
    let cur="",limit=maxW-(firstIndent||0);
    for(const ch of String(text)){
      const next=cur+ch;
      if(cur&&c.measureText(next).width>limit){
        lines.push(cur);cur=ch;limit=maxW;
      }else cur=next;
    }
    if(cur)lines.push(cur);
    return lines;
  };
  const drawWrap=(text,x,y,maxW,lh,indent)=>{
    const lines=wrapLines(text,maxW,indent);
    lines.forEach((ln,i)=>{c.fillText(ln,x+(i===0?(indent||0):0),y+i*lh)});
    return y+lines.length*lh;
  };
  const drawUnderline=(x1,x2,y)=>{
    c.beginPath();c.moveTo(x1,y+6);c.lineTo(x2,y+6);c.strokeStyle="#262626";c.lineWidth=1.8;c.stroke();
  };

  c.fillStyle="#181818";c.textBaseline="alphabetic";
  // Top row: addressee & date/issuer
  const dateStr=Y+"年 "+M+"月 "+D+"日";
  const issuer=ja?"LIVE HOUSE RiNG 運営事務局":"LIVE HOUSE RiNG 运营事务局";
  c.font="700 31px "+serif;
  const nameW=Math.max(190,c.measureText(rawName).width+28);
  c.textAlign="center";
  c.fillText(rawName,MX+nameW/2,158);
  drawUnderline(MX,MX+nameW,158);
  c.textAlign="left";c.font="400 28px "+serif;
  c.fillText(ja?" 様":" 先生/女士",MX+nameW+4,158);

  c.textAlign="right";c.font="400 26px "+serif;
  c.fillText(dateStr,W-MX,132);
  c.fillText(issuer,W-MX,174);

  // Title
  c.textAlign="center";c.font="700 42px "+serif;
  c.fillText(ja?"通  知  書":"通  知  书",W/2,256);

  // Lead-in
  let y=322;
  c.textAlign="left";c.font="400 27px "+serif;
  y=drawWrap(ja?"貴殿は、当会場が主催または運営するイベントにおいて、下記の行為を行いました。":"您在本会场主办或运营的活动中实施了下列行为：",MX,y,RW,46,54);

  // Behavior section
  y+=18;
  c.font="700 27px "+serif;
  c.fillText(ja?"【行為内容】":"【行为内容】",MX,y);
  y+=48;

  const drawField=(lbl,val)=>{
    c.font="400 27px "+serif;
    c.fillText(lbl,MX,y);
    const lw=c.measureText(lbl).width;
    c.font="700 27px "+serif;
    const lines=wrapLines(val,RW-lw-16,0);
    lines.forEach((ln,i)=>{
      const lx=i===0?MX+lw+4:MX+lw+4;
      const ly=y+i*44;
      c.fillText(ln,lx,ly);
      drawUnderline(lx-4,lx+Math.max(220,c.measureText(ln).width+12),ly);
    });
    y+=lines.length*44+12;
  };
  drawField(ja?"日時：":"时间：",Y+"年 "+M+"月 "+D+"日 "+hh+"時 ".replace("時",ja?"時":"时")+mm+(ja?"分 頃":"分左右"));
  drawField(ja?"場所：":"地点：",venue);
  drawField(ja?"公演名：":"活动名称：",evName);

  c.font="400 27px "+serif;
  c.fillText(ja?"内容：":"内容：",MX,y);
  y+=46;

  const items=ja?[
    [!1,"イベント係員、観客その他の関係者に対する暴力または傷害行為","（被害者：＿＿＿＿＿＿＿＿　行為内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）"],
    [!1,"当会場の業務を妨害する行為","（行為内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）"],
    [!0,"当会場が定める禁止事項に違反する行為",""],
    [!1,"その他の行為：（＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）",""]
  ]:[
    [!1,"对活动工作人员、观众或其他人员实施暴力或伤害行为","（受害者：＿＿＿＿＿＿＿＿　行为内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）"],
    [!1,"妨碍本会场业务之行为","（行为内容：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）"],
    [!0,"违反本会场规定的禁止事项的行为",""],
    [!1,"其他行为：（＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿）",""]
  ];

  items.forEach(([checked,title,sub])=>{
    const bx=MX,by=y-22,bs=24;
    c.strokeStyle="#222";c.lineWidth=2.2;c.strokeRect(bx,by,bs,bs);
    if(checked){
      c.beginPath();c.moveTo(bx+4,by+12);c.lineTo(bx+10,by+19);c.lineTo(bx+21,by+5);
      c.strokeStyle="#111";c.lineWidth=3.2;c.stroke();
    }
    c.font="400 26px "+serif;c.fillStyle="#181818";
    y=drawWrap(title,MX+38,y,RW-38,40,0);
    if(checked){
      y+=4;
      c.font="700 25px "+serif;
      const rw=c.measureText(reason).width;
      const rx=MX+38;
      c.fillText("（",rx,y);
      const pw=c.measureText("（").width;
      const lineLen=Math.min(RW-90,Math.max(480,rw+48));
      const rLines=wrapLines(reason,RW-100,0);
      if(rLines.length===1){
        c.textAlign="center";
        c.fillText(reason,rx+pw+lineLen/2,y);
        c.textAlign="left";
        drawUnderline(rx+pw+6,rx+pw+lineLen-6,y);
        c.fillText("）",rx+pw+lineLen,y);
        y+=44;
      }else{
        y=drawWrap(reason+" ）",rx+pw+8,y,RW-pw-52,38,0)+8;
      }
    }else if(sub){
      c.font="400 23px "+serif;c.fillStyle="#333";
      y=drawWrap(sub,MX+38,y,RW-38,36,0)+8;
      c.fillStyle="#181818";
    }else{
      y+=8;
    }
  });

  // Disposition body
  y+=18;
  c.font="400 27px "+serif;c.fillStyle="#181818";
  const bodyTxt=ja
    ?"上記により、当事務局は貴殿に対し、今後 LIVE HOUSE RiNG ならびに関連運営主体が主催または運営する一切のイベント（ライブ公演、お渡し会、朗読会、舞台公演など形態・名称を問わない全ての催事）への入場および参加を禁止することを通知いたします。"
    :"据此，本事务局特此通知，今后禁止您进入及参加由 LIVE HOUSE RiNG 及相关演出运营方所主办或运营的一切活动（包括但不限于现场公演、签名会、朗读会、舞台演出等各种形式及名称的活动）。";
  y=drawWrap(bodyTxt,MX,y,RW,46,54);

  y+=22;
  if(ja){c.textAlign="right";c.fillText("以上",W-MX,y);c.textAlign="left"}
  else{c.fillText("此致",MX+54,y)}

  // Divider & Confirmation stub
  y+=52;
  c.beginPath();c.moveTo(MX,y);c.lineTo(W-MX,y);c.strokeStyle="#8c8880";c.lineWidth=2;c.stroke();

  y+=56;
  c.textAlign="center";c.font="700 34px "+serif;
  c.fillText(ja?"確  認  書":"确  认  书",W/2,y);

  y+=54;
  c.textAlign="left";c.font="400 26px "+serif;
  c.fillText(ja?"LIVE HOUSE RiNG 運営事務局 御中":"致：LIVE HOUSE RiNG 运营事务局",MX,y);
  y+=52;
  c.fillText(ja?"私は、上記通知書の内容を確認し、理解いたしました。":"本人已确认并理解上述通知书的内容。",MX+54,y);

  // Signature block
  const sx=W-MX-430;
  y+=72;
  c.fillText(dateStr,sx,y);
  y+=50;
  const seatLbl=ja?"席番：":"席位：",seatVal=ja?"LIVE HOUSE RiNG 最前エリア":"LIVE HOUSE RiNG 最前管理区域";
  c.fillText(seatLbl,sx,y);
  const sw=c.measureText(seatLbl).width;
  c.font="700 26px "+serif;c.fillText(seatVal,sx+sw+4,y);
  drawUnderline(sx+sw,sx+sw+Math.max(260,c.measureText(seatVal).width+16),y);
  y+=50;
  const nmLbl=ja?"氏名：":"姓名：";
  c.font="400 26px "+serif;c.fillText(nmLbl,sx,y);
  const nw2=c.measureText(nmLbl).width;
  c.font="700 26px "+serif;c.fillText(rawName,sx+nw2+4,y);
  drawUnderline(sx+nw2,sx+nw2+Math.max(260,c.measureText(rawName).width+16),y);

  const stamp=Y+String(M).padStart(2,"0")+String(D).padStart(2,"0")+"_"+hh+mm;
  const fname="LIVE_HOUSE_RiNG_"+(ja?"通知書_":"通知书_")+stamp+".png";
  const trigger=url=>{
    const a=document.createElement("a");
    a.href=url;a.download=fname;
    document.body.appendChild(a);a.click();a.remove();
  };
  c.textAlign="center";
  c.font="400 24px "+serif;
  c.fillStyle="#555";
  c.fillText(ja?"LIVEシミュレーターによる架空の通知書":"Live 模拟器生成的虚构通知书",W/2,H-52);
  if(cv.toBlob){
    cv.toBlob(blob=>{
      if(!blob){trigger(cv.toDataURL("image/png"));return}
      const url=URL.createObjectURL(blob);
      trigger(url);
      setTimeout(()=>URL.revokeObjectURL(url),4000);
    },"image/png");
  }else{
    trigger(cv.toDataURL("image/png"));
  }
  tt(ja?"通知書の画像を保存しました":"已保存通知书图片");
}
r("phShutBtn")&&r("phShutBtn").addEventListener("click",()=>_photoSnap(!1));
r("phCancelBtn")&&r("phCancelBtn").addEventListener("click",()=>_photoCancel());
r("ejectSaveBtn")&&r("ejectSaveBtn").addEventListener("click",()=>_downloadEjectPng());
r("ejectReturnBtn")&&r("ejectReturnBtn").addEventListener("click",()=>_photoReturn());
const stageVideoCorner=new THREE.Vector3();
const stageVideoCorners=[[-1,-1],[-1,1],[1,-1],[1,1]];
function fitVideoWithChat(){
  let extent=0;
  if(window.__biliOn&&G.position.z>In.position.z+.1&&
     document.documentElement.classList.contains("chat-open")&&!document.body.classList.contains("hud2")){
    const center=In.position,halfWidth=4.8*In.scale.x,halfHeight=2.7*In.scale.y;
    for(const [x,y] of stageVideoCorners){
      stageVideoCorner.set(center.x+x*halfWidth,center.y+y*halfHeight,center.z).project(G);
      if(!(Math.abs(stageVideoCorner.z)<1)){
        extent=0;
        break;
      }
      extent=Math.max(extent,Math.abs(stageVideoCorner.x),Math.abs(stageVideoCorner.y));
    }
  }
  // Both WebGL and the CSS video projection use this same camera.
  const zoom=extent>0?Math.min(1,.99*G.zoom/extent):1;
  if(Math.abs(G.zoom-zoom)>.001){
    G.zoom=zoom;
    G.updateProjectionMatrix();
  }
}
let _pkBlurAmt=0;
const _pkProj=new THREE.Vector3();
function _updPkBlurFx(e,camMode,activeView=G){
  const fx=r("pkBlurFx");
  if(!fx)return;
  const active=n.pkOn&&_photo.st===0&&!_photo.ejected&&!_photoReducedMotion.matches;
  _pkBlurAmt+=((active?1:0)-_pkBlurAmt)*Math.min(1,e*10);
  if(_pkBlurAmt<.01){
    if(!fx.hidden)fx.hidden=!0;
    return;
  }
  if(fx.hidden)fx.hidden=!1;
  let cx=50,cy=44,r0=13,r1=30;
  if(camMode==="fpp"){
    cx=50;cy=42;r0=14;r1=32;
  }else{
    _pkProj.copy(Fn).lerp(ie.limbs[1].W,.42).project(activeView);
    if(Math.abs(_pkProj.z)<1.05){
      cx=Math.max(-10,Math.min(110,(_pkProj.x*.5+.5)*100));
      cy=Math.max(-10,Math.min(110,(-_pkProj.y*.5+.5)*100));
    }
    const dist=Math.max(1.2,activeView.position.distanceTo(Fn));
    r0=Math.max(4.5,Math.min(14.5,34/dist));
    r1=r0*2.05;
  }
  const pk=ie.peacocks&&ie.peacocks[1],pulse=pk?pk.pulse:.6;
  const bn=Math.max(200,Math.min(1600,n.pkBri||900))/240;
  const pxBlur=_pkBlurAmt*(3.6+1.15*Math.min(3.6,bn)+1.8*pulse*Math.min(2.2,bn*.5));
  const glareOp=_pkBlurAmt*Math.min(.36,(.07+.17*pulse)*Math.min(1.9,bn*.5));
  const st=fx.style;
  st.setProperty("--pk-x",cx.toFixed(1)+"%");
  st.setProperty("--pk-y",cy.toFixed(1)+"%");
  st.setProperty("--pk-r0",r0.toFixed(1)+"%");
  st.setProperty("--pk-r1",r1.toFixed(1)+"%");
  st.setProperty("--pk-b",pxBlur.toFixed(1)+"px");
  st.setProperty("--pk-g",glareOp.toFixed(3));
}
let ja=-1,Ja="",Va=_();// ---- crowd surf -----------------------------------------------------------
const SURF_R = 1.30, SURF_LIFT = .5;
const surfBtn = document.createElement('button');
surfBtn.id = 'crowdSurf';
surfBtn.type = 'button';
surfBtn.hidden = true;
surfBtn.textContent = __T('サーフ');
const liftBtn = document.getElementById('cLift');
if (liftBtn) liftBtn.insertAdjacentElement('afterend', surfBtn);
else document.body.appendChild(surfBtn);
const surfCss = document.createElement('style');
surfCss.textContent = [
  '#crowdSurf[hidden]{display:none}',
  '#crowdSurf.riding{color:#9fe8ff;box-shadow:inset 0 -2px #9fe8ff}',
].join('');
document.head.appendChild(surfCss);

function surfSupport(x, z) {
  let top = null;
  if (audience.visible) {
    for (let i = 0; i < _t.length; i++) {
      const o = _t[i], ox = o.circleX ?? o.x, oz = o.circleZ ?? o.z;
      const dx = ox - x, dz = oz - z;
      if (dx * dx + dz * dz <= SURF_R * SURF_R) {
        const h = 1.3 * o.h;
        if (top === null || h > top) top = h;
      }
    }
  }
  if (T) {
    u.peers.forEach(p => {
      if (p.ej) return;
      const s = p.S, dx = s.x - x, dz = s.z - z;
      if (dx * dx + dz * dz <= SURF_R * SURF_R && (top === null || 1.68 > top)) top = 1.68;
    });
  }
  for (const npc of window.__circle?.npcs || []) {
    const dx = npc.x - x, dz = npc.z - z;
    if (dx * dx + dz * dz <= SURF_R * SURF_R && (top === null || 1.68 > top)) top = 1.68;
  }
  return top;
}
function surfNearest(x, z, maxD) {
  let best = null, bestD = maxD * maxD;
  const consider = (px, pz, h) => {
    const dx = px - x, dz = pz - z, d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = { x: px, z: pz, h }; }
  };
  if (audience.visible) for (const o of _t) consider(o.circleX ?? o.x, o.circleZ ?? o.z, 1.3 * o.h);
  if (T) u.peers.forEach(p => { if (!p.ej) consider(p.S.x, p.S.z, 1.68); });
  for (const npc of window.__circle?.npcs || []) consider(npc.x, npc.z, 1.68);
  return best;
}
function surfStart() {
  if (n.surf || n.landOn || Wt() || _photo.st !== 0 || _photo.ejected || n.init === 'flip' || n.init === 'arch') return;
  if (window.mygoWotagei?.wallParticipating?.() || ie.circlePose?.wall) {
    window.__toast?.(__T('デスウォール中はサーフできません'));
    return;
  }
  const spot = surfNearest(n.x, n.z, 3.4);
  if (!spot) { window.__toast?.(__T('近くに人がいません')); return; }
  Ot(false);
  st(false);
  n.init = null;
  n.arch = 0;
  n.pre = null;
  n.nx = null;
  n.kataV = 0;
  n.kataEnd = 0;
  n.kataPh = 0;
  n.kata = false;
  ie.circlePose = null;
  ie.circleSway = null;
  n.surf = 1;
  n.surfT = 0;
  n.surfX = spot.x;
  n.surfZ = spot.z;
  n.surfDir = Math.PI / 2 + (Math.random() - .5) * .9;
  n.surfSpeed = 1.15;
  n.surfRoll = 0;
  n.surfYaw = Math.PI / 2;          // travel starts into the crowd
  n.surfSign = 1;
  n.surfFlipAt = 3 + Math.random() * 2;
  n.surfPhase = Math.random() * Math.PI * 2;
  n.surfPhase2 = Math.random() * Math.PI * 2;
  n.surfTop = spot.h;
  n.wLift = false;
  n.lift = 0;
  n.kg = 0;
  n.bob = 0;
  n.vy = 0;
  n.ground = false;
  n.live = false;
  document.getElementById('cLift')?.classList.remove('on');
  window.__emitAct?.('lf', { v: 0 });
  surfEmitT = 0;
  surfEmit(1);
  window.__toast?.(__T('サーフ！'));
}
function surfCancel() {
  if (!n.surf && !n.landOn) return;
  n.surf = 0;
  n.landOn = 0;
  n.landT = 0;
  n.landZ = 0;
  n.y = 0;
  n.vy = 0;
  n.ground = true;
  n.live = false;
  surfDetach(ie, 'me', n.x, n.z);
  surfEmit(0);
  surfUi();
}
function surfDrop(reason, manual) {
  if (n.surf !== 1) return;
  n.surf = manual ? 4 : 3;   // 4 = stepped off, 3 = fell
  n.ground = false;
  n.vy = 0;
  surfEmit(2, manual);
  if (reason) window.__toast?.(reason);
}
function surfStep(dt) {
  if (n.surf === 3) { n.surfRoll += 7 * dt; return; }
  if (n.surf === 4) return;
  if (n.surf !== 1) return;
  n.surfT += dt;
  // The body axis wanders slowly; the roll direction is a separate state that
  // flips every 3-5 s, and the travel direction follows the roll.
  n.surfTurn = Math.sin(n.surfT * .45 + n.surfPhase) * .55
             + Math.sin(n.surfT * 1.15 + n.surfPhase2) * .22;
  n.surfYaw += n.surfTurn * dt;
  if (n.surfT >= n.surfFlipAt) {
    n.surfSign = -n.surfSign;
    n.surfFlipAt = n.surfT + 3 + Math.random() * 2;
    // leave on a different heading: the way back is not the way in
    n.surfYaw += (Math.random() - .5) * 1.5;
    n.surfPhase = Math.random() * Math.PI * 2;
    n.surfPhase2 = Math.random() * Math.PI * 2;
  }
  n.surfSpeed += (Math.random() - .5) * 2.2 * dt;
  n.surfSpeed = Math.max(.65, Math.min(2.1, n.surfSpeed));
  n.surfX += -Math.cos(n.surfYaw) * n.surfSign * n.surfSpeed * dt;
  n.surfZ += Math.sin(n.surfYaw) * n.surfSign * n.surfSpeed * dt;
  const top = surfSupport(n.surfX, n.surfZ);
  if (top === null) { surfDrop(__T('支えがなくなった')); return; }
  n.surfTop = top;
  n.x = n.surfX;
  n.z = n.surfZ;
  n.y = top;
  n.surfRoll += n.surfSign * n.surfSpeed / (.2 + Math.random() * .14) * dt;
  if (n.surfT - surfEmitT >= .125) { surfEmitT = n.surfT; surfEmit(1); }
}
const surfQ = new THREE.Quaternion(), surfQ2 = new THREE.Quaternion(), surfP = new THREE.Vector3();
const surfAxisY = new THREE.Vector3(0, 1, 0), surfAxisX = new THREE.Vector3(1, 0, 0);
const surfM = new THREE.Matrix4(), surfM2 = new THREE.Matrix4();
const surfGroups = new Map();
function surfGroup(key) {
  let g = surfGroups.get(key);
  if (!g) { g = new THREE.Group(); g.matrixAutoUpdate = false; surfGroups.set(key, g); }
  return g;
}
function surfAttach(rig, key) {
  rig.surfKey = key;
  const g = surfGroup(key);
  if (g.userData.bound) return g;
  window.__scene.add(g);
  g.matrix.identity();
  g.matrixWorldNeedsUpdate = true;
  g.userData.parents = new Map();
  for (const m of rig.meshes) { g.userData.parents.set(m, m.parent); g.add(m); }
  g.userData.bound = true;
  return g;
}
function surfDetach(rig, key, px, pz) {
  const g = surfGroups.get(key);
  if (!g || !g.userData.bound) return;
  g.matrix.identity();
  g.updateMatrixWorld(true);
  for (const m of rig.meshes) {
    const back = g.userData.parents.get(m);
    g.userData.parents.delete(m);
    (back || window.__scene).add(m);
  }
  window.__scene.remove(g);
  g.userData.bound = false;
  // circleRoot was not refreshed while surfing; align it with the current spot
  if (rig && rig.circleRoot && rig.circleFacing !== undefined) {
    const f = rig.circleFacing, c = Math.cos(f), s = Math.sin(f);
    rig.circleRoot.rotation.y = -f;
    rig.circleRoot.position.set(px - px * c + pz * s, 0, pz - px * s - pz * c);
  }
}
function surfApply(rig, key, yaw, roll, top, flat, drop) {
  const g = surfAttach(rig, key);
  if (flat) { g.matrix.identity(); g.matrixWorldNeedsUpdate = true; return; }
  surfQ.setFromAxisAngle(surfAxisY, yaw)
    .multiply(surfQ2.setFromAxisAngle(surfAxisX, -Math.PI / 2))
    .multiply(surfQ2.setFromAxisAngle(surfAxisY, roll));
  surfP.copy(rig.hip);
  const dy = drop ? 0 : (top + .16) - surfP.y;
  surfM.makeTranslation(0, dy, 0)
    .multiply(surfM2.makeTranslation(surfP.x, surfP.y, surfP.z))
    .multiply(surfM2.makeRotationFromQuaternion(surfQ))
    .multiply(surfM2.makeTranslation(-surfP.x, -surfP.y, -surfP.z));
  g.matrix.copy(surfM);
  g.matrixWorldNeedsUpdate = true;
}
function surfBind(rig) { surfAttach(rig, 'me'); }
function surfUnbind(rig) { surfDetach(rig, 'me', n.x, n.z); }
function surfPose(rig) {
  if ((!n.surf && !n.landOn) || !rig?.meshes) { surfDetach(rig, 'me', n.x, n.z); return; }
  if (!n.surf) { surfApply(rig, 'me', 0, 0, 0, true, false); return; }
  surfApply(rig, 'me', n.surfYaw, n.surfRoll, n.surfTop, false, n.surf === 3 || n.surf === 4);
}
// --- network: riders publish where they are, receivers derive the rest ------
let surfEmitT = 0;
function surfEmit(ph, manual) {
  if (!window.__inRoom?.() || !window.__emitAct) return;
  window.__emitAct('sf', {
    x: +n.surfX.toFixed(2), z: +n.surfZ.toFixed(2), y: +n.y.toFixed(2),
    yw: +n.surfYaw.toFixed(2), ro: +n.surfRoll.toFixed(2), ph, m: manual ? 1 : 0,
  });
}
let surfShown = null;
function surfUi() {
  const show = (n.surf === 0 || n.surf === 1) && _photo.st === 0 && !_photo.ejected;
  if (surfShown !== show) { surfBtn.hidden = !show; surfShown = show; }
  const label = n.surf === 1 ? __T('サーフ終了') : __T('サーフ');
  if (surfBtn.textContent !== label) surfBtn.textContent = label;
  surfBtn.classList.toggle('riding', n.surf === 1);
}
surfBtn.addEventListener('click', ev => {
  ev.stopPropagation();
  if (n.surf === 1) surfDrop(__T('サーフ終了'), true);
  else surfStart();
});

// Advance the previous frame's camera and aim by the player's jump delta
// before easing. Blending the gains too keeps a mid-air view change smooth.
let lastJump=0, cameraGain=0, aimGain=0;
function Wa(){requestAnimationFrame(Wa);
if(viewportDirty)Ia();
const t=_();let e=Math.min(.05,t-Va);Va=t,Ki(e),surfUi(),n.landOn&&(n.landT+=e,n.landT>=LAND_LEN&&(n.landOn=0,n.landZ=0,surfEmit(0)));const a=Math.max(1,Math.ceil(e/.008)),i=e/a;n.surf&&surfStep(e);for(let p=0;p<a;p++)if(n.surf!==1&&!n.ground){const g=t-e+i*(p+1),y=n.lock?g-n.launchT<n.lockT:n.simT!=null?g-n.launchT<n.simT:n.live,K=n.vy>0?y?ta:si:ri;n.vy-=K*i,n.y+=n.vy*i,n.y<=0&&(n.lastHold=n.lock?n.lockT:n.simT!=null?n.simT:n.relT!=null?n.relT-n.launchT:1/0,n.y=0,n.surf>=3&&surfEmit(3,n.surf===4),n.surf===3&&(n.landOn=1,n.landT=0,n.landZ=n.z),n.surf=0,n.crouch=Math.min(1,Math.abs(n.vy)/5.5),Fe(.2*n.crouch,.15+.4*n.crouch,70),n.vy=0,n.ground=!0,n.live=!1,li(g),n.tatePend?(n.tatePend=!1,n.nx=null,n.pre=null,st(!0)):n.lock?n.wLift||Ae(g,null):tn(g)||Xe(g))}if(n.shake=0,n.tate){const p=(t-n.tateT0)/(Nt()*2),g=te(p),y=g/.5,K=Math.floor(p)%2===0;n.bob=y<1?1.04*y*(1-y):0,n.pump=K?Math.sin(Math.PI*Math.min(1,y)):0,y>=1&&(n.crouch=Math.max(n.crouch,.28*Math.sin(Math.PI*(g-.5)/.5)))}else n.bob=0,n.pump=0;if(n.gl+=((n.tate&&(n.gLh||n.gLk)?1:0)-n.gl)*Math.min(1,e*16),n.gr+=((n.tate&&(n.gRh||n.gRk)?1:0)-n.gr)*Math.min(1,e*16),n.init==="charge")n.swipe||(n.charge=Math.min(1,(t-n.initT)/$e)),n.crouch=.55*n.charge;else if(n.init==="arch"){const p=(t-n.initT)/n.dur;n.crouch*=.8,n.arch=n.amp*Math.sin(Math.PI*Math.min(1,p)),p>=1&&(n.init=null,n.arch=0,tn(t)||Xe(t))}else n.init==="flip"?(n.crouch*=.8,n.flipT=t-n.initT,n.flipT>=Qe&&!n.flipHit&&(n.flipHit=!0,Fe(1,1,380)),n.flipT>=hi&&(n.init=null,tn(t)||Xe(t))):n.crouch+=(0-n.crouch)*Math.min(1,e*(n.ground?9:16));if(n.shakeOn&&n.ground&&(!n.init||n.init==="charge")&&!n.wLift&&!n.wBack&&n.sit<.08){const p=t*Math.PI*4/Nt();n.shake=Math.sin(p)*.035,n.crouch=Math.max(n.crouch,.2+.12*Math.sin(p))}if(n.kickT!=null&&!ca()&&(n.kickT=null),n.kickT!=null){const p=(t-n.kickT)/ra;p>=.5&&n.kickHit<n.kickT&&(n.kickHit=n.kickT+ra*.5,Fe(.9,.6,130)),p>=1?(n.kickT=n.kickOn?t:null,n.ku=n.kickT!=null?0:-1):n.ku=p}else n.ku=-1;{const p=t-n.kickHit;n.kshake=p>=0&&p<.6?-.055*Math.exp(-9*p)*Math.cos(38*p):0}n.shake+=n.kshake,qa.position.z=mt+n.shake,$a.position.z=mt+n.kshake*1.6,n.lift+=((n.wLift&&n.ground?1:0)-n.lift)*Math.min(1,e*4),n.sit+=((n.wSit?1:0)-n.sit)*Math.min(1,e*5),window.mygoWotagei?.refreshCircleLayout?.(),(n.surf||n.landOn)?0:stepAvatarSeat(n,ie,u.myPid,n.bamiX,(n.bamiZ||Ft)+(n.wBack?.32:0)+(n.wLift?.3:0)+(n.wSit?.42:0),e),n.grip+=((n.wBack?0:1)-n.grip)*Math.min(1,e*10),n.pl+=((n.wL?1:0)-n.pl)*Math.min(1,e*18),n.pr+=((n.wR?1:0)-n.pr)*Math.min(1,e*18),(function(){const eL=t-n.swTL,eR=t-n.swTR,aL=eL>=0&&eL<n.swDL+.15&&!Wt(),aR=eR>=0&&eR<n.swDR+.15&&!Wt();if(eL>=0&&eL<n.swDL){const u=eL/n.swDL;n.swVL=u<.28?nt(0,.28,u):1-nt(.28,1,u)}else n.swVL=0;if(eR>=0&&eR<n.swDR){const u=eR/n.swDR;n.swVR=u<.28?nt(0,.28,u):1-nt(.28,1,u)}else n.swVR=0;n.rL=aL;n.rR=aR;r("bUL").classList.toggle("up",aL&&eL<n.swDL*.45);r("bUR").classList.toggle("up",aR&&eR<n.swDR*.45)})(),n.ul+=((n.rL?1:0)-n.ul)*Math.min(1,e*(n.rL?22:11)),n.ur+=((n.rR?1:0)-n.ur)*Math.min(1,e*(n.rR?22:11)),(function(){const ok=!Wt()&&!n.init;const stepH=(st,h,q,t0,tR,u,p)=>{if(!ok)return[0,!1,!1,tR,0,0,!1];if(st===1){const hd=h||(t-t0>=0&&t-t0<.22);if(hd){u=Math.min(1,u+e*7.2);if(u>.72)p=Math.min(1,p+e*10.5)}else{st=2}}else if(st===2){p=Math.max(0,p-e*8.5);u=Math.max(0,u-e*7.2);if(u<=0&&p<=0){u=p=0;if(h||q){st=1;q=!1;t0=t}else{st=0;tR=t}}}return[st,q,t0,tR,u,p,st===1||st===2||(t-tR>=0&&t-tR<.5)]};let rL=stepH(n.hiStL,n.hiHL,n.hiQL,n.hiTL,n.hiRL,n.hiUL,n.hiPL);n.hiStL=rL[0];n.hiQL=rL[1];n.hiTL=rL[2];n.hiRL=rL[3];n.hiUL=rL[4];n.hiPL=rL[5];let rR=stepH(n.hiStR,n.hiHR,n.hiQR,n.hiTR,n.hiRR,n.hiUR,n.hiPR);n.hiStR=rR[0];n.hiQR=rR[1];n.hiTR=rR[2];n.hiRR=rR[3];n.hiUR=rR[4];n.hiPR=rR[5];n.hiL+=((rL[6]?1:0)-n.hiL)*Math.min(1,e*(rL[6]?22:5.9));n.hiR+=((rR[6]?1:0)-n.hiR)*Math.min(1,e*(rR[6]?22:5.9));if(!n.tate){r("bL").classList.toggle("on",n.hiStL===1||n.hiHL);r("bR").classList.toggle("on",n.hiStR===1||n.hiHR)}})(),n.aa+=((n.ai?1:0)-n.aa)*Math.min(1,e*10),(function(){const ec=t-n.clT,act=ec>=0&&ec<n.clD+.26&&!Wt()&&n.init!=="flip";if(ec>=0&&ec<n.clD){const u=ec/n.clD;n.clGap=u<.26?.72*(1-nt(0,.26,u)):nt(.26,1,u);u>=.24&&n.clHit<n.clT&&(n.clHit=n.clT,Fe(.16,.22,30))}else n.clGap=1;n.clap=act;r("cClap").classList.toggle("on",act&&ec<n.clD*.55)})(),n.cl+=((n.clap?1:0)-n.cl)*Math.min(1,e*(n.clap?34:11)),(_stepUoState(n,e,!0),_updFloorUos(t),((window._uoUiT=(window._uoUiT||0)+e)>=.1&&(window._uoUiT=0,_updUoUi())),n.uoV>0&&(n.uoV*=Math.exp(-(t-n.uoT<.15?.9:3.6)*e),n.uoV<1.5&&(n.uoV=0)),n.uoPh=(n.uoPh+n.uoV*e)%2e4,n.uo=n.uoV>1.8&&n.uoSt!==1),(()=>{if(n.uoV>0){const _dr=n.uoV*e/(Math.PI*2),_cl=(v,m)=>Math.max(-m,Math.min(m,v));n.uoRev+=_dr;const _sg=Math.floor(n.uoRev/4);if(_sg!==n.uoSeg){n.uoSeg=_sg;_uoPickWalk()}n.uoDriftA+=n.uoWalkA*_dr;n.uoDriftC=_cl(n.uoDriftC+n.uoWalkC*_dr,.18);n.uoDriftY=_cl(n.uoDriftY+n.uoWalkY*_dr,.26);n.uoDriftZ=_cl(n.uoDriftZ+n.uoWalkZ*_dr,.24);n.uoDriftR=Math.max(.8,Math.min(1.24,n.uoDriftR+n.uoWalkR*_dr));n.uoDriftOx=_cl(n.uoDriftOx+n.uoWalkOx*_dr,.055);n.uoDriftOy=_cl(n.uoDriftOy+n.uoWalkOy*_dr,.055);n.uoDriftOz=_cl(n.uoDriftOz+n.uoWalkOz*_dr,.048)}if(Wt()||n.init==="arch"||n.init==="flip"){n.prSt=0;n.prPh=0;n.prEnd=0;n.prV=0;n.prW=0;n.prAng=0}else if(n.prSt===1){const _rS=Math.min(10,Math.max(4.5,n.prV*.6));n.prW=Math.min(1,n.prW+e*_rS);n.prAng=Math.PI/6;if(n.prW>=1){n.prSt=2}}else if(n.prSt===2){n.prW=1;n.prPh+=n.prV*e;if(n.prPh>=n.prEnd){n.prPh=0;n.prEnd=0;n.prAng=Math.PI/6;n.prSt=3}else{n.prAng=(Math.PI/6)*(.5+.5*Math.cos(n.prPh))}}else if(n.prSt===3){n.prAng=Math.PI/6;n.prW=Math.max(0,n.prW-e*5.2);if(n.prW<=0){n.prW=0;n.prV=0;n.prSt=0}}else{n.prW=0;n.prAng=0;n.prV=0}r("cPress")&&r("cPress").classList.toggle("on",n.prSt===1||n.prSt===2);r("pgBar")&&(r("pgBar").style.width=(n.prSt===1||n.prSt===2?Math.round(Math.min(100,n.prV/.24)):0)+"%")})(),(function(){if(n.init){n.hbA=0;n.hbSt=0;n.hbH=n.hbP=!1;r("cHb").classList.remove("on");return}if(n.hbSt===1){const hold=n.hbH||(t-n.hbT>=0&&t-n.hbT<.22);if(hold){n.hbA=Math.min(1.4835,n.hbA+e*6.2)}else{n.hbSt=2}}else if(n.hbSt===2){n.hbA-=e*6.4;if(n.hbA<=0&&(n.hbH||n.hbP)){n.hbA=0;n.hbSt=1;n.hbP=!1;n.hbT=t}else if(n.hbA<=-.1745){n.hbA=-.1745;n.hbSt=3}}else if(n.hbSt===3){n.hbA=Math.min(0,n.hbA+e*1.45);if(n.hbA>=0){n.hbA=0;n.hbSt=0}}r("cHb").classList.toggle("on",n.hbSt===1||n.hbH)})(),(()=>{if(n.wLift||n.init){n.kataV=0;n.kataEnd=0;n.kataPh=0;n.kata=!1}else if(n.kataV>0&&n.kataPh<n.kataEnd){if(n.kataV>4.6){n.kataV=Math.max(4.6,n.kataV*Math.exp(-(t-n.kataT<.68?.42:2.2)*e))}n.kataPh+=n.kataV*e;if(n.kataPh>=n.kataEnd){n.kataPh=0;n.kataEnd=0;n.kataV=0;n.kata=!1}else{n.kata=!0}}else{n.kataV=0;n.kataEnd=0;n.kata=!1}})(),n.kg+=((n.kata?1:0)-n.kg)*Math.min(1,e*(n.kata?14:7)),(r("cKata").classList.toggle("on",n.kata||!!ie.circleSway),r("kgBar")&&(r("kgBar").style.width=Math.round(Math.min(100,(ie.circleSway?.speed??n.kataV)/.145))+"%")),n.ug+=((n.uo&&!Wt()?1:0)-n.ug)*Math.min(1,e*(n.uo?18:9)),(r("cUo").classList.toggle("on",n.uo),r("ugBar")&&(r("ugBar").style.width=(n.uoV>0?Math.round(Math.min(100,n.uoV/.58)):0)+"%")),(n.fanV>0&&(n.fanV*=Math.exp(-(t-n.fanT<(n.fanHold||.34)?.35:6.2)*e),n.fanV<1.2&&(n.fanV=0)),n.fanPh=(n.fanPh+n.fanV*e)%2e4,n.fan=n.fanV>1.25&&!Wt()),n.fg+=((n.fan?1:0)-n.fg)*Math.min(1,e*(n.fan?22:14)),r("cFan").classList.toggle("on",n.fan),(n.pkOn&&_photo.st===0&&!_photo.ejected?(n.pkDur=(n.pkDur||0)+e,n.pkDur>=5&&_peacockEject()):(n.pkDur=0)),n.uoLit+=((Wt()||(n.uoBri||0)<=2?0:Math.max(n.uo?Math.min(1.35,.55+n.uoV/48):0,n.uoSt===1&&n.uoIgn?1.1:0,(n.itemL===2?.58:0)+(n.itemR===2?.58:0))*(n.uoBri/350))-n.uoLit)*Math.min(1,e*12),V&&n.ground&&t-V.land>.42&&fi();
const stage=window.mayo?.enabled?window.mayo.sample(U,_photo.st,Nt()):null,show=stage?.ownCamera;
updateFistCue(stage);
originalSet.visible=!stage;
In.visible=!stage||window.__biliOn;
const o=(t-Vt)/Nt(),c=Math.pow(1-te(o),2.2);{const p=Qn*n.power/ta;let g=0,y=!1;n.pre?(y=!0,g=n.pre.dur==null?t-n.pre.t0:n.pre.dur):n.ground||(g=n.lock?Math.min(n.lockT,t-n.launchT):n.simT!=null?n.simT:n.relT!=null?n.relT-n.launchT:n.live?t-n.launchT:0);const K=Math.round(Math.min(1,g/p)*50)*2*(y?-1:1);if(K!==ja){ja=K;const j=r("jg");j.style.width=Math.abs(K)+"%",j.classList.toggle("pre",y)}let X=-1,At="var(--hot)";n.init==="charge"?X=n.charge:n.nx&&(X=n.nx.c==null?Math.min(1,(t-n.nx.t0)/$e):n.nx.c,At="var(--cy)");const R=X<0?"":At+Math.round(X*100);if(R!==Ja){Ja=R;const j=Math.round(X*100),Ut=r("ig");Ut.classList.toggle("show",X>=0),X>=0&&(Ut.classList.toggle("q",At!=="var(--hot)"),r("igF").style.clipPath="inset("+(100-j)+"% 0 0 0)")}}if(Fi(),Yi(o,e),_photo.ejected?_setRigHide(ie,!0):(_setRigHide(ie,!1),ea(t,n,ie),surfPose(ie)),updateHeldUoLight(t),zi(t,e),audience.visible&&((window._cf=(window._cf||0)+1)%2===1||n.lift>.01||n.kg>.01)&&Qa(o),!stage&&Gi(o,c),!stage?.performing&&!show&&ua&&Bt[He]!==freeCamera.view){const p=Math.floor(o/pn);p!==_e&&(_e=p,Ne(!0))}
const s=Bt[He],f=n.y+n.lift*.85+n.bob;
freeCamera.step(e);
const jump=n.surf?0:n.y;
const follow=s.t==="fpp"?1:s.t==="tpp"?.3:(s.f||0);
ut.y+=(jump-lastJump)*cameraGain;
ce.y+=(jump-lastJump)*aimGain;
lastJump=jump;
let h=Math.min(1,e*5),d=Math.min(1,e*6);if(s.t==="tpp")L.set(n.x,2.55+f*follow-1.2*n.sit,n.z+2.6-.2*n.sit),Y.set(0,1.98+f*follow-1.5*n.sit,-2.5);else if(s.t==="fpp"){const p=n.init==="flip"?1:Math.max(nt(0,.3,n.arch),n.sit*.75*(1-.8*n.peek));le.subVectors(Fn,ii).normalize(),ze.set(0,le.z,-le.y),n.yaw&&(ze.multiplyScalar(Math.cos(n.yaw)),ze.x+=Math.sin(n.yaw));const _st=_fppStab==="off"?0:_fppStab==="high"?2:1,_oc=U[n.oshiI]||U[0];if(_st===0){L.copy(We.position).addScaledVector(le,.06),L.y+=.06,Y.set(_oc?_oc.cx:0,at+1.34,_oc?_oc.cz:-2.7).lerp(di,.45),Y.y=Math.max(at+1.05,Y.y-.3)+f*.4,Y.sub(L).normalize().lerp(ze,p).normalize();if(Math.abs(n.hbA)>.003){const _ha=n.hbA*.68,_ca=Math.cos(_ha),_sa=Math.sin(_ha),_ny=Y.y*_ca+Y.z*_sa,_nz=-Y.y*_sa+Y.z*_ca;Y.y=_ny;Y.z=_nz;Y.normalize()}L.addScaledVector(Y,.09),da.set(0,1,0).lerp(le,p).normalize(),Y.multiplyScalar(3).add(L),ut.distanceTo(L)<.3&&(h=1,d=1)}else{const _rm=n.init==="flip"?1:nt(0,.5,n.sit),_sx=_st===2?.12:.3,_sy=_st===2?.12:.32,_sz=_st===2?.1:.25,_hm=_st===2?.16:.36,_bx=n.x,_by=2.03+n.lift*.85+jump,_bz=n.z-.02,_dx=We.position.x+le.x*.06-_bx,_dy=We.position.y+le.y*.06+.06-_by,_dz=We.position.z+le.z*.06-_bz,_sdy=_dy*(_sy+(1-_sy)*_rm);L.set(_bx+_dx*(_sx+(1-_sx)*_rm),_by+_sdy,_bz+_dz*(_sz+(1-_sz)*_rm));Y.set(_oc?_oc.cx:0,at+1.34,_oc?_oc.cz:-2.7).lerp(di,.45),Y.y=Math.max(at+1.05,Y.y-.3)+_sdy+n.lift*.6+jump,Y.sub(L).normalize().lerp(ze,p*(_st===2?.45:.75)).normalize();if(Math.abs(n.hbA)>.003){const _ha=n.hbA*_hm,_ca=Math.cos(_ha),_sa=Math.sin(_ha),_ny=Y.y*_ca+Y.z*_sa,_nz=-Y.y*_sa+Y.z*_ca;Y.y=_ny;Y.z=_nz;Y.normalize()}L.addScaledVector(Y,.09),da.set(0,1,0).lerp(le,p*(_st===2?.45:.75)).normalize(),Y.multiplyScalar(3).add(L);h=Math.min(1,e*(_st===2?7.5:10.5));d=Math.min(1,e*(_st===2?9:12.5))}}else s.t==="oshi"?(L.copy(ae),L.y+=.02,L.z+=.16,Y.copy(Fn),ut.distanceTo(L)<.3&&(h=1)):(L.copy(s.p),L.y+=f*s.f-(s.sy||0)*n.sit,Y.copy(s.l),Y.y+=f*s.f-(s.f?.7:0)*n.sit);
if(re||freeCamera.active)h=d=1;
cameraGain+=(follow-cameraGain)*h;
aimGain+=((s.t==="oshi"?1:follow)-aimGain)*d;
ut.lerp(L,h);
ce.lerp(Y,d);
if(m.on){const p=Math.min(1,e*8);m.pitch+=(m.tPitch-m.pitch)*p,m.yaw+=(m.tYaw-m.yaw)*p,m.cPitch+=(m.oPitch||0)*ya*e,m.cYaw+=(m.oYaw||0)*ya*e}{const p=s.t==="fpp"?yi:1;m.mul+=(p-m.mul)*Math.min(1,e*5);const g=(m.pitch+m.cPitch)*m.mul,y=(m.yaw+m.cYaw)*m.mul;(y||g)&&(ot.subVectors(ce,ut),ot.applyAxisAngle(zt,y),N.copy(ot).normalize().cross(zt),N.lengthSq()>1e-6&&(N.normalize(),ot.applyAxisAngle(N,g)),ce.copy(ut).add(ot))}const _cc=!!window.mygoWotagei?.circleCameraOn?.(),k=!_cc&&(s.t==="fpp"||ut.distanceTo(We.position)<.45);We.visible=ni.visible=!_photo.ejected&&(show||!k);{const p=!show&&s.t==="oshi"&&ut.distanceTo(ae)<.6;const showBand=showStagePerformers();ke.visible=showBand;U.forEach((g,y)=>{g.g.visible=showBand&&!(p&&y===n.oshiI)})}const S=s.t==="fpp"?mi():pa();Math.abs(G.fov-S)>.05&&(G.fov+=(S-G.fov)*(re?1:Math.min(1,e*5)),G.updateProjectionMatrix()),re=!1,G.position.copy(ut),s.t==="fpp"?G.up.copy(da):G.up.set(0,1,0);{const p=freeCamera.moved||Math.abs(m.cYaw)+Math.abs(m.cPitch)+Math.abs(W.yaw)+Math.abs(W.pitch)>.002||m.on&&Math.abs(m.yaw)+Math.abs(m.pitch)>.004;p!==xa&&(xa=p,r("lookReset").hidden=!p)}vn.copy(ce),(W.yaw||W.pitch)&&(ot.subVectors(ce,ut).applyAxisAngle(zt,W.yaw),N.copy(ot).normalize().cross(zt),N.lengthSq()>1e-6&&ot.applyAxisAngle(N.normalize(),W.pitch),vn.copy(ut).add(ot)),_stepPhotoScene(t,e),G.lookAt(vn),window.mygoWotagei?.beforeRender(G,S,t*1000,stage?.views.label??__T(s.n),!show&&_photo.st===0),G.updateMatrixWorld(!0),fitVideoWithChat();
if(stage)stage.draw(Yt,P,G,U,ke,audience,ie,t);
else{
  const liteDpr=Math.min(window.devicePixelRatio||1,1);
  if(Yt.getPixelRatio()!==liteDpr)Yt.setPixelRatio(liteDpr);
  Yt.render(P,G);
}
if(firstStageFrame){
  firstStageFrame=false;
  $.removeAttribute('aria-busy');
}
_updPkBlurFx(e,show?"concert":s.t,stage?.camera??G);
Ni(stage?.camera??G);
(window.__biliOn&&window.__syncBili&&window.__syncBili(G,$.clientWidth||innerWidth,$.clientHeight||innerHeight))}Wa(),(function(){const t="masai.hero.v2",e="masai.tutorial.v2",o=r("hero"),c=r("tut");if(!o||!c)return;const s=r("tutSpot"),f=r("tutTip"),h=r("tutTitle"),d=r("tutBody"),k=r("tutIdx"),S=r("tutNext"),p=r("tutSkip"),g=[{target:"bJ",title:__T("⬆️ JUMPボタン"),body:__T(`タップで跳ぶ（キーは Space）。長押しで高く・短押しで小さく。
上↑で初動、↓でロック、→で縦揺れ。`)},{target:"bL",also:"bR",title:__T("🙌 左手・右手"),body:__T("左右の「手振り（R / U）」と「上げ振り（F / J）」でペンライトを振り、上部チップの「指差し（E）」で推しにアピール。")},{target:"chips",title:__T("🎛 演出チップ"),body:__T("UOグルグル・ワイパー・持ち物切替・リフトなどを操作。")},{target:"cam",also:"setBtn",title:__T("📹 視点＆設定"),body:__T(`「視点」でカメラ切替。「設定」でメンバーの人数・色・名前を変えて推しグループを再現、URLでシェアできる。
右上「表示」でUIを隠せば画面録画に使える。`)}];let y=0,K=!0;function X(z){const H=document.getElementById(z);return H?H.getBoundingClientRect():null}function At(z,H){const q=Math.min(z.top,H.top),pt=Math.min(z.left,H.left),je=Math.max(z.right,H.right),Tn=Math.max(z.bottom,H.bottom);return{top:q,left:pt,right:je,bottom:Tn,width:je-pt,height:Tn-q}}function R(){const z=g[y];h.textContent=__T(z.title),d.textContent=__T(z.body),k.textContent=y+1+" / "+g.length,S.textContent=y===g.length-1?__T("とじる"):__T("次へ");let H=X(z.target);if(!H){w();return}if(z.also){const q=X(z.also);q&&(H=At(H,q))}s.style.top=H.top-6+"px",s.style.left=H.left-6+"px",s.style.width=H.width+12+"px",s.style.height=H.height+12+"px",K?f.setAttribute("data-first","1"):f.removeAttribute("data-first"),requestAnimationFrame(()=>{const q=f.getBoundingClientRect(),pt=innerWidth,je=innerHeight,ji=H.top-14-q.height>8?H.top-14-q.height:H.bottom+14,Ji=Math.max(8,Math.min(pt-q.width-8,H.left+H.width/2-q.width/2));f.style.top=Math.max(8,Math.min(je-q.height-8,ji))+"px",f.style.left=Ji+"px",K=!1})}function j(){o.hidden=!1,o.classList.add("show")}function Ut(){o.classList.remove("show"),o.hidden=!0;try{localStorage.setItem(t,"1")}catch{}}function l(){y=0,K=!0,c.hidden=!1,c.classList.add("show"),R(),addEventListener("resize",R),addEventListener("orientationchange",R)}function w(){c.classList.remove("show"),c.hidden=!0,removeEventListener("resize",R),removeEventListener("orientationchange",R);try{localStorage.setItem(e,"1")}catch{}}r("heroGo").addEventListener("click",()=>{v("onboarding",{step:"hero_start"}),Ut(),l()}),r("heroSkip").addEventListener("click",()=>{v("onboarding",{step:"hero_skip"}),Ut();try{localStorage.setItem(e,"1")}catch{}}),S.addEventListener("click",()=>{y<g.length-1?(y++,R()):(v("onboarding",{step:"tutorial_done"}),w())}),p.addEventListener("click",()=>{v("onboarding",{step:"tutorial_skip",at:y+1}),w()});const C=r("replayTut");C&&C.addEventListener("click",()=>{v("onboarding",{step:"tutorial_replay"}),r("panel").classList.remove("open"),r("setBtn").setAttribute("aria-expanded","false"),o.hidden=!1,o.classList.add("show")});addEventListener("langchange",()=>{!c.hidden&&R()});let O=!1,lt=!1;try{O=!!localStorage.getItem(t)}catch{}try{lt=!!localStorage.getItem(e)}catch{}const runAfterNotice=()=>{O?(lt||l(),!window.BGM_LIST?.some(t=>t.performance)&&setTimeout(()=>tt(__T("🎵 お気に入りの曲を流しながら、リズムに合わせて遊ぶのがおすすめです！"),__T("OK"),()=>{}),350)):(v("onboarding",{step:"hero_shown"}),j())};const sn=r("siteNotice");if(sn){const qrBox=r("snQrBox"),donBtn=r("snDonateBtn"),entBtn=r("snEnterBtn"),clsBtn=r("snCloseX"),cpBtn=r("snQqCopy"),adCpBtn=r("snAdQqCopy"),reBtn=r("reopenNotice");let firstClosed=!1;const copyNum=(num,okMsg,failMsg)=>{const ok=()=>tt(__T(okMsg)),fail=()=>tt(__T(failMsg)),fb=()=>{try{const ta=document.createElement("textarea");ta.value=num;ta.style.cssText="position:fixed;opacity:0;left:-9999px";document.body.appendChild(ta);ta.select();const s=document.execCommand("copy");ta.remove();s?ok():fail()}catch{fail()}};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(num).then(ok,fb):fb()};const setQr=on=>{if(!qrBox||!donBtn)return;qrBox.hidden=!on;donBtn.classList.toggle("open",on);donBtn.setAttribute("aria-expanded",on?"true":"false");if(on)requestAnimationFrame(()=>{try{qrBox.scrollIntoView({behavior:"smooth",block:"nearest"})}catch{}})};const openSn=()=>{setQr(!1);sn.hidden=!1;sn.classList.add("show")};const closeSn=()=>{if(sn.hidden)return;sn.classList.remove("show");sn.hidden=!0;setQr(!1);if(!firstClosed){firstClosed=!0;runAfterNotice()}};donBtn&&donBtn.addEventListener("click",()=>setQr(qrBox.hidden));entBtn&&entBtn.addEventListener("click",closeSn);clsBtn&&clsBtn.addEventListener("click",closeSn);sn.addEventListener("click",ev=>{if(ev.target===sn)closeSn()});cpBtn&&cpBtn.addEventListener("click",()=>copyNum("1131867016","グループ番号をコピーしました：1131867016","コピーできませんでした（1131867016）"));adCpBtn&&adCpBtn.addEventListener("click",()=>copyNum("2407363930","QQ番号をコピーしました：2407363930","コピーできませんでした（2407363930）"));reBtn&&reBtn.addEventListener("click",()=>{r("panel").classList.remove("open");r("setBtn").setAttribute("aria-expanded","false");openSn()});addEventListener("keydown",ev=>{if(!sn.hidden&&ev.key==="Escape"){ev.preventDefault();!qrBox.hidden?setQr(!1):closeSn()}})}else runAfterNotice()})()})();
