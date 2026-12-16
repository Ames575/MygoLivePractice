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
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const observer = new MutationObserver(()=>{
        const view = document.getElementById('view');
        if (!view || view.hasAttribute('aria-busy')) return;
        window.stageFirstFrame = performance.now();
        observer.disconnect();
      });
      observer.observe(document,{subtree:true,attributeFilter:['aria-busy']});
    });
    for (const label of (cold ? ['first','reload','reload'] : ['reopen'])) {
      if (label==='reload') await page.reload({waitUntil:'domcontentloaded'});
      else await page.goto(target.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.stageFirstFrame&&window.mayo?.active&&mayo.camera,null,{timeout:60000});
      const report = await page.evaluate(()=>{
        const layout = BGM_LIST.find(t=>t.performance==='mayoiuta').stage;
        const parts = new Set([layout.script,...layout.textures,...layout.motion]);
        const resources = performance.getEntriesByType('resource');
        const stage = resources.filter(r=>parts.has(new URL(r.name).pathname));
        const bytes = stage.reduce((n,r)=>n+r.transferSize,0);
        const legacy = resources.some(r=>new URL(r.name).pathname==='/assets/mayoiuta.local.js');
        return {firstFrameMs:Math.round(stageFirstFrame),bytes,expected:parts.size,
          seen:new Set(stage.map(r=>r.name)).size,legacy,people:Object.keys(mayo.cast).length};
      });
      console.log(label, report);
      assert.equal(report.people,5);
      assert.equal(report.legacy,false);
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
