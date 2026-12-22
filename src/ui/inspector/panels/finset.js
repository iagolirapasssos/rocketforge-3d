/**
 * Inspector panel: fin set (trapezoidal, elliptical or freeform drawn in the fin editor).
 */
import { t } from '../../../i18n/index.js';
import { analyzeFinGeometry } from '../../../physics/fin-geometry.js';
import { finOutline } from '../../../core/shapes.js';
import { drawModalFinEditor } from '../../fin-editor.js';
import { bindInput, sliderHTML } from '../../form-controls.js';
import { openModal } from '../../modals.js';
import { bindLook, bindName, bindPosition, change, lookHTML, nameHTML, positionHTML, setTitle } from '../common.js';

const MODES = ['trapezoidal', 'elliptical', 'freeform'];

export function renderFinSetPanel({ box, title, comp }) {
  setTitle(title, 'finset', t('comp.finset'));
  const mode = comp.mode || 'trapezoidal';
  const g = analyzeFinGeometry(comp);
  box.innerHTML = `
    ${nameHTML(comp)}
    <div class="grid grid-cols-3 gap-1.5">
      ${MODES.map(m => `<button data-finmode="${m}" class="btn-ui h-8 text-[11px] ${m === mode ? 'active' : ''}">${t(`finmode.${m}`)}</button>`).join('')}
    </div>
    ${mode === 'freeform' ? `<button id="btn-open-fin-modal" class="btn-ui btn-primary w-full"><span class="ms ms-sm">open_in_full</span>${t('insp.openFinEditor')}</button>` : ''}
    ${sliderHTML('in-fin-cnt', t('insp.finCount'), comp.count, 1, 8, 1, '')}
    ${sliderHTML('in-fin-rot', t('insp.rotation'), comp.rotationDeg || 0, 0, 360, 5, '°')}
    ${mode !== 'freeform' ? `
      ${sliderHTML('in-fin-root', t('insp.rootChord'), comp.rootChord, 1, 40, 0.1, 'cm')}
      ${mode === 'trapezoidal' ? sliderHTML('in-fin-tip', t('insp.tipChord'), comp.tipChord, 0, 30, 0.1, 'cm') : ''}
      ${sliderHTML('in-fin-span', t('insp.span'), comp.span, 1, 30, 0.1, 'cm')}
      ${mode === 'trapezoidal' ? sliderHTML('in-fin-sweep', t('insp.sweep'), comp.sweep, -10, 30, 0.1, 'cm') : ''}
    ` : ''}
    ${sliderHTML('in-fin-thick', t('insp.thickness'), comp.thickness, 0.5, 10, 0.1, 'mm')}
    ${positionHTML(comp)}
    <div class="text-[10px] font-mono text-slate-400 bg-space-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
      ${t('insp.finArea')}: ${g.area.toFixed(1)} cm² · MAC: ${g.mac.toFixed(2)} cm · ${t('insp.span')}: ${g.span.toFixed(1)} cm
    </div>
    ${lookHTML(comp)}`;
  bindName(comp);
  document.querySelectorAll('[data-finmode]').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.finmode;
    change(() => {
      if (next === 'freeform' && comp.mode !== 'freeform') comp.points = finOutline(comp).map(p => [...p]);
      comp.mode = next;
    });
    if (next === 'freeform') { openModal('modal-fin-editor'); drawModalFinEditor(); }
  }));
  document.getElementById('btn-open-fin-modal')?.addEventListener('click', () => { openModal('modal-fin-editor'); drawModalFinEditor(); });
  bindInput('in-fin-cnt', comp, 'count', '', { int: true });
  bindInput('in-fin-rot', comp, 'rotationDeg', '°', { int: true });
  bindInput('in-fin-root', comp, 'rootChord', 'cm');
  bindInput('in-fin-tip', comp, 'tipChord', 'cm');
  bindInput('in-fin-span', comp, 'span', 'cm');
  bindInput('in-fin-sweep', comp, 'sweep', 'cm');
  bindInput('in-fin-thick', comp, 'thickness', 'mm');
  bindPosition(comp);
  bindLook(comp);
}
