/**
 * Entry point: starts the application when the page has loaded.
 */
import { refreshAll, syncSimControls } from './app/controller.js';
import { bindGlobalEvents } from './app/events.js';
import { initPWA } from './app/pwa.js';
import { state } from './core/state.js';
import { applyTranslations } from './i18n/index.js';
import { setEditorCamera } from './render/camera.js';
import { initThree } from './render/scene.js';
import { initComponentToolbar } from './ui/component-tree.js';
import { initDownloads } from './ui/downloads.js';
import { initLayout } from './ui/layout.js';
import { initModalFinEditorEvents } from './ui/fin-editor.js';
import { bindModalCloseButtons } from './ui/modals.js';
import { renderTelemetryView } from './ui/telemetry.js';
import { initWorkbench } from './workshop/ui.js';

function start() {
  applyTranslations(document);
  initThree();
  initModalFinEditorEvents();
  bindGlobalEvents();
  bindModalCloseButtons();
  initComponentToolbar();
  syncSimControls();
  refreshAll();
  setEditorCamera('iso');
  initPWA();
  initDownloads();
  initLayout();
  initWorkbench();

  // The workbench replaced the design.
  window.addEventListener('rf:designloaded', () => { refreshAll(); setEditorCamera('iso'); });
  // Re-render everything built from code when the language changes.
  window.addEventListener('rf:languagechange', () => {
    refreshAll();
    if (state.currentMode === 'telemetry') renderTelemetryView();
  });
}

if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', start);
else start();
