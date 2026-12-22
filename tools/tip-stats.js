// Round 383: the stats an item's tooltip shows, to compare with its stats in the item list (data/item-db.js). Used by
// tools/gen-items.js (prints what differs) and tests/test-round383b.js (the test page reads this file as text, so it needs nothing
// but plain JavaScript).
//
// Only what always counts: a line's first sentence ("… by up to 15. This effect is doubled in Marsh and Swamp areas." = 15); a line
// that counts only somewhere ("Restores 4 Mana per 5 sec in Forest and Grassland areas.") gives nothing — such a part is an
// effect (data/trinkets.js WL.ITEM_FX / WL.TRINKET_FX), not a stat.
var KEYS = ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'spellPen', 'int', 'spi', 'sta', 'mp5'];
// Items whose stats are not their tooltip's stat lines, on purpose: [stat, how much more the list has, why].
var KNOWN = {
  6182: ['spi', 4, 'Dim Torch: its aura gives you the 4 Spirit too'],
  22630: ['sp', 33, 'Atiesh: its aura gives you the 33 spell power too'],
  273003: ['sp', 18, 'Searing Dagger: 18 implicit spell power, shown only in the game (tools/gen-items.js STATS_FIX)'],
};
var LINES = [
  [/^([+-]\d+) Stamina$/, 'sta'], [/^([+-]\d+) Intellect$/, 'int'], [/^([+-]\d+) Spirit$/, 'spi'],
  [/^([+-]\d+) Shadow Spell Damage$/, 'shadowSp'], [/^([+-]\d+) Fire Spell Damage$/, 'fireSp'],
  [/^Increases damage and healing done by magical spells and effects by up to (\d+)\.(?: |$)/, 'sp'],
  [/^Increases healing done by up to \d+ and damage done by up to (\d+) for all magical spells and effects\.(?: |$)/, 'sp'],
  [/^Increases damage done by magical spells and effects by up to (\d+)\.(?: |$)/, 'sp'],
  [/^Increases spell damage and healing by up to (\d+)\.(?: |$)/, 'sp'],
  [/^Increases damage done by Shadow spells and effects by up to (\d+)\.(?: |$)/, 'shadowSp'],
  [/^Increases damage done by Fire spells and effects by up to (\d+)\.(?: |$)/, 'fireSp'],
  [/^Improves your chance to get a critical strike(?: with spells)? by ([\d.]+)%\.(?: |$)/i, 'critPct'],
  [/^Improves your chance to hit(?: with spells)? by ([\d.]+)%\.(?: |$)/i, 'hitPct'],
  [/^Increases your attack speed and casting speed by ([\d.]+)%\.(?: |$)/, 'hastePct'],
  [/^Your spells pierce (\d+) Magical Resistances?\.(?: |$)/, 'pierce'],
  [/^Decreases the magical resistances of your spell targets by (\d+)\.(?: |$)/, 'spellPen'],
  [/^Restores \+?(\d+) mana per 5 sec\.(?: |$)/i, 'mp5'],
];
function tipLines(html) {
  return String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(?:br|div|\/div|\/tr|\/?table|\/td|\/th)[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').split('\n').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
}
function tipStats(html) {
  var o = {};
  tipLines(html).forEach(function (l) {
    l = l.replace(/^Equip: /, '');                                         // set bonuses ("(2) Set: …"), Use and Chance on hit lines never match
    for (var i = 0; i < LINES.length; i++) { var m = LINES[i][0].exec(l); if (m) { o[LINES[i][1]] = Math.round(((o[LINES[i][1]] || 0) + +m[1]) * 100) / 100; return; } }
  });
  return o;
}
// What differs between an item's stats and its tooltip: [] or ['mp5 4 in the list, 0 in the tooltip', …].
function tipDiff(id, stats, html) {
  var t = tipStats(html), k0 = KNOWN[id];
  return KEYS.filter(function (k) { return Math.abs(((stats || {})[k] || 0) - (t[k] || 0) - (k0 && k0[0] === k ? k0[1] : 0)) > 0.051; })   // 0.051: a tooltip rounds a rating's % to one decimal
    .map(function (k) { return k + ' ' + ((stats || {})[k] || 0) + ' in the list, ' + (t[k] || 0) + ' in the tooltip'; });
}
if (typeof module !== 'undefined') module.exports = { tipLines: tipLines, tipStats: tipStats, tipDiff: tipDiff, KNOWN: KNOWN };
