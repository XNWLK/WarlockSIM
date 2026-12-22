// Builds data/item-tips.js — the in-game style tooltips of the gear builder's items (round 210, user: "build a tooltip popup
// when you hover over an item that is as close to an ingame one as you can make it") — from the Wowhead Forever tooltips
// in research/raw/forever-tooltips.json (one per item of data/item-db.js, fetched from Wowhead's tooltip service).
//
// Each tooltip is kept as a small piece of HTML made only of the tags and classes the page styles (WL.tipClean below):
// b, span, br, div, table / tr / td / th; classes q (yellow), q0–q7 (quality colours), indent; table width → class "w".
// Everything else (links, ids, styles, scripts, attributes) is dropped, so the page can show it as it is. Left out, as the
// game does not show them in an item's tooltip: Wowhead's item level line, the sell price, "Dropped by" / drop chance.
//
// 2026-12-14: the items of tools/item-patch-*.json get their changed lines rewritten (tools/item-patches.js applyTip) while
// Wowhead's tooltips still show the old numbers.
//
// Usage: node tools/gen-tooltips.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'research/raw/forever-tooltips.json');
const OUT = path.join(ROOT, 'data/item-tips.js');

const TAGS = { b: 1, span: 1, br: 1, div: 1, table: 1, tr: 1, td: 1, th: 1 };
const CLASS = /^(q[0-7]?|indent)$/;
const ENT = /^&(amp|lt|gt|quot|apos|nbsp|#\d{1,6}|#x[0-9a-f]{1,6});/i;

// Wowhead tooltip HTML → the allowed subset (pure function; also used by tests through module.exports).
function clean(h) {
  h = String(h || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<span class="q[^"]*"><br>Item Level \d+<\/span>/g, '')             // Wowhead's item level line
    .replace(/<div class="whtt-sellprice">[\s\S]*?<\/div>/g, '')               // sell price (with its money spans)
    .replace(/<div class="whtt-extra[^"]*">[\s\S]*?<\/div>/g, '')              // dropped by / drop chance
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '');
  let out = '', i = 0;
  const open = [];
  while (i < h.length) {
    const c = h[i];
    if (c === '<') {
      const e = h.indexOf('>', i); if (e < 0) break;
      const raw = h.slice(i + 1, e).trim(); i = e + 1;
      const m = /^(\/?)([a-z0-9]+)([\s\S]*)$/i.exec(raw); if (!m) continue;
      const close = !!m[1], tag = m[2].toLowerCase(), attrs = m[3] || '';
      if (!TAGS[tag]) continue;                                               // a link, image … : its text stays
      if (tag === 'br') { out += '<br>'; continue; }
      if (close) { const k = open.lastIndexOf(tag); if (k >= 0) { while (open.length > k) out += '</' + open.pop() + '>'; } continue; }
      const cls = ((/\bclass="([^"]*)"/.exec(attrs) || [])[1] || '').split(/\s+/).filter(x => CLASS.test(x));
      if (tag === 'table' && /\bwidth="100%"/.test(attrs)) cls.push('w');
      out += '<' + tag + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>'; open.push(tag);
    } else if (c === '>') { out += '&gt;'; i++; }
    else if (c === '&') { const m = ENT.exec(h.slice(i, i + 12)); if (m) { out += m[0]; i += m[0].length; } else { out += '&amp;'; i++; } }
    else { out += c; i++; }
  }
  while (open.length) out += '</' + open.pop() + '>';
  return out.replace(/\s*\n\s*/g, ' ').replace(/(<br>\s*){3,}/g, '<br><br>').replace(/(<br>\s*)+(<\/td>)/g, '$2').replace(/<span>\s*<\/span>|<span class="q1"><\/span>/g, '')
    .replace(/(<\/span>)<br><br>(<span class="q2">)/g, '$1<br>$2').trim();   // no empty line between Equip / Use lines (as in the game)
}
// Round 211: a set whose bonuses come from the game (WL.ITEM_SETS[id].game): its piece list = the set's items by name, its
// bonus lines = the set's bonuses ("(2) Set: …", grey; the page colours the ones you have).
function gameSet(h, set, items) {
  const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return h.replace(/<div class="q0 indent">[\s\S]*?<\/div>/, '<div class="q0 indent">' + set.items.map(i => '<span>' + e(items[i].name) + '</span>').join('<br>') + '</div>')
    .replace(/<span class="q0">(?:(?!<span class="q0">)[\s\S])*<\/span>(<\/td><\/tr><\/table>)$/, (m, end) =>
      '<span class="q0">' + set.bonuses.map(b => '<span>(' + b.n + ') Set: ' + e(b.text) + '</span>').join('<br>') + '</span>' + end);
}
module.exports = { clean, gameSet };
// Round 211: tooltip lines the game no longer has (user). Bad Hat: "looks like bad hat lost the shadow dmg on it".
const DROP = { 260212: '<br><span class="q2">Equip: Increases damage done by Shadow spells and effects by up to 23.</span>' };
// Round 216: a tooltip Wowhead changed after our list (Channeler's Ring, its page read 2026-11-15): [old, new] pairs.
const FIX = { 272406: [['<br><span>+8 Spirit</span>', ''], ['Improves your chance to hit by 1.0%.</span>', 'Improves your chance to hit by 1.0%.</span><br><span class="q2">Equip: Increases damage and healing done by magical spells and effects by up to 9.</span>']],
  // Round 254 (user: "magician's cord is now usable by warlocks as well"): Wowhead's tooltip (read 2026-11-25) still says Mage only
  272393: [['class="c8">Mage</a></div>', 'class="c8">Mage</a>, Warlock</div>']],
  // Round 313 (patch of 2026-12-01: "Don Rodrigo's Band is no longer class restricted"): Wowhead's tooltip (read 2026-11-14)
  // still has the class line. Rounds 313–318 removed it by hand in data/item-tips.js; since round 319 here, so a rebuild keeps it out.
  // Item scan 2026-12-10: Wowhead's tooltip no longer has the class line (and names the category "Band of Don"): fix retired.
};

