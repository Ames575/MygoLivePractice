'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const app = process.argv.includes('--chrome') ? 'Google Chrome' : 'Microsoft Edge';
const dir = require('node:path').resolve(process.env.CHECK_DIR||require('node:os').tmpdir())+'/';
const base = process.env.SIM_URL||'http://127.0.0.1:18771/';
assert.equal(new URL(base).hostname,'127.0.0.1');
const id = 'audience-'+(process.argv.includes('--chrome')?'chrome':'edge');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
  const browser = await chromium.launch({
    executablePath:'/Applications/'+app+'.app/Contents/MacOS/'+app,
    args:['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update']
  });
  const errors=[], consoleErrors=[];
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN',serviceWorkers:'block'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>{console.log('page error',e.message.slice(0,240));errors.push(e.message.slice(0,240));});
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('net::ERR_FAILED'))consoleErrors.push(m.text().slice(0,320))});
    await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
    await page.addInitScript(()=>{
      for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(k,'1');
    });
    const shot=async s=>page.screenshot({path:dir+id+'-'+s+'.png'});
    const fps=async label=>{
      await page.waitForTimeout(600);
      const perf=await page.evaluate(async()=>{
        const frames=[];
        const frame=()=>new Promise(requestAnimationFrame);
        const t0=await frame();let last=t0;
        while(last-t0<2500){
          const next=await frame();frames.push(next-last);last=next;
        }
        frames.sort((a,b)=>a-b);
        const r=window.qaRenderer;
        const gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
        return {fps:+(1e3*frames.length/(last-t0)).toFixed(1),p95:+frames[Math.floor(.95*frames.length)].toFixed(1),
          calls:r.info.render.calls,triangles:r.info.render.triangles,textures:r.info.memory.textures,
          resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],
          gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),err:gl.getError()};
      });
      console.log(label,JSON.stringify(perf));assert.equal(perf.err,0);
    };
    console.log('browser',app,browser.version());
    const start=Date.now();
    await page.goto(base,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    await page.waitForFunction(()=>window.mayo?.active&&mayo.camera,null,{timeout:30000});
    assert(await page.isVisible('#view canvas'));
    assert(await page.evaluate(()=>mayo.performing&&Object.values(mayo.cast).every(c=>c.group.visible)));
    await page.evaluate(()=>new Promise(resolve=>{
      const draw=mayo.draw;
      mayo.draw=(...args)=>{mayo.draw=draw;draw(...args);window.qaRenderer=args[0];window.qaAudience=args[5];resolve()};
    }));
    console.log('ready ms',Date.now()-start);
    await fps('concert');await shot('concert');
    await page.click('#normalMode');
    await page.waitForFunction(()=>!mayo.performing&&__playerRig.headM.visible&&qaAudience.visible);
    await fps('normal');await shot('normal');
    const switcher=page.locator('#bar .grp:first-child #audienceAvatar');
    assert(await switcher.isVisible());
    const oshi=await page.textContent('#oshiName');
    assert.equal(await switcher.textContent(),'高松灯');
    for(const [name,id] of [['千早爱音','Anon'],['长崎爽世','Soyo'],['要乐奈','Raana'],['椎名立希','Taki'],['高松灯','Tomori']]){
      await switcher.click();
      // In this view the player's body occupies the first row of the joint palette.
      await page.waitForFunction(id=>__scene.getObjectByName('MyGO audience').children.some(m=>
        m.visible&&m.name.startsWith(id+' · ')&&/body_base_obj$/i.test(m.name)&&
        m.geometry.attributes.fanInfo.getX(0)<1/256),id);
      assert.equal(await switcher.textContent(),name);
      assert.equal(await page.evaluate(()=>localStorage.getItem('masai.avatar.v1')),id.toLowerCase());
      assert.equal(await page.textContent('#oshiName'),oshi);
    }
    const pose=async()=>page.evaluate(()=>{
      const r=__playerRig,l=r.limbs[1];
      return {head:r.headM.visible,pen:r.pens[1].visible,hip:r.hip.y,wr:l.W.toArray(),sh:l.S.toArray(),cam:document.querySelector('#camName').textContent};
    });
    const initial=await pose();
    console.log('initial',JSON.stringify(initial));
    if(!initial.pen)await page.keyboard.press('p');
    await page.keyboard.down('j');
    await page.waitForTimeout(370);const arm=await pose();
    console.log('arm',JSON.stringify(arm));await shot('wave');
    assert(Math.hypot(...arm.wr.map((v,i)=>v-initial.wr[i]))>.09);
    assert(arm.pen);
    await page.keyboard.up('j');
    await page.keyboard.down('Space');await page.waitForTimeout(190);
    await page.keyboard.up('Space');
    await page.waitForFunction(y=>__playerRig.hip.y>y+.1,initial.hip,{timeout:2500});await shot('jump');
    console.log('jump',JSON.stringify(await pose()));
    await page.waitForTimeout(950);
    await page.click('#setBtn');
    await page.selectOption('#camCut','1');
    await page.click('#setBtn');
    const nextCam=async (name,delay=230)=>{
      await page.click('#cam');await page.waitForTimeout(delay);
      const view=await pose();console.log(name,view.cam,view.head);await shot(name);
      return view;
    };
    assert(!(await nextCam('fpp')).head);
    await page.keyboard.down('j');await page.waitForTimeout(350);await shot('fpp-wave');await page.keyboard.up('j');
    assert((await nextCam('side')).head);
    await nextCam('stage');
    await nextCam('oshi');
    await nextCam('wide');
    await fps('wide');
    const audit=()=>page.evaluate(()=>{
      const root=__scene.getObjectByName('MyGO audience');
      const bodies=root.children.filter(m=>/body_base_obj$/i.test(m.name)&&m.visible);
      const count=bodies.reduce((n,m)=>n+m.geometry.instanceCount,0);
      const glows=root.getObjectByName('Penlight halos').geometry.instanceCount;
      return {count,types:bodies.length,glows,hidden:qaAudience.userData.avatars.original.every(m=>!m.visible)};
    });
    const wide=await audit();
    assert(wide.hidden&&wide.types===5&&wide.count>20&&wide.glows>1);
    const toggleCrowd=async hide=>{
      await page.click('#setBtn');
      await page.setChecked('#realPlayersOnly',hide);
      await page.click('#setBtn');
      await page.waitForFunction(hide=>qaAudience.visible===!hide&&__playerRig.headM.visible&&Object.values(mayo.cast).every(c=>c.group.visible),hide);
      await page.waitForTimeout(370);await shot(hide?'hidden':'restored');
    };
    await toggleCrowd(true);
    const solo=await audit();
    assert.equal(solo.count,1);
    assert.equal(solo.glows,1);
    await toggleCrowd(false);
    assert.equal((await audit()).count,wide.count);
    await page.click('#liveMode');
    await page.waitForFunction(()=>mayo.performing);
    await page.click('#bgmBtn');await page.click('#bgmGo');
    await page.waitForFunction(()=>mayo.time>.1&&!bgmAudio.paused);
    await page.click('#bgmBtn');await page.click('#bgmPlay');await page.click('#bgmBtn');
    await page.evaluate(()=>{bgmAudio.currentTime=77.1});
    await page.waitForFunction(()=>Math.abs(mayo.time-77.1)<.05&&!bgmAudio.seeking);
    await page.click('#tomoriFist');
    await page.waitForFunction(()=>{const l=__playerRig.limbs[1];return l.gripG.visible&&l.W.y-l.S.y>.55});
    await shot('concert-fist');await page.click('#normalMode');await page.waitForTimeout(160);await shot('wide-fist');
    for(const key of ['tomori','anon','soyo','raana','taki']){
      await page.click('#cam');
      await page.waitForFunction(key=>mayo.view===key&&!mayo.performing,key);
    }
    await nextCam('tpp-fist');await nextCam('fpp-fist');await nextCam('side-fist');await nextCam('stage-fist');
    const glError=await page.evaluate(()=>qaRenderer.getContext().getError());
    assert.equal(glError,0);
    console.log('errors',JSON.stringify({errors,consoleErrors:consoleErrors.slice(0,5)}));
    assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);
    console.log('PASS',id);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
