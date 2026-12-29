// The host owns the set. Keep only the five-person rig's light cues
// and contact shadows here, in the same local frame as its animation.
window.createBandLighting=function(T,parent,offset,marks,cues){
 'use strict';
 const scene=new T.Group();scene.name='Band lighting';
 parent.add(scene);scene.position.copy(offset);
 const vector=()=>new T.Vector3();
 const rect=new T.PlaneGeometry(1,1);
 function quad(mat,x,y,z,width,depth){
   const m=new T.Mesh(rect,mat);
   m.position.set(x,y,z);m.scale.set(width,depth,1);m.rotation.x=-Math.PI/2;
   scene.add(m);
   return m;
 }
 function radial(stops){
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const p=cv.getContext('2d'),r=p.createRadialGradient(64,64,0,64,64,64);
   for(const [k,v] of stops)r.addColorStop(k,'rgba(255,255,255,'+v+')');
   p.fillStyle=r;p.fillRect(0,0,128,128);return new T.CanvasTexture(cv);
 }
 const ambient=new T.HemisphereLight(0xfffaff,0x6b88b3,.63);
 scene.add(ambient);
 const keys=[];
 for(const [color,intensity,x,y,z] of [[0xfff5ed,.73,-3,5,4],[0x8edcff,.48,-1,3,-5],[0xf8beff,.32,4,4,0]]){
    const o=new T.DirectionalLight(color,intensity);o.position.set(x,y,z);scene.add(o);keys.push(o);
 }
 const shade=radial([[0,1],[.38,.79],[.75,.25],[1,0]]);
 const shadows={};
 for(const name of Object.keys(marks)){
    shadows[name]=[1,.34,.34].map((s,i)=>quad(new T.MeshBasicMaterial({color:0x020a17,map:shade,transparent:true,opacity:i?.7:.48,depthWrite:false}),0,.003+i*.0003,0,s,s*.62));
 }
 const ankle=[vector(),vector()];
 // Interpret native clip timing and loop/one-shot envelopes. The supplied
 // data carries no RGB curves. Keep a cool stage wash even on unkeyed holds.
 function envelope(channel,t,beat){
   const lane=cues[channel];
   let clip;
   for(const item of lane){if(item[0]>t)break;clip=item}
   if(!clip)return .25;
   const [start,length,mode]=clip,age=t-start;
   if(age>length+.3)return .25;
   const fade=T.MathUtils.smoothstep(age,0,.095)*(1-T.MathUtils.smoothstep(age,length,length+.3));
   const pulse=mode==='loop'?.68+.26*Math.cos(beat*Math.PI):
     mode==='once'?.4+.62*Math.exp(-age*3.6):mode==='none'?.18:.64;
   return .25+fade*(pulse-.25);
 }
 return function update(actors,time,concert,practiceBeat){
   const visible=!(window.__biliOn&&window.__hideStage);
   const beat=practiceBeat??time*190/60;
   const stage=envelope('StageLights',time,beat),rim=envelope('MonitorLights',time,beat);
   const side=envelope('SideTrussLights',time,beat),house=envelope('ArenaLights',time,beat);
   const front=envelope('FrontMonitor',time,beat);
   const back=.38+.73*envelope('BackMonitor',time,beat);
   ambient.intensity=.51+.13*house;
   keys[0].intensity=.59+.16*front;keys[1].intensity=.33+.22*rim;keys[2].intensity=.18+.16*side;
   for(const c of Object.values(actors)){
     const sh=shadows[c.id];
     for(const obj of sh)obj.visible=c.group.visible&&visible;
     if(!sh[0].visible)continue;
     const height=concert?marks[c.id][1]:0;
     for(let i=0;i<2;i++){
       c.byName[(i?'R':'L')+'Foot'].getWorldPosition(ankle[i]).sub(offset);
       sh[i+1].position.set(ankle[i].x,height+.0035,ankle[i].z+.029);
       sh[i+1].material.opacity=.65*T.MathUtils.clamp(1.5-(ankle[i].y-height)*6.2,0,1);
     }
     sh[0].position.set((ankle[0].x+ankle[1].x)*.5,height+.003,(ankle[0].z+ankle[1].z)*.5);
   }
   return {house,front,rim,side,stage,back,beat,raised:concert,phase:beat*Math.PI/8};
 };
};
