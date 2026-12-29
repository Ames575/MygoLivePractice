'use strict';
// Local-only smoke test. Provide a disposable server with MYGO_FIXED_ROOMS_FILE,
// both concert packages and the same test-only MYGO_ADMIN_KEY as this process.
// SIM_URL=http://127.0.0.1:18776/ node scripts/check-admin-media.cjs
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const target = new URL(process.env.SIM_URL || 'http://127.0.0.1:18776/');
assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(target.href), 'Expected http://127.0.0.1:PORT/');
const key = process.env.MYGO_ADMIN_KEY;
delete process.env.MYGO_ADMIN_KEY;
assert(key, 'Supply a temporary test MYGO_ADMIN_KEY');
const clients = [], errors = [];
const labels = ['host', 'admin', 'guest'];
let code, owner, step = 'launch';

async function openClient(browser, name) {
  const ctx = await browser.newContext({
    serviceWorkers:'block', permissions:[], locale:'zh-CN', viewport:{width:1360,height:800},
  });
  await ctx.route('**/*', r=>{
    const u=new URL(r.request().url());
    if (u.origin!==target.origin) {
      if (r.request().resourceType()==='document' &&
          ['www.douyu.com','player.bilibili.com','www.bilibili.com','live.bilibili.com','www.youtube.com','www.youtube-nocookie.com'].includes(u.hostname))
        return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline player</title>'});
      return r.abort('blockedbyclient');
    }
    // Provider metadata and playback are offline. Never forward a lookup to a real provider.
    if (/^\/(bilibili|douyu)\//.test(u.pathname)) {
      if (/^\/bilibili\/vod\/BV\w{10}\/\d+$/.test(u.pathname)) return r.fulfill({json:{duration:240}});
      if (u.pathname.startsWith('/bilibili/live/')) return r.fulfill({json:{room_id:'83211'}});
      return r.fulfill({json:{}});
    }
    return r.continue();
  });
  await ctx.addInitScript(()=>{
    if (window.top !== window || location.hostname !== '127.0.0.1') return;
    for (const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k,'1');
    window.WebSocket=new Proxy(window.WebSocket,{construct(WS,args){
      const u=new URL(args[0],location.href);
      if (u.protocol!=='ws:'||u.host!==location.host||u.pathname!=='/realtime')
        throw Error('Non-local socket forbidden');
      return new WS(...args);
    }});
    if(navigator.mediaDevices) navigator.mediaDevices.getUserMedia=async()=>{throw Error('Microphone disabled')};
  });
  const p=await ctx.newPage();
  p.setDefaultTimeout(22000);
  p.on('pageerror',e=>errors.push(name+': '+String(e.stack||e).slice(0,320)));
  await p.goto(target.href,{waitUntil:'domcontentloaded'});
  if(await p.isVisible('#snCloseX')) await p.click('#snCloseX');
  await p.click('#hdModelBtn');
  await p.waitForFunction(()=>window.__mygoBackend&&window.RoomMedia&&window.mayo?.active&&mayo.camera,
    null,{timeout:85000});
  await p.click('#roomBtn');
  await p.fill('#meName',name);
  return p;
}

