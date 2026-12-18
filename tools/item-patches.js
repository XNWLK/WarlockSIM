// Item changes the game made that Wowhead's item data and tooltips do not show yet (2026-12-14 raid item buff: over 350 items
// of Onyxia's Lair, Barrow Deeps and Hyjal Summit; Wowhead Forever's news post lists every change, while its item pages and
// tooltips still showed the old numbers). Each tools/item-patch-<date>.json holds such a list as the post gives it:
// item id → { n: name, c: { "<stat name of the post>": [before, after] } }.
//
// tools/gen-items.js: applyItem(x) merges a patch onto the scanned raw record (research/raw/forever-items.json), stat by stat:
// only the stats the patch names change, "X ➞ 0" removes the stat, "Item Level" sets the item level. Safe to run on newer
// scans: a scanned value that already is the patch's "after" is left alone (Wowhead caught up); one that is neither the
// "before" nor the "after" is set to the "after" with a warning (check that item by hand).
// tools/gen-tooltips.js: applyTip(id, rawHtml, html) rewrites the lines of the item's tooltip the patch changes (the tooltip as
// tools/gen-tooltips.js clean() leaves it), unless the tooltip already shows the patched item (its item level, or its
// stat lines, are the "after" values).
const fs = require('fs'), path = require('path');

