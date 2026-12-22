/**
 * Exportação e importação de projetos OpenRocket (.ork).
 */
import { refreshAll } from '../app/controller.js';
import { state } from '../core/state.js';
import { downloadBlob } from './download.js';
import { closeModal, showToast } from '../ui/modals.js';

export async function exportORK() {
  const r = state.config;
  const finXml = r.fins.mode === 'freeform'
    ? `<freeformfinset><name>Main Fins</name><fincount>${r.fins.count}</fincount><thickness>${(r.fins.thickness/1000).toFixed(4)}</thickness><rotation>${r.fins.rotationDeg}</rotation><finpoints>${r.fins.points.map(p => `<point x="${(p[0]/100).toFixed(4)}" y="${(p[1]/100).toFixed(4)}"/>`).join('')}</finpoints></freeformfinset>`
    : `<trapezoidfinset><name>Main Fins</name><fincount>${r.fins.count}</fincount><rootchord>${(r.fins.rootChord/100).toFixed(4)}</rootchord><tipchord>${(r.fins.tipChord/100).toFixed(4)}</tipchord><height>${(r.fins.span/100).toFixed(4)}</height><sweeplength>${(r.fins.sweep/100).toFixed(4)}</sweeplength><thickness>${(r.fins.thickness/1000).toFixed(4)}</thickness><rotation>${r.fins.rotationDeg}</rotation></trapezoidfinset>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<openrocket version="1.9" creator="RocketForge 3D">
  <rocket>
    <name>${r.name || 'RocketForge'}</name>
    <subcomponents><stage><name>Sustainer</name><subcomponents>
      <nosecone><name>Nose Cone</name><shape>${r.nose.profile}</shape><length>${(r.nose.length/100).toFixed(4)}</length><aftradius>${(r.body.diameter/200).toFixed(4)}</aftradius></nosecone>
      <bodytube><name>Body Tube</name><length>${(r.body.length/100).toFixed(4)}</length><radius>${(r.body.diameter/200).toFixed(4)}</radius>
        <subcomponents>${finXml}<masscomponent><name>Nose Ballast</name><mass>${(r.nose.ballast/1000).toFixed(4)}</mass></masscomponent></subcomponents>
      </bodytube>
    </subcomponents></stage></subcomponents>
  </rocket>
</openrocket>`;
  const zip = new JSZip();
  zip.file('rocket.ork', xml);
  downloadBlob(await zip.generateAsync({ type: 'blob' }), 'rocketforge_openrocket.ork');
  showToast('Arquivo .ork exportado (compatível com OpenRocket).');
}

export async function importORK(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  let xml = f.name.endsWith('.xml') ? await f.text() : await (await JSZip.loadAsync(f)).file(/\.ork$/i)[0].async('string');
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const num = (sel, def) => { const n = doc.querySelector(sel); return n ? parseFloat(n.textContent) || def : def; };
  state.config.nose.length = +(num('nosecone > length', state.config.nose.length / 100) * 100).toFixed(1);
  state.config.body.length = +(num('bodytube > length', state.config.body.length / 100) * 100).toFixed(1);
  state.config.body.diameter = +(num('bodytube > radius', state.config.body.diameter / 200) * 200).toFixed(1);
  state.config.nose.diameter = state.config.body.diameter;
  refreshAll();
  closeModal('modal-export');
  showToast('Projeto OpenRocket (.ork) importado com sucesso!');
}
