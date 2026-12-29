// One picker for the practice camera and the active concert's extra views.
window.cameraControls = (() => {
  'use strict';
  const trigger = document.getElementById('camPick');
  const menu = document.getElementById('viewSelect');
  const panel = document.querySelector('#panel .tabp[data-tab="cam"]');
  let choose;

  function close(restoreFocus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({preventScroll: true});
  }

  function open() {
    if (!menu.childElementCount || window.mygoWotagei?.circleCameraOn?.()) return;
    const anchor = trigger.parentElement.getBoundingClientRect();
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    menu.style.left = Math.max(8, Math.min(anchor.left, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = anchor.bottom + 8 + 'px';
    menu.style.maxHeight = Math.max(0, innerHeight - anchor.bottom - 16) + 'px';
    (menu.querySelector('[aria-checked="true"]') || menu.firstElementChild).focus();
  }

  function select(key) {
    for (const item of menu.children) item.setAttribute('aria-checked', item.dataset.view === key);
  }

  function setViews(views, current, onChoose) {
    close(menu.contains(document.activeElement));
    trigger.hidden = !views.length;
    choose = onChoose;
    menu.replaceChildren(...views.map(({key, label, member}) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.tabIndex = -1;
      item.dataset.view = key;
      item.setAttribute('role', 'menuitemradio');
      item.textContent = label;
      if (member) item.className = 'memberView';
      return item;
    }));
    select(current);
  }

  trigger.addEventListener('click', () => menu.hidden ? open() : close());
  trigger.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open();
  });
  menu.addEventListener('click', event => {
    const item = event.target.closest('button[data-view]');
    if (!item) return;
    close(event.detail === 0);
    choose(item.dataset.view);
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Tab') return close(true);
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    const items = [...menu.children];
    const index = items.indexOf(event.target);
    const keys = {Home: 0, End: items.length - 1, ArrowUp: index - 1, ArrowDown: index + 1,
                  ArrowLeft: index - 1, ArrowRight: index + 1};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    items[(keys[event.key] + items.length) % items.length].focus();
  });
  function dismissOutside(event) {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== trigger) close();
  }
  document.addEventListener('pointerdown', dismissOutside, true);
  document.addEventListener('focusin', dismissOutside);
  window.addEventListener('resize', () => close());
  window.addEventListener('blur', () => close());

  // Keep the existing stored preference types (boolean switches and string choices).
  function read(el) {
    if (el.matches('[role="switch"]')) return el.getAttribute('aria-checked') === 'true';
    if (el.matches('.camOptions')) return el.querySelector('[aria-pressed="true"]').dataset.value;
    return el.value;
  }
  function write(el, value) {
    if (el.matches('[role="switch"]')) {
      el.setAttribute('aria-checked', value === true);
    } else if (el.matches('.camOptions')) {
      const choices = [...el.children];
      if (!choices.some(button => button.dataset.value === String(value))) return false;
      for (const button of choices) button.setAttribute('aria-pressed', button.dataset.value === String(value));
    } else {
      if (el.tagName === 'SELECT' && ![...el.options].some(option => option.value === String(value))) return false;
      el.value = value;
    }
    return true;
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('[role="switch"], .camOptions button');
    if (!button) return;
    const group = button.closest('.camOptions');
    const control = group || button;
    const value = group ? button.dataset.value : !read(button);
    if (value === read(control)) return;
    write(control, value);
    control.dispatchEvent(new Event('change'));
  });
  // Space activates the focused button without triggering the stage jump.
  for (const node of [panel, menu, trigger.parentElement]) {
    node.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
    });
  }
  return {read, write, setViews, select, close};
})();
