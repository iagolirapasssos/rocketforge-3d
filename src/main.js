/**
 * Ponto de entrada: inicializa a aplicação quando a página carrega.
 */
import { refreshAll, syncSimControls } from './app/controller.js';
import { bindGlobalEvents } from './app/events.js';
import { setEditorCamera } from './render/camera.js';
import { initThree } from './render/scene.js';
import { initModalFinEditorEvents } from './ui/fin-editor.js';
import { bindModalCloseButtons } from './ui/modals.js';

window.addEventListener('DOMContentLoaded', () => {
  initThree();
  initModalFinEditorEvents();
  bindGlobalEvents();
  bindModalCloseButtons();
  syncSimControls();
  refreshAll();
  setEditorCamera('iso');
});
