// node scripts/check-stage-positions.cjs [url] [--full] [--baseline | --compare /path/to/report.json] [output-directory]
// Run --baseline before applying a fix. The comparison also verifies that
// directed shots retain their original poses, props and visibility.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {chromium} = require('playwright');
const full = process.argv.includes('--full');
const args = process.argv.slice(2).filter(arg=>arg!=='--full');
const url = new URL(args[0]?.startsWith('http') ? args.shift() : 'http://127.0.0.1:8080/');
assert.match(url.href,/^http:\/\/127\.0\.0\.1:\d+\/$/,'Use a loopback preview root');
const baseline = args[0] === '--baseline';
if (baseline) args.shift();
let previous;
if (args[0] === '--compare') {
  args.shift();
  previous=JSON.parse(fs.readFileSync(args.shift(),'utf8'));
}
const dir = path.resolve(args.shift() || fs.mkdtempSync(path.join(os.tmpdir(),'mygo-stage-positions-')));
assert.equal(args.length,0);
const report = {url:url.href, songs:{}, issues:[]};

// Run in one browser task so the simulator's animation loop cannot advance
// the stage between two probes. No transport, camera or render loop required.
function sample({id,full}) {
  const {show,band,world} = window.stageProbe[id];
  const cast = band.cast, cuts = new Set(show.cuts);
  const fire = id === 'firebird';
  const vec = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const position = obj => obj.getWorldPosition(vec).toArray();
  function visible(obj) {
    for (;obj;obj=obj.parent) if (!obj.visible) return false;
    return true;
  }
  function update(frame,practice) {
    const next = cuts.has(frame+1) ? frame : Math.min(frame+1,show.frames-1);
    // A tiny positive epsilon avoids t * 60 rounding down on a cut.
    const t = (frame+1e-6)/60;
    band.update(t,frame,next,0,t,false,!practice,practice);
  }
  const instruments = {Lisa:'PR_bass_body_root_jnt', Sayo:'PR_guitar_jnt_root',
    Ako:'PR_Dr_root_jnt', Rinko:'PR_Key_fa06_root_jnt'};
  const actors = show.names.map(name=>{
    const c=cast[name], lookup=key=>c.group.getObjectByName(key);
    const prop=fire ? name==='Yukina' ? null : lookup(instruments[name]) : c.prop;
    const sticks = name==='Ako' ? [lookup('Stick_R'),lookup('Stick_L')] : c.sticks;
    const stand=world.getObjectByName('MicStand_'+name);
    if (!prop && name!=='Yukina') throw Error('Missing instrument for '+name);
    if (!stand && name!=='Tomori') throw Error('Missing stand for '+name);
    return ()=>{
      const data={visible:c.skins.some(s=>/^body/i.test(s.name) && visible(s))};
      for (const key of ['Hips','Head','LHand','RHand']) data[key]=position(c.byName[key]);
      if (prop) {
        data.prop=position(prop);
        data.propVisible=visible(prop);
      }
      if (sticks) {
        data.stickR=position(sticks[0]);
        data.stickL=position(sticks[1]);
        data.sticksVisible=sticks.every(visible);
      }
      if (stand) {
        data.standVisible=visible(stand);
        data.tip=position(stand.children.at(-1));
        if (fire) data.base=position(stand.children[4]);
        else {
          const rods=stand.children[0];
          rods.getMatrixAt(5,matrix);
          data.base=rods.localToWorld(vec.setFromMatrixPosition(matrix)).toArray();
        }
      }
      return [name,data];
    };
  });
  // All visibility keys in this package are cut-aligned. Sample the middle
  // of every uninterrupted hidden interval, even if it spans several cuts.
  const hidden=[], starts=new Map();
  if (fire) for (const f of [...show.cuts,show.frames]) {
    if (f<show.frames) update(f,false);
    for (const [name,c] of Object.entries(cast)) {
      if (f<show.frames && !c.group.visible) {
        if (!starts.has(name)) starts.set(name,f);
      } else if (starts.has(name)) {
        const start=starts.get(name);
        hidden.push({name,start,end:f,mid:Math.floor((start+f)/2)});
        starts.delete(name);
      }
    }
  }
  const points=new Set([...show.cuts.flatMap(f=>f ? [f-10,f,f+10] : [0]),
    ...hidden.map(h=>h.mid),...(fire?[41,42,4218]:[2571,5014])]);
  const frames=[...new Set([...points].flatMap(f=>[f-1,f,f+1]))]
    .filter(f=>f>=0 && f<show.frames).sort((a,b)=>a-b);
  const result={cuts:[...cuts],hidden,frames,live:{},practice:{}};
  const save=new Set(frames);
  // Hand positions are also checked in instrument space. Visibility and
  // world-space speed alone cannot catch a wrist passing through a guitar.
  const contacts={},inverse=new THREE.Matrix4();
  function measure(name,depth,f){
    if(!Number.isFinite(depth)) throw Error(name+' invalid depth at '+f);
    const item=contacts[name]??={samples:0,worst:-Infinity};
    item.samples++;
    if(depth>item.worst)Object.assign(item,{worst:depth,f});
  }
  function checkContacts(f){
    if(fire){
      const {group,byName}=cast.Rinko;
      inverse.copy(group.matrixWorld).invert();
      for(const side of ['L','R'])for(const digit of ['Thumb','Index','Middle','Ring','Pinky']){
        vec.set(.023,0,0).applyMatrix4(byName[side+digit+'3'].matrixWorld).applyMatrix4(inverse);
        if(vec.z>=.232&&vec.z<.39)measure('keys'+side,1.026-vec.y,f);
      }
      return;
    }
    for(const [name,surface] of [['Anon',.029],['Raana',.039],['Soyo',.025]]){
      const {byName,prop}=cast[name];
      inverse.copy(prop.matrixWorld).invert();
      vec.setFromMatrixPosition(byName.LIndex3.matrixWorld).applyMatrix4(inverse);
      measure(name+'Neck',Math.max(Math.abs(vec.x)-.03,.025-vec.z,vec.z-.06),f);
      const pick=byName.RIndex2.getObjectByName('pick_Base_obj');
      matrix.multiplyMatrices(inverse,pick.matrixWorld);
      vec.setFromMatrixPosition(matrix);
      if(!pick.visible||Math.abs(vec.x)>=.095||vec.y<=.13||vec.y>=.35)continue;
      let depth=-Infinity;
      const vertices=pick.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        vec.fromBufferAttribute(vertices,i).applyMatrix4(matrix);
        depth=Math.max(depth,surface-vec.z);
      }
      for(const digit of ['Thumb','Index','Middle','Ring','Pinky']){
        vec.setFromMatrixPosition(byName['R'+digit+'3'].matrixWorld).applyMatrix4(inverse);
        depth=Math.max(depth,surface+.006-vec.z);
      }
      measure(name+'Pick',depth,f);
    }
  }
  for (const mode of ['live','practice']) {
    // Fix the idle-to-song transition phase, normally derived from wall time.
    band.update(0,0,1,0,0,true,mode==='live',mode==='practice');
    const scan=full && mode==='practice';
    const peaks={}, perActor={};
    let prior, hiddenFlags=0;
    for (let i=0;i<(scan?show.frames:frames.length);i++) {
      const f=scan?i:frames[i];
      update(f,mode==='practice');
      const frame=Object.fromEntries(actors.map(read=>read()));
      if (save.has(f)) result[mode][f]=frame;
      if (!scan) continue;
      checkContacts(f);
      // Keep only maxima and the previous frame for the full ordinary view.
      for (const [name,row] of Object.entries(frame)) {
        const actor=perActor[name]??={};
        for (const [key,p] of Object.entries(row)) {
          if (typeof p==='boolean') {
            if (!p) hiddenFlags++;
            continue;
          }
          if (!p.every(Number.isFinite)) throw Error('Invalid '+name+' '+key+' frame '+f);
          if (!prior) continue;
          const q=prior[name][key];
          const jump=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
          if (!actor[key] || actor[key].jump<jump) actor[key]={name,f,jump};
          if (!peaks[key] || peaks[key].jump<jump) peaks[key]=actor[key];
        }
      }
      prior=frame;
    }
    if (scan) result.full={frames:show.frames,peaks,perActor,hiddenFlags,contacts};
  }
  if (fire) {
    // Compare player and prop in the instrument's own coordinate system.
    // This also covers the opening grip while Lisa is swaying at rest.
    function grip(name,frame) {
      update(frame,true);
      const actor=cast[name],root=name==='Yukina'?actor.group:actor.group.getObjectByName(instruments[name]);
      const nodes=[actor.byName.LHand,actor.byName.RHand];
      if (name==='Ako') nodes.push(...['Stick_R','Stick_L'].map(k=>actor.group.getObjectByName(k)));
      if (name==='Rinko') root.traverse(node=>{if(node.isBone)nodes.push(node)});
      const inverse=root.matrixWorld.clone();
      root.updateWorldMatrix(true,false);
      inverse.copy(root.matrixWorld).invert();
      return nodes.flatMap(node=>{
        node.updateWorldMatrix(true,false);
        return matrix.multiplyMatrices(inverse,node.matrixWorld).toArray();
      });
    }
    result.reuse=[];
    for (const [name,at,source] of [
      ['Yukina',956,572],['Yukina',1435,3404],['Yukina',6689,6081],
      ['Lisa',550,1440],['Lisa',3462,5190],['Lisa',6540,5388],
      ['Sayo',3444,5172],['Sayo',6555,6939],['Ako',4429,3469],
      ['Rinko',1334,1910],['Rinko',5553,3441]
    ]) {
      const actual=grip(name,at),expected=grip(name,source),back=grip(name,at);
      const difference=other=>Math.max(...actual.map((v,i)=>Math.abs(v-other[i])));
      result.reuse.push({name,at,source,error:difference(expected),seek:difference(back)});
    }
  }
  return result;
}