const FILES = fs.readdirSync(__dirname).filter(f => /^item-patch-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
const PATCHES = FILES.map(f => Object.assign({ file: f }, JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'))));
// one patch per item id (a later file's entry wins)
const BY_ID = {}; PATCHES.forEach(p => Object.keys(p.items).forEach(id => { BY_ID[id] = { date: p.date, n: p.items[id].n, c: p.items[id].c }; }));

// The post's stat names → the keys of Wowhead's item list (tools/items-collect.js K). Spellpower = splpwr ("damage and healing
// done by magical spells", Ancient Cornerstone Grimoire 20 ➞ 21), Damagespell / Healingspell = spldmg / splheal (the items
// Wowhead lists with both, e.g. Soulrip Staff 94 / 94). Stats the list has no key for (armor, resistances, defense, dodge,
// parry, expertise, block, ranged attack power, health regeneration, weapon damage and speed, "against Beasts" lines) only
// change the tooltip.
const RAW_KEY = { Spellpower: 'splpwr', Damagespell: 'spldmg', Healingspell: 'splheal', Shadowspell: 'shasplpwr', Firespell: 'firsplpwr',
  Frostspell: 'frosplpwr', Arcanespell: 'arcsplpwr', Holyspell: 'holsplpwr', Naturespell: 'natsplpwr', Hitrating: 'hitrtng',
  Criticalstrikerating: 'critstrkrtng', Hasterating: 'hastertng', Spellpenetration: 'splpen', Intellect: 'int', Spirit: 'spi',
  Stamina: 'sta', Manaregeneration: 'manargn', Agility: 'agi', Strength: 'str', Attackpower: 'atkpwr' };

// ---------- the item list ----------
function applyItem(x, warn) {
  const p = BY_ID[x.id]; if (!p) return false;
  // Round 368: an item level above the patch's "after" = the game changed the item again later (Demonheart Skullcap 65 ➞ 68 on
  // 2026-12-14, 70 in the 2026-12-18 scan): the scan is newer than the patch, so the patch is left out for that item.
  if (p.c['Item Level'] && (x.l || 0) > p.c['Item Level'][1]) return false;
  let changed = false;
  const set = (label, cur, o, n, put) => {
    if (cur === n) return;                                             // already the patched value
    if (cur !== o) warn(x.id + ' ' + x.n + ': ' + label + ' is ' + cur + ' in the scan, the ' + p.date + ' patch says ' + o + ' ➞ ' + n + ' (set to ' + n + ')');
    put(); changed = true;
  };
  Object.keys(p.c).forEach(k => {
    const [o, n] = p.c[k];
    if (k === 'Item Level') { set(k, x.l || 0, o, n, () => { x.l = n; }); return; }
    const key = RAW_KEY[k]; if (!key) return;
    x.s = x.s || {};
    set(k, x.s[key] || 0, o, n, () => { if (n) x.s[key] = n; else delete x.s[key]; });
  });
  return changed;
}

// ---------- the tooltips ----------
const pct = (r, per) => (r / per).toFixed(1);                          // the tooltips' "by 1.0%" (10 hit / 14 crit / 10 haste rating = 1%)
const PRIMARY = ['Strength', 'Agility', 'Stamina', 'Intellect', 'Spirit'];
const RES = { Arcaneresistance: 'Arcane', Fireresistance: 'Fire', Frostresistance: 'Frost', Natureresistance: 'Nature', Shadowresistance: 'Shadow' };
const SCHOOL = { Shadowspell: 'Shadow', Firespell: 'Fire', Frostspell: 'Frost', Arcanespell: 'Arcane', Holyspell: 'Holy', Naturespell: 'Nature' };
// Equip lines with one number: [regex with the number as group 1, the line for a value]
const EQUIP = {
  Criticalstrikerating: [/Improves your chance to get a critical strike by ([\d.]+)%\./, v => 'Improves your chance to get a critical strike by ' + pct(v, 14) + '%.', v => pct(v, 14)],
  Hitrating: [/Improves your chance to hit by ([\d.]+)%\./, v => 'Improves your chance to hit by ' + pct(v, 10) + '%.', v => pct(v, 10)],
  Hasterating: [/Increases your attack speed and casting speed by ([\d.]+)%\./, v => 'Increases your attack speed and casting speed by ' + pct(v, 10) + '%.', v => pct(v, 10)],
  Spellpenetration: [/(?:Your spells pierce (\d+) Magical Resistance|Decreases the magical resistances of your spell targets by (\d+))\./, v => 'Your spells pierce ' + v + ' Magical Resistance.'],
  Attackpower: [/\+(\d+) Attack Power\./, v => '+' + v + ' Attack Power.'],
  Defenserating: [/Increased Defense \+(\d+)\./, v => 'Increased Defense +' + v + '.'],
};
Object.keys(SCHOOL).forEach(k => { EQUIP[k] = [new RegExp('Increases damage done by ' + SCHOOL[k] + ' spells and effects by up to (?:<span>)?(\\d+)(?:</span>)?\\.'),
  v => 'Increases damage done by ' + SCHOOL[k] + ' spells and effects by up to ' + v + '.']; });
// the spell power line: "damage and healing … N", "healing … H and damage … D", healing only, damage only
const SP_LINE = /<span class="q2">Equip: (?:Increases damage and healing done by magical spells and effects by up to (?:<span>)?(\d+)(?:<\/span>)?\.|Increases healing done by up to (?:<span>)?(\d+)(?:<\/span>)? and damage done by up to (?:<span>)?(\d+)(?:<\/span>)? for all magical spells and effects\.|Increases healing done by magical spells and effects by up to (?:<span>)?(\d+)(?:<\/span>)?\.|Increases damage done by magical spells and effects by up to (?:<span>)?(\d+)(?:<\/span>)?\.)<\/span>/;
const spLine = (d, h) => !d && !h ? '' : d === h ? 'Increases damage and healing done by magical spells and effects by up to ' + d + '.'
  : !d ? 'Increases healing done by magical spells and effects by up to ' + h + '.' : !h ? 'Increases damage done by magical spells and effects by up to ' + d + '.'
  : 'Increases healing done by up to ' + h + ' and damage done by up to ' + d + ' for all magical spells and effects.';
const equipSpan = t => '<span class="q2">Equip: ' + t + '</span>';
// removes a line (a span or plain text) with the <br> before it, else the one after it
function dropLine(h, line) {
  if (h.indexOf('<br>' + line) >= 0) return h.replace('<br>' + line, '');
  if (h.indexOf(line + '<br>') >= 0) return h.replace(line + '<br>', '');
  return h.replace(line, '');
}

function applyTip(id, rawHtml, h, warn) {
  const p = BY_ID[id]; if (!p) return h;
  const c = p.c, name = p.n, w = s => warn(id + ' ' + name + ' (tooltip): ' + s);
  // Is this tooltip from before the patch? Its item level says so (Wowhead's raw tooltip has it), else its one-number lines.
  const il = (String(rawHtml).match(/Item Level (?:<!--ilvl-->)?(\d+)/) || [])[1];
  if (c['Item Level'] && il != null && +il > c['Item Level'][1]) return h;   // round 368: changed again after the patch (as applyItem)
  if (c['Item Level'] && il != null) {
    if (+il === c['Item Level'][1] && c['Item Level'][0] !== c['Item Level'][1]) return h;   // Wowhead's tooltip is the patched one
    if (+il !== c['Item Level'][0]) w('item level ' + il + ', the patch says ' + c['Item Level'][0] + ' ➞ ' + c['Item Level'][1] + ' (patched all the same)');
  } else {
    let pre = 0, post = 0;
    PRIMARY.forEach(k => { if (!c[k] || c[k][0] === c[k][1]) return; const m = h.match(new RegExp('<span>([+-]\\d+) ' + k + '</span>')); const v = m ? +m[1] : 0; if (v === c[k][0]) pre++; else if (v === c[k][1]) post++; });
    if (post && !pre) return h;
  }
  const todo = [];                                                       // new Equip lines, added before the first one there is
  // primary stats "+N Intellect"
  PRIMARY.forEach((k, i) => {
    if (!c[k]) return; const [o, n] = c[k];
    const re = new RegExp('<span>([+-]\\d+) ' + k + '</span>'), m = h.match(re);
    if (m) {
      if (+m[1] !== o) w(k + ' shows ' + m[1] + ', the patch says ' + o + ' ➞ ' + n);
      h = n ? h.replace(re, '<span>' + (n > 0 ? '+' : '') + n + ' ' + k + '</span>') : dropLine(h, m[0]);
      return;
    }
    if (o) w(k + ' ' + o + ' not found');
    if (!n) return;
    const line = '<span>+' + n + ' ' + k + '</span>';
    // after the primary stat before it in the game's order, else before the one after it, else after the armor / weapon lines
    for (let j = i - 1; j >= 0; j--) { const mm = h.match(new RegExp('<span>[+-]\\d+ ' + PRIMARY[j] + '</span>')); if (mm) { h = h.replace(mm[0], mm[0] + '<br>' + line); return; } }
    for (let j = i + 1; j < PRIMARY.length; j++) { const mm = h.match(new RegExp('<span>[+-]\\d+ ' + PRIMARY[j] + '</span>')); if (mm) { h = h.replace(mm[0], line + '<br>' + mm[0]); return; } }
    const am = h.match(/<span>\d+ Armor<\/span>|\([\d.]+ damage per second\)/); if (am) { h = h.replace(am[0], am[0] + '<br>' + line); return; }
    w(k + ': no place for "+' + n + ' ' + k + '"');
  });
  // armor, resistances, weapon damage (a wand's with its school), speed, damage per second
  if (c.Armor) { const m = h.match(/<span>(\d+) Armor<\/span>/); if (m) { if (+m[1] !== c.Armor[0]) w('Armor shows ' + m[1] + ', the patch says ' + c.Armor.join(' ➞ ')); h = h.replace(m[0], '<span>' + c.Armor[1] + ' Armor</span>'); } else w('no Armor line'); }
  Object.keys(RES).forEach(k => {
    if (!c[k]) return; const [o, n] = c[k], re = new RegExp('\\+(\\d+) ' + RES[k] + ' Resistance'), m = h.match(re);
    if (m) { if (+m[1] !== o) w(k + ' shows ' + m[1]); h = n ? h.replace(re, '+' + n + ' ' + RES[k] + ' Resistance') : dropLine(h, m[0]); }
    else if (n) { const t = h.match(/(<span>[+-]\d+ (?:Strength|Agility|Stamina|Intellect|Spirit)<\/span>)(?![\s\S]*<span>[+-]\d+ (?:Strength|Agility|Stamina|Intellect|Spirit)<\/span>)/); if (t) h = h.replace(t[1], t[1] + '<br>+' + n + ' ' + RES[k] + ' Resistance'); else w(k + ': no place'); }
  });
  if (c.Damages) { const [o, n] = c.Damages, m = h.match(/(\d+ - \d+)( (?:Arcane |Fire |Frost |Holy |Nature |Shadow )?Damage)/); if (m) { if (m[1] !== String(o)) w('Damage shows ' + m[1]); h = h.replace(m[0], n + m[2]); } else w('no Damage line'); }
  if (c['Weapon Speed']) { const m = h.match(/Speed ([\d.]+)/); if (m) h = h.replace(m[0], 'Speed ' + (+c['Weapon Speed'][1]).toFixed(2)); else w('no Speed line'); }
  if (c.DPS) { const m = h.match(/\(([\d.]+) damage per second\)/); if (m) h = h.replace(m[0], '(' + (+c.DPS[1]).toFixed(2) + ' damage per second)'); else w('no damage per second line'); }
  // mana per 5 sec: "Restores +N mana per 5 sec." (a stat line) or an Equip line
  if (c.Manaregeneration) {
    const [o, n] = c.Manaregeneration, re = /(<span class="q2">(?:Equip: )?Restores \+?)(\d+)( mana per 5 sec\.<\/span>)/, m = h.match(re);
    if (m) { if (+m[2] !== o) w('mana per 5 sec shows ' + m[2]); h = n ? h.replace(re, '$1' + n + '$3') : dropLine(h, m[0]); }
    else if (n) todo.push('Restores ' + n + ' mana per 5 sec.');
  }
  // one-number Equip lines (ratings, a school's spell power, pierce, attack power, defense)
  Object.keys(EQUIP).forEach(k => {
    if (!c[k]) return; const [o, n] = c[k], [re, line, show] = EQUIP[k], sp = h.match(new RegExp('<span class="q2">Equip: ' + re.source + '</span>'));
    if (sp) {
      const cur = sp[1] != null ? sp[1] : sp[2], want = show ? show(o) : String(o);
      if (cur !== want) w(k + ' shows ' + cur + ', the patch says ' + o + ' ➞ ' + n);
      h = n ? h.replace(sp[0], equipSpan(line(n))) : dropLine(h, sp[0]);
    } else { if (o) w(k + ' ' + o + ' not found'); if (n) todo.push(line(n)); }
  });
  // spell power: damage D and healing H as the tooltip shows them, moved by the patch's changes
  // (Spellpower moves both, Damagespell the damage, Healingspell the healing)
  const dv = k => c[k] ? c[k][1] - c[k][0] : 0;
  const dD = dv('Spellpower') + dv('Damagespell'), dH = dv('Spellpower') + dv('Healingspell');
  if (c.Spellpower || c.Damagespell || c.Healingspell) {
    const m = h.match(SP_LINE);
    let d = 0, hh = 0;
    if (m) { if (m[1]) d = hh = +m[1]; else if (m[2]) { hh = +m[2]; d = +m[3]; } else if (m[4]) hh = +m[4]; else d = +m[5]; }
    else if ((c.Spellpower && c.Spellpower[0]) || (c.Damagespell && c.Damagespell[0]) || (c.Healingspell && c.Healingspell[0])) w('no spell power line');
    // a line with one number: it must be the patch's "before"
    if (m && m[1] && c.Spellpower && !c.Damagespell && +m[1] !== c.Spellpower[0]) w('spell power shows ' + m[1] + ', the patch says ' + c.Spellpower.join(' ➞ '));
    if (m && m[1] && c.Damagespell && +m[1] !== c.Damagespell[0] + (c.Spellpower ? c.Spellpower[0] : 0)) w('spell damage shows ' + m[1] + ', the patch says ' + c.Damagespell.join(' ➞ '));
    const t = spLine(d + dD, hh + dH);
    if (m) h = t ? h.replace(m[0], equipSpan(t)) : dropLine(h, m[0]);
    else if (t) todo.unshift(t);
  }
  if (todo.length) {
    const block = todo.map(equipSpan).join('<br>'), first = h.indexOf('<span class="q2">Equip: ');
    if (first >= 0) h = h.slice(0, first) + block + '<br>' + h.slice(first);
    else { const rq = h.match(/Requires Level \d+/); if (rq) h = h.replace(rq[0], rq[0] + '<br>' + block); else w('no place for: ' + todo.join(' / ')); }
  }
  return h;
}

module.exports = { PATCHES, BY_ID, RAW_KEY, applyItem, applyTip };