// Round 217: items we have no Wowhead tooltip for (tools/gen-items.js EXTRA / a random suffix kept as one roll), written from
// their Wowhead Forever pages (read 2026-11-15); the Shadow Wrath line as the game shows a random suffix.
const ADD = {
  22342: '<table><tr><td><b class="q3">Leggings of Torment</b><br>Binds when picked up<table width="100%"><tr><td>Legs</td><th><span class="q1">Cloth</span></th></tr></table><span>78 Armor</span><br><span>+16 Stamina</span><br><span>+16 Intellect</span></td></tr></table><table><tr><td>Requires Level 58<br><span class="q2">Equip: Increases damage done by Shadow spells and effects by up to <span>34</span>.</span></td></tr></table>',
  11766: '<table><tr><td><b class="q3">Flameweave Cuffs of Shadow Wrath</b><br>Binds when picked up<table width="100%"><tr><td>Wrist</td><th><span class="q1">Cloth</span></th></tr></table><span>35 Armor</span><br><span>+21 Shadow Spell Damage</span><br><span>+10 Fire Resistance</span><br>Durability 30 / 30</td></tr></table><table><tr><td>Requires Level 52</td></tr></table>',
  // Round 220: Tearfall Bracers with the +22 Shadow Wrath roll, as the user's in-game screenshot shows it (2026-11-16; the roll as an
  // Equip line there; no Durability line in the screenshot).
  13409: '<table><tr><td><b class="q3">Tearfall Bracers of Shadow Wrath</b><br>Binds when picked up<table width="100%"><tr><td>Wrist</td><th><span class="q1">Cloth</span></th></tr></table><span>35 Armor</span><br><span>+11 Shadow Resistance</span></td></tr></table><table><tr><td>Requires Level 52<br><span class="q2">Equip: Increases damage done by Shadow spells and effects by up to <span>22</span>.</span></td></tr></table>',
  // Round 238: Emperor's Seal of Magic as the user's in-game screenshot shows it (2026-11-20).
  11934: '<table><tr><td><b class="q3">Emperor\'s Seal of Magic</b><br>Binds when picked up<table width="100%"><tr><td>Finger</td></tr></table>+6 Arcane Resistance<br>+6 Frost Resistance</td></tr></table><table><tr><td><span class="q2">Equip: Increases damage and healing done by magical spells and effects by up to 20.</span><br>Requires Level 55</td></tr></table>',
  // Round 218: Master's Boots (Wowhead Forever: 56 Armor, Durability 35, Requires Level 58) with the +30 Shadow Wrath roll.
  10247: '<table><tr><td><b class="q2">Master\'s Boots of Shadow Wrath</b><br>Binds when equipped<table width="100%"><tr><td>Feet</td><th><span class="q1">Cloth</span></th></tr></table><span>56 Armor</span><br><span>+30 Shadow Spell Damage</span><br>Durability 35 / 35</td></tr></table><table><tr><td>Requires Level 58</td></tr></table>',
  // Round 218: Master's Belt (Wowhead Forever: 45 Armor, Durability 25, Requires Level 57) with the +30 Shadow Wrath roll.
  10255: '<table><tr><td><b class="q2">Master\'s Belt of Shadow Wrath</b><br>Binds when equipped<table width="100%"><tr><td>Waist</td><th><span class="q1">Cloth</span></th></tr></table><span>45 Armor</span><br><span>+30 Shadow Spell Damage</span><br>Durability 25 / 25</td></tr></table><table><tr><td>Requires Level 57</td></tr></table>',
  // Round 261: Master's Leggings (Wowhead Forever tooltip: 72 Armor, Durability 55 / 55, Requires Level 59, Binds when equipped,
  // a random enchantment) with the +40 Shadow Wrath roll (user: "shadow wrath pants go up to 40").
  10252: '<table><tr><td><b class="q2">Master\'s Leggings of Shadow Wrath</b><br>Binds when equipped<table width="100%"><tr><td>Legs</td><th><span class="q1">Cloth</span></th></tr></table><span>72 Armor</span><br><span>+40 Shadow Spell Damage</span><br>Durability 55 / 55</td></tr></table><table><tr><td>Requires Level 59</td></tr></table>',
  // Round 309: Master's Gloves (Wowhead Forever tooltip, read 2026-11-30: 51 Armor, Durability 25 / 25, Requires Level 58, Binds when
  // equipped, a random enchantment) with the +30 Shadow Wrath roll (user: "yes add +30 shadow wrath gloves to the list").
  10251: '<table><tr><td><b class="q2">Master\'s Gloves of Shadow Wrath</b><br>Binds when equipped<table width="100%"><tr><td>Hands</td><th><span class="q1">Cloth</span></th></tr></table><span>51 Armor</span><br><span>+30 Shadow Spell Damage</span><br>Durability 25 / 25</td></tr></table><table><tr><td>Requires Level 58</td></tr></table>',
  // Round 276 (user: "also add green lens of shadow wrath (+36) and green lens of fiery wrath (+36) to the gear builder"): Green Lens
  // 10504 with its +36 rolls, as Wowhead Forever's tooltip shows them (rand 1861 / 1899, read 2026-11-28); ids from tools/gen-items.js.
  105041861: '<table><tr><td><!--nstart--><b class="q3">Green Lens of Shadow Wrath</b><!--nend--><!--ndstart--><!--ndend--><span class="q"><br>Item Level <!--ilvl-->49</span><!--bo--><br>Binds when equipped<!--ue--><!--ue--><table width="100%"><tr><td>Head</td><th><!--scstart4:1--><span class="q1">Cloth</span><!--scend--></th></tr></table><!--rf--><span><!--amr-->57 Armor</span><br><span class="q1">+<!--stat18015-->36 Shadow Spell Damage</span><br><span><!--stat7-->+10 Stamina</span><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--><!--rs--><!--e--><!--ps--><br>Durability 50 / 50</td></tr></table><table><tr><td>Requires <a href="/forever/skill=202/engineering" class="q1">Engineering</a> (245)<br><!--rr--><!--itemEffects:0--><!--pvpEquip--><!--pvpEquip--><div class="whtt-sellprice">Sell Price: <span class="moneysilver">77</span> <span class="moneycopper">70</span></div></td></tr></table>',
  105041899: '<table><tr><td><!--nstart--><b class="q3">Green Lens of Fiery Wrath</b><!--nend--><!--ndstart--><!--ndend--><span class="q"><br>Item Level <!--ilvl-->49</span><!--bo--><br>Binds when equipped<!--ue--><!--ue--><table width="100%"><tr><td>Head</td><th><!--scstart4:1--><span class="q1">Cloth</span><!--scend--></th></tr></table><!--rf--><span><!--amr-->57 Armor</span><br><span class="q1">+<!--stat17873-->36 Fire Spell Damage</span><br><span><!--stat7-->+10 Stamina</span><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--><!--rs--><!--e--><!--ps--><br>Durability 50 / 50</td></tr></table><table><tr><td>Requires <a href="/forever/skill=202/engineering" class="q1">Engineering</a> (245)<br><!--rr--><!--itemEffects:0--><!--pvpEquip--><!--pvpEquip--><div class="whtt-sellprice">Sell Price: <span class="moneysilver">77</span> <span class="moneycopper">70</span></div></td></tr></table>',
};

