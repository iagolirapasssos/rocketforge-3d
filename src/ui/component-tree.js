/**
 * Árvore de peças do foguete (painel esquerdo).
 */
import { state } from '../core/state.js';
import { MOTORS } from '../data/motors.js';
import { renderInspector } from './inspector/index.js';

const COMP_LIST = [
  { id: 'nose',      icon: 'change_history',        color: 'text-sky-400',     label: 'Nariz & Lastro' },
  { id: 'body',      icon: 'view_column',           color: 'text-emerald-400', label: 'Fuselagem / Garrafa' },
  { id: 'boattail',  icon: 'filter_alt',            color: 'text-cyan-400',    label: 'Boat-Tail / Gargalo' },
  { id: 'upperfins', icon: 'air',                   color: 'text-violet-400',  label: 'Aletas Superiores' },
  { id: 'fins',      icon: 'polyline',              color: 'text-amber-400',   label: 'Aletas Principais' },
  { id: 'motor',     icon: 'local_fire_department', color: 'text-orange-400',  label: 'Propulsão / Motor' },
  { id: 'chute',     icon: 'paragliding',           color: 'text-pink-400',    label: 'Recuperação & Guia' },
  { id: 'payload',   icon: 'memory',                color: 'text-teal-400',    label: 'Carga Útil Extra' },
  { id: 'env',       icon: 'airwave',               color: 'text-indigo-400',  label: 'Ambiente & Base' }
];

export function renderComponentTree() {
  const container = document.getElementById('component-tree');
  container.innerHTML = COMP_LIST.map(c => {
    const active = c.id === state.selectedComp ? 'comp-item-active' : 'text-slate-300 hover:bg-space-800/70 border-l-3 border-transparent';
    let sub = '';
    if (c.id === 'nose') sub = `${state.config.nose.length} cm · Lastro ${state.config.nose.ballast}g`;
    if (c.id === 'body') sub = state.config.body.isRefPET ? `Coca-Cola 2L (${state.config.pet.volumeL}L)` : `${state.config.body.length} × Ø${state.config.body.diameter} cm`;
    if (c.id === 'boattail') sub = state.config.boattail.enabled ? `${state.config.boattail.length} cm → Ø${state.config.boattail.rearDia}` : 'Desativado';
    if (c.id === 'upperfins') sub = state.config.upperfins.enabled ? `${state.config.upperfins.count}x · Rot ${state.config.upperfins.rotationDeg}°` : 'Desativado';
    if (c.id === 'fins') sub = `${state.config.fins.count}x · ${state.config.fins.mode === 'freeform' ? 'Livre' : 'Trap.'} · ${state.config.fins.rotationDeg}°`;
    if (c.id === 'motor') sub = state.config.propulsionMode === 'solid' ? MOTORS[state.config.motor.id].name : `${state.config.propulsionMode === 'vinegar' ? 'Vinagre+Bic.' : 'Água+Ar'} · ${state.config.pet.pressurePSI} PSI`;
    if (c.id === 'chute') sub = state.config.chute.enabled ? `Ø${state.config.chute.diameter} cm` : 'Balístico (Sem Paraq.)';
    if (c.id === 'payload') sub = `${state.config.payload.mass} g @ ${state.config.payload.posFromTip} cm`;
    if (c.id === 'env') sub = `${state.config.env.elevationAngle}° · Vento ${state.config.env.windSpeed} m/s`;
    return `
          <button data-comp="${c.id}" class="comp-btn w-full text-left px-2.5 py-2 rounded-lg transition flex items-center gap-2.5 ${active}">
            <span class="ms ${c.color}">${c.icon}</span>
            <div class="min-w-0">
              <div class="text-xs font-semibold truncate">${c.label}</div>
              <div class="text-[10px] font-mono text-slate-400 truncate">${sub}</div>
            </div>
          </button>`;
  }).join('');

  container.querySelectorAll('.comp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedComp = btn.dataset.comp;
      renderComponentTree();
      renderInspector();
    });
  });
}
