// Adapted from the supplied 迷星叫 原生模型与IK preview's rehearsal set.
// World offset is shared with its camera. No second renderer or camera rig.
window.buildMayoStage=async function(T,parent,offset,marks,data){
 'use strict';
 const scene=new T.Group();scene.name='Mayoiuta stage';
 parent.add(scene);scene.position.copy(offset);
 const mark=await new T.TextureLoader().loadAsync('data:image/webp;base64,'+data.logo);
 mark.anisotropy=4;
 const cues=data.lights;
 const vector=(...v)=>new T.Vector3(...v), up=vector(0,1,0);
 const rect=new T.PlaneGeometry(1,1), cube=new T.BoxGeometry();
 const studio=new T.Group();scene.add(studio);
 const mesh=(geo,mat,x,y,z,sx=1,sy=1,sz=1)=>{
   const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);studio.add(o);return o;
 };
 const solid=color=>new T.MeshBasicMaterial({color});
 const cuboid=(mat,...args)=>mesh(cube,mat,...args);
 const quad=(mat,x,y,z,width,depth)=>{
   const m=mesh(rect,mat,x,y,z,width,depth);m.rotation.x=-Math.PI/2;return m;
 };
 const background=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthWrite:false,depthTest:false,vertexShader:`
    varying vec2 s;
    void main() {s=uv;gl_Position=vec4(position.xy,.99999,1.);}
   `,fragmentShader:`
    varying vec2 s;
    float sq(float v){return v*v;}
    void main() {
     vec2 a=s-vec2(.5,.45);
     float rad=exp(-3.7*dot(a,a));
     vec3 hue=mix(vec3(.02,.092,.19),vec3(.075,.06,.165),s.x);
     vec3 c=vec3(.025,.044,.088)+hue*rad;
     c+=vec3(.032,.065,.09)*exp(-4.*abs(s.y-.28));
     gl_FragColor=vec4(c,1.);
    }`
 }));
 background.frustumCulled=false;background.renderOrder=-100; scene.add(background);
 const floorMaterial=new T.ShaderMaterial({
   vertexShader:`
   varying vec3 p;
   void main(){
     vec4 q=modelMatrix*vec4(position,1.);p=q.xyz-vec3(0.,1.04,-2.65);
     gl_Position=projectionMatrix*viewMatrix*q;
   }`,
   fragmentShader:`
   varying vec3 p;
   float sq(float v){return v*v;}
   float light(vec2 u,vec2 v){vec2 d=(u-v)*vec2(.8,.38);return exp(-dot(d,d));}
   void main(){
     vec2 u=p.xz;
     vec2 center=u+vec2(0.,1.5);
     vec2 a=abs(fract(u+.5)-.5)/max(fwidth(u),vec2(.0001));
     float grid=1.-smoothstep(.04,.91,min(a.x,a.y));
     vec3 col=mix(vec3(.055,.10,.175),vec3(.079,.094,.185),smoothstep(-4.,4.,u.x));
     float fall=exp(-dot(center,center)*.025);
     col+=vec3(.027,.044,.065)*(fall+.62*grid*fall);
     vec2 m=center*vec2(.55,.22);
     float lit=light(u,vec2(-3.5,0.))+light(u,vec2(0.,.1))+light(u,vec2(3.5,0.));
     lit+=light(u,vec2(-2.2,-3.5))+light(u,vec2(2.,-3.5));
     col+=vec3(.057,.107,.135)*lit;
     col+=vec3(.075,.125,.185)*exp(-.22*sq(p.z+5.1))*(.55+.45*cos(p.x*1.8));
     col*=.69+.31*fall;
     col+=.01*(fract(sin(dot(gl_FragCoord.xy,vec2(12.91,78.2)))*149.1)-.5);
     gl_FragColor=vec4(col,1.);
   }`
 });
 const deck=new T.Group();deck.name='Stage deck';studio.add(deck);
 deck.add(quad(floorMaterial,0,-.005,-3.9,22,12.5),
          cuboid(solid(0x101c30),0,-.533,-3.9,22,1.045,12.5),
          cuboid(solid(0x6299b3),0,-.066,2.353,21.95,.018,.015));
 const top=solid(0x293c58),base=solid(0x101b2e),edge=solid(0x6bbdd1),dim=solid(0x344967);
 const platforms=[];
 const riser=Math.max(0,marks.Soyo[1],marks.Taki[1]);
 if(riser>0){
   const rearZ=(marks.Soyo[2]+marks.Taki[2])/2;
   platforms.push(quad(floorMaterial,0,riser-.005,rearZ,8.6,2.9));
   platforms.push(cuboid(base,0,riser*.5-.01,rearZ,8.6,riser,2.9));
   platforms.push(cuboid(top,0,riser-.023,rearZ+1.45,8.6,.024,.01));
   platforms.push(cuboid(edge,0,riser-.055,rearZ+1.45,8.6,.009,.011));
   for(let i=-5;i<=5;i++)platforms.push(cuboid(dim,i*.8,(riser-.074)/2,rearZ+1.45,.008,riser-.07,.01));
   deck.add(...platforms);
 }
 const back={value:.65},face={value:.78};
 const led=new T.ShaderMaterial({uniforms:{back},vertexShader:`
 varying vec2 point;
 void main(){point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 point;
 uniform float back;
 float sq(float x){return x*x;}
 void main(){
   vec2 xy=point;
   float x=(xy.x-.5)*23.;
   float y=xy.y*8.;
   float mid=exp(-sq(x*.12));
   float horizon=exp(-sq((y-.6)*.4));
   float line=abs(fract(x*.52+.5)-.5);
   vec3 tint=mix(vec3(.13,.49,.76),vec3(.42,.31,.74),smoothstep(-5.,6.,x));
   vec3 glow=vec3(.26,.50,.7);
   vec3 c=vec3(.029,.049,.111)+tint*mid*(.05+.34*horizon);
   c+=tint*(.016+.11*horizon)*(1.-smoothstep(.001,.008,line));
   c+=glow*.18*mid*exp(-sq((y-.04)*4.));
   c+=vec3(.05,.107,.131)*exp(-sq(x/5.65))*exp(-sq((y-2.3)*.6));
   c+=.011*(fract(sin(dot(gl_FragCoord.xy,vec2(12.15,281.1)))*6552.1)-.5);
   gl_FragColor=vec4(c*(.62+.6*back),1.);
 }`});
 mesh(rect,led,0,5,-7.4,23,10);
 // Centre drop: use the transparent official brush lettering without
 // stretching it. Fine vertical folds catch a cool sweep across the canvas.
 const drop=new T.ShaderMaterial({
  uniforms:{brand:{value:mark},face,back},
  vertexShader:`varying vec2 v;
   void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;
   uniform sampler2D brand;
   uniform float face,back;
   void main(){
    float x=v.x*6.2831853;
    float fold=.54*sin(23.*x+.42*sin(9.*x)+.72*v.y)+.29*sin(15.*x)+.17*cos(61.*x+v.y);
    vec2 uv=(v-.5)*vec2(1.083,1.30)+.5;
    vec4 ink=texture2D(brand,clamp(uv,0.,1.));
    vec3 cloth=vec3(.033,.058,.104)+vec3(.032,.065,.125)*back;
    cloth+=vec3(.026,.048,.07)*(1.-smoothstep(.0,.6,length(v-.5)));
    vec3 cyan=ink.rgb*vec3(1.05,1.18,1.23)*(.64+.31*face);
    float inside=step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
    vec3 col=mix(cloth,cyan,ink.a*inside)*(.975+.061*fold);
    col+=vec3(.009,.024,.042)*smoothstep(.46,.98,v.y);
    gl_FragColor=vec4(col,1.);
   }`
 });
 const banner=mesh(rect,drop,0,4.02,-7.28,5.82,3.39);
 banner.name='MyGO!!!!! stage banner';
 function radial(stops){
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const p=cv.getContext('2d'),r=p.createRadialGradient(64,64,0,64,64,64);
   for(const [k,v] of stops)r.addColorStop(k,'rgba(255,255,255,'+v+')');
   p.fillStyle=r;p.fillRect(0,0,128,128);return new T.CanvasTexture(cv);
 }
 const dustMap=radial([[0,1],[.12,.72],[.35,.24],[.66,.051],[1,0]]);
 function glow(x,y,z,size,color,opacity){
   const o=new T.Sprite(new T.SpriteMaterial({map:dustMap,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
   o.position.set(x,y,z);o.scale.set(size,size,1);studio.add(o);return o;
 }
 const cone=new T.CylinderGeometry(.052,1.23,7.5,20,1,true);
 const beam=color=>new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,side:T.FrontSide,depthWrite:false,
   uniforms:{color:{value:new T.Color(color)}},
   vertexShader:`varying float e;varying float v;void main(){
    vec4 q=modelViewMatrix*vec4(position,1.);
    e=abs(dot(normalize(normalMatrix*normal),normalize(q.xyz)));v=uv.y;
    gl_Position=projectionMatrix*q;
   }`,
   fragmentShader:`varying float e;varying float v;uniform vec3 color;
    void main(){gl_FragColor=vec4(color,.135*pow(e,2.)*v*v);}
   `});
 const rig=new T.Group();rig.name='Stage lights';studio.add(rig);
 const lamps=solid(0xc6ecff),spots=[],sills=[];
 for(let k=-5;k<=5;k++){
   const x=k*1.46,y=2.17,z=-5.81,shade=[0x73dfff,0x89adfa,0xe7f6ff,0x7e9fff][(k+5)%4];
   rig.add(cuboid(dim,x,y+.065,z,.33,.24,.17),cuboid(lamps,x,y,z+.1,.202,.028,.04));
   const halo=glow(x,y,z+.16,2.25,shade,.56);
   const axis=vector(-.16*x+.15*Math.sin(k*2.1),-1,.35).normalize();
   const lamp=mesh(cone,beam(shade),x,y,z+.18);
   rig.add(halo,lamp);
   lamp.position.addScaledVector(axis,3.75);lamp.quaternion.setFromUnitVectors(up,axis.negate());
   spots.push({lamp,halo,x,base:vector(x,y,z+.18),color:new T.Color(shade)});
 }
 rig.add(cuboid(dim,0,2.29,-5.9,18,.052,.055));
 for(let j=-6;j<=6;j++){
    const x=j*1.9;
    rig.add(cuboid(edge,x,.094,-6.824,1.83,.014,.031));
    sills.push(glow(x,.055,-6.79,.84,0x59c9ff,.28));
 }
 // Subtle shards of light at the back of the studio, always behind the performers.
 let seed=489,rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const dots=[];
 for(let j=0;j<520;j++)dots.push((rand()-.5)*18,rand()*5.3,-5-rand()*1.9);
 rig.add(...sills,new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dots,3)),new T.PointsMaterial({color:0xb9dbff,size:.014,transparent:true,opacity:.48,depthWrite:false})));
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
 const axis=vector(),accent=new T.Color(0xffe7cf);
 return function update(actors,time,concert,practiceBeat){
   deck.visible=!(window.__biliOn&&window.__hideStage);
   rig.visible=!(window.__biliOn&&window.__hideLights);
   const beat=practiceBeat??time*190/60;
   const stage=envelope('StageLights',time,beat),rim=envelope('MonitorLights',time,beat);
   const side=envelope('SideTrussLights',time,beat),house=envelope('ArenaLights',time,beat);
   const front=envelope('FrontMonitor',time,beat);
   back.value=.38+.73*envelope('BackMonitor',time,beat);
   face.value=.61+.52*front;
   ambient.intensity=.51+.13*house;
   keys[0].intensity=.59+.16*front;keys[1].intensity=.33+.22*rim;keys[2].intensity=.18+.16*side;
   const hit=Math.pow(.5+.5*Math.cos(beat*2*Math.PI),3);
   for(const {x,lamp,halo,base,color} of spots){
     const edge=Math.abs(x)/7.3,wave=Math.sin(beat*Math.PI/8+x*.55);
     const shine=.47+.43*stage+.26*side*edge+.11*rim*hit+.13*wave;
     axis.set(-.16*x+.19*wave,-1,.38+.13*Math.cos(time*.72+x)).normalize();
     lamp.position.copy(base).addScaledVector(axis,3.75);
     lamp.quaternion.setFromUnitVectors(up,axis.negate());
     const tint=halo.material.color.copy(color).lerp(accent,Math.max(0,front-.5)*.55);
     lamp.material.uniforms.color.value.copy(tint).multiplyScalar(shine*.93);
     halo.material.opacity=.69*shine;
   }
   for(const sill of sills)sill.material.opacity=.14+.24*rim;
   platforms.forEach(o=>o.visible=concert);
   for(const c of Object.values(actors)){
     const sh=shadows[c.id];
     for(const obj of sh)obj.visible=c.group.visible&&deck.visible;
     if(!sh[0].visible)continue;
     const height=concert?marks[c.id][1]:0;
     for(let i=0;i<2;i++){
       c.byName[(i?'R':'L')+'Foot'].getWorldPosition(ankle[i]).sub(offset);
       sh[i+1].position.set(ankle[i].x,height+.0035,ankle[i].z+.029);
       sh[i+1].material.opacity=.65*T.MathUtils.clamp(1.5-(ankle[i].y-height)*6.2,0,1);
     }
     sh[0].position.set((ankle[0].x+ankle[1].x)*.5,height+.003,(ankle[0].z+ankle[1].z)*.5);
   }
   return {house,front,rim,side,phase:beat*Math.PI/8};
 };
};
