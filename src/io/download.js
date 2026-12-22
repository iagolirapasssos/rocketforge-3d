/**
 * Utilitário para baixar arquivos gerados no navegador.
 */
// Exportações 1:1
export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}