const distance = (a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function summarize(data,mode,frames=data.frames) {
  const values=data[mode], peaks={}, hidden=[];
  let prior=-2;
  for (const f of frames) {
    for (const [name,row] of Object.entries(values[f])) {
      for (const [key,p] of Object.entries(row)) {
        if (typeof p==='boolean') {
          if (!p) hidden.push({name,key,f});
          continue;
        }
        assert.ok(p.every(Number.isFinite),`${mode} ${f} ${name} ${key}`);
        if (prior!==f-1) continue;
        const jump=distance(p,values[f-1][name][key]);
        if (!peaks[key] || peaks[key].jump<jump) peaks[key]={name,f,jump};
      }
    }
    prior=f;
  }
  return {peaks,hidden};
}

function check(id,data) {
  const verify=(ok,message)=>{if (!ok) report.issues.push(id+' '+message)};
  // Metres per 60 Hz source frame. Allow faster wrists and sticks than
  // torso motion. Stand feet and tips should be stationary in practice.
  function checkJumps(label,peaks) {
    const limits={Hips:.08,Head:.08,prop:.08,LHand:.16,RHand:.16,stickL:.16,stickR:.16,base:.001,tip:.001};
    for (const [key,limit] of Object.entries(limits)) {
      const peak=peaks[key];
      verify(peak?.jump<limit,label+' '+key+' '+JSON.stringify(peak));
    }
  }
  const old=previous && previous.songs[id];
  const metrics={};
  for (const mode of ['live','practice']) {
    const {peaks,hidden}=summarize(data,mode);
    const hiddenActors=hidden.filter(item=>item.key==='visible').length;
    metrics[mode]={peaks,hiddenFlags:hidden.length,hiddenActors};
    const before=old && summarize(old,mode);
    const matched=old && summarize(data,mode,old.frames);
    if (old) metrics[mode].comparison={frames:old.frames.length,before:before.peaks,after:matched.peaks};
    console.log(id,mode,data.cuts.length-1,'cuts,',data.frames.length,'samples,',hiddenActors,'hidden actors');
    for (const [key,{jump,name,f}] of Object.entries(peaks)) {
      const prior=before ? before.peaks[key].jump.toFixed(4)+' -> '+matched.peaks[key].jump.toFixed(4)+' m, extended ' : '';
      console.log(' ',key,prior+jump.toFixed(4)+' m',name,'at frame',f);
    }
    if (!baseline && mode==='practice') {
      verify(!hidden.length,'hidden '+JSON.stringify(hidden.slice(0,3)));
      checkJumps('practice',peaks);
    }
  }
  if (data.full) {
    console.log(id,'full ordinary view',data.full.frames,'frames,',data.full.hiddenFlags,'hidden flags');
    for (const [key,{jump,name,f}] of Object.entries(data.full.peaks)) {
      console.log(' ',key,jump.toFixed(4)+' m',name,'at frame',f);
    }
    if (!baseline) {
      verify(!data.full.hiddenFlags,'hidden in full scan');
      checkJumps('full',data.full.peaks);
      const contacts=data.full.contacts;
      verify(Object.keys(contacts).length===(id==='firebird'?2:6),'missing contact samples');
      for(const [name,stats] of Object.entries(contacts)){
        // Allow for bridge interpolation and actual string/key travel.
        const allowed=name.endsWith('Neck')?0:name.endsWith('Pick')?.006:.01;
        console.log(' ',name,stats.samples,'samples, worst depth',stats.worst.toFixed(5),'at',stats.f);
        verify(stats.samples>100&&stats.worst<=allowed,name+' '+JSON.stringify(stats));
      }
      for (const name of id==='firebird'?['Ako','Rinko']:['Taki']) {
        const peak=data.full.perActor[name].prop;
        verify(peak.jump<.001,'moving instrument '+JSON.stringify(peak));
      }
    }
  }
  if (id==='firebird') verify(data.hidden.length>0,'no directed hidden intervals sampled');
  if (data.reuse&&!baseline) for(const r of data.reuse){
    verify(r.error<1e-4 && r.seek<1e-6,'hand and prop mismatch '+JSON.stringify(r));
  }
  if (old) {
    assert.deepEqual(data.cuts,old.cuts);
    assert.deepEqual(data.hidden,old.hidden);
    let drift=0,opening=0;
    for (const f of old.frames) for (const [name,row] of Object.entries(data.live[f])) {
      for (const [key,p] of Object.entries(row)) {
        const original=old.live[f][name][key];
        if (typeof p==='boolean') verify(p===original,`live ${f} ${name} ${key} changed`);
        else if (id==='firebird' && f<42) opening=Math.max(opening,distance(p,original));
        else drift=Math.max(drift,distance(p,original));
      }
    }
    metrics.directedDrift=drift;
    if (id==='firebird') metrics.openingDrift=opening;
    console.log(id,'directed drift',drift,'opening',opening);
    verify(drift<1e-5,'directed drift '+drift);
  }
  data.metrics=metrics;
}

(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROME || (process.platform==='darwin'
      ? '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' : undefined),
    headless:true,args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    const page=await browser.newPage({viewport:{width:960,height:540},locale:'zh-CN',serviceWorkers:'block'});
    page.on('pageerror',error=>report.issues.push(error.message));
    await page.route(u=>u.origin!==url.origin,r=>r.abort('blockedbyclient'));
    await page.routeWebSocket(u=>u.origin!=='ws://'+url.host,s=>s.close());
    await page.route(u=>u.origin===url.origin && u.pathname.endsWith('/assets/concert-shows.js'),async route=>{
      const response=await route.fetch({maxRedirects:0}), source=await response.text();
      const hook='return {id,cast:band.cast,pass:band.pass,stage,enter,leave,prepare};';
      assert.ok(source.includes(hook),'Update local stage probe hook');
      const body=source.replace(hook,'(window.stageProbe??={})[id]={show,band,world};'+hook);
      await route.fulfill({response,body});
    });
    await page.addInitScript(()=>{
      for (const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k,'1');
    });
    for (const id of ['mayoiuta','firebird']) {
      await page.goto(new URL('?hd=1&song='+id,url).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(s=>window.mayo?.active && mayo.pass && mayo.show===s &&
        window.stageProbe?.[s],id,{timeout:60000});
      report.songs[id]=await page.evaluate(sample,{id,full});
      check(id,report.songs[id]);
    }
    assert.deepEqual(report.issues,[]);
    console.log('PASS',dir);
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report)+'\n');
  }
})().catch(error=>{console.error(error);process.exitCode=1});
