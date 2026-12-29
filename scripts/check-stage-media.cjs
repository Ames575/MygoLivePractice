// node scripts/check-stage-media.cjs [http://127.0.0.1:8080/] [output-directory]
// Keep both MP4 requests pending until the real simulator has drawn the two
// posters. Repeat with failed responses in a fresh page, never playing audio.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]||'http://127.0.0.1:8080/');
assert.match(url.href,/^http:\/\/127\.0\.0\.1:\d+\/$/,'Use a loopback preview root');
const dir=path.resolve(process.argv[3]||fs.mkdtempSync(path.join(os.tmpdir(),'mygo-stage-media-')));
fs.mkdirSync(dir,{recursive:true});
const songs={
  mayoiuta:{title:'迷星叫',prefix:'489',time:.9},
  firebird:{title:'FIRE BIRD',prefix:'187',time:43.9}
};

// Keep references to the original textures. Replacing one on loadeddata can
// leave the uniforms of the current cue pointing at a stale poster.
function observe(id,stage,world){
  const probes=window.mediaProbes??={};
  const panels=[[],[]];
  stage.root.traverse(node=>{
    if(node.material?.name==='Main screen')panels[0].push(node);
    if(node.material?.name==='Stair screen')panels[1].push(node);
  });
  const media=stage.media.map(({texture,video})=>({texture,video}));
  // Reproduce a missing readiness notification on the real, detached
  // video elements. Even without seeked the next tick must show the frame.
  for(const {video} of media){
    for(const type of ['loadeddata','canplay','seeked']){
      video.addEventListener(type,event=>event.stopImmediatePropagation(),true);
    }
  }
  probes[id]={world,builds:(probes[id]?.builds||0)+1,read:()=>media.map(({texture,video},i)=>{
    const image=texture.image,live=image===video;
    return {
      src:new URL(video.src).pathname.split('/').pop(),state:video.readyState,error:video.error?.code||0,
      image:live?'video':image instanceof HTMLImageElement&&image.naturalWidth?
        new URL(image.src).pathname.split('/').pop():'empty',
      version:texture.version,count:panels[i].length,
      bound:stage.media[i].texture===texture&&panels[i].every(node=>node.visible&&
        node.material.uniforms.mode.value===1&&node.material.uniforms.source.value===texture),
      synced:live&&video.readyState>=2&&video.videoWidth>0&&!video.seeking&&video.paused&&
        Math.abs(video.currentTime-mayo.time%video.duration)<.01
    };
  })};
}

async function test(browser,fail){
  const scenario=fail?'failed':'delayed',errors=[],samples=[];
  const page=await browser.newPage({viewport:{width:960,height:600},locale:'zh-CN',serviceWorkers:'block'});
  const gates={};
  for(const id of Object.keys(songs)){
    const gate=gates[id]={requests:new Set()};
    gate.wait=new Promise(resolve=>{gate.release=resolve});
  }
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(m.text()))errors.push(m.text());
  });
  await page.route(u=>u.origin!==url.origin,r=>r.abort('blockedbyclient'));
  await page.routeWebSocket(u=>u.origin!=='ws://'+url.host,s=>s.close());
  await page.route(u=>u.origin===url.origin&&u.pathname==='/assets/concert-shows.js',async route=>{
    const response=await route.fetch({maxRedirects:0}),source=await response.text();
    const anchor='const screens=practiceScreens(stage);';
    assert.ok(source.includes(anchor),'Stage probe anchor not found');
    await route.fulfill({response,body:source.replace(anchor,()=>anchor+'\n('+observe+')(id,stage,world);')});
  });
  // Range requests and speculative preloads for one song use the same gate.
  await page.route(u=>u.origin===url.origin&&/^\/shows\/(mayoiuta|firebird)\/.*\/video\/.*\.mp4$/.test(u.pathname),async route=>{
    const parts=new URL(route.request().url()).pathname.split('/');
    const gate=gates[parts[2]];
    gate.requests.add(parts.at(-1));
    await gate.wait;
    if(fail)return route.fulfill({status:503,body:'No monitor video'});
    return route.continue();
  });
  await page.addInitScript(()=>{
    for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(k,'1');
  });
  async function select(id){
    if(!await page.isVisible('#bgmPanel'))await page.click('#bgmBtn');
    await page.click('#bgmSel');
    await page.locator('#bgmOptions .bgmOption').filter({hasText:songs[id].title}).click();
    if(await page.isVisible('#bgmPanel'))await page.click('#bgmBtn');
  }
  async function sample(id,label,held=false){
    const {prefix,time}=songs[id];
    const names=['main_screen','stairs'].map(name=>prefix+'_'+name);
    await page.waitForFunction(({id,time})=>window.mayo?.active&&mayo.show===id&&!mayo.loadingShow&&
      mayo.camera&&mayo.pass&&mayo.view==='tpp'&&mayo.time===time&&window.mediaProbes?.[id]?.world.parent,
      {id,time},{timeout:60000});
    await page.waitForFunction(({id,held,fail})=>mediaProbes[id].read().every(item=>
      held?item.image!=='empty':fail?item.error:item.synced),{id,held,fail},{timeout:15000});
    const result=await page.evaluate(id=>{
      const {read,builds}=mediaProbes[id];
      const attached=Object.keys(mediaProbes).filter(k=>mediaProbes[k].world.parent);
      return {builds,attached,media:read(),members:Object.keys(mayo.activeCast).length};
    },id);
    const key=[scenario,id,label].join('-');
    console.log(key,JSON.stringify(result));
    samples.push({key,...result});
    await page.screenshot({path:path.join(dir,key+'.png')});
    assert.deepEqual([...gates[id].requests].sort(),names.map(n=>n+'.mp4'));
    assert.equal(result.builds,1);
    assert.equal(result.members,5);
    assert.deepEqual(result.attached,[id]);
    assert.deepEqual(result.media.map(m=>m.count),[6,1]);
    for(const [i,m] of result.media.entries()){
      assert.equal(m.src,names[i]+'.mp4');
      assert.equal(m.image,held||fail?names[i]+'_first.png':'video');
      assert.ok(m.bound&&m.version>0,key+' texture missing on '+m.src);
      assert.equal(!!m.error,fail&&!held);
      if(held)assert.equal(m.state,0);
      else if(!fail)assert.ok(m.synced);
    }
    return result.media;
  }
  try{
    await page.goto(new URL('?hd=1&song=mayoiuta&view=tpp',url).href,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    await page.waitForFunction(()=>!!window.practiceMusic);
    // Both cues use simultaneous main and stair videos. Hold the song time
    // steady across the network transition to catch missing paused redraws.
    await page.evaluate(songs=>{
      Object.defineProperties(practiceMusic,{
        idle:{get:()=>false},time:{get:()=>songs[practiceMusic.performance]?.time||0}
      });
    },songs);
    for(const id of Object.keys(songs)){
      if(id==='firebird')await select(id);
      const posters=await sample(id,'held',true);
      gates[id].release();
      const after=await sample(id,'released');
      if(!fail)after.forEach((m,i)=>assert.ok(m.version>posters[i].version,'Video frame not uploaded'));
    }
    await select('mayoiuta');
    await sample('mayoiuta','return');
    assert.deepEqual(errors,[]);
  }finally{
    for(const gate of Object.values(gates))gate.release();
    await page.close();
    fs.writeFileSync(path.join(dir,scenario+'.json'),JSON.stringify({samples,errors},null,2));
  }
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME||(process.platform==='darwin'
      ?'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge':undefined),
    headless:true,args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try{await test(browser,false);await test(browser,true);console.log('PASS stage media',dir)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
