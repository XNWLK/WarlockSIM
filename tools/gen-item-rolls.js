// Makes data/item-rolls.js (round 393): what an item with a random part ("Celestial Cape of Shadow Wrath") gives. A raid log and an
// item link name the roll by its bonus number; Wowhead Forever's tooltip with ?bonus=<number> gives the stats.
//   node tools/gen-item-rolls.js            from research/raw/item-rolls.json (the tooltips as text, "id" and "id:bonus")
//   node tools/gen-item-rolls.js --fetch    fetches first what that file lacks (four requests at a time)
// Green armor and jewelry: the stats depend on the item level and the kind of slot only (checked on 200 items × 6 rolls), so one item
// per level and kind is read. Weapons and blue items (their own stats next to the roll) are read one by one.
'use strict';
const fs = require('fs'), path = require('path'), https = require('https'), ROOT = path.join(__dirname, '..');
const WL = require('./load-wl.js').load(ROOT, ['data/items.js', 'data/item-phases.js', 'data/item-db.js']);
const RAW = path.join(ROOT, 'research/raw/item-rolls.json'), OUT = path.join(ROOT, 'data/item-rolls.js');
const all = (r => r.items || r)(JSON.parse(fs.readFileSync(path.join(ROOT, 'research/raw/forever-items.json'), 'utf8')));
const tips = fs.existsSync(RAW) ? JSON.parse(fs.readFileSync(RAW, 'utf8')) : {}, byId = {}; all.forEach(x => { byId[x.id] = x; });

const GREEN = [12718, 12719, 12720, 12729, 12730, 12731, 12734, 12745, 12746, 12747, 12748, 12749, 12750, 12754, 12757, 12761, 13028, 13029, 13036, 13044,
  13045, 13046, 13047, 13048, 13049, 13050, 13051, 13052, 13053, 13055, 13058, 13062];
const BLUE = GREEN.concat([13067, 13068, 13069, 13070, 13071, 13072, 13073, 13074, 13075, 13076, 13077, 13079, 13083, 13085, 13088, 13089, 13090, 13091, 13092, 13093,
  13094, 13095, 13096, 13097, 13113, 13114, 13115, 13116, 13117, 13118, 13124, 13125, 13126, 13127, 13128, 13129, 13130, 13131, 13133, 13137, 13138, 13139, 13140,
  13149, 13150, 13151, 13154, 13155, 13164, 13165, 13166, 13167, 13168, 13169, 13188, 13189, 13200, 13201, 13202, 13203, 13204]);
const WEAPON = GREEN.slice(0, 16).concat([12735, 13101, 13102, 13104, 13105, 13106, 13107, 13108, 13109, 13133, 13137]);
const KIND = { Head: 1, Chest: 1, Legs: 1, Shoulder: 2, Hands: 2, Waist: 2, Feet: 2, Neck: 3, Back: 3, Wrist: 3, Finger: 3 };
const SLOT = { Head: 'head', Chest: 'chest', Legs: 'legs', Shoulder: 'shoulder', Hands: 'hands', Waist: 'waist', Feet: 'feet', Neck: 'neck', Back: 'back', Wrist: 'wrist', Finger: 'finger' };
const WTYPE = { 'weapons/daggers': 'dagger', 'weapons/one-handed-swords': 'sword', 'weapons/staves': 'staff', 'weapons/wands': 'wand' };
const QUALITY = { 2: 'uncommon', 3: 'rare', 4: 'epic' };
// worn in raids, but nothing on them that the sim counts: known by name, so that nobody has to wonder
const NOTHING = { 277559: 'trinket', 10455: 'trinket', 284231: 'trinket', 2820: 'trinket', 11122: 'trinket', 17759: 'trinket', 10724: 'feet' };

const random = t => /Random enchantment/i.test(t || '');
const slotOf = t => ((t.split(/Item Level \d+/)[1] || '').match(/\b(Head|Neck|Shoulder|Back|Chest|Wrist|Hands|Waist|Legs|Feet|Finger)\b/) || [])[1];
function stats(t) {
  const o = {}, add = (k, re) => { for (const m of t.matchAll(re)) o[k] = (o[k] || 0) + +m[1]; };
  add('sta', /\+(\d+) Stamina/g); add('int', /\+(\d+) Intellect/g); add('spi', /\+(\d+) Spirit/g);
  add('sp', /damage and healing done by magical spells and effects by up to (\d+)/g); add('sp', /and damage done by up to (\d+) for all magical/g);
  add('shadowSp', /damage done by Shadow spells and effects by up to (\d+)/g); add('fireSp', /damage done by Fire spells and effects by up to (\d+)/g);
  return o;
}
function rollStats(id, bonus) {                               // what the roll adds to the item
  const t = tips[id + ':' + bonus]; if (!t) return null;
  const a = stats(t), b = stats(tips[id]), o = {}; Object.keys(a).forEach(k => { if (a[k] - (b[k] || 0)) o[k] = a[k] - (b[k] || 0); });
  return Object.keys(o).length ? o : null;
}

const cand = all.filter(x => !x.rc && x.l >= 45 && x.l <= 66 && ((x.cls === 4 && x.l >= 48 && (x.sub === 1 || x.sl === 16 || x.sub === -2 || x.sub === -3)) || (x.cls === 2 && WTYPE[x.cat])) &&
  (!WL.ITEMS[x.id] || x.q < 4)).map(x => x.id);
