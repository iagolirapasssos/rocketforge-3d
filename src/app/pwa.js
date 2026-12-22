/**
 * Installable app (PWA): registers the service worker (sw.js) and shows the "Install app"
 * button when the browser offers installation.
 */
import { APP_VERSION } from '../version.js';
import { t } from '../i18n/index.js';
import { showToast } from '../ui/modals.js';

let deferredPrompt = null;

function canUseServiceWorker() {
  if (!('serviceWorker' in navigator) || globalThis.ROCKETFORGE_SINGLE_FILE) return false;
  const { protocol, hostname } = location;
  return protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
}

function isInstalled() {
  return !!globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

export async function initPWA() {
  const label = document.getElementById('app-version');
  if (label) label.textContent = `v${APP_VERSION}`;

  const button = document.getElementById('btn-install');
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (button && !isInstalled()) button.classList.remove('hidden');
  });
  button?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    button.classList.add('hidden');
  });
  window.addEventListener('appinstalled', () => {
    button?.classList.add('hidden');
    showToast(t('pwa.installed'));
  });

  if (!canUseServiceWorker()) return;
  try {
    const hadController = !!navigator.serviceWorker.controller;
    const registration = await navigator.serviceWorker.register('sw.js', { scope: './' });
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state !== 'activated') return;
        showToast(t(hadController ? 'pwa.updated' : 'pwa.offlineReady'));
      });
    });
  } catch (err) {
    console.warn('Service worker registration failed:', err);
  }
}
