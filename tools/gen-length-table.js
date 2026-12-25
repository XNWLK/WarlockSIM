// Round 166 (user: "create a sheet with a table breaking down the builds by race and time frame. (60s/120s/180s/240s/300s"):
// every built-in build × race (and "No race") × fight length, default settings otherwise, written to
// data/length-table.js for the "By fight length" sheet on the page. The page shows it as it is for the default settings
// and can redo it with your own settings. Like the default results, the file records the SHA-256 of every engine / data
// file it was made from; tests/test-round166.js fails when one changed since — then run this again:
//   node tools/gen-length-table.js            (from the project root; uses every CPU core)
//   node tools/gen-length-table.js --builds a,b   round 398: only these builds are fought again, for a change of their default gear
//     (data/pre-bis-gear.js) and nothing else: any other changed file stops it, and so does a sample of the kept builds that moved
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const { load, SOURCE_FILES } = require('./load-wl.js');
const root = path.resolve(__dirname, '..');
const DURATIONS = [60, 120, 180, 240, 300];
// Round 182 (user: a targets drop-down, 1 / 2 / 3): 2 and 3 targets with multi-DoT on — your DoTs on every target, as the
// "2 / 3 targets with DoTs" encounter presets (Bane of Havoc as usual for the builds that have it). Saved as out.targets[n].
const TARGETS = [1, 2, 3];

if (!isMainThread) {
  const WL = load(workerData.root);
  parentPort.on('message', j => {
    const cfg = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG))); cfg.fight.duration = j.d;   // rounds 211–212: the page's default settings
    if (j.t > 1) { cfg.fight.targets = j.t; cfg.fight.multiDot = true; }
    const b = WL.BUILDS.find(x => x.key === j.key);
    parentPort.postMessage({ i: j.i, dps: WL.simulate(b, j.race, cfg).dps });
  });
  return;
}

const WL = load(root), cfg = WL.DEFAULT_CONFIG;
const builtins = WL.BUILDS.filter(b => !b.custom);
const hash = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
function runJobs(jobs) {
  const n = Math.max(1, Math.min(jobs.length, os.cpus().length)), out = new Array(jobs.length);
  return new Promise(resolve => {
    let next = 0, left = jobs.length; const pool = [];
    for (let k = 0; k < n; k++) {
      const w = new Worker(__filename, { workerData: { root } });
      w.on('message', m => { out[m.i] = m.dps; if (--left === 0) { pool.forEach(x => x.terminate()); resolve(out); } else if (next < jobs.length) w.postMessage(jobs[next++]); });
      pool.push(w);
    }
    pool.forEach(w => { if (next < jobs.length) w.postMessage(jobs[next++]); });
  });
}
(async () => {
  const t0 = Date.now(), jobs = [];
  const at = process.argv.indexOf('--builds'), only = at > 0 ? process.argv[at + 1].split(',') : null;
  let old = null; if (only) {
    const w = { WL: {} }; new Function('window', 'WL', fs.readFileSync(path.join(root, 'data/length-table.js'), 'utf8').replace(/window\.WL = window\.WL \|\| \{\};/, ''))(w, w.WL); old = w.WL.LENGTH_TABLE;
    const ch = SOURCE_FILES.filter(f => f !== 'data/pre-bis-gear.js' && old.src[f] !== hash(f)), un = only.filter(k => !builtins.some(b => b.key === k));
    if (ch.length || un.length) { console.error('--builds: not possible, ' + (un.length ? 'no such build: ' + un.join(', ') : 'also changed: ' + ch.join(', ') + ' (run without --builds)')); process.exit(1); }
  }
  const oldRow = (t, k, race) => (t === 1 ? old.rows : old.targets[t]).find(r => r.build === k && r.race === race);
  // the kept builds: every race once, over the lengths and target counts
  if (only) builtins.filter(b => only.indexOf(b.key) < 0).forEach(b => WL.SIM_RACE_KEYS.forEach((race, n) => jobs.push({ key: b.key, race, d: DURATIONS[n % DURATIONS.length], t: TARGETS[n % TARGETS.length], i: jobs.length, probe: true })));
  TARGETS.forEach(t => builtins.filter(b => !only || only.indexOf(b.key) >= 0).forEach(b => WL.SIM_RACE_KEYS.forEach(race => DURATIONS.forEach(d => jobs.push({ key: b.key, race, d, t, i: jobs.length })))));
  const dps = await runJobs(jobs);
  const moved = jobs.filter(j => j.probe && Math.round(10 * dps[j.i]) / 10 !== oldRow(j.t, j.key, j.race).dps[DURATIONS.indexOf(j.d)]);
  if (moved.length) { console.error('--builds: other builds moved too (' + moved.map(j => j.key + ' ' + j.race).slice(0, 5).join(', ') + '): run without --builds; nothing written'); process.exit(1); }
  const rowsFor = t => { const rows = []; builtins.forEach(b => WL.SIM_RACE_KEYS.forEach(race => {
    if (only && only.indexOf(b.key) < 0) { rows.push(oldRow(t, b.key, race)); return; }
    rows.push({ build: b.key, race, dps: DURATIONS.map(d => Math.round(10 * dps[jobs.find(j => !j.probe && j.key === b.key && j.race === race && j.d === d && j.t === t).i]) / 10) });
  })); return rows; };
  const rows = rowsFor(1), targets = {}; TARGETS.filter(t => t > 1).forEach(t => { targets[t] = rowsFor(t); });
  const src = {}; SOURCE_FILES.forEach(f => { src[f] = hash(f); });
  const out = { generated: new Date().toISOString().slice(0, 10), src, durations: DURATIONS, iterations: cfg.fight.iterations, varPct: cfg.fight.durationVarPct, varText: WL.durVarText(cfg.fight), seed: cfg.fight.seed, rows, targets };
  const file = path.join(root, 'data/length-table.js');
  fs.writeFileSync(file, '// Generated by tools/gen-length-table.js — do not edit by hand (round 166). DPS of every built-in build and race by\n' +
    '// fight length, default settings otherwise (' + cfg.fight.iterations + ' fights each, ' + (WL.durVarText(cfg.fight) || 'fixed length') + '). rows: 1 target; targets[2] / targets[3]:\n' +
    '// 2 / 3 targets with multi-DoT on (round 182).\nwindow.WL = window.WL || {};\nWL.LENGTH_TABLE = ' + JSON.stringify(out) + ';\n');
  console.log('data/length-table.js: ' + rows.length + ' rows × ' + DURATIONS.length + ' lengths × ' + TARGETS.length + ' target counts (' + jobs.length + ' runs) in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
})();