function plan() {
  const need = [], g = {}, items = { green: [], own: [], weapon: [] };
  cand.filter(id => random(tips[id])).forEach(id => {
    const x = byId[id];
    if (x.cls === 2) items.weapon.push(id);
    else if (x.q > 2 || Object.keys(stats(tips[id])).length) items.own.push(id);
    else { items.green.push(id); const k = x.l + '/' + KIND[slotOf(tips[id])]; if (!g[k] || (!tips[g[k] + ':13062'] && tips[id + ':13062'])) g[k] = id; }
  });
  Object.keys(g).forEach(k => { const best = items.green.filter(id => byId[id].l + '/' + KIND[slotOf(tips[id])] === k).sort((a, b) => GREEN.filter(r => tips[b + ':' + r]).length - GREEN.filter(r => tips[a + ':' + r]).length)[0]; g[k] = best; GREEN.forEach(b => need.push(best + ':' + b)); });
  items.own.forEach(id => BLUE.forEach(b => need.push(id + ':' + b))); items.weapon.forEach(id => WEAPON.forEach(b => need.push(id + ':' + b)));
  return { need: need.filter(k => tips[k] === undefined), g, items };
}
async function fetchAll(list) {
  const agent = new https.Agent({ keepAlive: true, maxSockets: 4 }), todo = list.slice(); let bad = 0;
  const one = k => new Promise(done => { const [i, b] = k.split(':');
    https.get({ host: 'nether.wowhead.com', path: '/forever/tooltip/item/' + i + (b ? '?bonus=' + b : ''), agent, timeout: 15000 }, r => { let s = ''; r.on('data', d => { s += d; }); r.on('end', () => {
      try { tips[k] = JSON.parse(s).tooltip.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); } catch (e) { bad++; } done(); }); }).on('error', () => { bad++; done(); }); });
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length && bad < 20) await one(todo.shift()); }));
  fs.writeFileSync(RAW, JSON.stringify(tips)); console.log('fetched ' + (list.length - todo.length - bad) + ', failed ' + bad + ', left ' + todo.length);
}

(async () => {
  if (process.argv.includes('--fetch')) { await fetchAll(cand.filter(id => tips[id] === undefined)); await fetchAll(plan().need); }
  const P = plan(); if (P.need.length) console.log('not read yet: ' + P.need.length + ' tooltips (--fetch)');
  const names = {}, levels = {}, items = {};
  const nameOf = (id, b) => { const base = tips[id].split(' Item Level')[0], n = tips[id + ':' + b].split(' Item Level')[0]; if (n.indexOf(base) === 0 && n.length > base.length) names[b] = n.slice(base.length + 1); };
  const rolls = (id, list) => { const o = {}; list.forEach(b => { const s = rollStats(id, b); if (s) { o[b] = s; nameOf(id, b); } }); return o; };
  Object.keys(P.g).sort().forEach(k => { levels[k] = rolls(P.g[k], GREEN); });
  const rec = id => { const x = byId[id], o = { name: tips[id].split(' Item Level')[0], ilvl: x.l, req: x.r || 0, quality: QUALITY[x.q] || 'common', slot: x.cls === 2 ? (x.cat === 'weapons/wands' ? 'ranged' : x.cat === 'weapons/staves' ? 'twoHand' : / Main Hand /.test(tips[id]) ? 'mainHand' : 'oneHand') : SLOT[slotOf(tips[id])] };
    if (x.cls === 2) o.weapon = WTYPE[x.cat]; const own = stats(tips[id]); if (Object.keys(own).length) o.stats = own; return o; };
  P.items.green.forEach(id => { items[id] = rec(id); });
  P.items.own.concat(P.items.weapon).forEach(id => { items[id] = Object.assign(rec(id), { rolls: rolls(id, byId[id].cls === 2 ? WEAPON : BLUE) }); });
  const nothing = {}; Object.keys(NOTHING).forEach(id => { const x = byId[id]; nothing[id] = { name: x.n, slot: NOTHING[id], ilvl: x.l, quality: QUALITY[x.q] || 'common', stats: x.s && x.s.sta ? { sta: x.s.sta } : {} }; });
  const line = (o, ind) => Object.keys(o).map(k => ind + JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n');
  fs.writeFileSync(OUT, '// Made by tools/gen-item-rolls.js; do not edit. Items with a random part, and what each roll gives (round 393).\n' +
    '// names: bonus number → "of …" · levels: "<item level>/<kind of slot>" → bonus number → stats, for the items without rolls of their own\n' +
    '// (kind 1 = head, chest, legs; 2 = shoulder, hands, waist, feet; 3 = neck, back, wrist, finger) · nothing: worn, but the sim counts nothing on them.\n' +
    'window.WL = window.WL || {};\nWL.ITEM_ROLLS = {\n  names: ' + JSON.stringify(names) + ',\n  levels: {\n' + line(levels, '    ') + '\n  },\n  items: {\n' + line(items, '    ') + '\n  },\n  nothing: {\n' + line(nothing, '    ') + '\n  }\n};\n');
  console.log(P.items.green.length + ' green, ' + P.items.own.length + ' blue or with own stats, ' + P.items.weapon.length + ' weapons; ' + Object.keys(levels).length + ' levels, ' + Object.keys(names).length + ' rolls; ' + Math.round(fs.statSync(OUT).size / 1024) + ' KB');
})();
