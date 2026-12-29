// node scripts/check-stage-screens.cjs [http://127.0.0.1:8080/]
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
assert.match(url.href,/^http:\/\/127\.0\.0\.1:\d+\/$/,'Use a loopback preview root');

// Observe the real 512 x 288 draw, including the package's private sub-camera
// and any temporary pose applied only while rendering the monitor.
function watchStage(id,stage,world) {
  const probe = (window.screenProbes ??= {})[id] = {stage,recursions:0};
  const panels=[];
  stage.root.traverse(node=>{if(node.material?.name==='Main screen')panels.push(node)});
  // The viewport moves with the completed stage, while the relay is drawn
  // at its local origin. Compare both in stage coordinates. The reference
  // comes from the actual displayed auto camera, outside the capture hook.
  probe.sample = camera=>{
    const local=new THREE.Matrix4().copy(world.matrixWorld).invert();
    const actors={};
    for (const [name,actor] of Object.entries(mayo.activeCast)) {
      const points=['Head','Spine2','Hips'].map(key=>
        actor.byName[key].getWorldPosition(new THREE.Vector3()));
      let visible=actor.skins.some(m=>m.visible && /^body/i.test(m.name));
      for(let node=actor.group;node;node=node.parent)visible &&= node.visible;
      if(visible && points.some(v=>v.clone().project(camera).toArray().every(x=>Math.abs(x)<=1))){
        actors[name]=points.flatMap(v=>v.applyMatrix4(local).toArray());
      }
    }
    return {actors,camera:[...local.multiply(camera.matrixWorld).elements,...camera.projectionMatrix.elements]};
  };
  const capture = stage.capture;
  stage.capture = function(renderer,...args) {
    const render = renderer.render;
    renderer.render = function(scene,camera,...rest) {
      const result = render.call(this,scene,camera,...rest);
      const target = this.getRenderTarget();
      if (target?.width===512 && target.height===288) {
        if(panels.length!==6 || panels.some(mesh=>mesh.visible))probe.recursions++;
        const pixels=new Uint8Array(target.width*target.height*4);
        this.readRenderTargetPixels(target,0,0,target.width,target.height,pixels);
        probe.feed = {time:mayo.time,view:mayo.view,texture:target.texture,pixels,...probe.sample(camera)};
      }
      return result;
    };
    try { return capture.call(this,renderer,...args); }
    finally { renderer.render = render; }
  };
}

