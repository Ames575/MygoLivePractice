// The original rigs still solve contacts, equipment and gameplay.
// Each visible person gets a row of joint matrices, shared by all their mesh parts.
window.createAudienceAvatars = function (T, cast) {
  'use strict';
  const V = (...args) => new T.Vector3(...args), Q = () => new T.Quaternion();
  const members = {
    Tomori: ['高松燈', '#77bbdd'], Anon: ['千早愛音', '#ff8899'],
    Soyo: ['長崎そよ', '#ffdd88'], Raana: ['要楽奈', '#77dd77'], Taki: ['椎名立希', '#9999cc']
  };
  const ids = Object.keys(members);
  const byKey = new Map(ids.map(id => [id.toLowerCase(), id]));
  const me = window.__playerRig;
  const button = document.getElementById('audienceAvatar');
  const storageKey = 'masai.avatar.v1';
  const linkKey = new URLSearchParams(location.search).get('avatar')?.toLowerCase();
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  me.avatar = byKey.has(linkKey) ? linkKey : byKey.has(saved) ? saved : undefined;

  // Keep the player's costume independent of the performer they are cheering for.
  let shown;
  function labelChoice() {
    const name=window.__T(members[shown][0]);
    const ja=window.__I18N?.lang==='ja';
    button.textContent=name;
    button.title=window.__T('切换角色');
    button.setAttribute('aria-label',ja?'キャラクターを切り替える（現在は'+name+'）':'切换角色，当前'+name);
  }
  function showChoice(id) {
    if (shown===id) return;
    shown=id;
    button.style.setProperty('--member-color',members[id][1]);
    labelChoice();
  }
  showChoice(byKey.get(me.avatar) || ids[0]);
  window.addEventListener('langchange',labelChoice);
  button.onclick = () => {
    const next = ids[(ids.indexOf(shown)+1)%ids.length];
    me.avatar=next.toLowerCase();
    showChoice(next);
    try { localStorage.setItem(storageKey,me.avatar); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('avatar')) {
      url.searchParams.set('avatar',me.avatar);
      history.replaceState(history.state,'',url);
    }
    window.__syncPres?.();
  };
  button.hidden=false;
  // A fast room join can finish before the local concert pack decodes.
  if (me.avatar && window.__inRoom?.()) window.__syncPres?.();
  const sides = ['L', 'R'], digits = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
  const joints = ['Hips', 'Spine2', 'Head'];
  for (const side of sides) {
    for (const bone of ['Arm','ForeArm','Hand','UpLeg','Leg','Foot']) joints.push(side + bone);
    for (const digit of digits) for (let i = 1; i <= 3; i++) joints.push(side + digit + i);
  }
  const index = Object.fromEntries(joints.map((name,i) => [name,i]));
  // Collapse secondary chains onto the bone that moves their attachment.
  function joint(bone) {
    for (let b = bone; b; b = b.parent) {
      if (b.name in index) return index[b.name];
      if (['Spine','Spine1','Neck'].includes(b.name)) return index.Spine2;
    }
    return index.Hips;
  }
  const root = new T.Group();
  root.name = 'MyGO audience';
  const rows = 256, width = (joints.length+1) * 4;
  const data = new Float32Array(rows * width * 4);
  const palette = new T.DataTexture(data, width, rows, T.RGBAFormat, T.FloatType);
  palette.magFilter = palette.minFilter = T.NearestFilter;
  palette.generateMipmaps = false;

  // A small screen-facing halo follows the projected length of the light stick.
  // Depth testing keeps it behind nearer rows, and the stage needs no extra lights.
  const lights = [0,1].map(()=>({center:V(), axis:V(), color:new T.Color(), strength:0}));
  const halos = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const haloAttribute = name => {
    const attr = new T.InstancedBufferAttribute(new Float32Array(rows*2*3),3);
    attr.setUsage(T.DynamicDrawUsage);
    halos.setAttribute(name,attr);
    return attr;
  };
  const centers = haloAttribute('centerPos'), axes = haloAttribute('stickAxis'), colors = haloAttribute('tint');
  const glow = new T.Mesh(halos,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 centerPos, stickAxis, tint;
      varying vec3 glowColor;
      varying vec2 offset;
      varying float span;
      void main(){
        vec4 p=modelViewMatrix*vec4(centerPos,1.);
        vec3 facing=mat3(modelViewMatrix)*stickAxis;
        vec2 a=facing.xy;
        span=.127*length(a);
        vec2 y=span>.0001?normalize(a):vec2(0.,1.);
        offset=position.xy*vec2(.55,.55+2.*span);
        p.xy+=vec2(y.y,-y.x)*offset.x+y*offset.y;
        // Follow the rod's depth as it tilts towards and away from the camera.
        float along=clamp(offset.y/max(.001,length(a)),-.13,.13);
        p.z+=.034+facing.z*along+.06*abs(facing.z);
        gl_Position=projectionMatrix*p;
        glowColor=tint;
      }`,
    fragmentShader:`
      varying vec3 glowColor;
      varying vec2 offset;
      varying float span;
      void main(){
        vec2 r=vec2(offset.x,max(0.,abs(offset.y)-span));
        float d=dot(r,r);
        float opacity=.40*exp(-d*800.)+.14*exp(-d*83.);
        gl_FragColor=vec4(glowColor,opacity);
      }`
  }));
  glow.name='Penlight halos';
  glow.frustumCulled=false;
  glow.renderOrder=2;
  const wash = new T.Vector4();
  const floor = new T.Mesh(new T.PlaneGeometry(17,10),new T.ShaderMaterial({
    uniforms:{wash:{value:wash}},
    vertexShader:`varying vec2 v;void main(){
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;uniform vec4 wash;
    void main(){
      float x=v.x*2.-1., z=1.-v.y;
      float pool=exp(-3.2*z*z)*(1.-smoothstep(.55,1.,abs(x)));
      float streak=pow(.5+.5*cos((x*(1.-.15*z)+.06*z)*27.),6.);
      vec3 tint=mix(vec3(.03,.27,.44),vec3(.21,.14,.43),v.x);
      vec3 light=tint*pool*(.16+.045*streak)*wash.x;
      gl_FragColor=vec4(light,1.);
    }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.set(0,.002,4.);
  floor.renderOrder=-3;
  floor.name='House spill';
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      void main(){gl_FragColor=vec4(.005,.009,.028,.72*exp(-18.*dot(p,p)));}`
  }),rows);
  shadows.renderOrder=-2;
  shadows.name='Audience contact shadows';
  shadows.frustumCulled=false;
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const shadow = new T.Object3D();
  shadow.rotation.x=-Math.PI/2;
  // Haze behind the last row. The single-sided plane is invisible to the
  // camera at the back of the room, so it cannot veil the band.
  const haze = new T.Mesh(new T.PlaneGeometry(24,9),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{wash:{value:wash}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec4 wash;
      void main(){
        float x=2.*v.x-1., y=v.y;
        float spread=exp(-11.*(y-.27)*(y-.27))*smoothstep(.0,.16,y);
        float beam=x*(1.22-.37*y)+.024*sin(.51*wash.w);
        float streak=pow(.5+.5*cos(26.*beam),9.);
        vec3 tint=mix(vec3(.21,.18,.56),vec3(.035,.34,.54),v.x);
        float mist=spread*(.11+.12*streak)*(1.-smoothstep(.65,1.,abs(x)));
        gl_FragColor=vec4(tint*mist*wash.z,1.);
      }`
  }));
  haze.rotation.y=Math.PI;
  haze.position.set(0,4.5,8.3);
  haze.name='Rear wash';
  haze.renderOrder=-4;
  root.add(glow,shadows,floor,haze);
  function beginLight() {
    lights[0].strength=lights[1].strength=0;
  }
  function writeLight(k, parent) {
    for (const light of lights) {
      const {center,axis,color,strength}=light;
      if (strength>0) {
        if (parent) {
          center.applyMatrix4(parent);
          axis.transformDirection(parent);
        }
        const j=halos.instanceCount++;
        centers.setXYZ(j,center.x,center.y,center.z);
        axes.setXYZ(j,axis.x,axis.y,axis.z);
        colors.setXYZ(j,color.r,color.g,color.b);
      }
      center.toArray(data,k);
      data[k+3]=strength;
      color.toArray(data,k+4);
      k+=8;
    }
    shadow.position.copy(sphere.center);
    const stretch = 1+Math.min(.6,Math.max(0,shadow.position.y-1.1));
    shadow.position.y=.004;
    shadow.position.z+=.08;
    shadow.scale.set(1.15*stretch,.71*stretch,1);
    shadow.updateMatrix();
    shadows.setMatrixAt(used-1,shadow.matrix);
  }

  function materialFor(src, part, morph) {
    const mat = new T.MeshBasicMaterial({
      map:src.map, side:src.side, transparent:src.transparent,
      depthWrite:src.depthWrite, alphaTest:src.alphaTest
    });
    if (!src.alphaTest && !src.transparent) mat.defines = { AUDIENCE_OPAQUE:1 };
    if (morph) mat.defines = {...mat.defines, AUDIENCE_EXPRESSION:1};
    if (/^eye/i.test(part)) mat.defines = {...mat.defines, AUDIENCE_EYES:1};
    if (!/^body/i.test(part)) mat.defines = {...mat.defines, AUDIENCE_HEAD:1};
    // Share the stage's painted shadow map and cel thresholds without
    // modifying its material or creating duplicate textures for each row.
    const native = {uniforms:{},fragmentShader:''};
    src.onBeforeCompile(native);
    const tone = native.uniforms;
    mat.onBeforeCompile = program => {
      program.uniforms.inkTone = tone.inkTone || {value:src.map};
      program.uniforms.celInfo = tone.celInfo || {value:new T.Vector4(-.3,.03,.3,.85)};
      program.uniforms.skinTint = tone.skinTint || {value:1};
      program.uniforms.house = {value:wash};
      program.uniforms.audienceBones = {value:palette};
      program.vertexShader = `
        attribute vec4 fanJoints, fanWeights;
        attribute vec4 fanInfo;
        #ifdef AUDIENCE_EXPRESSION
          attribute vec3 fanBlink, fanCheer;
        #endif
        uniform highp sampler2D audienceBones;
        varying vec3 fanPosition, fanNormal, fanSpill;
        varying float fanLevel;
        vec3 stickSpill(vec4 src,vec3 color,vec3 n,vec3 p){
          if (src.w<=0.) return vec3(0.);
          vec3 d=src.xyz-p;
          float r2=max(.001,dot(d,d));
          float incidence=.29+.71*max(0.,dot(n,d*inversesqrt(r2)));
          return color*(src.w*incidence/(1.+15.*r2));
        }
        mat4 jointAt(float joint) {
          vec2 p = vec2((joint*4.0 + 0.5) / ${width}.0, fanInfo.x);
          vec2 stepX = vec2(1.0 / ${width}.0,0.0);
          return mat4(texture2D(audienceBones,p),texture2D(audienceBones,p+stepX),
                      texture2D(audienceBones,p+stepX*2.),texture2D(audienceBones,p+stepX*3.));
        }
      ` + program.vertexShader.replace('#include <begin_vertex>', `
        mat4 pose = jointAt(fanJoints.x)*fanWeights.x;
        if (fanWeights.y>0.) pose += jointAt(fanJoints.y)*fanWeights.y;
        if (fanWeights.z>0.) pose += jointAt(fanJoints.z)*fanWeights.z;
        if (fanWeights.w>0.) pose += jointAt(fanJoints.w)*fanWeights.w;
        vec3 p = position;
        #ifdef AUDIENCE_EXPRESSION
          p += fanBlink*fanInfo.z + fanCheer*fanInfo.w;
        #endif
        vec3 transformed = (pose * vec4(p,1.)).xyz;
        #ifdef AUDIENCE_EYES
          if (fanInfo.z > .78) transformed = vec3(0.,-50.,0.);
        #endif
        #ifdef AUDIENCE_HEAD
          if (fanInfo.z < 0.) transformed = vec3(0.,-50.,0.);
        #endif
        // Joint transforms include non-uniform stretch. The cofactors
        // transform normals like an inverse transpose, up to normalization.
        mat3 m = mat3(pose);
        vec3 n = normal.x*cross(m[1],m[2]) + normal.y*cross(m[2],m[0]) + normal.z*cross(m[0],m[1]);
        n *= inversesqrt(max(dot(n,n),1.e-8));
        fanNormal = n;
        fanPosition = transformed;
        fanLevel = fanInfo.y;
        mat4 sticks = jointAt(${joints.length}.0);
        fanSpill = stickSpill(sticks[0],sticks[1].rgb,n,transformed)
                 + stickSpill(sticks[2],sticks[3].rgb,n,transformed);
      `);
      program.fragmentShader = `
        varying vec3 fanPosition, fanNormal, fanSpill;
        varying float fanLevel;
        uniform vec4 house, celInfo;
        uniform sampler2D inkTone;
        uniform float skinTint;
      ` + program.fragmentShader.replace('#include <envmap_fragment>', `
          #ifdef AUDIENCE_OPAQUE
            diffuseColor.a = 1.0;
          #endif
          vec3 n = normalize(fanNormal);
          #ifdef DOUBLE_SIDED
            if (!gl_FrontFacing) n = -n;
          #endif
          // Keep the stage-facing key, with soft fill from the house
          // behind the audience. Shade the actual pixel, not triangle corners.
          vec3 view = normalize(cameraPosition-fanPosition);
          vec3 keyDir = normalize(vec3(-.28-.075*fanPosition.x,.64,-1.));
          float nl = dot(n,keyDir);
          float key = smoothstep(-.35,.38,nl);
          float shade = smoothstep(celInfo.x-.07,celInfo.y+.09,nl);
          vec3 low = texture2D(inkTone,vUv).rgb;
          vec3 base = mix(outgoingLight,low,(1.-shade)*.55*skinTint);
          float frontRow = 1.-smoothstep(.65,7.,fanPosition.z);
          float top = smoothstep(.07,1.8,fanPosition.y);
          float level = (.76+.24*frontRow)*(.80+.20*top)*fanLevel;
          vec3 fill = vec3(.46,.49,.57)*(.77+.23*house.x);
          vec3 light = fill + vec3(.29,.30,.31)*key*house.y;
          float wing = smoothstep(-4.,4.,fanPosition.x);
          vec3 tint = mix(vec3(.42,.78,1.),vec3(.74,.62,1.),wing);
          float edge = 1.-clamp(abs(dot(n,view)),0.,1.);
          vec3 rim = tint * edge*edge * (.045+.11*max(nl,0.)+.055*max(n.y,0.))*house.z;
          vec3 spill = fanSpill/(vec3(1.)+1.35*fanSpill);
          outgoingLight = min(vec3(.98),(base*light+rim)*level + spill*(base*.38+.13));
        `);
    };
    return mat;
  }

  // Read the T pose once, before the first performance sample. Never modify the cast.
  function batch(id) {
    const c = cast[id], rest = {};
    c.mesh.updateMatrixWorld(true);
    for (const name of joints) rest[name] = V().setFromMatrixPosition(c.byName[name].matrixWorld);
    const info = new T.InstancedBufferAttribute(new Float32Array(rows*4),4);
    info.setUsage(T.DynamicDrawUsage);
    const meshes = c.skins.map(skin => {
      const src = skin.geometry, attr = src.attributes;
      const g = new T.InstancedBufferGeometry();
      for (const key of ['position','normal','uv']) g.setAttribute(key, attr[key]);
      g.setIndex(src.index);
      const map = skin.skeleton.bones.map(joint);
      const remap = Uint8Array.from(attr.skinIndex.array, j => map[j]);
      g.setAttribute('fanJoints',new T.BufferAttribute(remap,4));
      g.setAttribute('fanWeights',attr.skinWeight);
      g.setAttribute('fanInfo',info);
      g.instanceCount = 0;
      // The face channels are sparse. Combine the two eyelids and keep a
      // separate mouth shape so audience expressions never sample the singer.
      const face = c.faces.find(f => f.skin===skin);
      if (face) {
        for (const [key,channels] of [['fanBlink',[0,1]],['fanCheer',[14,18]]]) {
          const delta = new Float32Array(attr.position.count*3);
          for (const ch of channels) {
            const shape = src.morphAttributes.position[face.active.indexOf(ch)];
            if (shape) for (let i=0; i<delta.length; i++) delta[i]+=shape.array[i];
          }
          g.setAttribute(key,new T.BufferAttribute(delta,3));
        }
      }
      const mesh = new T.Mesh(g, materialFor(skin.material,skin.name,!!face));
      mesh.name = id+' · '+skin.name;
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    });
    return {rest, info, meshes, count:0};
  }
  const batches = Object.fromEntries(ids.map(id => [id,batch(id)]));
  const up = V(0,1,0), right = V(1,0,0), front = V(0,0,1);
  const pose = Object.fromEntries(joints.map(name => [name,new T.Matrix4()]));
  const scale = V(), offset = V(), axis = V(), basis = V(), diff = V();
  const swing = Q(), rot = Q(), yaw = Q(), torso = Q(), head = Q(), wrist = Q();
  const neck = V(), headPos = V(), origin = V(), shoulder = V(), ankle = V(), palm = V(), elbow = V();
  const tip = V(), dir = V(), bend = V(), world = new T.Matrix4();
  let rest, size, used = 0;

  // All native vertices are in the same bind coordinates. Position each joint at
  // its target, then rotate and stretch only along the length of the segment.
  function place(name, target, rotation, sx=size, sy=size) {
    const m = pose[name];
    m.compose(offset.set(0,0,0),rotation,scale.set(sx,sy,size));
    m.setPosition(offset.copy(target).sub(diff.copy(rest[name]).applyMatrix4(m)));
    return m;
  }
  function segment(name, child, from, to, frame, horizontal) {
    axis.subVectors(rest[child],rest[name]);
    const length = axis.length();
    axis.normalize().applyQuaternion(frame);
    basis.subVectors(to,from);
    const stretch = basis.length()/length;
    rot.copy(frame);
    if (stretch > .001) rot.premultiply(swing.setFromUnitVectors(axis,basis.normalize()));
    return place(name,from,rot,horizontal?stretch:size,horizontal?size:stretch);
  }
  const curl = new T.Matrix4(), pivot = new T.Matrix4();
  const thumbFist = [0,.60,-.28,-.08], thumbGrip = [0,.56,-.12,-.11];
  function fingers(side, s, grip, pointing, fist, rail) {
    for (const digit of digits) {
      let parent = pose[side+'Hand'];
      const thumb = digit==='Thumb';
      const angle = pointing && digit==='Index' ? .035 : fist ? 1.44 : grip||pointing ? 1.10 : .21;
      for (let i=1; i<=3; i++) {
        const name = side+digit+i, p = rest[name];
        if (thumb) {
          curl.makeRotationZ(s*(grip ? (fist?thumbFist:thumbGrip)[i] : .08));
          curl.multiply(pivot.makeRotationY(-s*(grip ? (i===1?.40:.72) : .14)));
        } else if (rail) curl.makeRotationZ(s*[0,.54,.72,.62][i]);
        else curl.makeRotationZ(s*angle*(i===1?.81:i===2?1.24:.91));
        pose[name].copy(parent).multiply(pivot.makeTranslation(p.x,p.y,p.z))
          .multiply(curl).multiply(pivot.makeTranslation(-p.x,-p.y,-p.z));
        parent = pose[name];
      }
    }
  }
  function body(hip, chest, look, facing, lean, nod) {
    yaw.setFromAxisAngle(up, Math.PI-facing);
    axis.subVectors(chest,hip).normalize();
    torso.setFromUnitVectors(up,axis).multiply(yaw);
    head.setFromUnitVectors(up,look).multiply(yaw);
    head.multiply(rot.setFromAxisAngle(up,lean)).multiply(rot.setFromAxisAngle(right,nod));
    // Fit the shorter native torso between the game pelvis and shoulders.
    origin.copy(chest).addScaledVector(axis,-.048*size);
    origin.addScaledVector(diff.copy(front).applyQuaternion(torso),.022*size);
    const center = diff.copy(rest.LArm).lerp(rest.RArm,.5);
    origin.addScaledVector(center.applyQuaternion(torso),-size);
    const spine = pose.Spine2.compose(origin,torso,scale.setScalar(size));
    neck.set(0,1.259,-.012).applyMatrix4(spine);
    place('Head',headPos.copy(rest.Head).sub(diff.set(0,1.259,-.012))
      .multiplyScalar(size).applyQuaternion(head).add(neck),head);
    place('Hips',hip,rot.copy(yaw).slerp(torso,.33));
  }
  function leg(side, knee, foot, footQ) {
    const hip = tip.copy(rest[side+'UpLeg']).applyMatrix4(pose.Hips);
    segment(side+'UpLeg',side+'Leg',hip,knee,yaw,false);
    segment(side+'Leg',side+'Foot',knee,foot,yaw,false);
    place(side+'Foot',foot,footQ);
  }
  // The gameplay wrist describes the front of the fist. Solve to that
  // knuckle from the avatar's own shoulder, keeping both bone lengths.
  const gripOffset = .074, bumpEnd = V(), bumpElbow = V();
  function bump(l, side) {
    const a = rest[side+'Arm'].distanceTo(rest[side+'ForeArm'])*size;
    const b = rest[side+'ForeArm'].distanceTo(rest[side+'Hand'])*size + gripOffset*size;
    dir.subVectors(l.W,shoulder);
    // Side seats aim diagonally across the chest. Ease to the same
    // reach there, leaving about five degrees of flexion at contact.
    const limit = (a+b)*.999;
    const distance = T.MathUtils.lerp(dir.length(),limit,l.bumpReach*l.bumpReach);
    const d = T.MathUtils.clamp(distance,Math.abs(a-b)+.001,limit);
    dir.normalize();
    const along = (a*a-b*b+d*d)/(2*d);
    bend.set(.55*l.s,-1,.05);
    bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    bumpElbow.copy(shoulder).addScaledVector(dir,along)
      .addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    elbow.lerp(bumpElbow,l.bumpWeight);
    bumpEnd.copy(shoulder).addScaledVector(dir,d);
    return bumpEnd.lerp(l.W,1-l.bumpWeight);
  }
  // Start held arms reaching forward, so raising them does not force
  // a half-turn through the wrist or elbow of the skinned mesh.
  const gripFrames = sides.map((_,i) => {
    const s = 2*i-1;
    return Q().setFromAxisAngle(up,s*Math.PI/2).multiply(Q().setFromAxisAngle(right,-1.12));
  });
  const armFrame = Q(), openTurn = Q();
  const handFrame = new T.Matrix4(), handY = V(), handZ = V();
  function arm(side, s, end, grip, pointing, pointingDir, rod, rail = 0, upright = true, clap = 0) {
    dir.subVectors(end,elbow).normalize();
    if (pointing) dir.copy(pointingDir).normalize();
    if (rod) {
      // Fold the fingers across the shaft. In bind space they run along ±X
      // and curl towards -Y, with the index finger on the +Z side.
      handZ.copy(rod).normalize();
      const along = dir.dot(handZ);
      dir.addScaledVector(handZ,-along);
      // The forearm may cross the stick axis mid-swing. Keep the back
      // of the hand on the outside while the elbow moves across the chest.
      local.copy(right).applyQuaternion(torso).cross(handZ);
      if (upright && local.lengthSq()>.01) {
        local.normalize();
        dir.addScaledVector(local,Math.max(0,.37-dir.dot(local)));
      } else if (dir.lengthSq()<.24) {
        const bias = .55*(1.-T.MathUtils.smoothstep(dir.lengthSq(),.01,.24));
        local.copy(front).applyQuaternion(torso);
        if (Math.abs(local.dot(handZ))>.9) local.copy(right).multiplyScalar(-s).applyQuaternion(torso);
        local.addScaledVector(handZ,-local.dot(handZ)).normalize();
        dir.addScaledVector(local,bias);
      }
      dir.normalize().addScaledVector(handZ,along*.79).normalize();
      handY.crossVectors(handZ,basis.copy(dir).multiplyScalar(-s)).normalize();
      handZ.crossVectors(basis,handY).normalize();
      wrist.setFromRotationMatrix(handFrame.makeBasis(basis,handY,handZ));
    } else {
      // Start empty hands from a forward-reaching pronated frame instead of
      // the sideways palms-down T pose, turning palms inward for claps/idle.
      local.copy(up).applyQuaternion(torso);
      const down = T.MathUtils.smoothstep(-dir.dot(local),-.05,.75);
      const inward = Math.max(down,clap,grip?.75:0);
      const supination = (-.45-.70*inward)*(1-rail);
      armFrame.copy(torso)
        .multiply(rot.setFromAxisAngle(up,s*Math.PI/2))
        .multiply(openTurn.setFromAxisAngle(right,supination));
      basis.copy(right).multiplyScalar(-s).applyQuaternion(armFrame);
      wrist.setFromUnitVectors(basis,dir).multiply(armFrame);
    }
    if (rail) {
      // Lay the palm across the top of the rail and fold the fingers on the stage side.
      wrist.slerp(rot.setFromAxisAngle(up, -s*Math.PI/2),rail);
      dir.lerp(basis.set(0,0,-1),rail).normalize();
    }
    palm.copy(end).addScaledVector(dir,-size*(grip?gripOffset:.049));
    if (rail) {
      palm.y+=.048*rail;
      palm.z-=.026*rail;
    }
    if (rod) palm.addScaledVector(handY,.019*size);
    const frame = !rod ? armFrame : upright ? armFrame.multiplyQuaternions(torso, gripFrames[s>0?1:0]) : torso;
    segment(side+'Arm',side+'ForeArm',shoulder,elbow,frame,true);
    segment(side+'ForeArm',side+'Hand',elbow,palm,frame,true);
    place(side+'Hand',palm,wrist);
    fingers(side,s,grip,pointing,grip&&!rod,rail>.55);
  }

  function emit(batch, brightness, showHead, parent, clock, phase, cheer) {
    const cycle = 3.7 + .58*Math.cos(phase);
    const blink = 1 - T.MathUtils.smoothstep(Math.abs((clock+phase)%cycle-cycle*.5),.025,.112);
    batch.info.setXYZW(batch.count++, (used+.5)/rows, brightness, showHead?blink:-1,cheer);
    let k = used++*width*4;
    for (const name of joints) {
      const m = parent ? world.multiplyMatrices(parent,pose[name]) : pose[name];
      m.toArray(data,k);
      k+=16;
    }
    writeLight(k,parent);
  }

  const view = new T.Frustum(), projection = new T.Matrix4(), sphere = new T.Sphere(V(),1.38);
  const tracked = new Set(), avatars = new WeakMap(), hiddenRigs = new Map();
  const rod = V(), look = V(), footFrame = Q();
  let enabled = true, lastAudience = null;

  function setEnabled(on, audience = lastAudience) {
    enabled = !!on;
    root.visible = enabled;
    button.hidden = !enabled;
    if (enabled) return;
    tracked.clear();
    for (const [rig, bodyParts] of hiddenRigs) {
      for (const part of bodyParts) part.traverse(m => m.layers.enable(0));
      avatars.delete(rig);
    }
    hiddenRigs.clear();
    const crowd = audience?.userData?.avatars;
    if (crowd) {
      for (const part of crowd.original) part.visible = true;
      for (const helper of crowd.helpers) helper.layers.enable(0);
    }
  }

  function player(rig, facing, pid) {
    if (!enabled) return;
    if (!avatars.has(rig)) {
      const bodyParts = [rig.torso,rig.hairM,rig.headM,...rig.penGlows];
      for (const l of rig.limbs) bodyParts.push(l.upper,l.fore,l.hand,l.gripG,l.finger,l.thigh,l.shin,l.foot);
      // Keep logical visibility and original joints for name tags, camera and effects.
      for (const part of bodyParts) part.traverse(m => m.layers.disable(0));
      hiddenRigs.set(rig, bodyParts);
      avatars.set(rig,{rig,fallback:ids[0],seed:1});
    }
    const avatar = avatars.get(rig);
    // Stable on both clients, including circle NPCs created after prior sessions.
    if (avatar.pid!==pid) {
      const seed = Array.from(String(pid)).reduce((h,c) => (h*31+c.charCodeAt(0))>>>0,0);
      avatar.pid=pid;
      avatar.fallback=pid ? ids[seed%ids.length] : ids[0];
      avatar.seed=seed%127;
    }
    avatar.id=byKey.get(rig.avatar) || avatar.fallback;
    if (rig===me) showChoice(avatar.id);
    avatar.facing = facing || 0;
    tracked.add(avatar);
  }
  function drawPlayer({rig,id,facing,seed}, clock, scene) {
    if (!rig.torso.visible || !rig.torso.parent) return;
    const parent = rig.torso.parent;
    if (parent!==scene) parent.updateWorldMatrix(true,false);
    const transform = parent===scene ? null : parent.matrixWorld;
    sphere.center.copy(rig.hip);
    if (transform) sphere.center.applyMatrix4(transform);
    if (!view.intersectsSphere(sphere)) return;
    const batch = batches[id];
    beginLight();
    rest = batch.rest;
    size = 1.335;
    look.subVectors(rig.headM.position,rig.chest).normalize();
    body(rig.hip,rig.chest,look,facing,.051*Math.sin(clock*1.2+seed),-.067+.023*Math.sin(clock*2.3));
    for (const [i,l] of rig.limbs.entries()) {
      const side = sides[i];
      ankle.copy(l.T).addScaledVector(up,.058);
      leg(side,l.K,ankle,footFrame.copy(yaw).multiply(rot.setFromAxisAngle(right,l.foot.rotation.x)));
      shoulder.copy(rest[side+'Arm']).applyMatrix4(pose.Spine2);
      elbow.copy(l.E);
      const stick = rig.pens[i].visible ? rig.pens[i] :
        l.gripG.visible && l.gripG.name!=='Tomori fist' ? l.gripG : null;
      const axis = stick ? rod.copy(up).applyQuaternion(stick.quaternion) : null;
      if (stick) {
        const light = lights[i];
        light.center.copy(l.W).addScaledVector(axis,.18);
        light.axis.copy(axis);
        if (rig.pens[i].visible) {
          light.color.copy(rig.pMats[i].color);
          light.strength=.54;
        } else if (rig.uoRigs[i].g.visible || rig.peacocks[i]?.g.visible) {
          light.color.setHex(0xff822d);
          light.strength=.91;
        }
      }
      const rail = stick || l.finger.visible || l.gripG.visible ? 0 :
        1-T.MathUtils.smoothstep(Math.hypot(l.W.y-1.13,l.W.z-.22),.024,.136);
      const goal = l.bumpWeight ? bump(l,side) : l.W;
      arm(side,l.s,goal,!!stick||l.gripG.visible,l.finger.visible,diff.subVectors(l.tip,l.W),axis,rail,l.uprightGrip,l.clap||0);
    }
    const raised = Math.max(rig.limbs[0].W.y,rig.limbs[1].W.y)-rig.chest.y;
    const cheer = .12+.31*T.MathUtils.smoothstep(raised,-.2,.26);
    emit(batch,rig===window.__playerRig ? 1.06 : .91,rig.headM.visible,transform,clock,seed,cheer);
  }

  const hip = V(), chest = V(), knee = V(), end = V(), local = V(), step = V();
  // Changing your own avatar must not reshuffle the other seats.
  const frontRow = ids.filter(id => id!==shown);
  const seats = [1,3,0,2,1,2,0,3,0];
  function drawExtra(i, state, crowd, clock) {
    const {o,x,z,jump,held} = state;
    if (jump < -3 || crowd.hidden.has(i)) return;
    sphere.center.set(x,jump+o.h*.91,z);
    if (!view.intersectsSphere(sphere)) return;
    const member = o.front ? frontRow[seats[i]] : null;
    const batch = batches[member || ids[(i*3+Math.floor(i/7)+1)%5]];
    rest = batch.rest;
    size = o.h;
    beginLight();
    const phase = clock*(1.65+.53*o.ph) + 6.28*o.ph;
    const sway = Math.sin(phase);
    const facing = Math.atan2(-x,z+4.7)*.72;
    hip.set(x,jump+size*.901,z);
    chest.set(x+sway*.038,jump+size*1.272,z-.018);
    look.subVectors(chest,hip).normalize();
    body(hip,chest,look,facing,.093*Math.cos(.62*phase),-.118+.04*sway);
    for (let j=0; j<2; j++) {
      const side = sides[j], s=j*2-1;
      local.set(.104*s*size,.083*size,.042*s).applyAxisAngle(up,-facing);
      ankle.set(x,jump,z).add(local);
      knee.copy(rest[side+'Leg']).applyQuaternion(yaw).multiplyScalar(size);
      knee.add(step.set(x+.024*s,jump,z-.022));
      leg(side,knee,ankle,yaw);
      shoulder.copy(rest[side+'Arm']).applyMatrix4(pose.Spine2);
      const live = held && s===o.side;
      const helper = crowd.helpers[1-j];
      const support = o.lf===-s && helper?.visible ? helper : null;
      if (live) {
        const mat = crowd.pens.instanceMatrix.array, k = 16*i;
        rod.fromArray(mat,k+4).normalize();
        end.fromArray(mat,k+12).addScaledVector(rod,-.132);
        const light=lights[j];
        light.center.fromArray(mat,k+12).addScaledVector(rod,.036);
        light.axis.copy(rod);
        crowd.pens.getColorAt(i,light.color);
        light.strength=.55;
      } else if (support) {
        end.copy(up).applyQuaternion(support.quaternion).multiplyScalar(.5*support.scale.y).add(support.position);
      } else {
        end.set(.207*s,-.435,-.099+.04*sway).multiplyScalar(size).applyAxisAngle(up,-facing).add(hip);
        end.y += size*.321;
      }
      // Solve the elbow with a stable outward bend, preserving the simulator's grip.
      axis.subVectors(end,shoulder);
      const d = axis.length();
      axis.normalize();
      bend.set(s*.68,live?-.8:-.12,.84).applyAxisAngle(up,-facing);
      bend.addScaledVector(axis,-axis.dot(bend)).normalize();
      elbow.lerpVectors(shoulder,end,.5).addScaledVector(bend,Math.sqrt(Math.max(.001,.052*size*size-.25*d*d)));
      arm(side,s,end,live,false,null,live?rod:null);
    }
    const cheer = held ? .28+.25*Math.sin(phase*3.6) : .11;
    emit(batch,.84+.098*o.ph-.019*Math.max(0,z-1.),true,null,clock,o.ph*8,cheer);
  }
  function draw(scene, camera, audience, clock, cues) {
    lastAudience = audience;
    if (!enabled) return;
    if (!root.parent) scene.add(root);
    const crowd = audience.userData.avatars;
    if (crowd) {
      if (!crowd.lit) {
        crowd.rail.color.setHex(0x3b526d);
        crowd.pens.geometry.dispose();
        crowd.pens.geometry=new T.CylinderGeometry(.016,.016,.34,10);
        crowd.pens.material.onBeforeCompile = program => {
          program.fragmentShader = program.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\n diffuseColor.rgb = min(vec3(1.), .085 + diffuseColor.rgb*1.14);');
        };
        crowd.pens.material.needsUpdate=true;
        crowd.lit=true;
      }
      for (const part of crowd.original) part.visible=false;
      for (const helper of crowd.helpers) helper.layers.disable(0);
    }
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    used=halos.instanceCount=0;
    const {house,front,rim,side,phase} = cues;
    const ambientOnly=window.__biliOn&&window.__hideLights;
    haze.visible=floor.visible=!ambientOnly&&!cues.ownStage;
    if (ambientOnly) wash.set(.94,.82,.72,0);
    else wash.set(.88+.30*house,.86+.24*front,.82+.32*rim+.22*side,phase);
    for (const batch of Object.values(batches)) batch.count=0;
    for (const avatar of tracked) if (used<rows) drawPlayer(avatar,clock,scene);
    tracked.clear();
    if (crowd && audience.visible) {
      for (const [i,state] of crowd.points.entries()) if (state && used<rows) drawExtra(i,state,crowd,clock);
    }
    for (const batch of Object.values(batches)) {
      batch.info.needsUpdate = true;
      for (const m of batch.meshes) {
        m.visible = batch.count>0;
        m.geometry.instanceCount = batch.count;
      }
    }
    shadows.count=used;
    shadows.instanceMatrix.needsUpdate=true;
    centers.needsUpdate=axes.needsUpdate=colors.needsUpdate=true;
    glow.visible=halos.instanceCount>0;
    palette.needsUpdate = true;
  }
  return {player,draw,setEnabled};
};
