'use strict';
const assert = require('node:assert/strict');
const {chromium, devices} = require('playwright');
const base = new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18771/');
assert.equal(base.hostname, '127.0.0.1');

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update']
  });
  const errors=[];
  try {
    for (const mobile of [false,true]){
      const p=await browser.newPage({
        ...(mobile ? devices['iPhone 13'] : {}),
        viewport:{width:1100,height:690},deviceScaleFactor:1,locale:'zh-CN'
      });
      p.setDefaultTimeout(8000);
      await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
      await p.addInitScript(()=>{
        for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(k,'1');
      });
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(new URL('?view=free&hd=1',base).href,{waitUntil:'domcontentloaded'});
      if (await p.isVisible('#snCloseX')) await p.click('#snCloseX');
      await p.waitForFunction(()=>window.mayo?.camera&&mayo.view==='free',null,{timeout:30000});
      const tick=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const pose=async()=>{
        await tick();
        return p.evaluate(()=>({
          p:mayo.camera.position.toArray(),q:mayo.camera.quaternion.toArray(),
          jump:__playerRig.limbs[0].F.y,view:mayo.view
        }));
      };
      const start=await pose();
      assert.equal(start.view,'free');
      if (mobile) {
        const cdp=await p.context().newCDPSession(p);
        const touch=async(type,points)=>{
          await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id:id+1}))});
          await tick();
        };
        await touch('touchStart',[[420,230]]);
        await touch('touchMove',[[495,270]]);
        await touch('touchEnd',[]);
        const turning=await pose();
        assert.notDeepEqual(turning.q,start.q);
        assert.deepEqual(turning.p,start.p);
        await touch('touchStart',[[360,240],[530,240]]);
        await touch('touchMove',[[290,240],[600,240]]);
        const pinch=await pose();
        assert(pinch.p[2]<start.p[2]-.3);
        await touch('touchMove',[[320,290],[630,290]]);
        await touch('touchEnd',[]);
        const pan=await pose();
        assert(pan.p[1]>pinch.p[1]+.15);
        assert.deepEqual(pan.q,turning.q);
        for (const stage of ['hud-names','hud2','full']) {
          await p.tap('#hudBtn');
          await tick();
          const cls=await p.evaluate(()=>document.body.classList);
          const list=Object.values(cls);
          assert.equal(list.includes('hud2'),stage!=='full');
          assert.equal(list.includes('hud-names'),stage==='hud-names');
        }
      } else {
        const drag=async button=>{
          await p.mouse.move(460,270);
          await p.mouse.down({button});
          await p.mouse.move(590,320,{steps:4});
          await p.mouse.up({button});
          return pose();
        };
        const rotated=await drag('left');
        assert.notDeepEqual(rotated.q,start.q);
        assert.deepEqual(rotated.p,start.p);
        const pan=await drag('right');
        assert.notDeepEqual(pan.p,start.p);
        assert.deepEqual(pan.q,rotated.q);
        await p.mouse.wheel(0,-100);
        await p.waitForFunction(z=>mayo.camera.position.z<z-.1,pan.p[2]);
        await p.click('#lookReset');
        assert.deepEqual(await pose(),start);
        for (const [key,axis,sign] of [['w',2,-1],['s',2,1],['a',0,-1],['d',0,1],['q',1,-1],['e',1,1]]) {
          const before=await pose();
          await p.keyboard.down(key);
          await p.waitForFunction(([i,s,v])=>(mayo.camera.position.getComponent(i)-v)*s>.12,[axis,sign,before.p[axis]]);
          await p.keyboard.up(key);
          assert.equal((await pose()).jump,.05);
        }
        await p.keyboard.down('w');
        await p.waitForTimeout(100);
        await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
        const stopped=await pose();
        await p.waitForTimeout(140);
        assert.deepEqual(await pose(),stopped);
        await p.keyboard.up('w');
        await p.click('#lookReset');
        await p.keyboard.press('c');
        await p.waitForFunction(()=>mayo.view==='tpp');
        await p.keyboard.down('w');
        await p.waitForFunction(()=>__playerRig.limbs[0].F.y>.25);
        await p.keyboard.up('w');
      }
      await p.close();
      console.log(mobile?'Touch gestures and HUD':'Mouse, movement keys, reset and jump bindings','passed');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
