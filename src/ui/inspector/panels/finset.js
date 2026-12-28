/**
 * Inspector panel: fin set (trapezoidal, elliptical or freeform drawn in the fin editor).
 */
import { t } from '../../../i18n/index.js';
import { analyzeFinGeometry } from '../../../physics/fin-geometry.js';
import { canMoldFins } from '../../../core/components.js';
import { freeOutline } from '../../../core/shapes.js';
import { state } from '../../../core/state.js';
import { drawModalFinEditor } from '../../fin-editor.js';
import { bindInput, sectionHTML, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import { openModal } from '../../modals.js';
import { advancedHTML, bindAdvanced, bindLook, bindName, bindPosition, change, lookHTML, nameHTML, positionHTML, setTitle } from '../common.js';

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
    ${sliderHTML('in-fin-cnt', t('insp.finCount'), comp.count, 1, 12, 1, '')}
    ${sliderHTML('in-fin-rot', t('insp.rotation'), comp.rotationDeg || 0, 0, 360, 5, '°')}
    ${mode !== 'freeform' ? `
      ${sliderHTML('in-fin-root', t('insp.rootChord'), comp.rootChord, 1, 40, 0.1, 'cm')}
      ${mode === 'trapezoidal' ? sliderHTML('in-fin-tip', t('insp.tipChord'), comp.tipChord, 0, 30, 0.1, 'cm') : ''}
      ${sliderHTML('in-fin-span', t('insp.span'), comp.span, 1, 30, 0.1, 'cm')}
      ${mode === 'trapezoidal' ? sliderHTML('in-fin-sweep', t('insp.sweep'), comp.sweep, -10, 30, 0.1, 'cm') : ''}
    ` : ''}
    ${comp.molded || canMoldFins(state.aeroMetrics.layout, comp.id) ? toggleHTML('in-fin-molded', t('insp.molded'), !!comp.molded) : ''}
    ${sliderHTML('in-fin-thick', t('insp.thickness'), comp.thickness, 0.5, 10, 0.1, 'mm')}
    ${selectHTML('in-fin-cross', t('insp.crossSection'), comp.crossSection || 'square', ['square', 'rounded', 'airfoil'].map(v => ({ v, l: t(`cross.${v}`) })))}
    ${sliderHTML('in-fin-cant', t('insp.cant'), comp.cant || 0, -15, 15, 0.1, '°')}
    ${sliderHTML('in-fin-fillet', t('insp.filletRadius'), comp.filletRadius || 0, 0, 3, 0.05, 'cm')}
    ${sectionHTML(t('insp.finTab'))}
    ${sliderHTML('in-fin-tabh', t('insp.tabHeight'), comp.tabHeight || 0, 0, 10, 0.05, 'cm')}
    ${comp.tabHeight > 0 ? sliderHTML('in-fin-tabl', t('insp.tabLength'), comp.tabLength || 0, 0, 40, 0.1, 'cm') + sliderHTML('in-fin-tabo', t('insp.tabOffset'), comp.tabOffset || 0, -20, 40, 0.1, 'cm') : ''}
    ${positionHTML(comp)}
    <div class="text-[10px] font-mono text-slate-400 bg-space-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
      ${t('insp.finArea')}: ${g.area.toFixed(1)} cm² · MAC: ${g.mac.toFixed(2)} cm · ${t('insp.span')}: ${g.span.toFixed(1)} cm
    </div>
    ${lookHTML(comp)}
    ${advancedHTML(comp)}`;
  bindName(comp);
  bindInput('in-fin-molded', comp, 'molded');
  bindInput('in-fin-cross', comp, 'crossSection');
  bindInput('in-fin-cant', comp, 'cant', '°');
  bindInput('in-fin-fillet', comp, 'filletRadius', 'cm');
  // A tab needs a length to exist: start with half of the root.
  bindInput('in-fin-tabh', comp, 'tabHeight', 'cm', { rerender: true, onChange: () => { if (!(comp.tabLength > 0)) comp.tabLength = +(g.rootChord / 2).toFixed(1); } });
  bindInput('in-fin-tabl', comp, 'tabLength', 'cm');
  bindInput('in-fin-tabo', comp, 'tabOffset', 'cm');
  document.querySelectorAll('[data-finmode]').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.finmode;
    change(() => {
      if (next === 'freeform' && comp.mode !== 'freeform') comp.points = freeOutline(comp).map(p => [...p]);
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
  bindAdvanced(comp);
}
