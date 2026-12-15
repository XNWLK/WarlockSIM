// Round 360 (2026-12-15): the item scan of 2026-12-15 came back with Wowhead's source (zone / boss) gone for some items it
// had before (Blackwing Lair and Ahn'Qiraj loot, Lord Kazzak's, Emeriss' …): with no source the content phase falls back to
// phase 1 and later-phase loot would count as available now. So an item whose new source names no zone and no NPC keeps the
// sources of the previous scan when that one named any. Used by tools/items-sync.js before it writes the new scan;
// by hand: node tools/items-keep-sources.js <previous forever-items.json> <new forever-items.json> (rewrites the new one).
'use strict';
const named = sm => (sm || []).some(m => m && (m.z || m.n || m.c));
function keepSources(prev, next) {
  const P = {}, kept = [];
  ((prev && prev.items) || []).forEach(x => { P[x.id] = x; });
  (next.items || []).forEach(x => {
    const p = P[x.id];
    if (p && named(p.sm) && !named(x.sm)) { x.src = p.src; x.sm = p.sm; kept.push(x.id + ' ' + x.n); }
  });
  return kept;
}
module.exports = keepSources;
if (require.main === module) {
  const fs = require('fs'), [a, b] = process.argv.slice(2);
  const next = JSON.parse(fs.readFileSync(b, 'utf8')), kept = keepSources(JSON.parse(fs.readFileSync(a, 'utf8')), next);
  fs.writeFileSync(b, JSON.stringify(next));
  console.log('kept the previous sources of ' + kept.length + ' items' + (kept.length ? ': ' + kept.join(', ') : ''));
}
