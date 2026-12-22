/**
 * Modal dialogs and toast notifications.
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
 * Close buttons marked with data-close-modal="modal-id"
 * (ES modules do not create global functions, so inline onclick handlers are not used).
 */
export function bindModalCloseButtons() {
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
}
