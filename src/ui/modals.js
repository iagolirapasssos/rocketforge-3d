/**
 * Modais e notificações (toast).
 */
export function openModal(id) { document.getElementById(id).classList.replace('hidden', 'flex'); }

export function closeModal(id) { document.getElementById(id).classList.replace('flex', 'hidden'); }

export function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.classList.replace('hidden', 'flex');
  clearTimeout(window._toastT);
  window._toastT = setTimeout(() => t.classList.replace('flex', 'hidden'), 3600);
}

/**
 * Botões de fechar com o atributo data-close-modal="id-do-modal".
 * (Substitui os antigos onclick="closeModal('...')" do HTML, pois módulos ES não criam funções globais.)
 */
export function bindModalCloseButtons() {
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
}
