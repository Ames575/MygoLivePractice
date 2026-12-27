// The concert clock and the choice of camera are independent on each client.
window.createMayoViews = function(T, cast, host) {
  'use strict';
  const fixed = host.options;
  // Matching columns keep the same stage slot selected on a band change.
  // Roselia's keyboard replaces the second guitar.
  const mygo = [
    ['Tomori','灯','燈',20], ['Anon','爱音','愛音',36], ['Soyo','爽世','そよ',36],
    ['Raana','乐奈','楽奈',41], ['Taki','立希','立希',41]
  ];
  const roselia = [
    ['Yukina','友希那','友希那',20], ['Rinko','燐子','燐子',44], ['Lisa','莉莎','リサ',36],
    ['Sayo','纱夜','紗夜',41], ['Ako','亚子','あこ',41]
  ];
  const label = document.getElementById('camName');
  const picker = document.getElementById('camPick');
  const select = document.getElementById('viewSelect');
  const options = new Map([['auto',()=>window.__I18N?.lang==='ja'?'自動カメラ':'自动运镜'],
                           ...fixed.filter(v=>v.k!=='free').map(v=>[v.k,()=>v.n])]);
  const free = fixed.find(v=>v.k==='free');
  const members = new Map();
  const nameFor = key => options.get(key)();
  let roster, actors, keys;
  function bindMembers(profiles, people) {
    for (const key of members.keys()) options.delete(key);
    members.clear();
    options.delete('free');
    roster=profiles;
    actors=people;
    for (const [slot,[id,zh,ja,down]] of profiles.entries()) {
      const actor=people[id], key=id.toLowerCase();
      members.set(key,{
        slot,id,group:actor.group,bones:actor.byName,down:T.MathUtils.degToRad(down),
        // The five Roselia accessories attach to head items or earrings.
        mask:actor.skins.filter(mesh=>/^(face|eye|hair)/i.test(mesh.name) ||
          (profiles===roselia && /^acce_/i.test(mesh.name)))
      });
      options.set(key,()=>window.__I18N?.lang==='ja'?ja+'視点':zh+'主观');
    }
    if (free) options.set(free.k,()=>free.n);
    keys=[...options.keys()];
    select.replaceChildren(...keys.map(key=>new Option(nameFor(key),key)));
  }
  bindMembers(mygo,cast);
  const params = new URLSearchParams(location.search);
  const requested = params.get('view')?.toLowerCase();
  // A Roselia deep link can arrive before the asynchronous scene package.
  const slot = roselia.findIndex(([id])=>id.toLowerCase()===requested);
  const initial = slot<0 ? requested : mygo[slot][0].toLowerCase();
  const live = params.get('mode')==='live'||!options.has(initial)||initial==='auto';
  // Keep the original six-camera index intact. Photos temporarily force index 1.
  let choice = members.has(initial) ? initial : live && !fixed.some(o=>o.k===initial) ? 'auto' : null;
  let available=false, performing=false, practiceKey=live?'tpp':host.key;
  let previousTime=null, cutTime=-Infinity;
  const current = ()=>available && choice && (performing || choice!=='auto') ? choice : host.key;
  window.addEventListener('langchange',()=>{
    // Only relabel the current selection. Opening a different view would reset cut smoothing.
    for (const option of select.options) option.text=nameFor(option.value);
    if (available) label.textContent=nameFor(current());
  });
  function sync(enabled,concert) {
    previousTime=null;
    available=enabled;
    performing=concert;
    picker.hidden=!available;
    select.options[0].hidden=select.options[0].disabled=!concert;
    if (!available) {
      label.textContent=nameFor(host.key);
      return;
    }
    const k=current();
    label.textContent=nameFor(k);
    select.value=k;
  }
  function setCast(name,people=cast) {
    const profiles=name==='firebird'?roselia:mygo;
    if (profiles===roster && actors===people) return;
    restoreHead();
    const selected=members.get(choice);
    bindMembers(profiles,people);
    if (selected) {
      choice=profiles[selected.slot][0].toLowerCase();
      const url=new URL(location.href);
      if (url.searchParams.get('view')!==choice) {
        url.searchParams.set('view',choice);
        try { history.replaceState(history.state,'',url); } catch {}
      }
    }
    sync(available,performing);
  }
  function choose(key) {
    if (!options.has(key) || (key==='auto'&&!performing)) return;
    const i=fixed.findIndex(o=>o.k===key);
    // Keep the last practice camera ready behind the director for video and practice.
    if (!performing && i>=0) practiceKey=key;
    host.set(key==='auto' ? fixed.findIndex(o=>o.k===practiceKey) : i, !!choice || key==='auto');
    choice=i<0 ? key : null;
    sync(available,performing);
    const url=new URL(location.href);
    if (key==='auto') url.searchParams.delete('view');
    else url.searchParams.set('view',key);
    if (performing && key!=='auto') url.searchParams.set('mode','live');
    else url.searchParams.delete('mode');
    try { history.replaceState(history.state,'',url); } catch {}
  }
  select.onchange=()=>{choose(select.value);select.blur()};
  function next() {
    if (!available) return false;
    const index=keys.indexOf(current())+1;
    choose(keys[index] || (performing?'auto':'tpp'));
    return true;
  }

  const cam = new T.PerspectiveCamera(80,1,.012,160);
  const right = new T.Vector3(), forward = new T.Vector3(), target = new T.Vector3();
  const clamp=T.MathUtils.clamp;
  // At a cut, the animation sometimes jumps to a different take. Decay just
  // that discontinuity over seven frames without filtering the whole performance.
  const shift=new T.Vector3(), rotation=new T.Quaternion(), correction=new T.Quaternion();
  function eyes(aspect,time,cuts=liveCuts) {
    const key=current(), {bones,down,group}=members.get(key);
    const dt=time-previousTime;
    const continuous=time!=null && previousTime!=null && dt>=0 && dt<.1 && host.stability!=='off';
    if (!continuous) cutTime=-Infinity;
    const cut=continuous && cuts.some(t=>previousTime<t && t<=time);
    if (cut) {
      shift.copy(cam.position);
      rotation.copy(cam.quaternion);
      cutTime=previousTime;
    }
    previousTime=time;
    bones.LEye_0_1.getWorldPosition(cam.position);
    // Favour Tomori's left eye to keep her raised right sleeve off centre.
    cam.position.lerp(bones.REye_0_1.getWorldPosition(right),key==='tomori'?.2:.5);
    // Eye_Ctrl_Dmy faces out of the face along +Z. Keep the horizon level even
    // when the singer bows almost vertically, without lagging behind the eyes.
    bones.Eye_Ctrl_Dmy.getWorldDirection(forward);
    const gain=host.stability==='off' ? 1 : host.stability==='high' ? .14 : .32;
    // Stabilize relative to the body so a full stage turn is still visible.
    const heading=group.rotation.y;
    const x=forward.x*Math.cos(heading)-forward.z*Math.sin(heading);
    const z=forward.z*Math.cos(heading)+forward.x*Math.sin(heading);
    const yaw=heading+clamp(Math.atan2(x,Math.max(.25,z))*gain,-1.1,1.1)+host.yaw;
    const pitch=clamp(-down+clamp(Math.asin(clamp(forward.y,-1,1))*gain,-.34,.34)+host.pitch,-1.33,1.18);
    target.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    cam.lookAt(target.add(cam.position));
    if (cut) {
      shift.sub(cam.position);
      rotation.multiply(correction.copy(cam.quaternion).invert());
    }
    const weight=1-(time-cutTime)*60/7;
    if (weight>0) {
      cam.position.addScaledVector(shift,weight);
      cam.quaternion.premultiply(correction.identity().slerp(rotation,weight));
    }
    cam.aspect=aspect;
    cam.fov=(key==='tomori'?81:92)+clamp(1.4-aspect,0,1)*16;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return cam;
  }
  const hidden=[];
  function hideHead() {
    const member=members.get(current());
    if (member) for (const mesh of member.mask) {
      if (mesh.visible) { hidden.push(mesh);mesh.visible=false; }
    }
  }
  function restoreHead() {
    for (const mesh of hidden) mesh.visible=true;
    hidden.length=0;
  }
  return {
    live,sync,next,eyes,hideHead,restoreHead,setCast,
    reset(on) {
      if (!performing && available) practiceKey=host.key;
      performing=on;
      choose(on?'auto':practiceKey);
    },
    get key(){return current()},
    get label(){return nameFor(current())},
    get member(){return members.has(current())},
    get memberId(){return members.get(current())?.id??null},
    get directed(){return current()==='auto'}
  };
};
