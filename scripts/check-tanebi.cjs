// Local two-song browser regression. Uses the simulator's own transport and rendered rigs.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.env.SIM_URL||'http://127.0.0.1:18772/');
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.protocol,'http:');
url.searchParams.set('song','tanebi');
url.searchParams.set('avatar','tomori');
const chrome=process.argv.includes('--chrome');
const app=chrome?'Google Chrome':'Microsoft Edge';
const dir=path.join(process.env.CHECK_DIR||require('node:os').tmpdir(),chrome?'tanebi-chrome':'tanebi-edge');
const cast=['Tomori','Anon','Soyo','Raana','Taki'];
const titles={tanebi:'焚音打',mayoiuta:'迷星叫'};
const periods={tanebi:316.255782,mayoiuta:6229/60};
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const travel=(a,b)=>Math.hypot(a.hip[0]-b.hip[0],a.hip[2]-b.hip[2]);
function frame(){
  const pos=b=>b.getWorldPosition(new THREE.Vector3()).toArray();
  const actors=Object.fromEntries(Object.entries(mayo.cast).map(([id,c])=>{
    const b=c.byName, eye=pos(b.LEye_0_1), other=pos(b.REye_0_1);
    return [id,{visible:c.group.visible,
      hip:pos(b.Hips),head:pos(b.Head),eye:eye.map((x,i)=>(x+other[i])/2),
      hand:pos(b.RHand),fret:pos(b.LHand),feet:[pos(b.LFoot),pos(b.RFoot)],
      yaw:c.group.rotation.y,shoulderX:pos(b.LArm)[0]-pos(b.RArm)[0]}];
  }));
  return {actors,view:mayo.view,playing:!bgmAudio.paused,at:mayo.time,
    camera:[...mayo.camera.position.toArray(),...mayo.camera.quaternion.toArray(),mayo.camera.fov]};
}

// Read the skinned audience joints, since the gameplay rig can have a
// different shoulder and wrist from the avatar it drives.
function audienceElbow(id){
  const skin=mayo.cast[id].skins.find(m=>/^body_base_obj$/i.test(m.name));
  const body=__scene.getObjectByName(id+' · '+skin.name);
  const {fanInfo,fanJoints}=body.geometry.attributes;
  const shader={...THREE.ShaderLib.basic,uniforms:{}};
  body.material.onBeforeCompile(shader);
  const {data,height}=shader.uniforms.audienceBones.value.image;
  // The local player is first in the palette in third-person view.
  if(!body.visible||!body.geometry.instanceCount||Math.floor(fanInfo.getX(0)*height)!==0)
    throw Error('Missing local audience mesh for '+id);
  const joint=name=>{
    const index=skin.skeleton.bones.indexOf(mayo.cast[id].byName[name]);
    const slot=skin.geometry.attributes.skinIndex.array.indexOf(index);
    if(index<0||slot<0)throw Error('Missing '+id+' '+name);
    const pose=new THREE.Matrix4().fromArray(data,16*fanJoints.array[slot]);
    const bind=skin.skeleton.boneInverses[index].clone().invert();
    return new THREE.Vector3().setFromMatrixPosition(bind).applyMatrix4(pose);
  };
  const elbow=joint('RForeArm');
  return THREE.MathUtils.radToDeg(joint('RArm').sub(elbow).angleTo(joint('RHand').sub(elbow)));
}

