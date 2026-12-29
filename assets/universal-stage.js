// One persistent set for lightweight characters, the HD house band and
// media playback. Positions are in simulator metres. No external assets.
window.createUniversalStage=function(T,scene){
  'use strict';
  const group=(parent,name)=>{
    const g=new T.Group();
    g.name=name;
    parent.add(g);
    return g;
  };
  const root=group(scene,'Universal stage');
  const deck=group(root,'Stage deck'),rig=group(root,'Stage lights');
  const wall=group(root,'LED backdrop'),riser=group(deck,'Rear platform');
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
  const matrix=new T.Object3D(),tint=new T.Color();
  // The lightweight renderer writes display colours directly. Meteor
  // applies its display transform after composing a linear scene.
  const linear={value:false};
  const output=`
    uniform bool linear;
    vec4 displayColor(vec3 c){
      vec4 rgb=vec4(c,1.);
      return linear?sRGBToLinear(rgb):rgb;
    }`;
  const metal=new T.ShaderMaterial({
    uniforms:{linear},
    vertexShader:`
      varying vec3 paint;
      void main(){
        paint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:output+`
      varying vec3 paint;
      void main(){gl_FragColor=displayColor(paint);}
    `
  });
  // Truss members, housings, speaker grilles and edge strips share one
  // draw per independently switchable part of the set.
  function assembly(parent,build){
    const boxes=[];
    build((color,x,y,z,w,h,d,rz=0,rx=0)=>boxes.push({color,x,y,z,w,h,d,rz,rx}));
    const mesh=new T.InstancedMesh(cube,metal,boxes.length);
    boxes.forEach(({color,x,y,z,w,h,d,rz,rx},i)=>{
      matrix.position.set(x,y,z);
      matrix.scale.set(w,h,d);
      matrix.rotation.set(rx,0,rz);
      matrix.updateMatrix();
      mesh.setMatrixAt(i,matrix.matrix);
      mesh.setColorAt(i,tint.setHex(color));
    });
    parent.add(mesh);
  }
  const clock={value:0},pulse={value:0},wash={value:.7};
  const vertexShader=`
    varying vec3 pos;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      pos=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`;
  function surface(shader){
    return new T.ShaderMaterial({vertexShader,uniforms:{clock,pulse,wash,linear},
      fragmentShader:output+`
        varying vec3 pos;
        uniform float clock,pulse,wash;
        vec3 cyan=vec3(.105,.76,1.);
        vec3 violet=vec3(.46,.29,1.);
        vec3 rose=vec3(1.,.25,.62);
        float sq(float x){return x*x;}
        `+shader});
  }
  function panel(parent,mat,x,y,z,w,h,horizontal=false){
    const mesh=new T.Mesh(plane,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,1);
    if(horizontal)mesh.rotation.x=-Math.PI/2;
    parent.add(mesh);
  }

  const floor=surface(`
    void main(){
      vec2 p=pos.xz;
      float line=abs(fract(p.x*.64+.5)-.5);
      float row=abs(fract(p.y*.74+.5)-.5);
      vec3 colour=vec3(.042,.063,.12)+.023*smoothstep(.004,.012,min(line,row));
      float back=exp(-.12*sq(p.y+7.3));
      float pools=pow(abs(cos(p.x*.93+.14*sin(clock*.62))),6.);
      vec3 glow=mix(cyan,violet,smoothstep(-4.,4.,p.x));
      colour+=glow*(.12+.18*pools)*back*wash;
      colour+=mix(violet,rose,pools)*(.025+.04*pools)*(.86+.14*pulse);
      gl_FragColor=displayColor(colour);
    }`);
  panel(deck,floor,0,1.04,-4.55,16,6.1,true);
  panel(riser,floor,0,1.24,-6.06,8.45,2.75,true);
  assembly(riser,box=>{
    box(0x111935,0,1.137,-6.06,8.45,.198,2.75);
    for(let i=-5;i<=5;i++)box(i%2?0x41b6e0:0x756ecb,i*.766,1.195,-4.68,.715,.016,.015);
  });
  assembly(deck,box=>{
    box(0x090e1d,0,.517,-4.55,16,1.034,6.1);
    box(0x1c2c48,0,.97,-1.496,16,.096,.025);
    box(0x394568,0,.17,-1.496,16,.035,.025);
    for(let i=-10;i<=10;i++){
      const x=i*.755;
      box(0x101a30,x,.56,-1.483,.736,.676,.033);
      box(Math.abs(i)%4?0x5089c7:0x86e5ff,x,.936,-1.476,.73,.023,.036);
      box(0x283456,x,.225,-1.46,.69,.01,.018);
    }
    for(const side of [-1,1]){
      for(const x of [2.35,5.3]){
        box(0x0b1020,x*side,1.158,-1.91,.83,.235,.43,0,-.24);
        box(0x344167,x*side,1.22,-1.772,.74,.126,.21,0,-.24);
        box(0x5b85b9,x*side,1.088,-1.663,.13,.015,.018);
      }
      for(let i=0;i<4;i++){
        const x=side*7.14,y=1.34+.623*i;
        box(0x192339,x,y,-3.05,1.15,.605,1.06);
        box(0x060b15,x,y,-2.509,1.052,.515,.045);
        for(let j=-2;j<=2;j++)box(0x17233a,x,y+j*.082,-2.48,.92,.015,.01);
        box(0x92b6cb,x,y-.19,-2.47,.11,.026,.011);
      }
    }
  });

  // Continuous light ribbons span physically separated LED tiles. The
  // shader uses world coordinates so the wings never restart the pattern.
  const led=surface(`
    float sparkles(vec2 p){
      vec2 cell=floor(p);
      float k=fract(sin(dot(cell,vec2(71.3,93.7)))*417.217);
      float a=length(fract(p)-.15-.7*vec2(k,fract(k*23.7)));
      return step(.82,k)*exp(-140.*a*a)*(.65+.35*sin(clock*1.3+k*91.));
    }
    void main(){
      float x=pos.x,y=pos.y-3.78,t=clock*.29;
      float a=y-.63*sin(x*.58+t)-.22*sin(.94*x-t)-.12*x;
      float b=y+.57*sin(.66*x-t*.93+.7)+.18*x-.26;
      vec3 c=vec3(.022,.042,.113);
      vec3 hue=mix(cyan,violet,smoothstep(-3.7,2.8,x));
      c+=.16*hue*exp(-.41*a*a)+.084*rose*exp(-.71*b*b);
      c+=.15*hue*exp(-abs(a*1.63));
      float f=.25+.19*sin(x*.96+t);
      for(int i=0;i<5;i++){
        float j=float(i)-2.;
        float r=a-j*f;
        c+=hue*(.32-.09*abs(j))*exp(-30.*abs(r));
        c+=mix(violet,rose,.74)*.175*exp(-35.*abs(b+j*(.48-f)*.76));
      }
      c+=.34*vec3(.63,.83,1.)*sparkles(pos.xy*4.3);
      c+=.13*rose*exp(-sq(y+2.1));
      c*=.61+.43*wash+.05*pulse;
      gl_FragColor=displayColor(c);
    }`);
  panel(wall,led,0,4.06,-7.48,9.32,5.24);
  assembly(wall,box=>{
    box(0x070c1a,0,4.1,-7.79,20,8.2,.22);
    for(const side of [-1,1]){
      box(0x3c83bd,side*4.732,4.06,-7.48,.019,5.26,.04);
      for(let i=0;i<4;i++){
        const x=side*(5.18+i*.81),h=4.98-i*.51;
        panel(wall,led,x,4.06,-7.42+i*.21,.65,h);
        box(i%2?0x925ea6:0x498bab,x,4.15+h/2,-7.42+i*.21,.65,.039,.024);
      }
    }
    for(const y of [6.96,7.29])box(0x263653,0,y,-6.76,17,.06,.09);
    for(let i=-20;i<20;i++)box(0x21304b,(i+.5)*.42,7.125,-6.76,.534,.035,.05,(i%2?1:-1)*.661);
    for(let i=-5;i<=5;i++){
      box(0x24324d,i*1.47,6.79,-6.61,.47,.36,.46);
      box(0x0b1225,i*1.47,6.73,-6.36,.36,.27,.14);
    }
  });

  // Floor lights run across the back of the stage. Their halos and short
  // shafts use a single additive draw, including on the lightweight path.
  const footlights=new T.ShaderMaterial({
    uniforms:{clock,pulse,wash,linear},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader,
    fragmentShader:output+`
      varying vec3 pos;
      uniform float clock,pulse,wash;
      void main(){
        float n=floor(pos.x/1.21+.5);
        vec2 p=vec2(pos.x-n*1.21,pos.y-1.49);
        float w=.5+.5*cos(n*2.41+clock*.87);
        vec3 tint=mix(vec3(.1,.59,1.),vec3(.75,.38,1.),w);
        float d=length(p);
        float bar=length(p*vec2(.52,1.));
        float bright=1.-smoothstep(.026,.052,bar);
        float flare=exp(-10.*d)+.24*exp(-22.*abs(p.y)-4.*abs(p.x));
        float axis=p.x+.15*p.y*sin(clock*.83+n*1.7);
        float beam=exp(-abs(axis)/(.038+.14*max(p.y,0.)))*smoothstep(0.,.09,p.y)*exp(-1.4*abs(p.y));
        float level=.58+.19*w+.13*pulse+.12*wash;
        gl_FragColor=displayColor((vec3(bright)+tint*(flare+.34*beam))*level);
      }`
  });
  panel(rig,footlights,0,2.63,-7.06,15.72,3.16);
  assembly(wall,box=>{
    for(let i=-6;i<=6;i++){
      box(0x111b32,i*1.21,1.29,-7.26,.45,.5,.27);
      box(0x2e4265,i*1.21,1.48,-7.108,.39,.15,.036);
      box(0x4d83bc,i*1.21,1.105,-7.108,1.176,.018,.025);
    }
  });

  // Aim the same heads in all cameras. No shadow maps or full-screen pass.
  const shafts=new T.CylinderGeometry(.065,.94,1,16,1,true);
  const lens=new T.CircleGeometry(.11,16),up=new T.Vector3(0,1,0);
  const direction=new T.Vector3(),heads=[];
  const flare=document.createElement('canvas');
  flare.width=flare.height=64;
  const ctx=flare.getContext('2d'),glow=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [radius,alpha] of [[0,1],[.09,.88],[.24,.32],[.55,.067],[1,0]])
    glow.addColorStop(radius,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,64,64);
  const halo=new T.CanvasTexture(flare);
  for(const i of [-5,-4,-3,-2,-1,0,1,2,3,4,5]){
    const color=new T.Color([0xb2daff,0x52dbff,0xc391ff,0x909dff][Math.abs(i)%4]);
    const origin=new T.Vector3(i*1.47,6.72,-6.276);
    const head=new T.Mesh(lens,new T.MeshBasicMaterial({color:0xe5faff,fog:false}));
    head.position.copy(origin);
    const spot=new T.Sprite(new T.SpriteMaterial({color,map:halo,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    spot.position.copy(origin);
    spot.scale.set(2.28,2.28,1);
    const beam=new T.Mesh(shafts,new T.ShaderMaterial({
      uniforms:{tone:{value:color},power:{value:0}},transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,vertexShader:`
        varying float strength;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          float edge=abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));
          strength=edge*edge*uv.y*uv.y;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform vec3 tone;
        uniform float power;
        varying float strength;
        void main(){gl_FragColor=vec4(tone,strength*power);}
      `
    }));
    rig.add(head,spot,beam);
    heads.push({i,origin,beam,spot});
  }
  function update(t,beat,cues,composite=false){
    linear.value=composite;
    const video=!!window.__biliOn;
    wall.visible=!video;
    deck.visible=!video||!window.__hideStage;
    rig.visible=!video||!window.__hideLights;
    riser.visible=!!cues?.raised;
    clock.value=t;
    pulse.value=Math.pow(.5+.5*Math.cos(beat*Math.PI*2),4);
    wash.value=cues?.back??.73;
    if(!rig.visible)return;
    for(const {i,origin,beam,spot} of heads){
      const sweep=Math.sin(.84*t+.71*i);
      const power=.65+.17*(cues?.front??.7)+.21*(cues?.stage??.66)+.12*pulse.value+.21*sweep;
      direction.set(-.47*origin.x+1.79*sweep,-5.63,3.35+1.06*Math.cos(i+t*.43));
      beam.position.copy(origin).addScaledVector(direction,.5);
      beam.scale.y=direction.length();
      beam.quaternion.setFromUnitVectors(up,direction.normalize().negate());
      beam.material.uniforms.power.value=(composite?.076:.25)*power;
      spot.material.opacity=(composite?.46:.83)*power;
    }
  }
  return {root,update};
};
