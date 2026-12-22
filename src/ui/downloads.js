/**
 * "Download app" window: links to the desktop apps (Windows, macOS, Linux) attached to the latest
 * GitHub Release, plus the single-file version. The files are built by the "desktop" job in
 * .github/workflows/pages.yml with the names listed below.
 */
import { APP_VERSION } from '../version.js';
import { t } from '../i18n/index.js';
import { openModal } from './modals.js';

const REPO = 'https://github.com/iagolirapasssos/rocketforge-3d';
const LATEST = `${REPO}/releases/latest/download`;

export const DESKTOP_DOWNLOADS = [
  {
    os: 'windows', icon: 'desktop_windows', title: 'download.windows', note: 'download.windowsNote',
    files: [
      { label: 'download.windowsSetup', file: 'RocketForge-3D-Windows-Setup.exe' },
      { label: 'download.windowsPortable', file: 'RocketForge-3D-Windows-Portable.exe' },
    ],
  },
  {
    os: 'mac', icon: 'laptop_mac', title: 'download.mac', note: 'download.macNote',
    files: [{ label: 'download.macDmg', file: 'RocketForge-3D-macOS.dmg' }],
  },
  {
    os: 'linux', icon: 'computer', title: 'download.linux', note: 'download.linuxNote',
    files: [
      { label: 'download.linuxAppImage', file: 'RocketForge-3D-Linux.AppImage' },
      { label: 'download.linuxDeb', file: 'RocketForge-3D-Linux.deb' },
    ],
  },
];

/** Best guess of the visitor's operating system: 'windows' | 'mac' | 'linux' | null. */
export function detectOS(ua = globalThis.navigator?.userAgent || '') {
  if (/Android|iPhone|iPad/i.test(ua)) return null;
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'mac';
  if (/Linux|X11|CrOS/i.test(ua)) return 'linux';
  return null;
}

function renderDownloads() {
  const box = document.getElementById('download-list');
  if (!box) return;
  const mine = detectOS();
  const list = [...DESKTOP_DOWNLOADS].sort((a, b) => (b.os === mine) - (a.os === mine));
  box.innerHTML = list.map(d => `
    <div class="bg-space-950 border ${d.os === mine ? 'border-sky-500/60' : 'border-slate-800'} rounded-xl p-3.5 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold text-slate-100 flex items-center gap-1.5"><span class="ms ms-sm text-sky-400">${d.icon}</span>${t(d.title)}</span>
        ${d.os === mine ? `<span class="text-[10px] font-semibold text-sky-300 bg-sky-950/60 border border-sky-500/40 rounded px-1.5 py-0.5">${t('download.recommended')}</span>` : ''}
      </div>
      <div class="grid gap-1.5 ${d.files.length > 1 ? 'sm:grid-cols-2' : ''}">
        ${d.files.map(f => `<a href="${LATEST}/${f.file}" class="btn-ui ${d.os === mine ? 'btn-primary' : ''} justify-center" rel="noopener"><span class="ms ms-sm">download</span>${t(f.label)}</a>`).join('')}
      </div>
      <p class="text-[10px] text-slate-500">${t(d.note)}</p>
    </div>`).join('');
  document.getElementById('download-version').textContent = `v${APP_VERSION}`;
  document.getElementById('download-all').href = `${REPO}/releases/latest`;
}

export function initDownloads() {
  const button = document.getElementById('btn-download');
  if (!button) return;
  // Inside the desktop app there is nothing to download.
  if (globalThis.ROCKETFORGE_DESKTOP) { button.classList.add('hidden'); return; }
  button.addEventListener('click', () => { renderDownloads(); openModal('modal-download'); });
  window.addEventListener('rf:languagechange', renderDownloads);
}