(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.BROWSER_PATH||('/Applications/'+app+'.app/Contents/MacOS/'+app),
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update']
  });
  const p=await browser.newPage({viewport:{width:1360,height:800},locale:'zh-CN',serviceWorkers:'block'});
  p.setDefaultTimeout(18000);
  const errors=[],assets=new Set();
  const shot=k=>p.screenshot({path:path.join(dir,k+'.png')});
  const tick=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const menu=async on=>{if(await p.isVisible('#bgmPanel')!==on)await p.click('#bgmBtn')};
  const pickView=async key=>{
    await p.click('#camPick');
    await p.click(`#viewSelect button[data-view="${key}"]`);
    assert.equal(await p.locator('#viewSelect button[aria-checked="true"]').getAttribute('data-view'),key);
    assert(await p.locator('#viewSelect').evaluate(el=>el.hidden));
  };
  const select=async key=>{
    await menu(true);
    await p.click('#bgmSel');
    await p.locator('#bgmOptions .bgmOption').filter({hasText:titles[key]}).click();
    assert.equal(await p.textContent('#bgmSelectedLabel'),titles[key]);
  };
  const idle=async reason=>{
    await p.waitForFunction(()=>practiceMusic.idle&&mayo.time===0&&bgmAudio.paused&&tomoriFist.hidden);
    const a=await p.evaluate(frame);
    await p.waitForTimeout(440);
    const b=await p.evaluate(frame);
    for(const id of cast){
      assert(b.actors[id].visible,reason+' invisible '+id);
      assert(distance(b.actors[id].eye,a.actors[id].eye)>1e-6,reason+' frozen '+id);
    }
    console.log('idle',reason);
  };
  const play=async key=>{
    await menu(true);
    assert.equal(await p.textContent('#bgmSelectedLabel'),titles[key]);
    await p.click('#bgmGo');
    await p.waitForFunction(s=>practiceMusic.performance===s&&bgmAudio.duration>90&&
      bgmCd.classList.contains('show')&&practiceMusic.idle&&mayo.time===0,key,{timeout:45000});
    await p.waitForFunction(()=>!bgmAudio.paused&&mayo.time>.10&&!practiceMusic.idle,null,{timeout:22000});
    const [time,audio,duration,live]=await p.evaluate(()=>[mayo.time,bgmAudio.currentTime,bgmAudio.duration,mayo.performing]);
    assert(time<2&&Math.abs(audio-time)<.4&&live,'Expected start at 0 '+JSON.stringify({time,audio,live}));
    assert(Math.abs(duration-periods[key])<.16,'duration '+duration);
    console.log('start',key,time.toFixed(3),duration);
    await p.waitForFunction(()=>!bgmCd.classList.contains('show'));
    await menu(false);
  };
  const pause=async()=>{
    await menu(true);
    await p.click('#bgmPlay');
    await p.waitForFunction(()=>bgmAudio.paused&&!practiceMusic.idle);
    await tick();
  };
  // Playwright range fill emits the slider input + change events. Respect its 1000 steps.
  const seek=async seconds=>{
    await menu(true);
    const duration=await p.evaluate(()=>bgmAudio.duration),value=Math.round(seconds*1000/duration);
    const target=value*duration/1000;
    await p.locator('#bgmSeek').fill(String(value));
    await p.waitForFunction(t=>!bgmAudio.seeking&&bgmAudio.paused&&
      Math.abs(bgmAudio.currentTime-t)<.05&&Math.abs(mayo.time-t)<.05,target);
    await tick();
    const f=await p.evaluate(frame);
    assert(f.camera.every(Number.isFinite)&&!f.playing);
    return f;
  };
  const poseShot=async (seconds,label)=>{
    const f=await seek(seconds);
    await menu(false);await shot(label);return f;
  };
  try{
    await p.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort('blockedbyclient'));
    await require('./legacy-song-picker.cjs')(p);
    p.on('pageerror',e=>{errors.push(e.message.slice(0,250));console.error(errors.at(-1))});
    p.on('response',r=>{
      const u=new URL(r.url());
      if(u.origin!==url.origin)return;
      if(r.status()>=400&&u.pathname!=='/favicon.ico')errors.push(r.status()+' '+u.pathname);
      if(r.ok())assets.add(decodeURIComponent(u.pathname));
    });
    await p.addInitScript(()=>{
      for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(k,'1');
      const WS=window.WebSocket;
      window.WebSocket=new Proxy(WS,{construct(T,args){
        const u=new URL(args[0],location.href);
        if(u.host!==location.host||u.protocol!=='ws:')throw Error('Only local sockets are allowed');
        return new T(...args);
      }});
    });
    console.log(app,browser.version(),url.href);
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    if(await p.isVisible('#snCloseX'))await p.click('#snCloseX');
    // The avatar deep link already requested the fine stage. A second click
    // after the button becomes enabled would immediately switch it off.
    await p.waitForFunction(()=>window.mayo?.active&&mayo.camera&&document.querySelector('#view canvas'),null,{timeout:65000});
    assert.equal(await p.evaluate(()=>practiceMusic.performance),'tanebi');
    // The optional adapter is installed at a frame boundary after the base stage.
    await p.waitForFunction(()=>mayo.tanebi&&mayo.performing&&mayo.view==='auto');
    const options=await p.locator('#bgmOptions .bgmOption').allTextContents();
    assert(options.some(s=>s.includes('焚音打'))&&options.some(s=>s.includes('迷星叫')),options.join());
    await idle('initial');await shot('01-first');
    await play('tanebi');
    await p.click('#cam');await tick();
    assert(await p.evaluate(()=>mayo.performing&&mayo.view==='tpp'&&!bgmAudio.paused));
    await pickView('stage');await tick();
    if(!await p.evaluate(()=>__playerRig.pens[1].visible))await p.keyboard.press('p');
    const wrist=await p.evaluate(()=>__playerRig.limbs[1].W.toArray());
    await p.keyboard.down('j');
    await p.waitForFunction(start=>__playerRig.pens[1].visible&&
      __playerRig.limbs[1].W.distanceTo(new THREE.Vector3(...start))>.15,wrist);
    await shot('02-wave');await p.keyboard.up('j');
    await p.click('#liveMode');await tick();
    assert(await p.evaluate(()=>mayo.view==='auto'&&mayo.performing&&!bgmAudio.paused));
    await pause();
    await p.locator('#bgmLoop').uncheck();
    const held=await p.evaluate(frame);
    await p.waitForTimeout(210);
    assert.deepEqual((await p.evaluate(frame)).actors,held.actors,'Pause failed to hold bones');
    const slider=await p.locator('#bgmSeek').boundingBox();
    assert(slider&&slider.width>50);
    await p.mouse.move(slider.x+10,slider.y+slider.height/2);
    await p.mouse.down();
    await p.mouse.move(slider.x+.4*slider.width,slider.y+slider.height/2,{steps:8});
    await p.mouse.up();
    await p.waitForFunction(()=>!bgmAudio.seeking&&mayo.time>110&&mayo.time<140&&Math.abs(mayo.time-bgmAudio.currentTime)<.05);
    console.log('pointer seek',await p.evaluate(()=>mayo.time));
    // Demo seconds from the revised score + 38 ms, sampled inside each passage.
    const fist=p.locator('#tomoriFist');
    for(const [before,ready,meet,release,end] of [[16.3,17,18.6,22.6,24],[282.9,283.6,286,293,295]]){
      await seek(before);assert(!await fist.isVisible());
      await seek(ready);await menu(false);
      assert.match(await fist.textContent(),/对拳/);
      assert.equal(await fist.getAttribute('aria-pressed'),'false');
      await fist.click();
      await p.waitForFunction(()=>{
        const arm=__playerRig.limbs[1];
        return arm.gripG.visible&&!__playerRig.pens[1].visible&&Math.abs(arm.W.z-arm.S.z+.28)<.01;
      });
      await seek(meet);
      assert(await p.evaluate(()=>{
        const arm=__playerRig.limbs[1];
        return arm.W.z-arm.S.z<-.48&&tomoriFist.classList.contains('contact');
      }));
      await menu(false);
      await pickView('tpp');
      const angles={};
      for(const id of cast){
        await tick();
        const angle=await p.evaluate(audienceElbow,id);
        assert(angle>168, id+' bent elbow at '+meet+'s: '+angle.toFixed(1)+' degrees');
        angles[id]=+angle.toFixed(1);
        await p.click('#audienceAvatar');
      }
      console.log('Audience elbow angles at '+meet+'s',angles);
      await pickView('auto');await tick();
      assert(await p.evaluate(()=>mayo.view==='auto'&&__playerRig.avatar==='tomori'));
      await seek(release);assert(!await fist.isVisible());
      await seek(end);assert(await p.evaluate(()=>__playerRig.pens[1].visible));
      await seek(ready);assert.equal(await fist.getAttribute('aria-pressed'),'false');
    }
    console.log('Two fist bumps, equipment and rewind passed');
    const pre=await poseShot(68.5,'03-bar55');
    await seek(77.1);
    assert(!await p.isVisible('#tomoriFist'),'Mayoiuta cue leaked into Tanebi');
    const side=await poseShot(100.8,'04-turn');
    assert(side.actors.Tomori.shoulderX*pre.actors.Tomori.shoulderX<0,
      'Tomori should face the back of the stage near 100.8s, yaw '+side.actors.Tomori.yaw);
    const repeat=await poseShot(139.4,'05-bar111');
    assert(distance(pre.camera,repeat.camera)>.005,'Static director');
    const solo=await poseShot(179.6,'06-bar143');
    assert(distance(solo.actors.Raana.fret,repeat.actors.Raana.fret)>.01);
    for(const id of cast){
      const key=id.toLowerCase();
      await pickView(key);await tick();
      const f=await p.evaluate(frame);
      assert.equal(f.view,key);
      assert(Math.abs(f.at-solo.at)<.05);
      assert(distance(f.camera.slice(0,3),f.actors[id].eye)<.05,'Wrong member '+id);
      await shot('07-'+key);
    }
    await p.click('#normalMode');await tick();
    assert(await p.evaluate(()=>!mayo.performing&&practiceMusic.performance==='tanebi'));
    const normal=await seek(220);
    await menu(false);await shot('07-vocal-break');
    const normalRun=await seek(309.8);
    const normalFinish=await seek(315.3);
    for(const id of cast)assert(travel(normalRun.actors[id],normalFinish.actors[id])<.5,'practice drift '+id);
    await menu(false);
    await p.click('#liveMode');await tick();
    const chorus=await poseShot(220,'07-mic');
    const mic=await p.evaluate(()=>{
      const c=mayo.cast.Raana;
      const hand=s=>c.byName[s+'Hand'].getWorldPosition(new THREE.Vector3());
      const grille=c.backing.head.getWorldPosition(new THREE.Vector3());
      return ['R','L'].map(s=>hand(s).distanceTo(grille));
    });
    assert(mic.every(d=>d<.14),'Backing mic out of reach '+JSON.stringify(mic));
    assert(Math.abs(normal.at-chorus.at)<.05);
    console.log('stationary mode and backing mic passed',mic);
    assert(await p.evaluate(()=>mayo.performing&&mayo.view==='auto'));
    console.log('pause, seek, cue isolation, cheering, turn and five POVs passed');
    const coda=[];
    for(const [time,name] of [[294.4,'bar234'],[299.4,'left'],[307.4,'run-start'],[309.8,'run-end'],
                               [312.46,'load'],[312.74,'jump'],[313.42,'dip'],[315.32,'finish']]){
      const f=await poseShot(time,'08-'+name);
      coda.push(f);
      console.log('coda',name,f.at.toFixed(3),f.actors.Raana.hip.map(x=>x.toFixed(3)).join(','));
    }
    fs.writeFileSync(path.join(dir,'outro.json'),JSON.stringify(coda,null,2));
    const [start,left,run,end,load,jump,dip,finish]=coda.map(f=>f.actors);
    assert(travel(start.Anon,left.Anon)>.8,'Anon walk');
    assert(travel(run.Raana,end.Raana)>2.5&&travel(end.Raana,finish.Raana)>2,'Raana run');
    assert(jump.Raana.hip[1]>load.Raana.hip[1]+.04,'Raana jump');
    assert(dip.Raana.head[1]<jump.Raana.head[1]-.1,'Raana dip');
    const back=await seek(307.4);
    assert(distance(back.actors.Raana.hip,run.Raana.hip)<.005,'Reverse seek drift');
    await p.click('#bgmStop');await idle('stop after coda');
    await seek(315.6);await p.click('#bgmPlay');
    await p.waitForFunction(()=>bgmAudio.ended);
    await idle('natural end');
    await select('mayoiuta');await play('mayoiuta');await pause();
    await poseShot(77.1,'09-mayoiuta');
    assert(await p.isVisible('#tomoriFist'),'Mayoiuta fist missing after switch');
    await menu(true);await p.click('#bgmStop');await idle('Mayoiuta stop');
    await select('tanebi');await play('tanebi');await pause();
    await seek(77.1);
    assert(!await p.isVisible('#tomoriFist'));
    await p.click('#bgmStop');await idle('Tanebi replay stop');
    for(const name of ['/music/焚音打.mp3','/music/迷星叫.mp3','/assets/tanebi.local.js'])assert(assets.has(name),name);
    assert.deepEqual(errors,[]);
    console.log('PASS',dir);
  }catch(e){
    await shot('failure').catch(()=>{});
    console.error(await p.evaluate(()=>[window.practiceMusic?.performance,window.mayo?.time,window.mayo?.view,
      document.querySelector('#bgmStat')?.textContent,document.querySelector('#bgmAudio')?.currentTime]).catch(()=>null));
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1100));process.exitCode=1});
