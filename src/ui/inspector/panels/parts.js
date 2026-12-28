/**
 * Inspector panels for the OpenRocket parts that are set up with plain fields: tube fins,
 * rail buttons, pod sets and boosters, tube couplers, centering rings, bulkheads, engine blocks,
 * shock cords and streamers. Each panel is a list of fields (see FIELD KINDS below) followed by
 * the shared position, look and OpenRocket blocks.
 *
 * FIELD KINDS: ['slider', key, labelKey, min, max, step, unit, opts?]
 *              ['select', key, labelKey, [[value, labelKey], ...]]
 *              ['toggle', key, labelKey]
 *              ['section', labelKey]
 * A field may end with { when: (comp) => boolean } to show it only in some cases.
 */
import { syncSimControls } from '../../../app/controller.js';
import { t } from '../../../i18n/index.js';
import { addNewComponent } from '../../component-tree.js';
import { bindInput, colorHTML, sectionHTML, selectHTML, sliderHTML, toggleHTML } from '../../form-controls.js';
import {
  advancedHTML, bindAdvanced, bindLook, bindName, bindPosition, bindQuickAdd, lookHTML, nameHTML,
  positionHTML, quickAddHTML, setTitle,
} from '../common.js';

const opt = (f) => (f.length && typeof f[f.length - 1] === 'object' && !Array.isArray(f[f.length - 1]) ? f[f.length - 1] : {});

function fieldsHTML(comp, fields) {
  return fields.map(f => {
    if (opt(f).when && !opt(f).when(comp)) return '';
    const id = `in-${f[1]}`;
    switch (f[0]) {
      case 'slider': return sliderHTML(id, t(f[2]), comp[f[1]] ?? (f[1] === 'count' ? 1 : 0), f[3], f[4], f[5], f[6]);
      case 'select': return selectHTML(id, t(f[2]), comp[f[1]], f[3].map(([v, l]) => ({ v, l: t(l) })));
      case 'toggle': return toggleHTML(id, t(f[2]), !!comp[f[1]]);
      case 'section': return sectionHTML(t(f[1]));
      default: return '';
    }
  }).join('');
}

function bindFields(comp, fields) {
  for (const f of fields) {
    if (f[0] === 'section') continue;
    const o = opt(f);
    const unit = f[0] === 'slider' ? f[6] : '';
    bindInput(`in-${f[1]}`, comp, f[1], unit, { int: !!o.int, rerender: f[0] !== 'slider' || !!o.rerender, onChange: o.onChange });
  }
}

/** Renders a panel made of fields plus the shared blocks. */
function fieldPanel(type, fields, { look = true, texture = false, color = false, quickAdd = null } = {}) {
  return ({ box, title, comp }) => {
    setTitle(title, type, t(`comp.${type}`));
    box.innerHTML = `
      ${nameHTML(comp)}
      ${fieldsHTML(comp, fields)}
      ${positionHTML(comp)}
      ${look ? lookHTML(comp, { texture }) : ''}
      ${color ? colorHTML('in-col', t('insp.color'), comp.color) : ''}
      ${quickAdd ? quickAddHTML(quickAdd) : ''}
      ${advancedHTML(comp)}`;
    bindName(comp);
    bindFields(comp, fields);
    bindPosition(comp);
    if (look) bindLook(comp, { texture });
    if (color) bindInput('in-col', comp, 'color');
    if (quickAdd) bindQuickAdd(type2 => { addNewComponent(type2); });
    bindAdvanced(comp);
  };
}

const autoDia = ['toggle', 'autoDiameter', 'insp.autoFitParent'];
const notAuto = { when: c => c.autoDiameter === false };

export const renderTubeFinPanel = fieldPanel('tubefinset', [
  ['slider', 'count', 'insp.tubeCount', 1, 12, 1, '', { int: true }],
  ['slider', 'length', 'insp.length', 1, 40, 0.1, 'cm'],
  ['toggle', 'autoDiameter', 'insp.autoTouching'],
  ['slider', 'outerDiameter', 'insp.outerDiameter', 0.5, 15, 0.1, 'cm', notAuto],
  ['slider', 'thickness', 'insp.wallThickness', 0.1, 5, 0.05, 'mm'],
  ['slider', 'angleDeg', 'insp.rotation', 0, 360, 5, '°'],
], { texture: true });

export const renderRailButtonPanel = fieldPanel('railbutton', [
  ['slider', 'count', 'insp.instances', 1, 6, 1, '', { int: true }],
  ['slider', 'separation', 'insp.separation', 0, 150, 0.5, 'cm'],
  ['slider', 'outerDiameter', 'insp.outerDiameter', 0.3, 3, 0.01, 'cm'],
  ['slider', 'innerDiameter', 'insp.innerDiameter', 0.2, 3, 0.01, 'cm'],
  ['slider', 'height', 'insp.height', 0.3, 3, 0.01, 'cm'],
  ['slider', 'baseHeight', 'insp.baseHeight', 0, 2, 0.01, 'cm'],
  ['slider', 'flangeHeight', 'insp.flangeHeight', 0, 2, 0.01, 'cm'],
  ['slider', 'angleDeg', 'insp.angle', 0, 360, 5, '°'],
], { look: true });

