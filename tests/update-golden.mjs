// Rewrites tests/fixtures/physics-golden.json with the current physics results.
// Only run this after a deliberate physics change, and explain the change in the pull request.
// Run with: node tests/update-golden.mjs
import { writeFileSync } from 'node:fs';
import { SCENARIOS } from './scenarios.mjs';
import { runScenario } from './run-scenario.mjs';

const out = {};
for (const s of SCENARIOS) out[s.name] = runScenario(s);
writeFileSync(new URL('./fixtures/physics-golden.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote ${SCENARIOS.length} scenarios.`);
