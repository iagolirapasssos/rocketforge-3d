/**
 * Responsive layout: the header menu and the side panels, which slide in as drawers on small
 * screens (see the "Responsive layout" part of styles/main.css).
 */
const DRAWERS = ['left-panel', 'sim-left-panel', 'right-panel'];
const byId = (id) => document.getElementById(id);
const isNarrow = (px) => !!window.matchMedia?.(`(max-width: ${px - 0.02}px)`).matches;

function syncBackdrop() {
  const anyOpen = DRAWERS.some(id => byId(id)?.classList.contains('drawer-open')) || byId('header-menu')?.classList.contains('open');
  byId('drawer-backdrop')?.classList.toggle('hidden', !anyOpen);
}

export function openDrawer(id) {
  for (const other of DRAWERS) if (other !== id) byId(other)?.classList.remove('drawer-open');
  closeHeaderMenu();
  byId(id)?.classList.add('drawer-open');
  syncBackdrop();
}

export function closeDrawers() {
  for (const id of DRAWERS) byId(id)?.classList.remove('drawer-open');
  syncBackdrop();
}

function toggleDrawer(id) {
  if (byId(id)?.classList.contains('drawer-open')) closeDrawers();
  else openDrawer(id);
}

function closeHeaderMenu() {
  byId('header-menu')?.classList.remove('open');
  byId('btn-menu')?.setAttribute('aria-expanded', 'false');
}

/** On phones and tablets, picking a component in the tree opens its properties. */
export function onComponentPicked() {
  if (isNarrow(1024)) openDrawer('right-panel');
}

export function initLayout() {
  const menu = byId('header-menu');
  byId('btn-menu')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeDrawers();
    const open = menu.classList.toggle('open');
    byId('btn-menu').setAttribute('aria-expanded', String(open));
    syncBackdrop();
  });
  // Close the menu after an action (but not while choosing in a select).
  menu?.addEventListener('click', (e) => {
    if (e.target.closest('button, a')) { closeHeaderMenu(); syncBackdrop(); }
  });
  menu?.addEventListener('change', (e) => {
    if (e.target.id === 'preset-select' || e.target.id === 'input-open-project') { closeHeaderMenu(); syncBackdrop(); }
  });
  document.addEventListener('click', (e) => {
    if (menu?.classList.contains('open') && !menu.contains(e.target) && !byId('btn-menu').contains(e.target)) {
      closeHeaderMenu(); syncBackdrop();
    }
  });

  byId('btn-mobile-tree')?.addEventListener('click', () => toggleDrawer('left-panel'));
  byId('btn-mobile-inspector')?.addEventListener('click', () => toggleDrawer('right-panel'));
  byId('btn-mobile-sim')?.addEventListener('click', () => toggleDrawer('sim-left-panel'));
  document.querySelectorAll('[data-close-drawer]').forEach(b => b.addEventListener('click', closeDrawers));
  byId('drawer-backdrop')?.addEventListener('click', () => { closeDrawers(); closeHeaderMenu(); syncBackdrop(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDrawers(); closeHeaderMenu(); syncBackdrop(); }
  });
  // Changing tabs closes everything.
  ['tab-bench', 'tab-editor', 'tab-sim', 'tab-telemetry'].forEach(id => byId(id)?.addEventListener('click', closeDrawers));
  // Leaving the small-screen layout closes the drawers so nothing stays hidden off screen.
  window.addEventListener('resize', () => { if (!isNarrow(1024)) closeDrawers(); });
}
