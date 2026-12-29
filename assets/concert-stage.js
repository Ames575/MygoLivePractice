// Shared stage 00001. Keep the two supplied monitor formats here so the
// simulator can mount either set without waiting for a browser media event.
// The immutable show modules still provide effects, audience and band rigs.
import {createScreenVideo} from './concert-video.js?v=1';

export async function makeConcertStage(T,base,scene,id,step){
  const mygo=id==='mayoiuta';
  const shared=mygo?'export/stage_shared/':'export/scene/stage_shared/';
  const model=shared+(mygo?'stage_shared.glb':'FIRE_BIRD_stage.glb');
  const videoPath='export/video/'+(mygo?'489_':'187_');
  const manager=new T.LoadingManager();
  manager.setURLModifier(path=>{
    if(/^(blob:|data:)/.test(path))return path;
    const url=new URL(path,base);
    if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))throw Error('Unexpected stage asset '+path);
    return url.href;
  });
  const controller=new AbortController();
  async function read(path,type){
    const response=await fetch(new URL(path,base),{signal:controller.signal});
    if(!response.ok)throw Error(path+' HTTP '+response.status);
    return response[type]();
  }

  async function loadStage(){
    const bytes=await step('GLB download',read(model,'arrayBuffer'));
    const loader = new T.GLTFLoader(manager);
    // The export contains both a source hierarchy and a prefab of the same stage.
    // Only the source has all 27 lamp heads. Node 0 also occurs as a stray root.
    loader.register(parser => ({
      name: 'StageRoot',
      beforeRoot() {
        // Use the ordinary image loader for these embedded PNGs. A pending
        // createImageBitmap cannot be cancelled and holds the entire parse.
        parser.textureLoader = new T.TextureLoader(manager);
        const doc = parser.json;
        doc.scenes[doc.scene].nodes = doc.scenes[doc.scene].nodes.filter(
          id => doc.nodes[id].name === 'BG_05_29_01'
        );
      }
    }));
    const result = await step('GLB decode',new Promise((resolve,reject)=>{
      loader.parse(bytes,new URL(shared,base).href,resolve,reject);
    }));
    const stage = result.scene.children[0];
    if (!stage) throw new Error('Missing stage BG_05_29_01');
    return stage;
  }

  // A slow fixture decal or LED mask must not delay the geometry either.
  // A neutral texel is valid even if these optional downloads never finish.
  let disposed=false, revision=0;
  function detail(name,gray){
    const image=new Image(),canvas=document.createElement('canvas');
    canvas.width=canvas.height=1;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=gray;
    ctx.fillRect(0,0,1,1);
    const map=new T.CanvasTexture(canvas);
    image.onload=()=>{
      if(disposed)return;
      map.image=image;
      map.needsUpdate=true;
      revision++;
      performance.mark(id+':'+name);
    };
    image.onerror=()=>console.warn('Stage texture unavailable',id,name);
    image.src=new URL(shared+'textures/'+name+'.webp',base).href;
    return map;
  }

  function panel(name, led, x, y, repeat = 1) {
    const uniforms = {
      source: {value: null},
      led: {value: led},
      cells: {value: new T.Vector2(x, y)},
      tint: {value: new T.Color()},
      mode: {value: 0},
      brightness: {value: 0},
      contrast: {value: 0},
      fade: {value: 15},
      repeatX: {value: repeat}, scroll: {value: 0}
    };
    const material = new T.ShaderMaterial({
      name, uniforms, defines: {STAGE_489:mygo}, side: T.DoubleSide, extensions: {derivatives: true},
      vertexShader: `
        varying vec2 screenUV;
        varying float distanceToScreen;
        void main() {
          screenUV = uv;
          vec4 viewPos = modelViewMatrix * vec4(position, 1.);
          distanceToScreen = length(viewPos.xyz);
          gl_Position = projectionMatrix * viewPos;
        }`,
      fragmentShader: `
        uniform sampler2D source, led;
        uniform vec2 cells;
        uniform vec3 tint;
        uniform int mode;
        uniform float brightness, contrast, fade, repeatX, scroll;
        varying vec2 screenUV;
        varying float distanceToScreen;
        void main() {
          vec2 p = screenUV;
          if (mode == 2) p.y = 1. - p.y; // render targets use bottom-left origin
          #ifdef STAGE_489
            if (repeatX > 1.) p.x = fract(p.x * repeatX);
          #else
            if (mode == 4) {
              float dir = mod(floor(p.y * 7.), 2.) * 2. - 1.;
              p.x = fract(5. * p.x + scroll * dir);
            }
          #endif
          vec3 rgb = mode == 0 ? tint : texture2D(source, p).rgb;
          #ifdef STAGE_489
          if (mode == 1 || mode == 2) rgb *= tint;
          // Keep the shadow detail in the starfield, even on high-contrast cues.
          rgb *= exp2(brightness) * (1. + contrast * (rgb - .5));
          rgb = clamp(rgb, 0., 1.);
          #else
          rgb = clamp(rgb + contrast * (rgb - .5), 0., 1.) * (0.71 + brightness);
          #endif
          // Fade out the LED mask both by distance and below pixel resolution.
          vec2 cell = screenUV * cells;
          vec2 size = fwidth(cell);
          float weight = (1. - smoothstep(fade * .5, fade, distanceToScreen))
                       * (1. - smoothstep(.32, .92, max(size.x, size.y)));
          vec3 mask = texture2D(led, fract(cell)).rgb;
          rgb *= 1. + weight * .48 * (mask - .52);
          gl_FragColor = sRGBToLinear(vec4(rgb, 1.));
          #include <encodings_fragment>
        }`
    });
    function cue(params, mode, source) {
      uniforms.mode.value = mode;
      uniforms.source.value = source;
      uniforms.tint.value.fromArray(params.rgb);
      uniforms.brightness.value = params.brightness;
      uniforms.contrast.value = params.contrast;
      uniforms.fade.value = mygo ? Math.max(.001, params.fade) : params.fade || 10;
    }
    return {material, uniforms, cue};
  }

  function subCamera(data) {
    const camera = new T.PerspectiveCamera(data.fov, 16 / 9, data.near, data.far);
    const halfTurn = new T.Quaternion(0, 1, 0, 0);
    const v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    const deg = Math.PI / 180;
    const rotation = (a, i) => q.setFromEuler(e.set(a[i] * deg, -a[i+1] * deg, -a[i+2] * deg, 'YXZ'));
    const mirror = a => v.set(-a[0], a[1], a[2]);
    return time => {
      const at = time + (mygo ? 1e-7 : 0);
      const track = data.tracks.find(t => t.start <= at && at < t.end);
      if (track) {
        const index = Math.min(track.frames.length - 1, Math.round((time - track.start) * 60));
        const f = track.frames[index];
        camera.quaternion.copy(rotation(track.euler, 0));
        camera.position.copy(mirror(f).applyQuaternion(camera.quaternion)).add(mirror(track.pos));
        camera.quaternion.multiply(rotation(f, 3));
      } else {
        const [x, y, z, w] = data.rot;
        camera.position.copy(mirror(data.pos));
        camera.quaternion.set(x, -y, -z, w);
      }
      camera.quaternion.multiply(halfTurn);
      return camera;
    };
  }

  const [root,data]=await Promise.all([
    loadStage(),step('monitors',read('data/stage/monitors.json','json'))
  ]).finally(()=>controller.abort());
  if(!data?.events?.length||!data.sub?.tracks)throw Error('Missing monitor tracks');
  const fixture=detail('BG_01_spotlight_basecolor','#808080'),led=detail('LED_blank','#858585');
  const bgColor = new T.Color(1, 1, 1);
  const lamp = new T.MeshBasicMaterial({map: fixture, side: T.DoubleSide});
  fixture.flipY = false;
  fixture.encoding = T.sRGBEncoding;
  lamp.color = bgColor;
  const screen = panel('Main screen', led, mygo ? 200 : 256, mygo ? 150 : 144);
  const stairs = panel('Stair screen', led, 250, 56, mygo ? 10 : 1);
  const edge = panel('Stair edge', led, 250, 56);
  const screens = [];
  let bands;
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.userData.name || mesh.name;
    if (name === 'BG_01_stage_spotlight_head_00' || name === 'PR_stage_Hakouma') {
      // Source templates at the origin are not instances in the show.
      mesh.visible = false;
    } else if (name.startsWith('BG_01_stage_spotlight_')) {
      mesh.material = lamp;
    } else if (name.startsWith('BG_01_main_screen_')) {
      mesh.material = screen.material;
      screens.push(mesh);
    } else if (name === 'BG_01_stage_step_screen') {
      bands = mesh.material.map;
      mesh.material = stairs.material;
    } else if (name === 'BG_01_stage_step_egg_light') {
      mesh.material = edge.material;
    } else {
      const mat = mesh.material;
      mat.color = bgColor;
      if (mat.map) mat.map.anisotropy = 4;
      if (name === 'BG_01_arena') mat.alphaTest = .48;
    }
  });
  if (screens.length !== 6 || !bands) throw new Error('Missing screen geometry in stage 00001');
  scene.add(root);
  const sub = subCamera(data.sub);
  const changed=()=>{revision++};
  const mainVideo=createScreenVideo(T,base,videoPath+'main_screen',changed);
  const stairVideo=createScreenVideo(T,base,videoPath+'stairs',changed);
  const media=[mainVideo,stairVideo];
  const feed = new T.WebGLRenderTarget(512, 288, {encoding: T.sRGBEncoding});
  let event, time, isPlaying, lastCapture = -Infinity;
  function update(t, playing = false, rate = 1) {
    time = Math.max(0, t);
    isPlaying = playing;
    mainVideo.sync(time, playing, rate);
    stairVideo.sync(time, playing, rate);
    // Absolute timing also covers backwards seeks and cuts with no new cue.
    let i = data.events.length - 1;
    while (i > 0 && data.events[i].start > time + 1e-7) i--;
    const next = data.events[i];
    if (next !== event) {
      event = next;
      lastCapture = -Infinity;
      const p = event.screen, s = event.stairs;
      const mode = p.mode === 'Color' ? 0 : p.mode === 'VideoPlayer' ? 1 : 2;
      screen.cue(p, mode, mode === 2 ? feed.texture : mainVideo.texture);
      const stairMode = !mygo ? s.mode : s.mode === 'Texture' ? 4 : s.mode === 'Color' ? 0 : 1;
      stairs.cue(s, stairMode, stairMode === 4 ? bands : stairVideo.texture);
      edge.cue(event.edge, 0, led);
    }
    if(!mygo) stairs.uniforms.scroll.value = (time - event.start) * event.stairs.scroll;
  }

  function capture(renderer, camera, worldScene = scene) {
    if (screen.uniforms.mode.value !== 2 || (isPlaying && Math.abs(time - lastCapture) < 1 / 30 - 1e-6)) return;
    const source = event.screen.mode === 'SubCamera' ? sub(time) : camera;
    const previous = renderer.getRenderTarget();
    try {
      for (const mesh of screens) mesh.visible = false;
      renderer.setRenderTarget(feed);
      renderer.clear();
      renderer.render(worldScene, source);
      lastCapture = time;
    } finally {
      renderer.setRenderTarget(previous);
      for (const mesh of screens) mesh.visible = true;
    }
  }
  function pause() {
    if (disposed) return;
    mainVideo.sync(time, false, 1);
    stairVideo.sync(time, false, 1);
    lastCapture = -Infinity;
  }
  function dispose() {
    if (disposed) return;
    pause();
    disposed = true;
    for (const screen of media) screen.dispose();
    const materials = new Set([lamp, screen.material, stairs.material, edge.material]);
    const maps = new Set([fixture, led, bands]);
    const meshes = new Set();
    root.traverse(object => {
      if (object.geometry) meshes.add(object.geometry);
      if (object.material) for (const m of [].concat(object.material)) {
        materials.add(m);
        if (m.map) maps.add(m.map);
      }
    });
    root.parent?.remove(root);
    for (const obj of [...meshes, ...materials, ...maps, feed]) obj?.dispose();
  }
  try { update(0); } catch (error) { dispose(); throw error; }
  return {root,bgColor,update,capture,media,pause,dispose,feed:feed.texture,
    get revision(){return revision},get cue(){return event}};
}