async function exercise({song,member}) {
  const probe = window.screenProbes[song], {stage} = probe;
  const base = new URL(BGM_LIST.find(t=>t.performance===song).show.base,location.href);
  const {events} = await (await fetch(new URL('data/stage/monitors.json',base))).json();
  const panels = {screen:[],stairs:[]};
  stage.root.traverse(node=>{
    if (node.material?.name==='Main screen') panels.screen.push(node);
    if (node.material?.name==='Stair screen') panels.stairs.push(node);
  });
  if (panels.screen.length!==6 || panels.stairs.length!==1) throw Error('Missing monitor geometry');
  const snapshot = ({material:{uniforms:u}})=>({
    mode:u.mode.value, source:u.source.value?.uuid, tint:u.tint.value.toArray(),
    brightness:u.brightness.value, contrast:u.contrast.value, fade:u.fade.value
  });
  const opening = Object.fromEntries(Object.entries(panels).map(([name,[mesh]])=>[name,snapshot(mesh)]));
  const issues = [], counts = {MainCamera:0,SubCamera:0,Color:0,VideoPlayer:0,stairs:0,
    withActors:0,matched:0,colorWithActors:0,colorFrames:0,colorPixelMatches:0};
  const next = ()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let time = 0;
  // Hold the song clock without playing audio or introducing seek rounding.
  Object.defineProperties(practiceMusic,{time:{get:()=>time},idle:{get:()=>false}});
  const near = (a,b)=>a.length===b.length && a.every((n,i)=>Math.abs(n-b[i])<1e-5);
  const sameActors=(shot,reference)=>{
    const names=Object.keys(reference.actors);
    return names.length===Object.keys(shot.actors).length &&
      names.every(name=>shot.actors[name] && near(reference.actors[name],shot.actors[name]));
  };
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const views=['auto','tpp','fpp','free',member,'auto'];
  let texture;
  for (const [index,event] of events.entries()) {
    const {mode}=event.screen, color=mode==='Color', video=mode==='VideoPlayer';
    const darkStairs=[0,'Color'].includes(event.stairs.mode) && Math.max(...event.stairs.rgb)<=.1;
    const t = (event.start+(events[index+1]?.start ?? mayo.duration))/2;
    counts[mode]++;
    if (darkStairs) counts.stairs++;
    let original, auto, reference, pixels;
    for (const [i,view] of views.entries()) {
      const directed=view==='auto', feed=!video && (!color || !directed);
      // FIRE BIRD reuses the last capture for 1/30 s. Sample a nearby frame
      // in the same cue so the screen uniforms still need to be restored.
      if (i && feed && !(color && i===1)) { time=t-.05; await next(); }
      mayo.setMode(directed);
      const select = document.querySelector('#viewSelect');
      select.value=view;
      select.dispatchEvent(new Event('change'));
      time=t;
      probe.feed=null;
      await next();
      const check = (ok,msg)=>{if (!ok) issues.push([song,event.shot,t.toFixed(3),view,msg].join(' '))};
      if (feed) {
        // The monitor can include a video playing on the stairs. Compare
        // the settled capture, including the redraw after a paused seek.
        for(let j=0;j<90 && stage.media.some(v=>v.video.seeking);j++)await next();
        await next();
        check(!stage.media.some(v=>v.video.seeking),'video seek timed out');
      }
      check(mayo.time===t && mayo.view===view && mayo.performing===directed &&
        stage.cue.start===event.start,'wrong time, cue or view');
      const now = {};
      for (const [name,meshes] of Object.entries(panels)) {
        now[name]=snapshot(meshes[0]);
        check(meshes.every(m=>m.visible && m.material===meshes[0].material),name+' hidden or split');
      }
      if (!i) {
        original=now;
        auto=probe.sample(mayo.camera);
        if(color && Object.keys(auto.actors).length)counts.colorWithActors++;
      } else if(directed) {
        const back=probe.sample(mayo.camera);
        check(same(now,original),'auto uniforms not restored');
        check(near(back.camera,auto.camera) && sameActors(back,auto),'auto shot not restored');
      }
      if(darkStairs) {
        if(directed)check(now.stairs.mode===0 && near(now.stairs.tint,event.stairs.rgb),'lost stair color');
        else check(same(now.stairs,opening.stairs) && !!now.stairs.source,'missing opening stair texture');
      } else check(same(now.stairs,original.stairs),'stair cue changed');
      if(video)check(now.screen.mode===1 && !!now.screen.source && now.screen.source===opening.screen.source &&
        same(now.screen,original.screen) && near(now.screen.tint,event.screen.rgb),'video replaced or modified');
      if(color && directed)check(now.screen.mode===0 && near(now.screen.tint,event.screen.rgb),'lost authored color');
      if(color && !directed)check(near(now.screen.tint,[1,1,1]),'solid tint applied to feed');
      if (!feed) {
        check(!probe.feed,'unexpected capture');
        continue;
      }
      const shot = probe.feed;
      check(shot?.time===t && shot.view===view && now.screen.mode===2 &&
        now.screen.source===shot.texture.uuid,mode+' missing capture');
      if(!shot)continue;
      texture??=shot.texture;
      check(texture===shot.texture,'relay target changed');
      if(color) {
        counts.colorFrames++;
        reference=auto;
      } else if(!i) {
        reference=shot;
        if (Object.keys(shot.actors).length) counts.withActors++;
      }
      if(i && reference) {
        check(near(shot.camera,reference.camera),mode+' camera differs');
        check(sameActors(shot,reference),mode+' in-frame actors differ');
      }
      // Authored camera cues have an auto relay. For Color the auto view
      // shows solid color, so compare the four practice captures to each other.
      if(!pixels)pixels=shot.pixels;
      else {
        const matches=shot.pixels.every((value,j)=>value===pixels[j]);
        check(matches,mode+' monitor pixels differ');
        if(matches && !directed)counts[color?'colorPixelMatches':'matched']++;
      }
    }
  }
  if(probe.recursions)issues.push(song+' screens not hidden during '+probe.recursions+' captures');
  return {counts,issues};
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME || (process.platform==='darwin'
      ? '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' : undefined),
    headless:true,args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  const issues=[];
  try {
    for (const [song,member] of [['mayoiuta','tomori'],['firebird','yukina']]) {
      const page=await browser.newPage({viewport:{width:640,height:360},locale:'zh-CN',serviceWorkers:'block'});
      page.on('pageerror',e=>issues.push(e.message));
      page.on('console',m=>{if (m.type()==='error' && /WebGL|shader|GL_INVALID/i.test(m.text())) issues.push(m.text())});
      await page.route(u=>u.origin!==url.origin,r=>r.abort('blockedbyclient'));
      await page.routeWebSocket(u=>u.origin!=='ws://'+url.host,s=>s.close());
      await page.route(u=>u.origin===url.origin && u.pathname==='/assets/concert-shows.js',async route=>{
        const response=await route.fetch({maxRedirects:0});
        const source=await response.text();
        const anchor='const screens=practiceScreens(stage);';
        assert.ok(source.includes(anchor),'Stage probe anchor not found');
        await route.fulfill({response,body:source.replace(anchor,()=>anchor+'\n('+watchStage+')(id,stage,world);')});
      });
      await page.goto(new URL('?hd=1&song='+song,url).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(id=>window.mayo?.show===id && mayo.pass && mayo.camera &&
        mayo.view==='auto' && practiceMusic.idle && window.screenProbes?.[id],song,{timeout:60000});
      const result=await page.evaluate(exercise,{song,member});
      console.log(song,result.counts,'issues',result.issues.length);
      const c=result.counts;
      assert.deepEqual([c.MainCamera,c.SubCamera,c.Color,c.VideoPlayer,c.stairs],
        song==='mayoiuta'?[2,4,22,29,3]:[13,24,2,16,1],'Unexpected cue coverage');
      if(!c.withActors || !c.colorWithActors || c.matched!==4*(c.MainCamera+c.SubCamera) ||
         c.colorFrames!==4*c.Color || c.colorPixelMatches!==3*c.Color)issues.push(song+' incomplete comparisons');
      issues.push(...result.issues);
      await page.close();
    }
    if (issues.length) throw Error(issues.length+' screen issues\n'+issues.join('\n'));
    console.log('PASS stage screens');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