export const renderPodSetPanel = fieldPanel('podset', [
  ['toggle', 'booster', 'insp.boosterPods'],
  ['slider', 'count', 'insp.podCount', 1, 8, 1, '', { int: true }],
  ['select', 'radialMethod', 'insp.radialMethod', [['surface', 'radial.surface'], ['relative', 'radial.relative'], ['free', 'radial.free'], ['coaxial', 'radial.coaxial']]],
  ['slider', 'radialValue', 'insp.radialOffset', -20, 60, 0.1, 'cm', { when: c => c.radialMethod === 'relative' || c.radialMethod === 'free' }],
  ['slider', 'angleDeg', 'insp.angle', 0, 360, 5, '°'],
  ['select', 'separationEvent', 'insp.separationEvent', [['burnout', 'sep.burnout'], ['ejection', 'sep.ejection'], ['launch', 'sep.launch'], ['never', 'sep.never']], { when: c => c.booster }],
  ['slider', 'separationDelay', 'insp.separationDelay', 0, 10, 0.1, 's', { when: c => c.booster }],
], { look: false, quickAdd: ['nosecone', 'bodytube', 'transition'] });

export const renderCouplerPanel = fieldPanel('tubecoupler', [
  ['slider', 'length', 'insp.length', 0.5, 40, 0.1, 'cm'],
  autoDia,
  ['slider', 'diameter', 'insp.outerDiameter', 0.5, 20, 0.1, 'cm', notAuto],
  ['slider', 'wallThickness', 'insp.wallThickness', 0, 5, 0.1, 'mm'],
], { quickAdd: ['bulkhead', 'centeringring', 'mass', 'parachute'] });

export const renderCenteringRingPanel = fieldPanel('centeringring', [
  ['slider', 'length', 'insp.thickness', 0.1, 3, 0.05, 'cm'],
  autoDia,
  ['slider', 'diameter', 'insp.outerDiameter', 0.5, 20, 0.1, 'cm', notAuto],
  ['toggle', 'autoInnerDiameter', 'insp.autoFitInner'],
  ['slider', 'innerDiameter', 'insp.innerDiameter', 0, 20, 0.1, 'cm', { when: c => c.autoInnerDiameter === false }],
  ['slider', 'count', 'insp.instances', 1, 6, 1, '', { int: true }],
  ['slider', 'separation', 'insp.separation', 0, 50, 0.1, 'cm', { when: c => (c.count || 1) > 1 }],
]);

export const renderBulkheadPanel = fieldPanel('bulkhead', [
  ['slider', 'length', 'insp.thickness', 0.1, 3, 0.05, 'cm'],
  autoDia,
  ['slider', 'diameter', 'insp.outerDiameter', 0.5, 20, 0.1, 'cm', notAuto],
  ['slider', 'count', 'insp.instances', 1, 6, 1, '', { int: true }],
  ['slider', 'separation', 'insp.separation', 0, 50, 0.1, 'cm', { when: c => (c.count || 1) > 1 }],
]);

export const renderEngineBlockPanel = fieldPanel('engineblock', [
  ['slider', 'length', 'insp.length', 0.1, 5, 0.05, 'cm'],
  autoDia,
  ['slider', 'diameter', 'insp.outerDiameter', 0.5, 20, 0.1, 'cm', notAuto],
  ['slider', 'wallThickness', 'insp.wallThickness', 0.5, 10, 0.1, 'mm'],
]);

export const renderShockCordPanel = fieldPanel('shockcord', [
  ['slider', 'cordLength', 'insp.cordLength', 5, 1000, 1, 'cm'],
  ['slider', 'packedLength', 'insp.packedLength', 0.5, 30, 0.5, 'cm'],
  ['slider', 'packedDiameter', 'insp.packedDiameter', 0.2, 15, 0.1, 'cm'],
], { look: false, color: true });

const DEPLOY = [['apogee', 'deploy.apogee'], ['delay', 'deploy.delay'], ['altitude', 'deploy.altitude'], ['separation', 'deploy.separation'], ['launch', 'deploy.launch']];

export const renderStreamerPanel = fieldPanel('streamer', [
  ['toggle', 'enabled', 'insp.recoveryEnabled', { onChange: () => syncSimControls() }],
  ['slider', 'stripLength', 'insp.stripLength', 10, 1000, 1, 'cm'],
  ['slider', 'stripWidth', 'insp.stripWidth', 1, 50, 0.5, 'cm'],
  ['toggle', 'autoCd', 'insp.autoCd'],
  ['slider', 'cd', 'insp.dragCoefficient', 0.05, 2, 0.01, '', { when: c => !c.autoCd }],
  ['select', 'deployMode', 'insp.deployAt', DEPLOY],
  ['slider', 'deployAltitude', 'insp.deployAltitude', 10, 3000, 10, 'm', { when: c => c.deployMode === 'altitude' }],
  ['slider', 'deployDelay', 'insp.deployDelay', 0, 10, 0.1, 's'],
  ['slider', 'packedLength', 'insp.packedLength', 0.5, 30, 0.5, 'cm'],
  ['slider', 'packedDiameter', 'insp.packedDiameter', 0.2, 15, 0.1, 'cm'],
], { look: false, color: true });

export { DEPLOY };
