// A movable pose for the existing practice camera. Keyboard shortcuts are
// claimed only while driving this camera, after the host's chat/dialog guards.
window.createFreeCamera = function(T, view, isTyping, selected) {
  'use strict';
  const position = new T.Vector3(), target = new T.Vector3();
  const forward = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
  const velocity = new T.Vector3();
  const keys = new Set(), pointers = new Map();
  const movement = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']);
  let active = false, moved = false, yaw, pitch;

  function orient() {
    pitch = T.MathUtils.clamp(pitch, -Math.PI/2+.01, Math.PI/2-.01);
    forward.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch));
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    up.crossVectors(right,forward);
  }
  function stop() {
    keys.clear();
    for (const id of pointers.keys()) {
      if (view.hasPointerCapture(id)) view.releasePointerCapture(id);
    }
    pointers.clear();
  }
  function reset() {
    stop();
    position.set(0,2.7,5.5);
    yaw=0;
    pitch=-.09;
    orient();
    moved=false;
  }
  reset();

  // An input can arrive after C or a menu change but before the next draw.
  function sync() {
    const enabled=selected();
    if (enabled!==active) {
      active=enabled;
      view.classList.toggle('free-camera',active);
      stop();
    }
    return active;
  }
  function keyDown(event) {
    if (!movement.has(event.code) || !sync()) return false;
    if (!event.repeat) keys.add(event.code);
    return true;
  }
  // Inputs in the chat and voice panel may stop bubbling on keyup.
  window.addEventListener('keyup', event => keys.delete(event.code), true);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('focusin', event => { if (isTyping(event.target)) stop(); });

  function onScene(target) {
    return sync() && (view.contains(target) || target===document.body || target===document.documentElement);
  }
  document.addEventListener('pointerdown', event => {
    if (!onScene(event.target) || pointers.size>=2 || event.button>2) return;
    event.preventDefault();
    if (isTyping(document.activeElement)) document.activeElement.blur();
    view.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {x:event.clientX, y:event.clientY, pan:event.button!==0 || event.shiftKey});
  });
  function pan(dx,dy) {
    const scale=5/Math.max(1,view.clientHeight);
    position.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);
  }
  view.addEventListener('pointermove', event => {
    const point=pointers.get(event.pointerId);
    if (!point) return;
    const dx=event.clientX-point.x, dy=event.clientY-point.y;
    if (!dx && !dy) return;
    if (pointers.size===2) {
      const [a,b]=pointers.values(), other=point===a ? b : a;
      const before=Math.hypot(other.x-point.x,other.y-point.y);
      const after=Math.hypot(other.x-event.clientX,other.y-event.clientY);
      pan(dx*.5,dy*.5);
      position.addScaledVector(forward, (after-before)*.012);
    } else if (point.pan) {
      pan(dx,dy);
    } else {
      const scale=Math.PI/Math.max(320,view.clientWidth);
      yaw+=dx*scale;
      pitch-=dy*scale;
      orient();
    }
    point.x=event.clientX;
    point.y=event.clientY;
    moved=true;
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    view.addEventListener(type, event => pointers.delete(event.pointerId));
  }
  document.addEventListener('contextmenu', event => { if (onScene(event.target)) event.preventDefault(); });
  document.addEventListener('wheel', event => {
    if (!onScene(event.target) || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? view.clientHeight : 1;
    position.addScaledVector(forward, -T.MathUtils.clamp(event.deltaY*unit,-240,240)*.005);
    moved=true;
  }, {passive:false});

  function step(dt) {
    if (!sync()) return;
    if (keys.size) {
      velocity.copy(forward).multiplyScalar(keys.has('KeyW')-keys.has('KeyS'));
      velocity.addScaledVector(right, keys.has('KeyD')-keys.has('KeyA'));
      velocity.y+=keys.has('KeyE')-keys.has('KeyQ');
      position.addScaledVector(velocity.normalize(), 3.6*dt);
      moved=true;
    }
    position.y=Math.max(.08,position.y);
    target.copy(position).add(forward);
  }
  return {
    view:{k:'free',t:'free',get n(){return window.__I18N?.lang==='ja'?'自由視点':'自由视角'},p:position,l:target,f:0},
    keyDown,step,reset,
    get active(){return active},
    get moved(){return active && moved}
  };
};
