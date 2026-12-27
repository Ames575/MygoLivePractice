'use strict';
// Stand-alone GPU regression, without a server, song files or game assets.
// Run with Playwright installed and a WebGL2 browser supporting RGBA16F.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

async function checkScene() {
  const T = window.THREE;
  const renderer = new T.WebGLRenderer({preserveDrawingBuffer:true});
  const gl = renderer.getContext();
  renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 1, .1, 10);
  camera.position.z = 2;
  const cast = {}, catalog = {}, textures = {}, original = new Map();
  function actor(id) {
    const group = new T.Group(), Head = new T.Bone();
    group.add(Head);
    scene.add(group);
    return cast[id] = {group, byName:{Head}, skins:[]};
  }
  function plane(owner, name, z, rgba) {
    const map = textures[name] = new T.DataTexture(new Uint8Array(rgba), 1, 1);
    map.needsUpdate = true;
    const material = new T.MeshBasicMaterial({name, map});
    const mesh = new T.Mesh(new T.PlaneGeometry(4, 4), material);
    mesh.position.z = z;
    mesh.name = name;
    mesh.renderOrder = 20 + original.size;
    original.set(mesh, {material, order:mesh.renderOrder});
    owner.group.add(mesh);
    owner.skins.push(mesh);
    catalog[name] = {
      name, alpha:rgba[3] === 255 ? 'OPAQUE' : 'BLEND', queue:-1,
      keywords:['_USE_MAIN_LIGHT_COLOR','_USE_SHADING'], floats:{_ShadowPower:1},
      colors:{_BaseColor:[1,1,1,1]}, maps:{_MainTex:{texture:name},_ShadowMap:{texture:name}}
    };
    return mesh;
  }
  const a = actor('A'), b = actor('B');
  const red = plane(a, 'red', .2, [255,0,0,128]);
  const green = plane(b, 'green', 0, [0,255,0,96]);
  const blue = plane(b, 'blue', .4, [0,0,255,255]);
  catalog.blue.keywords.push('_USE_OUTLINE_MASK');
  catalog.blue.maps._OutlineZOffsetMask = {texture:'blue'};
  catalog.blue.floats._OutlineWidth = 1;
  const lightAt = () => ({direction:[0,0,1], color:[1,1,1], intensity:1, post:{bloom:0}});
  const readTexture = async key => textures[key];
  const reports = [];
  for (const oit of [true, false]) {
    const pipe = await window.MygoMeteor.create({T, renderer, cast, catalog, readTexture, lightAt, oit});
    const overlays = pipe.materials.overlays;
    const target = mesh => oit ? overlays.find(o => o.mesh === mesh).child : mesh;
    const drawn = [];
    for (const mesh of [red, green]) target(mesh).onBeforeRender = () => drawn.push(mesh.name);
    function sample(reverse, depth) {
      blue.visible = depth !== null;
      blue.position.z = depth ?? .4;
      pipe.update(0);
      target(red).renderOrder = reverse ? 3001 : 3000;
      target(green).renderOrder = reverse ? 3000 : 3001;
      drawn.length = 0;
      pipe.render(scene, camera, 0);
      if (pipe.oit !== oit) throw Error('Expected OIT=' + oit + ', got ' + pipe.oit + ' (HDR=' + pipe.hdr + ')');
      if (renderer.getRenderTarget() !== null) throw Error('Render target leaked');
      if (drawn.join() !== (reverse ? 'green,red' : 'red,green')) throw Error('Unexpected draw order ' + drawn);
      const pixel = new Uint8Array(4);
      gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const error = gl.getError();
      if (error !== gl.NO_ERROR) throw Error('WebGL error ' + error);
      return [...pixel.slice(0, 3)];
    }
    for (const [w,h] of [[96,96],[127,73]]) {
      renderer.setSize(w, h, false);
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
      pipe.resize(w,h);
      const forward = sample(false, null), backward = sample(true, null);
      const blocked = sample(false, .4), between = sample(false, .1);
      const repeat = sample(false, null);
      reports.push({oit, hdr:pipe.hdr, size:[w,h], forward, backward, blocked, between, repeat});
    }
    const other={grade:false,postIndex:17,post:{bloom:0}};
    if(pipe.update(0,other)!==other)throw Error('Practice lighting override was ignored');
    pipe.render(scene,camera,0);
    if(pipe.event!==17)throw Error('Prepared lighting was sampled twice');
    sample(false, null);
    if(pipe.event!==-1)throw Error('Practice lighting leaked into the concert');
    pipe.suspend();
    if(pipe.materials.state.screenSize.value.x!==1)throw Error('Inactive cast retained a full-size buffer');
    if(red.material!==original.get(red).material)throw Error('Suspended stage did not restore the host');
    sample(false, null);
    pipe.dispose();
    for (const [mesh, before] of original) {
      if (mesh.material !== before.material || mesh.renderOrder !== before.order ||
          mesh.children.length || mesh.geometry.attributes.inkNormal) throw Error('Host mesh not restored: ' + mesh.name);
    }
    if (overlays.some(o => o.child.parent)) throw Error('Transparent proxy still attached');
  }
  for (const [mesh, {material}] of original) {
    mesh.geometry.dispose();
    material.dispose();
  }
  for (const map of Object.values(textures)) map.dispose();
  renderer.dispose();
  return reports;
}

(async () => {
  const browser = await chromium.launch({
    headless:true,
    executablePath:process.env.CHROME || (process.platform === 'darwin'
      ? '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' : undefined),
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update']
  });
  try {
    const page = await browser.newPage({offline:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0,1200)); });
    const assets = process.env.MYGO_ASSETS || path.resolve(__dirname,'../assets');
    const meteor = process.env.METEOR_DIR || path.join(assets, 'meteor');
    await page.addScriptTag({path:path.join(assets,'three.min.js')});
    for (const id of ['mikktspace','mesh','shaders','materials','lighting','resolve','renderer']) {
      await page.addScriptTag({path:path.join(meteor,id+'.js')});
    }
    const report = await page.evaluate(checkScene).catch(error => { throw errors.length ? Error(errors.join('\n')) : error; });
    assert.deepEqual(errors, []);
    const delta = (a,b) => Math.max(...a.map((v,i) => Math.abs(v-b[i])));
    for (const row of report) {
      const {oit,forward,backward,blocked,between,repeat} = row;
      const message = JSON.stringify(row);
      assert(forward[0] > 30 && forward[1] > 30 && forward[2] < 20, message);
      assert(oit ? delta(forward,backward) <= 2 : delta(forward,backward) > 5, message);
      assert(blocked[2] > 100 && Math.max(blocked[0],blocked[1]) < 20, message);
      assert(between[0] > 30 && between[2] > 30 && between[1] < 20, message);
      assert(delta(forward,repeat) <= 2, message);
    }
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
