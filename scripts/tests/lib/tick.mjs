// (batch 35, R-028) The house's one-act script, run from its real text (docs/home-assistant/fh_tick.yaml) by the repo's stand-in
// (scripts/tests/digest_render.py), for the preview's &tickscript=1: a suite lends it to a page with
//   await page.exposeFunction('__tickEngine', tickEngine(ROOT));
// The page hands it the world (its own lists and helpers) and the call; it answers what the script answered and what it wrote.
import { spawnSync } from 'node:child_process'; import path from 'node:path';
export const TICK_YAML = (ROOT) => path.join(ROOT, 'docs/home-assistant/fh_tick.yaml');
export const runTick = (ROOT, job) => {
  const r = spawnSync('python3', [path.join(ROOT, 'scripts/tests/digest_render.py')], { input: JSON.stringify({ script: TICK_YAML(ROOT), ...job }), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`the stand-in stopped: ${(r.stderr || '').trim().split('\n').pop()}`);
  return JSON.parse(r.stdout);
};
export const tickEngine = (ROOT) => (job) => runTick(ROOT, job);
// (batch 36) the spend script the same way, for the preview's &spendscript=1: page.exposeFunction('__spendEngine', spendEngine(ROOT))
export const SPEND_YAML = (ROOT) => path.join(ROOT, 'docs/home-assistant/fh_spend.yaml');
export const spendEngine = (ROOT) => (job) => runTick(ROOT, { ...job, script: SPEND_YAML(ROOT) });