// Round 271: consumables whose Wowhead Forever tooltip is not in the archived raw file (read from Wowhead's Forever tooltip
// service, 2026-11-27): Major Spellstone 13603 and Major Firestone 13701 (user: "can you separate spellstone and firestonne so
// i can freely choose?"), Hot Smoked Bass 13929 (user: "can you add … hot-smoked-bass as an option in the buff food").
// Round 319 (Wowhead Forever item XML, 2026-12-03): Gizzard Gum 8424 and Lung Juice Cocktail 8411 (user: "so add gizzard and
// the other one but as a drop down with cortex"), the Rumsey Rums 21151 / 21114 / 17048 / 20709 (user: "also add the other
// rumsey rums").
// Round 332 (user picked the Arcanite Dragonling) [A147]: Arcanite Dragonling 16022, a trinket not in the gear lists — written
// in Wowhead's tooltip layout from the item's Forever tooltip text (research/raw/forever-items.json, collected 2026-11-23).
// 2026-12-12 (Xn: one crit elixir group with Owl, Sages and Mongoose): Elixir of the Mongoose 13452, written in Wowhead's tooltip
// layout from its Forever item XML (Wowhead Forever, 2026-12-12: Common, item level 56, requires level 46, the Use line).
// Round 359 (2026-12-15, a public combat-log study, EV-0302; Xn: "yes") [A153]: the world buff 16609 (Warchief's Blessing; Might of
// Stormwind 460939 the same), a spell: its Wowhead Forever spell tooltip (buff text, read 2026-12-15) and one line for the Alliance one.
const CON_ADD = {
  16609: "<table><tr><td><b class=\"q\">Warchief's Blessing</b><br>Unlimited range<br />Instant</td></tr></table><table><tr><td>Increases hitpoints by 300. 15% haste to all spells and attacks. 10 mana regen every 5 seconds. No effect while in a raid instance.<br><span class=\"q\">1 hour remaining</span><br><br>Might of Stormwind (460939): the same.</td></tr></table>",
  13452: "<table><tr><td><!--nstart--><b class=\"q1\">Elixir of the Mongoose</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->56</span><!--bo--><!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td>Requires Level <!--rlvl-->46<br><br><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: Increases Agility by 25 and chance to get a critical hit by 2%. Lasts for 30 min. (3 Sec Cooldown)</span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 20</div></td></tr></table>",
  16022: "<table><tr><td><!--nstart--><b class=\"q3\">Arcanite Dragonling</b><!--nend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->60</span><!--bo--><br>Binds when equipped<br>Unique-Equipped<table width=\"100%\"><tr><td>Trinket</td><th></th></tr></table></td></tr></table><table><tr><td>Requires Level 50<br>Requires Engineering (300)<br><span class=\"q2\">Use: Activates your Arcanite Dragonling to fight for you for 1 min. (1 Hour Cooldown)</span><!--itemEffects:0--></td></tr></table>",
  13603: "<table><tr><td><!--nstart--><b class=\"q1\">Major Spellstone</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->60</span><br />Conjured Item<!--bo--><br>Binds when picked up<br>Unique<!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=1237159/spellstone\" class=\"q2\">Imbues your weapon with Shadow, increasing your spell haste by 2% and the damage done by your Shadow spells by up to 21.</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--></td></tr></table>",
  13701: "<table><tr><td><!--nstart--><b class=\"q1\">Major Firestone</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->56</span><br />Conjured Item<!--bo--><br>Binds when picked up<br>Unique<!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=17949/firestone\" class=\"q2\">Imbues your weapon with Fire, increasing your spell critical strike chance by 2% and the damage done by your Fire spells by up to 21.</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--></td></tr></table>",
  13929: "<table><tr><td><!--nstart--><b class=\"q1\">Hot Smoked Bass</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->45</span><!--bo--><!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td>Requires Level <!--rlvl-->35<br><br><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=1249522/nutritious-food\" class=\"q2\"><a href=\"/forever/spell=1131/food\" target=\"_blank\">Restores 2065 health over 30 sec. &nbsp;Must remain seated while eating.</a> If you spend at least 10 sec eating, you will become well fed and gain 1% Critical Strike chance for 15 min. <a href=\"/forever/spell=1243969/well-fed-xp-boost\" target=\"_blank\">Additionally, experience gained from kills is increased by 5%.</a></a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 20</div><div class=\"whtt-sellprice\">Sell Price: <span class=\"moneycopper\">10</span></div></td></tr></table>",
  8424: "<table><tr><td><!--nstart--><b class=\"q1\">Gizzard Gum</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><br>Binds when picked up<br>Unique<!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=10693/spiritual-domination\" class=\"q2\">Increases Spirit by 25 when consumed. Effect lasts for 60 minutes.</a> (1 Hour Cooldown)<!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><span class=\"q\">&quot;Strawberry Flavor&quot;</span><br><!--pvpEquip--><!--pvpEquip--></td></tr></table>",
  8411: "<table><tr><td><!--nstart--><b class=\"q1\">Lung Juice Cocktail</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><br>Binds when picked up<br>Unique<!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=10668/spirit-of-boar\" class=\"q2\">Increases Stamina by 25 when consumed. Effect lasts for 60 minutes.</a> (1 Hour Cooldown)<!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><span class=\"q\">&quot;100% Grade A Lung Juice - Freshly Squeezed&quot;</span><br><!--pvpEquip--><!--pvpEquip--></td></tr></table>",
  21151: "<table><tr><td><!--nstart--><b class=\"q1\">Rumsey Rum Black Label</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=25804/rumsey-rum-black-label\" class=\"q2\">Increases Stamina by 15 for 15 min and gets you drunk to boot!</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 10</div><div class=\"whtt-sellprice\">Sell Price: <span class=\"moneycopper\">50</span></div></td></tr></table>",
  21114: "<table><tr><td><!--nstart--><b class=\"q1\">Rumsey Rum Dark</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=25722/rumsey-rum-dark\" class=\"q2\">Increases Stamina by 10 for 15 min and gets you drunk to boot!</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 10</div><div class=\"whtt-sellprice\">Sell Price: <span class=\"moneycopper\">50</span></div></td></tr></table>",
  17048: "<table><tr><td><!--nstart--><b class=\"q1\">Rumsey Rum</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><br>Binds when picked up<!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=20875/rumsey-rum\" class=\"q2\">Increases Stamina by 10 for 15 min and gets you drunk to boot!</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 10</div><div class=\"whtt-sellprice\">Sell Price: <span class=\"moneysilver\">4</span></div></td></tr></table>",
  20709: "<table><tr><td><!--nstart--><b class=\"q1\">Rumsey Rum Light</b><!--nend--><!--ndstart--><!--ndend--><span class=\"q whtt-extra whtt-ilvl\"><br>Item Level <!--ilvl-->1</span><!--bo--><!--ue--><!--ue--><!--ebstats--><!--egstats--><!--eistats--><!--nameDescStats--></td></tr></table><table><tr><td><!--useText:0:1--><span id=\"useText1\" class=\"q2\">Use: <!--useEffect:0:1--><a href=\"/forever/spell=25037/rumsey-rum-light\" class=\"q2\">Increases Stamina by 5 for 15 min and gets you drunk to boot!</a><!--useEffect:1--></span><!--useText:1--><!--itemEffects:1--><br><!--pvpEquip--><!--pvpEquip--><div class=\"whtt-extra whtt-maxstack\">Max Stack: 10</div><div class=\"whtt-sellprice\">Sell Price: <span class=\"moneycopper\">50</span></div></td></tr></table>"
};

