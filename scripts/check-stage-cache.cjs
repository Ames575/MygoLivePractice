'use strict';
// Real browser HTTP cache. Playwright request routing would disable it.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const target = new URL(process.env.SIM_URL || 'http://127.0.0.1:18768/');
assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(target.href));
const options = {
  executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  viewport:{width:1360,height:800}, locale:'zh-CN',
  args:['--enable-gpu','--disable-background-networking','--disable-component-update',
    '--no-first-run','--disable-sync','--mute-audio','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
};

async function visit(profile, cold) {
  const context = await chromium.launchPersistentContext(profile,options);
  try {
    const page = context.pages()[0];
    await page.addInitScript(()=>{
      for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
    });
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    for (const label of (cold ? ['first','reload','reload'] : ['reopen'])) {
      if (label==='reload') await page.reload({waitUntil:'domcontentloaded'});
      else await page.goto(target.href,{waitUntil:'domcontentloaded'});
      if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
      const coldReport = await page.evaluate(()=>{
        const layout = BGM_LIST.find(t=>t.performance==='mayoiuta').stage;
        if(!layout?.idle)throw Error('Expected an idle pack for the installed five-member stage');
        const parts = new Set([layout.script,...layout.textures,...layout.motion,...(layout.idle?[layout.idle.url]:[])]);
        return performance.getEntriesByType('resource').filter(r=>parts.has(new URL(r.name).pathname)).length;
      });
      assert.equal(coldReport,0,'Expected zero fine-stage downloads before on-demand request');
      const t0 = await page.evaluate(()=>performance.now());
      await page.click('#hdModelBtn');
      await page.waitForFunction(()=>window.mayo?.active&&mayo.camera,null,{timeout:60000});
      const report = await page.evaluate(started=>{
        const layout = BGM_LIST.find(t=>t.performance==='mayoiuta').stage;
        const expectedParts = new Set([layout.script,...layout.textures,...(layout.idle?[layout.idle.url]:layout.motion)]);
        const fullMotion = new Set(layout.motion);
        const resources = performance.getEntriesByType('resource');
        const stage = resources.filter(r=>expectedParts.has(new URL(r.name).pathname));
        const motionFetches = layout.idle ? resources.filter(r=>fullMotion.has(new URL(r.name).pathname)).length : 0;
        const bytes = stage.reduce((n,r)=>n+r.transferSize,0);
        const legacy = resources.some(r=>new URL(r.name).pathname==='/assets/mayoiuta.local.js');
        return {loadMs:Math.round(performance.now()-started),bytes,expected:expectedParts.size,
          seen:new Set(stage.map(r=>r.name)).size,motionFetches,legacy,people:Object.keys(mayo.cast).length};
      }, t0);
      console.log(label, report);
      assert.equal(report.people,5);
      assert.equal(report.legacy,false);
      assert.equal(report.motionFetches,0,'Full Mayoiuta motion should stay unloaded until song playback');
      assert.equal(report.seen,report.expected);
      if (label==='first') assert(report.bytes>0);
      else assert.equal(report.bytes,0,'Expected all versioned stage assets from local cache');
      await page.waitForTimeout(400);
    }
    assert.deepEqual(errors,[]);
  } finally { await context.close() }
}

(async()=>{
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'mygo-cache-test-'));
  try {
    await visit(profile,true);
    await visit(profile,false);
  } finally { fs.rmSync(profile,{recursive:true,force:true}) }
})().catch(error=>{console.error(error);process.exitCode=1});
