'use strict';
// Check the live camera against the player's pose in the *same* rendered frame.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18771/';
assert.equal(new URL(base).hostname, '127.0.0.1');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update']
  });
  try {
    const page = await browser.newPage({viewport:{width:1000,height:640},locale:'zh-CN'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', r => new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort());
    await page.addInitScript(() => {
      for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key,'1');
    });
    await page.goto(base, {waitUntil:'domcontentloaded'});
    if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
    await page.click('#hdModelBtn');
    await page.waitForFunction(() => window.mayo?.active && mayo.camera);
    await page.evaluate(() => {
      const draw = mayo.draw;
      window.samples = [];
      mayo.draw = function(...args) {
        draw.apply(this,args);
        const rig = window.__playerRig;
        const camera = mayo.camera;
        const forward = camera.getWorldDirection(new THREE.Vector3());
        samples.push({
          t:performance.now(), foot:rig.limbs[0].F.y - .05, camera:camera.position.y,
          pitch:forward.y, eyeGap:camera.position.y-rig.chest.y, view:mayo.view
        });
      };
    });
    const setCameraOption=async (id,value)=>{
      await page.click('#setBtn');
      await page.click('#panel .tab[data-tab=cam]');
      await page.click(`#${id} button[data-value="${value}"]`);
      assert.equal(await page.locator(`#${id} button[aria-pressed="true"]`).getAttribute('data-value'),value);
      await page.click('#setBtn');
    };
    await setCameraOption('camCut','1');
    const results=[];
    for (const [view,stability,gain] of [
      ['fpp','med',1],['fpp','high',1],['fpp','off',1],
      ['tpp','med',.30],['side','med',.35],['stage','med',.30],['wide','med',0]
    ]) {
      await setCameraOption('fppStab',stability);
      await page.click('#camPick');
      await page.click(`#viewSelect button[data-view="${view}"]`);
      await page.evaluate(()=>{
        document.activeElement.blur();
        samples.length=0;
      });
      await page.waitForFunction(v=>samples.length>=5&&samples.at(-1).view===v,view,{timeout:2500});
      await page.evaluate(()=>samples.splice(0,samples.length-1));
      await page.keyboard.down('Space');
      try {
        await page.waitForFunction(()=>samples.some(f=>f.foot>.6)&&samples.at(-1).foot<.001,null,{timeout:3500});
      } finally {await page.keyboard.up('Space')}
      const measured=await page.evaluate(gain=>{
        const start=samples[0];
        const air=samples.filter(f=>f.foot>.001);
        const top=key=>air.reduce((a,b)=>a[key]>b[key]?a:b);
        const absMax=fn=>Math.max(...air.map(x=>Math.abs(fn(x))));
        return {
          frames:air.length,
          lagMs:gain?Math.round(top('camera').t-top('foot').t):0,
          residualMm:Math.round(1000*absMax(x=>x.camera-start.camera-gain*x.foot)),
          minGapMm:Math.round(1000*Math.min(...air.map(x=>x.eyeGap))),
          pitchDelta:+absMax(x=>x.pitch-start.pitch).toFixed(4),
          landingMm:Math.round(1000*(samples.find(x=>x.t>top('foot').t&&x.foot<.001).camera-start.camera))
        };
      },gain);
      console.log(view,stability,JSON.stringify(measured));
      results.push({view,stability,...measured});
      await page.waitForTimeout(450);
    }
    assert.deepEqual(errors,[]);
    for(const r of results) {
      assert(r.frames>=5);
      assert(r.residualMm<20, JSON.stringify(r));
      if (r.view==='fpp') assert(r.minGapMm>230, JSON.stringify(r));
      if (r.view!=='fpp'||r.stability!=='off') {
        assert(Math.abs(r.landingMm)<25, JSON.stringify(r));
        assert(r.pitchDelta<.01, JSON.stringify(r));
      }
    }
  } finally { await browser.close() }
})().catch(e => {console.error(e); process.exitCode=1});