// An item's tooltip as the page shows it (rawHtml: Wowhead's), but for a set's bonuses from the game (gameSet) — also for the
// check of tools/gen-items.js (round 383). '' without a tooltip.
function shown(id, rawHtml, warn) {
  let h0 = ADD[id] || rawHtml || ''; if (!h0) return '';
  (FIX[id] || []).forEach(p => { if (h0.indexOf(p[0]) < 0) throw new Error('tooltip fix does not match: ' + id); h0 = h0.split(p[0]).join(p[1]); });   // round 216
  const h = require('./item-patches.js').applyTip(id, h0, clean(h0), warn || (() => {}));   // 2026-12-14 raid item buff: the patched lines (tools/item-patches.js)
  return DROP[id] ? h.split(DROP[id]).join('') : h;    // round 211: a line the game no longer shows
}
module.exports.shown = shown;

if (require.main === module) {
  const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
  const box = { window: {} }; box.WL = box.window.WL = {};
  require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'data/item-db.js'), 'utf8'), box);
  const items = box.WL.ITEMS, tips = {};
  let n = 0, miss = [], off = [];
  const ITEM_PATCH = require('./item-patches.js'), patchWarn = [];
  // A tooltip that leaves out a stat the item list has (Wowhead's two disagree for a few items): left out, so the page
  // builds that item's tooltip from the stats the sim counts.
  const lacks = (it, h) => (it.stats.int && !/Intellect/.test(h)) || (it.stats.spi && !/Spirit/.test(h)) || (it.stats.sta && !/Stamina/.test(h)) || (it.stats.sp && !/damage/i.test(h));
  Object.keys(items).forEach(id => {
    let h = shown(id, (raw.tips[id] || {}).h, w => patchWarn.push(w)); if (!h) { miss.push(id); return; }
    if (lacks(items[id], h)) { off.push(items[id].name); return; }
    const set = items[id].set && (box.WL.ITEM_SETS || {})[items[id].set];
    if (set && set.game) h = gameSet(h, set, items);   // round 211: the set bonuses as the game shows them (tools/gen-items.js SET_GAME)
    tips[id] = h; n++;
  });
  const np = Object.keys(tips).filter(id => ITEM_PATCH.BY_ID[id]).length;
  console.log('item patches: ' + np + ' tooltips of patched items' + (patchWarn.length ? ', warnings:' : ''));
  patchWarn.forEach(w => console.log('  patch warning: ' + w));
  if (off.length) console.log('tooltips left out (a stat of the item list is missing in them): ' + off.join(', '));
  // The consumables' tooltips (data/consumables.js; flasks, elixirs, potions, food …): a small file loaded with the page.
  const cbox = { window: {} }; cbox.WL = cbox.window.WL = {};
  require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'data/consumables.js'), 'utf8'), cbox);
  const cons = cbox.WL.CONSUMABLES || {}, ctips = {}, cmiss = [];
  Object.keys(cons).forEach(k => { const id = cons[k].id, t = id && (CON_ADD[id] ? { h: CON_ADD[id] } : raw.tips[id]); if (t && t.h) ctips[id] = clean(t.h); else if (id) cmiss.push(cons[k].name); });   // CON_ADD: round 271
  const COUT = path.join(ROOT, 'data/con-tips.js');
  fs.writeFileSync(COUT, '// GENERATED by tools/gen-tooltips.js from the Wowhead Forever tooltips — do not edit by hand.\n' +
    '// The consumables\' in-game style tooltips (round 210): item id → HTML (same tags and classes as data/item-tips.js).\n' +
    'window.WL = window.WL || {};\nWL.CON_TIPS = {\n' + Object.keys(ctips).map(id => '  ' + id + ': ' + JSON.stringify(ctips[id])).join(',\n') + '\n};\n');
  console.log('data/con-tips.js: ' + Object.keys(ctips).length + ' consumable tooltips' + (cmiss.length ? ', none for ' + cmiss.join(', ') : ''));
  const body = '// GENERATED by tools/gen-tooltips.js from the Wowhead Forever tooltips (collected ' + String(raw.collected || '').slice(0, 10) + ') — do not edit by hand.\n' +
    '// The gear builder\'s in-game style item tooltips (round 210): item id → HTML (b, span, br, div, table; classes q, q0–q7,\n' +
    '// indent, w). Loaded by the page the first time a tooltip is needed.\n' +
    'window.WL = window.WL || {};\n' +
    'WL.ITEM_TIPS = {\n' + Object.keys(tips).map(id => '  ' + id + ': ' + JSON.stringify(tips[id])).join(',\n') + '\n};\n';
  fs.writeFileSync(OUT, body);
  console.log('data/item-tips.js: ' + n + ' tooltips, ' + miss.length + ' items without one' + (miss.length && miss.length <= 30 ? ' (' + miss.join(', ') + ')' : '') + ', ' + (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
}