async function panel(p,id) {
  if(!await p.isVisible('#'+id+'Panel')) await p.click('#'+id+'Btn');
  await p.locator('#'+id+'Panel').waitFor();
}
async function adminSession(p,login) {
  await panel(p,'room');
  await p.locator('#roomAdminTitle').waitFor();
  if(!await p.locator('#roomAdmin').evaluate(el=>el.open)) await p.click('#roomAdminTitle');
  if(login) {
    await p.locator('#roomAdminLoginBtn:enabled').waitFor();
    await p.fill('#roomAdminKey',key);
    await p.click('#roomAdminLoginBtn');
    await p.locator('#roomAdminManage').waitFor();
  } else {
    await p.click('#roomAdminLogout');
    await p.locator('#roomAdminLogin').waitFor();
  }
  const authenticated=await p.evaluate(async()=>(await (await fetch('/admin/session',{cache:'no-store'})).json()).authenticated);
  assert.equal(authenticated,login,'Expected the real game administrator session cookie');
}
async function join(p,create=false) {
  await panel(p,'room');
  if(!create) await p.fill('#roomCodeIn',code);
  await p.click(create?'#roomMake':'#roomJoinCodeBtn');
  await p.waitForFunction(()=>window.__inRoom()&&RoomMedia.state.ready);
  const info=await p.evaluate(()=>({pid:window.__myPid,room:RoomMedia.code}));
  if(create){owner=info.pid; code=info.room;assert(owner);assert.match(code,/^[a-z0-9]{4,12}$/)}
  else {assert.equal(info.room,code);assert.notEqual(info.pid,owner)}
  if(await p.isVisible('#roomPanel')) await p.click('#roomBtn');
}
async function roles(adminActive=true) {
  await Promise.all(clients.map(async(p,i)=>{
    const editable=i===0||(adminActive&&i===1);
    const state=await p.evaluate(()=>{
      const {host_id,host,canControl}=RoomMedia.state;
      return {host_id,host,canControl,video:!vidBtn.hidden,music:!bgmSel.disabled,seek:!bgmSeek.disabled};
    });
    assert.deepEqual(state,{host_id:owner,host:i===0,canControl:editable,video:editable,music:editable,seek:editable},
      'Unexpected rights for '+labels[i]+' '+JSON.stringify(state));
    if(!editable) assert.deepEqual(await p.evaluate(()=>[
      RoomMedia.set('video',null),RoomMedia.set('song',null)]),[false,false]);
  }));
}
async function all(test,arg) {
  await Promise.all(clients.map(p=>p.waitForFunction(test,arg)));
}
async function announcements(host,admin,guest) {
  step='room announcements';
  for(const p of clients) await panel(p,'room');
  assert.equal(await guest.isVisible('#roomNotice'),false);
  await host.click('#roomNoticeEdit');
  const symbol='🎤';
  await host.fill('#roomNoticeInput',symbol.repeat(201));
  assert.equal(await host.isDisabled('#roomNoticeSave'),true);
  await host.fill('#roomNoticeInput',symbol.repeat(200));
  assert.equal(await host.isEnabled('#roomNoticeSave'),true);
  const first='今晚 20:00 开场\n<b>迷星叫</b> 🎤';
  await host.fill('#roomNoticeInput',first);
  await host.click('#roomNoticeSave');
  await all(text=>RoomMedia.state.announcement===text&&roomNoticeText.textContent===text&&
    !roomNoticeText.children.length&&RoomMedia.state.revision===0,first);
  assert.equal(await guest.isVisible('#roomNoticeText'),true);
  assert.equal(await guest.isVisible('#roomNoticeEdit'),false);
  await guest.click('#roomBtn');
  await host.click('#roomNoticeEdit');
  await host.fill('#roomNoticeInput','房主草稿');
  await admin.click('#roomNoticeEdit');
  assert.equal(await admin.inputValue('#roomNoticeInput'),first);
  const second='下一首 FIRE BIRD';
  await admin.fill('#roomNoticeInput',second);
  await admin.click('#roomNoticeSave');
  await all(text=>RoomMedia.state.announcement===text&&roomNoticeText.textContent===text,second);
  assert.equal(await host.inputValue('#roomNoticeInput'),'房主草稿');
  assert.equal(await host.textContent('#roomNoticeSave'),'保留草稿');
  await host.click('#roomNoticeSave');
  assert.equal(await host.evaluate(()=>RoomMedia.state.announcement),second);
  await host.click('#roomNoticeCancel');
  await guest.click('#toast button');
  await guest.locator('#roomNoticeText').waitFor();
  await leave(guest);
  assert.equal(await guest.textContent('#roomNoticeText'),'');
  await join(guest);
  assert.equal(await guest.textContent('#roomNoticeText'),second);
  await host.click('#roomNoticeEdit');
  await host.click('#roomNoticeClear');
  await host.click('#roomNoticeSave');
  await all(()=>RoomMedia.state.announcement===''&&roomNoticeText.hidden&&RoomMedia.state.revision===0);
  assert.equal(await guest.evaluate(()=>roomNotice.hidden),true);
  for(const p of [host,admin])await p.click('#roomBtn');
  console.log('Announcement editing, read-only display, conflict, rejoin and removal OK');
}
async function video(p,source,expected,start='') {
  step=labels[clients.indexOf(p)]+' '+(source||'stop video');
  await panel(p,'vid');
  if(source) {
    await p.fill('#biliIn',source);
    if(expected.type==='vod') await p.fill('#syncTimeIn',start);
    await p.click('#biliLoad');
  } else await p.click('#biliClose');
  await all(want=>{
    const seen=RoomMedia.state.video;
    return want?seen&&Object.entries(want).every(([k,v])=>seen[k]===v):seen===null;
  },expected);
  await roles();
}
async function seekVideo(p,sec) {
  step='shared VOD seek '+sec;
  await panel(p,'vid');
  await p.locator('#roomVideoSeek:enabled').fill(String(sec));
  await all(sec=>RoomMedia.state.video?.sec===sec,sec);
}
async function song(p,title) {
  step=labels[clients.indexOf(p)]+' song '+title;
  await panel(p,'bgm');
  await p.click('#bgmSel');
  assert.equal(await p.locator('#bgmOptions .bgmOption').filter({hasText:'焚音打'}).count(),0);
  await p.locator('#bgmOptions .bgmOption').filter({hasText:title}).click();
  await p.click('#bgmGo');
  await all(file=>RoomMedia.state.song?.file===file&&RoomMedia.state.song.playing&&
    (!bgmAudio.paused||!bgmListen.hidden),title+'.mp3');
  await Promise.all(clients.map(async q=>{
    if(await q.evaluate(()=>!bgmListen.hidden)) {await panel(q,'bgm');await q.click('#bgmListen')}
  }));
  await all(file=>RoomMedia.state.song?.file===file&&!bgmAudio.paused&&bgmAudio.currentTime>.5&&
    !bgmCd.classList.contains('show')&&!practiceMusic.idle,title+'.mp3');
  await roles();
}
async function leave(p) {
  await panel(p,'room'); await p.click('#roomLeave');
  await p.waitForFunction(()=>!window.__inRoom());
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH||'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update',
      '--no-first-run','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    for(const name of labels) {
      step='join '+name;
      const p=await openClient(browser,name); clients.push(p);
      if(name==='admin') {
        await adminSession(p,true);
        // A controller joining an empty screen must not publish their solo video.
        await panel(p,'vid');
        await p.fill('#biliIn','https://www.douyu.com/33111');
        await p.click('#biliLoad');
        await p.waitForFunction(()=>document.querySelector('iframe[data-provider="douyu"]'));
      }
      await join(p,name==='host');
    }
    const [host,admin,guest]=clients;
    await all(()=>document.querySelectorAll('#roomList li').length===3);
    await roles();
    await all(()=>RoomMedia.state.video===null&&RoomMedia.state.revision===0);
    console.log('Ordinary room, real admin login, independent client permissions OK');
    await announcements(host,admin,guest);
    await video(host,'https://www.douyu.com/33112',{type:'live',provider:'douyu',room_id:'33112'});
    await video(admin,'https://live.bilibili.com/83211',{type:'live',room_id:'83211'});
    await video(host,'BV1234567890?p=2',{type:'vod',bv:'BV1234567890',p:2,sec:15},'00:15');
    assert.equal(await admin.inputValue('#biliIn'),'https://www.bilibili.com/video/BV1234567890?p=2');
    await seekVideo(admin,72);
    await video(admin,'BV9988776655',{type:'vod',bv:'BV9988776655',p:1,sec:6},'00:06');
    assert.equal(await host.inputValue('#biliIn'),'https://www.bilibili.com/video/BV9988776655');
    await seekVideo(host,35);
    await video(admin,'',null);
    await video(admin,'https://www.douyu.com/83212',{type:'live',provider:'douyu',room_id:'83212'});
    await video(host,'',null);
    console.log('Live, VOD, seek and stop in both directions OK');
    await panel(host,'vid');
    await host.fill('#biliIn','BV1234567801');
    await host.click('#vidBtn');
    await song(admin,'FIRE BIRD');
    assert.equal(await host.inputValue('#biliIn'),'BV1234567801');
    step='host pause, administrator seek and stop';
    await panel(host,'bgm'); await host.click('#bgmPlay');
    await all(()=>RoomMedia.state.song?.playing===false&&bgmAudio.paused);
    await panel(admin,'bgm'); await admin.locator('#bgmSeek').fill('500');
    await all(()=>Math.abs(RoomMedia.state.song.position-bgmAudio.duration/2)<.03&&
      Math.abs(bgmAudio.currentTime-bgmAudio.duration/2)<.1);
    await admin.click('#bgmStop');
    await all(()=>RoomMedia.state.song?.position===0&&bgmAudio.paused);
    await song(host,'迷星叫');
    step='administrator pause, host stop';
    await panel(admin,'bgm'); await admin.click('#bgmPlay');
    await all(()=>RoomMedia.state.song?.playing===false&&bgmAudio.paused);
    await panel(host,'bgm'); await host.click('#bgmStop');
    await all(()=>RoomMedia.state.song?.position===0&&bgmAudio.paused);
    console.log('Shared track changes, pause, seek and stop OK');
    await video(host,'https://www.douyu.com/33222',{type:'live',provider:'douyu',room_id:'33222'});
    step='join during room playback';
    const shared=await host.evaluate(()=>RoomMedia.state.revision);
    await leave(admin);
    await join(admin);
    await all(revision=>RoomMedia.state.revision===revision&&RoomMedia.state.video?.room_id==='33222'&&
      RoomMedia.state.song?.file==='迷星叫.mp3',shared);
    assert.equal(await admin.inputValue('#biliIn'),'https://www.douyu.com/33222');
    await roles();
    await video(admin,'',null);
    step='logout, rejoin and ordinary member permissions';
    await leave(admin);
    assert.equal(await admin.inputValue('#biliIn'),'https://www.douyu.com/33111');
    await adminSession(admin,false); await join(admin);
    await all(()=>document.querySelectorAll('#roomList li').length===3);
    await roles(false);
    await leave(guest); await leave(admin); await leave(host);
    assert.deepEqual(errors,[]);
    console.log('PASS, owner unchanged and logout removed extra control');
  } finally { await browser.close() }
})().catch(e=>{
  console.error(step,String(e.stack||e).split(key).join('[redacted]').slice(0,900));
  process.exitCode=1;
});
