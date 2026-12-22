// Import from the official armory (round 299, user: "implement a way for people to import their character through their
// official armory link … it should take the gear and enchants, talents, stats"). Pure functions: no page elements here, the
// dialog is in app/app.js (armOpen / armImport). The fight engine never reads this file.
//
// The armory page (https://worldofwarcraft.blizzard.com/<locale>/forever/<region>/armory/character/<slug>) carries the whole
// character as JSON in a script: "var characterProfileInitialState = {…};". Other sites may not fetch that page, so it comes in
// as its source text (pasted), as a reduced copy from the bookmarklet ("#armory=<code>" in the address), or through a relay
// (WL.ARMORY_RELAY, off while empty; tools/armory-relay.js). Nothing is sent anywhere but to that relay (the link only).
// Everything on the page is data: it is only ever read with JSON.parse, and app/app.js escapes every text it shows.
//   WL.armoryParseLink(text)   → { url, region, slug } or null
//   WL.armoryExtract(x)        → { character: … } (reduced) from page source, bare JSON or an object; throws a readable Error
//   WL.armoryToSim(x)          → the character in the sim's terms (see there); throws when it is not a Warlock
//   WL.armoryBuild(talents)    → the built-in build with these talents, or a new one from the closest
//   WL.armorySheet / WL.armoryCompare → the sim's naked sheet and the table next to the armory's numbers
//   WL.armoryEncode / WL.armoryDecode / WL.armoryFromHash → the bookmarklet's code; WL.armoryBookmarklet(siteUrl)
//   WL.armoryFetch(link)       → the character through the relay
window.WL = window.WL || {};

WL.ARMORY_RELAY = '';                                     // address of the relay (tools/armory-relay.js); '' = none: the guided paste and the bookmarklet only
WL.ARMORY_HOST = 'worldofwarcraft.blizzard.com';
WL.ARMORY_REGIONS = ['us', 'eu', 'kr', 'tw'];

// An armory character link, or null. Only that host, that path and nothing else; the link is rebuilt from its parts
// (English page, no query).
WL.armoryParseLink = function (text) {
  var s = String(text == null ? '' : text).trim(), u, m, slug;
  if (!s || s.length > 300 || /[\s\\<>"'`]/.test(s)) return null;
  if (/^worldofwarcraft\.blizzard\.com\//i.test(s)) s = 'https://' + s;
  if (!/^https?:\/\//i.test(s)) return null;
  try { u = new URL(s); } catch (e) { return null; }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.hostname !== WL.ARMORY_HOST || u.port || u.username || u.password) return null;
  m = /^\/(?:[a-z]{2}-[a-z]{2}\/)?forever\/([a-z]{2})\/armory\/character\/([^\/]+)\/?$/i.exec(u.pathname);
  if (!m || WL.ARMORY_REGIONS.indexOf(m[1].toLowerCase()) < 0) return null;
  try { slug = decodeURIComponent(m[2]); } catch (e) { return null; }
  if (!/^[\p{L}\p{M}\p{N}-]{2,80}$/u.test(slug)) return null;
  return { url: 'https://' + WL.ARMORY_HOST + '/en-us/forever/' + m[1].toLowerCase() + '/armory/character/' + encodeURIComponent(slug), region: m[1].toLowerCase(), slug: slug };
};

// The page's state → only what the import needs, in the same shape (so a full and a reduced state read alike). The bookmarklet
// carries this function's own text, and tools/armory-relay.js a copy of it (tests/test-round299.js compares them): keep it
// self-contained, with a semicolon at every end and no comments inside.
WL.armoryReduce = function (state) {
  function pick(o, ks) { var r = {}; ks.split(' ').forEach(function (k) { if (o && o[k] != null) r[k] = o[k]; }); return r; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  var c = (state && state.character) || {}, o = pick(c, 'name surname slug region level isOutdated'), s = c.stats || {}, b = s.basic || {}, seen = {}, list = [], all;
  o.race = pick(c.race, 'enum name'); o['class'] = pick(c['class'], 'enum name'); o.ruleset = pick(c.ruleset, 'name');
  o.lastUpdatedTimestamp = pick(c.lastUpdatedTimestamp, 'iso8601'); o.gear = {};
  Object.keys(c.gear || {}).forEach(function (k) {
    var i = c.gear[k], t, set; if (!i || !i.id) { return; }
    t = i.set && (i.set.item_set || i.set);
    set = t ? { id: t.id, name: t.name, effects: arr(i.set.effects).filter(function (e) { return e && e.is_active; }).map(function (e) { return pick(e, 'required_count is_active display_string'); }) } : undefined;
    o.gear[k] = { id: i.id, name: i.name, quality: pick(i.quality, 'type'), inventory_type: pick(i.inventory_type, 'type'), item_subclass: pick(i.item_subclass, 'id'),
      stats: arr(i.stats).map(function (x) { return { type: pick(x && x.type, 'type name'), value: x && x.value }; }),
      enchantments: arr(i.enchantments).map(function (x) { return { display_string: x && x.display_string, enchantment_id: x && x.enchantment_id, source_item: pick(x && x.source_item, 'id name'), enchantment_slot: pick(x && x.enchantment_slot, 'id type') }; }),
      bonus_list: i.bonus_list, spells: arr(i.spells).map(function (x) { return pick(x, 'description'); }), set: set };
  });
  o.specs = arr(c.specs).map(function (x) { return { id: x && x.id, spentPoints: x && x.spentPoints, talents: arr(x && x.talents).map(function (t) { return pick(t, 'id name rank'); }) }; });
  all = arr(b.primary).concat(arr(s.overview)); arr(s.groups).forEach(function (g) { all = all.concat(arr(g && g.stats)); });
  all.forEach(function (x) {
    if (!x || seen[x.enum] || !/^(INTELLECT|STAMINA|SPIRIT|SPELLPOWER|CRITICALSTRIKE|HASTE|MANAREGEN|HEALTH|MANA)$/.test(x.enum)) { return; }
    seen[x.enum] = 1; list.push({ enum: x.enum, value: pick(x.value, 'value') });
  });
  o.stats = { groups: [{ stats: list }] };
  return { character: o };
};

(function () {
  function own(o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(x) { return x !== null && typeof x === 'object'; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function str(x, n) { return (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]+/g, ' ').trim().slice(0, n || 80); }
  function int(x) { var v = typeof x === 'number' ? x : typeof x === 'string' && /^\d+$/.test(x) ? +x : NaN; return isFinite(v) && v >= 0 && v < 1e9 ? Math.floor(v) : 0; }
  function num(x) { return typeof x === 'number' && isFinite(x) ? Math.max(-1e6, Math.min(1e6, x)) : 0; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function fail(code, msg) { var e = new Error(msg); e.code = code; throw e; }
  var MAX_TEXT = 6e6;

  // ---------- reading the page ----------
  // The JSON object that starts at text[at] === '{': its end by counting braces outside strings (null: cut off).
  WL.armoryScan = function (text, at) {
    var d = 0, inStr = false, i, ch;
    for (i = at; i < text.length; i++) {
      ch = text.charCodeAt(i);
      if (inStr) { if (ch === 92) i++; else if (ch === 34) inStr = false; continue; }   // 92 = backslash, 34 = "
      if (ch === 34) inStr = true;
      else if (ch === 123) d++;
      else if (ch === 125 && --d === 0) return text.slice(at, i + 1);
    }
    return null;
  };
  function findState(o, depth) {                          // { character: { gear, … } } somewhere near the top of the object
    if (!isObj(o)) return null;
    if (isObj(o.character) && (isObj(o.character.gear) || isObj(o.character['class']))) return o;
    if (isObj(o.gear) && isObj(o['class'])) return { character: o };
    if (depth > 0) { var ks = Object.keys(o); for (var i = 0; i < ks.length && i < 60; i++) { var r = findState(o[ks[i]], depth - 1); if (r) return r; } }
    return null;
  }
  WL.armoryExtract = function (x) {
    if (isObj(x)) { var st = findState(x, 3); if (!st) fail('none', 'There is no character in that text.'); return WL.armoryReduce(st); }
    var t = String(x == null ? '' : x), cut = false, m, o, got, res = [/characterProfileInitialState\s*=\s*(?=\{)/g, /<script\b[^>]*\bid\s*=\s*["']?model\b[^>]*>\s*(?=\{)/gi];
    if (!t.trim()) fail('empty', 'Paste the page source first.');
    if (t.length > MAX_TEXT) fail('big', 'That text is too long to be an armory page.');
    if (/^\s*\{/.test(t)) {                               // bare JSON
      try { o = JSON.parse(t); } catch (e) { o = null; }
      got = findState(o, 3); if (got) return WL.armoryReduce(got);
      if (!o) cut = true;
    }
    for (var i = 0; i < res.length; i++) while ((m = res[i].exec(t))) {
      var json = WL.armoryScan(t, m.index + m[0].length);
      if (!json) { cut = true; continue; }
      try { o = JSON.parse(json); } catch (e2) { cut = true; continue; }
      got = findState(o, 3); if (got) return WL.armoryReduce(got);
    }
    if (cut) fail('damaged', 'The page source is cut off or damaged: copy all of it again (Ctrl+A, then Ctrl+C).');
    if (/<html|<head|<!doctype/i.test(t)) fail('none', 'That page has no character in it. Open your own character on the official armory and copy that page\'s source.');
    fail('text', 'That is not the page source. On the armory page press Ctrl+U first; in the tab that opens press Ctrl+A and Ctrl+C.');
  };
  // Does this text hold an armory page (or the character object itself)?
  WL.armoryLooksLike = function (text) { return /characterProfileInitialState/.test(String(text || '')); };

  // ---------- the character in the sim's terms ----------
  // armory gear key → gear builder slot. First ring / trinket = the left one, as on the page.
  WL.ARMORY_SLOTS = { head: 'head', neck: 'neck', shoulder: 'shoulder', back: 'back', chest: 'chest', shirt: 'shirt', tabard: 'tabard', wrist: 'wrist', hand: 'hands', waist: 'waist', leg: 'legs', foot: 'feet',
    leftFinger: 'finger1', rightFinger: 'finger2', leftTrinket: 'trinket1', rightTrinket: 'trinket2', weapon: 'mainHand', offhand: 'offHand', ranged: 'ranged' };
  var RACE = { HUMAN: 'human', GNOME: 'gnome', ORC: 'orc', UNDEAD: 'undead', SCOURGE: 'undead', FORSAKEN: 'undead', TROLL: 'troll' };
  // The game's talent definition ids (the armory's talent ids): they do not depend on the page's language.
  var TALENT_IDS = {}, ROWS = 'improvedLifeTap 135452,suppression 135456,improvedCorruption 135455,grimReach 135454,soulHarvesting 135453,improvedDrains 135451,improvedBaneOfAgony 135450,felConcentration 135449,amplifyCurse 135447,' +
    'pandemic 135448,malevolence 142628,nightfall 135445,curseOfExhaustion 135444,siphonLife 135443,soulSiphon 135442,shadowMastery 135441,wrack 135440,improvedHealthFunnel 135436,improvedImp 135439,demonicEmbrace 135438,' +
    'unholyPower 135437,demonicAegis 135433,improvedVoidwalker 135435,felVitality 135434,demonicEnergies 135430,improvedSayaad 135432,demonicSacrifice 135431,masterSummoner 135429,decimation 135428,felDomination 135426,' +
    'demonicBrand 135427,improvedFelhunter 135425,soulLink 135423,demonicKnowledge 135424,masterDemonologist 135422,demonicPact 135421,destructiveReach 135412,improvedShadowBolt 135420,bane 135419,moltenSkin 135416,' +
    'cataclysm 135418,aftermath 135417,ruin 135414,shadowburn 135415,intensity 135413,agonizingFlames 135410,conflagrate 135411,pyroclasm 135409,baneOfHavoc 135407,fireAndBrimstone 135408,shadowAndFlame 135406,incinerate 135405';
  ROWS.split(',').forEach(function (r) { var p = r.split(' '); TALENT_IDS[p[1]] = p[0]; });
  WL.ARMORY_TALENT_IDS = TALENT_IDS;

  // One armory item stat → [the sim's stat, value]; null = the sim has no use for it (resistances, Strength …).
  // Ratings become % with the sim's own rates, as in the item list (tools/gen-items.js): 10 Hit = 1%, 14 Critical Strike = 1%,
  // 10 Haste = 1%. The armory's SPELL_PENETRATION is the game's "Spell Piercing" (the sim's Spell Pierce).
  var STAT = { INTELLECT: 'int', SPIRIT: 'spi', STAMINA: 'sta', SPELL_POWER: 'sp', SPELL_DAMAGE_DONE: 'sp', BONUS_STAT_SPELL_DAMAGE_DONE: 'sp', BONUS_STAT_SHADOW_DAMAGE_DONE: 'shadowSp', BONUS_STAT_FIRE_DAMAGE_DONE: 'fireSp',
    SPELL_PENETRATION: 'pierce', MANA_REGENERATION: 'mp5', HIT_RATING: 'hitPct', HIT_SPELL_RATING: 'hitPct', CRIT_RATING: 'critPct', CRIT_SPELL_RATING: 'critPct', HASTE_RATING: 'hastePct', HASTE_SPELL_RATING: 'hastePct' };
  var NO_USE = /RESIST|^(STRENGTH|AGILITY|ARMOR|BONUS_ARMOR|EXTRA_ARMOR|HEALTH|HEALTH_REGENERATION|MANA|BLOCK\w*|DODGE\w*|PARRY\w*|DEFENSE\w*|ATTACK_POWER\w*|RANGED_\w+|FERAL\w*|EXPERTISE\w*|ARMOR_PENETRATION\w*|SPELL_HEALING\w*|HEALING\w*|BONUS_STAT_(FROST|NATURE|ARCANE|HOLY|HEALING)\w*|WEAPON_\w+|\w+_SKILL\w*)$/;
  WL.armoryStat = function (type, value) {
    if (!own(STAT, type)) return null;
    var k = STAT[type], v = num(value), cb = WL.DEFAULT_CONFIG.combat;
    var per = { hitPct: cb.ratingPerHitPct, critPct: cb.ratingPerCritPct, hastePct: cb.ratingPerHastePct }[k] || 1;
    return [k, r2(v / per)];
  };
  // An item's stats from the armory → { stats, other: [names of stats the sim does not know] }.
  function itemStats(list) {
    var o = {}, other = [];
    arr(list).slice(0, 40).forEach(function (x) {
      var ty = str(x && x.type && x.type.type, 60), s = WL.armoryStat(ty, x && x.value);
      if (s) { if (s[1]) o[s[0]] = r2((o[s[0]] || 0) + s[1]); } else if (ty && !NO_USE.test(ty)) other.push(str(x.type.name, 40) || ty);
    });
    return { stats: o, other: other };
  }
  // The plain stats in an English "Equip: …" line → { stats } or null when the line does something else.
  WL.armoryEquipText = function (text) {
    var t = str(text, 400), R = [[/^Increases (?:the )?damage (?:and healing )?done by magical spells and effects by up to (\d+)\.?$/i, 'sp'], [/^Increases (?:the )?damage done by Shadow spells and effects by up to (\d+)\.?$/i, 'shadowSp'],
      [/^Increases (?:the )?damage done by Fire spells and effects by up to (\d+)\.?$/i, 'fireSp'], [/^Restores (\d+) mana (?:per|every) 5 sec(?:onds|\.)?\.?$/i, 'mp5'],
      [/^Improves your chance to hit with (?:all )?spells(?: and attacks)? by (\d+)%\.?$/i, 'hitPct'], [/^Improves your chance to get a critical strike with (?:all )?spells(?: and attacks)? by (\d+)%\.?$/i, 'critPct']];
    var m = /^Equip:\s*(.*)$/i.exec(t); if (!m) return null;
    for (var i = 0; i < R.length; i++) { var x = R[i][0].exec(m[1].trim()); if (x) { var o = {}; o[R[i][1]] = Math.min(1000, +x[1]); return { stats: o }; } }
    return null;
  };
  // An enchant the sim's list does not have: its stats from the armory's text ("Enchanted: Spell Power +6 and Armor +40").
  WL.armoryEnchantText = function (text) {
    var t = str(text, 160).replace(/^[^:+]{1,30}:\s*/, ''), o = {}, cb = WL.DEFAULT_CONFIG.combat;
    var get = function (words, pct) { var m = new RegExp('(?:\\+(\\d+)' + (pct ? '(%?)' : '()') + ' (?:' + words + ')(?![a-z]))|(?:(?:^|[^a-z])(?:' + words + ') \\+(\\d+)' + (pct ? '(%?)' : '()') + ')', 'i').exec(t); return m ? { v: +(m[1] || m[3]), p: (m[2] || m[4]) === '%' } : null; };
    var put = function (k, v) { if (v) o[k] = r2(Math.min(1000, v)); }, g;
    if ((g = get('All Stats'))) ['int', 'spi', 'sta'].forEach(function (k) { put(k, g.v); });
    [['int', 'Intellect'], ['spi', 'Spirit'], ['sta', 'Stamina'], ['sp', 'Spell Power|Spell Damage|Damage and Healing Spells|Healing and Spell Damage'], ['shadowSp', 'Shadow (?:Spell )?Damage|Shadow Spell Power'], ['fireSp', 'Fire (?:Spell )?Damage|Fire Spell Power'], ['pierce', 'Spell Piercing|Spell Pierce']]
      .forEach(function (p) { if ((g = get(p[1]))) put(p[0], g.v); });
    if (/(Shadow|Fire) Spell (Damage|Power)/i.test(t)) delete o.sp;
    [['hitPct', 'Hit(?: Rating)?|Spell Hit', cb.ratingPerHitPct], ['critPct', 'Critical Strike(?: Rating)?|Spell Crit(?:ical Strike)?', cb.ratingPerCritPct], ['hastePct', 'Haste(?: Rating)?|Spell Haste', cb.ratingPerHastePct]]
      .forEach(function (p) { if ((g = get(p[1], true))) put(p[0], g.p ? g.v : g.v / p[2]); });
    var mp = /(\d+) mana (?:every|per) 5|mana regen\w* \+?(\d+) per 5/i.exec(t); if (mp) put('mp5', +(mp[1] || mp[2]));
    return { name: t || 'Enchant', stats: o };
  };
  var INV = { HEAD: 'head', NECK: 'neck', SHOULDER: 'shoulder', SHOULDERS: 'shoulder', CLOAK: 'back', BACK: 'back', CHEST: 'chest', ROBE: 'chest', BODY: 'shirt', SHIRT: 'shirt', TABARD: 'tabard', WRIST: 'wrist', WRISTS: 'wrist', HAND: 'hands', HANDS: 'hands',
    WAIST: 'waist', LEGS: 'legs', FEET: 'feet', FINGER: 'finger', TRINKET: 'trinket', WEAPON: 'oneHand', WEAPONMAINHAND: 'mainHand', TWOHWEAPON: 'twoHand', WEAPONOFFHAND: 'offHandWeapon', SHIELD: 'shield', HOLDABLE: 'offHand', RANGED: 'ranged', RANGEDRIGHT: 'ranged', THROWN: 'ranged', RELIC: 'ranged' };
  var WEAPON = { 4: 'mace', 5: 'mace', 7: 'sword', 8: 'sword', 10: 'staff', 15: 'dagger', 19: 'wand' };
  var QUALITY = { POOR: 'poor', COMMON: 'common', UNCOMMON: 'uncommon', RARE: 'rare', EPIC: 'epic', LEGENDARY: 'legendary' };
  function sameStats(a, b) { return WL.GEAR_STAT_KEYS.every(function (k) { return Math.abs((+(a || {})[k] || 0) - (+(b || {})[k] || 0)) < 0.011; }); }
  function statsText(s) { return WL.GEAR_STAT_KEYS.filter(function (k) { return +(s || {})[k]; }).map(function (k) { return '+' + s[k] + (/Pct$/.test(k) ? '%' : '') + ' ' + WL.ARMORY_STAT_NAMES[k]; }).join(', '); }
  WL.ARMORY_STAT_NAMES = { sp: 'spell power', shadowSp: 'Shadow spell power', fireSp: 'Fire spell power', hitPct: 'hit', critPct: 'crit', hastePct: 'haste', pierce: 'Spell Pierce', spellPen: 'Spell Penetration', int: 'Intellect', spi: 'Spirit', sta: 'Stamina', mp5: 'mana per 5 s' };
  WL.armoryStatsText = statsText;
  // A listed item with exactly this name, slot and stats (a random "of …" version has its own number in the sim's list).
  function listedByName(name, slot, stats) {
    var n = name.toLowerCase(), r = null;
    if (n) Object.keys(WL.ITEMS).some(function (id) { var it = WL.ITEMS[id]; if (it.name.toLowerCase() === n && it.slot === slot && sameStats(it.stats, stats)) { r = +id; return true; } return false; });
    return r;
  }

  // x = page source, JSON, or a state object. → { name, region, ruleset, race (sim key or null), raceName, level, updated (ISO text),
  //   slots, enchants (gear builder entries), items / itemsKnown / enchantCount / enchantsKnown (counts), stone ('spellstone' |
  //   'firestone' | null), talents { key: rank }, points [3], stats (the armory's numbers), setDiff [{ name, n, armory, sim }],
  //   notes: { items, enchants, talents, other } (lists of lines) }
  WL.armoryToSim = function (x) {
    var c = WL.armoryExtract(x).character, notes = { items: [], enchants: [], talents: [], other: [] };
    var cls = str(c['class'] && c['class']['enum'], 20).toUpperCase(), out = { slots: {}, enchants: {}, talents: {}, points: [0, 0, 0], stats: {}, stone: null, setDiff: [], notes: notes, items: 0, itemsKnown: 0, enchantCount: 0, enchantsKnown: 0 };
    out.name = [str(c.name, 40), str(c.surname, 40)].filter(Boolean).join(' ') || 'Character';
    if (cls !== 'WARLOCK') fail('class', out.name + ' is not a Warlock' + (str(c['class'] && c['class'].name, 30) ? ' (' + str(c['class'].name, 30) + ')' : '') + ': this sim only knows Warlocks. Nothing was changed.');
    out.region = str(c.region, 5).toUpperCase(); out.ruleset = str(c.ruleset && c.ruleset.name, 30);
    var re = str(c.race && c.race['enum'], 20).toUpperCase();
    out.race = own(RACE, re) ? RACE[re] : null; out.raceName = out.race ? WL.RACES[out.race].name : str(c.race && c.race.name, 30);
    if (!out.race) notes.other.push('Race ' + (out.raceName || 'unknown') + ': not a Warlock race here. Your race choice is left as it was.');
    out.level = int(c.level);
    if (out.level !== 60) notes.other.push('Level ' + (out.level || 'unknown') + ': the sim works with a level 60 character (base stats and spell ranks of level 60).');
    var upd = str(c.lastUpdatedTimestamp && c.lastUpdatedTimestamp.iso8601, 40);
    out.updated = /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)$/.test(upd) ? upd : '';
    if (c.isOutdated === true) notes.other.push('The armory marks this character as out of date: log in and out once, then import again.');

    // ----- gear -----
    var gear = isObj(c.gear) ? c.gear : {}, setText = {};
    Object.keys(WL.ARMORY_SLOTS).forEach(function (ak) {
      var i = own(gear, ak) ? gear[ak] : null, key = WL.ARMORY_SLOTS[ak], sl = WL.gearSlot(key), id = i ? int(i.id) : 0;
      if (!i || !id) return;
      var name = str(i.name) || 'Item ' + id, listed = own(WL.ITEMS, id) ? WL.ITEMS[id] : null;
      if ((key === 'tabard' || key === 'shirt') && !listed) { notes.items.push(name + ' (' + key + ') is left out: nothing on it counts.'); return; }
      var iv = str(i.inventory_type && i.inventory_type.type, 30).toUpperCase(), slot = own(INV, iv) ? INV[iv] : sl.fits[0], st = itemStats(i.stats);
      if (listed && !WL.gearFits(key, listed)) listed = null;
      if (!listed && sl.fits.indexOf(slot) < 0) { notes.items.push(name + ': a Warlock cannot use it in the ' + sl.name + ' slot; left out.'); return; }
      out.items++;
      var suffix = arr(i.bonus_list).length > 0, entry = null, diff = [];
      if (listed) {
        if (suffix && !sameStats(listed.stats, st.stats)) listed = null;          // a random "of …" version with other stats than the listed one
        else if (!suffix && Object.keys(st.stats).length) {
          diff = WL.GEAR_STAT_KEYS.filter(function (k) { var a = st.stats[k] || 0, b = +listed.stats[k] || 0; return Math.abs(a - b) >= 0.011 && (a > b || !arr(i.spells).length); });
          if (diff.length) notes.items.push(listed.name + ': the armory shows ' + (statsText(st.stats) || 'no stats') + ', the sim\'s list ' + (statsText(listed.stats) || 'no stats') + '. The listed numbers are used.');
        }
      }
      if (listed) entry = { id: id };
      else {
        var by = suffix ? listedByName(name, slot, st.stats) : null;
        if (by) { entry = { id: by }; listed = WL.ITEMS[by]; }
      }
      if (!entry) {                                       // not in the list: an entry of its own with the armory's stats
        var it = { name: name, slot: slot, stats: st.stats, id: id }, q = str(i.quality && i.quality.type, 20).toUpperCase(), w = int(i.item_subclass && i.item_subclass.id), not = [];
        if (own(QUALITY, q)) it.quality = QUALITY[q];
        if ((key === 'mainHand' || key === 'ranged') && own(WEAPON, w)) it.weapon = WEAPON[w];
        arr(i.spells).slice(0, 10).forEach(function (s) {
          var d = str(s && s.description, 200), e = WL.armoryEquipText(d);
          if (e) Object.keys(e.stats).forEach(function (k) { it.stats[k] = r2((it.stats[k] || 0) + e.stats[k]); }); else if (d) not.push(d);
        });
        entry = { custom: it };
        notes.items.push(name + ': not in the sim\'s list' + (suffix ? ' with these stats' : '') + '; put in with the armory\'s stats (' + (statsText(it.stats) || 'none the sim uses') + ').' +
          (not.length ? ' Not simulated: ' + not.join(' ') : '') + (st.other.length ? ' Unknown stats: ' + st.other.join(', ') + '.' : ''));
      } else out.itemsKnown++;
      out.slots[key] = entry;
      var sid = i.set ? int(i.set.id) : 0;
      if (sid) setText[sid] = { name: str(i.set.name, 60), effects: arr(i.set.effects) };

      // ----- its enchants -----
      arr(i.enchantments).slice(0, 6).forEach(function (e) {
        var eid = int(e && e.enchantment_id), es = e && e.enchantment_slot, text = str(e && e.display_string, 160), src = e && isObj(e.source_item) ? e.source_item : {};
        var perm = es && (es.id === 0 || es.type === 'PERMANENT');
        if (!perm) {                                      // a stone or oil on the weapon
          var nm = str(src.name, 60) || text, sid2 = int(src.id), stone = sid2 === 13603 || /spellstone/i.test(nm + ' ' + text) ? 'spellstone' : sid2 === 13701 || /firestone/i.test(nm + ' ' + text) ? 'firestone' : null;
          if (stone) { out.stone = stone; if (sid2 !== 13603 && sid2 !== 13701) notes.other.push(nm + ': the sim uses the Major ' + (stone === 'spellstone' ? 'Spellstone' : 'Firestone') + '.'); }
          else if (nm) notes.other.push(nm + ' (temporary, on the ' + sl.name + ') is left out: choose oils under Consumables.');
          return;
        }
        out.enchantCount++;
        if (!sl.enchant) { notes.enchants.push((text || 'Enchant ' + eid) + ' on ' + name + ': this slot takes no enchant in the sim; left out.'); return; }
        if (eid && own(WL.ENCHANTS, eid)) { out.enchants[key] = { id: eid }; out.enchantsKnown++; return; }
        var ce = WL.armoryEnchantText(text); ce.id = eid;
        if (ce.name === 'Enchant' && str(src.name)) ce.name = str(src.name);
        out.enchants[key] = { custom: ce };
        notes.enchants.push(ce.name + ' (' + sl.name + '): not in the sim\'s list; ' + (Object.keys(ce.stats).length ? 'counted as ' + statsText(ce.stats) + '.' : 'no stat the sim uses.'));
      });
    });
    if (WL.gearOffHandBlocked(out) && (out.slots.offHand || out.enchants.offHand)) {
      if (out.slots.offHand) { out.items--; if (!out.slots.offHand.custom) out.itemsKnown--; }
      delete out.slots.offHand; delete out.enchants.offHand;
      notes.items.push('The off hand is left out: the main hand is a two-handed weapon.');
    }
    // Set bonuses whose spell power the armory words differently from the sim's data.
    WL.gearSets(out).forEach(function (s) {
      var t = own(setText, s.id) ? setText[s.id] : null; if (!t) return;
      s.bonuses.forEach(function (b) {
        if (!b.on || !b.stats || !b.stats.sp) return;
        t.effects.forEach(function (e) {
          if (int(e && e.required_count) !== b.n) return;
          var m = /by magical spells and effects by up to (\d+)/i.exec(str(e.display_string, 300));
          if (m && +m[1] !== b.stats.sp) { out.setDiff.push({ name: s.name, n: b.n, armory: +m[1], sim: b.stats.sp }); notes.items.push(s.name + ' (' + b.n + '): the armory says +' + m[1] + ' spell power, the sim\'s data +' + b.stats.sp + '.'); }
        });
      });
    });

    // ----- talents -----
    var TREES = ['affliction', 'demonology', 'destruction'], byName = {}, spent = 0;
    WL.TALENTS.forEach(function (t) { byName[t.name.toLowerCase()] = t.key; });
    arr(c.specs).slice(0, 6).forEach(function (sp) {
      arr(sp && sp.talents).slice(0, 60).forEach(function (t) {
        var id = int(t && t.id), n = str(t && t.name, 60), rank = int(t && t.rank), k = own(TALENT_IDS, id) ? TALENT_IDS[id] : own(byName, n.toLowerCase()) ? byName[n.toLowerCase()] : null, T = k && WL.TALENT_BY_KEY[k];
        if (!rank) return;
        if (!T) { notes.talents.push((n || 'Talent ' + id) + ' (' + rank + '): the sim does not know this talent.'); return; }
        if (rank > T.ranks) { notes.talents.push(T.name + ': ' + rank + ' points on the armory, ' + T.ranks + ' is the most in the sim.'); rank = T.ranks; }
        out.talents[k] = Math.max(out.talents[k] || 0, rank);
      });
    });
    Object.keys(out.talents).forEach(function (k) { out.points[TREES.indexOf(WL.TALENT_BY_KEY[k].tree)] += out.talents[k]; spent += out.talents[k]; });
    if (!spent) notes.talents.push('The armory shows no talents.');
    else if (spent !== 51) notes.talents.push(spent + ' of 51 talent points are known.');

    // ----- the armory's numbers -----
    var NAMES = { INTELLECT: 'int', STAMINA: 'sta', SPIRIT: 'spi', SPELLPOWER: 'sp', CRITICALSTRIKE: 'crit', HASTE: 'haste', MANAREGEN: 'regen', HEALTH: 'health', MANA: 'mana' };
    arr(c.stats && c.stats.groups).forEach(function (g) {
      arr(g && g.stats).forEach(function (s) { var e = str(s && s['enum'], 30), v = s && s.value && s.value.value; if (own(NAMES, e) && typeof v === 'number' && isFinite(v)) out.stats[NAMES[e]] = v; });
    });
    if (!out.items) notes.other.push('The armory shows no gear for this character: log in and out once, then import again.');
    return out;
  };

  // ---------- talents → a build ----------
  // → { key, build: null, closest, shared } when a build on the sheet (built-in first) has exactly these talents; else a build
  // of your own made from the closest built-in one (most shared points): its rotation, demon and stone with these talents.
  WL.armoryBuild = function (talents, name) {
    var t = {}, total = 0; Object.keys(talents || {}).forEach(function (k) { if (talents[k] > 0) { t[k] = talents[k]; total += talents[k]; } });
    if (!total) return null;
    var same = function (b) { var ks = Object.keys(b.talents).filter(function (k) { return b.talents[k] > 0; }); return ks.length === Object.keys(t).length && ks.every(function (k) { return b.talents[k] === t[k]; }); };
    var share = function (b) { return Object.keys(t).reduce(function (n, k) { return n + Math.min(t[k], b.talents[k] || 0); }, 0); };
    var all = WL.BUILDS.slice().sort(function (a, b) { return (a.custom ? 1 : 0) - (b.custom ? 1 : 0); }), hit = all.filter(same)[0];
    if (hit) return { key: hit.key, short: hit.short, build: null, closest: hit.key, shared: total, notes: [] };
    var src = null, best = -1; WL.BUILDS.forEach(function (b) { if (!b.custom && share(b) > best) { best = share(b); src = b; } });
    var copy = function (x) { return x ? JSON.parse(JSON.stringify(x)) : undefined; }, notes = [];
    var b = { short: (str(name, 32) || 'Armory') + ' (armory)', talents: t, pet: src.pet || null, sacrifice: src.sacrifice || null, oil: src.oil, rotation: src.rotation.slice(), params: copy(src.params), timeline: copy(src.timeline),
      rules: copy(src.rules), groups: copy(src.groups), vars: copy(src.vars), actWhen: copy(src.actWhen), ranks: copy(src.ranks), gearOf: src.key };   // ranks: round 317
    // What these talents do not allow goes out of the priority.
    var okAct = function (a) {
      var m = /^rule:(\d+)$/.exec(a), r = m && b.rules && b.rules[+m[1]], s = r && WL.SPELLS[r.spell];
      if (m) return !!r && !(s && s.talent && !t[s.talent]);
      return (WL.ACTION_TALENTS[a] || []).every(function (x) { return t[x]; });
    };
    var gone = [], label = function (a) { var A = WL.actionOf(a, b); return A ? A.label.replace(/_/g, '…') : a; };
    b.rotation = b.rotation.filter(function (a) { if (/^group:/.test(a) || okAct(a)) return true; gone.push(label(a)); return false; });
    Object.keys(b.groups || {}).forEach(function (g) { b.groups[g] = b.groups[g].filter(function (a) { if (okAct(a)) return true; gone.push(label(a)); return false; }); });
    if (b.timeline) b.timeline = b.timeline.filter(function (e) { var s = WL.SPELLS[e.k]; return !(s && s.talent && !t[s.talent]); });
    if (b.sacrifice && !t.demonicSacrifice) { b.sacrifice = null; notes.push('no demon sacrificed (no Demonic Sacrifice)'); }
    if (b.sacrifice && b.pet && !t.demonicPact) { b.sacrifice = null; notes.push('the demon stays out, none sacrificed (no Demonic Pact)'); }
    if (!b.pet && !b.sacrifice) { b.pet = 'succubus'; notes.push('Succubus out'); }
    if (gone.length) notes.push('taken out of the priority: ' + gone.join(', '));
    if (!WL.expandGroups(b).some(function (a) { var A = WL.actionOf(a, b); return A && A.filler; })) { b.rotation.push('shadowBolt'); notes.push('Shadow Bolt added as the filler'); }
    b.params = WL.cleanParams(b.params, WL.actionsInUse(b));
    if (b.actWhen && WL.dropUnusedActWhen) WL.dropUnusedActWhen(b);
    return { key: null, short: b.short, build: b, closest: src.key, closestShort: src.short, shared: best, notes: notes };
  };

  // ---------- armory sheet vs the sim's ----------
  // The sim's character sheet from the gear in `cfg` with this race and these talents: no raid buffs, boss debuffs, consumables,
  // stone or demon (as the armory shows a character).
  WL.armorySheet = function (cfg, race, talents) {
    var c = JSON.parse(JSON.stringify(cfg)), off = function (o) { Object.keys(o || {}).forEach(function (k) { o[k].on = false; }); };
    off(c.buffs); off(c.debuffs); off(c.consumables); c.gearMode = null; c.gearBuilder = { on: false, slots: {}, enchants: {}, manual: {} }; c.fight.zone = ''; c.fight.bossType = ''; delete c.extra;   // the gear is in c.gear; no item effects (a Use before the pull)
    var st = WL.computeStats({ key: 'armory', talents: talents || {}, pet: null, sacrifice: null, oil: 'none', rotation: [] }, race, c), cb = c.combat;
    return { int: st.int, sta: st.sta, spi: st.spi, sp: st.sp, crit: st.critPct, haste: st.hastePct, regen: 2.5 * WL.spiritRegen2s(cb, st.spi) + st.mp5, mp5: st.mp5, health: st.maxHealth, mana: st.maxMana };
  };
  // Rows of the table: [{ k, name, armory, sim, diff, flag, note, d }]; flag = the two should be equal and are not.
  var ROWS_CMP = [['int', 'Intellect', 0, 1.5], ['sta', 'Stamina', 0, 1.5], ['spi', 'Spirit', 0, 1.5], ['sp', 'Spell power', 0, 1.5], ['crit', 'Crit %', 2, 0.05], ['haste', 'Haste %', 2, 0.05], ['regen', 'Mana per 5 s', 1, 1.5], ['health', 'Health', 0, 15], ['mana', 'Mana', 0, 16]];
  WL.armoryCompare = function (a, sim, r) {
    r = r || {}; var bad = r.items !== r.itemsKnown || r.enchantCount !== r.enchantsKnown, gap = (r.setDiff || []).reduce(function (n, s) { return n + s.armory - s.sim; }, 0);
    return ROWS_CMP.filter(function (x) { return a[x[0]] != null && isFinite(a[x[0]]); }).map(function (x) {
      var k = x[0], o = { k: k, name: x[1], d: x[2], armory: a[k], sim: sim[k], diff: a[k] - sim[k], flag: false, note: '' };
      var far = Math.abs(o.diff) >= x[3], general = 'A buff or aura at logout' + (bad ? ', or an item or enchant the list does not have.' : ', or a number that is newer than the sim\'s.');
      if (k === 'crit') o.note = far ? 'Not the same number: the armory\'s is not your spell crit, which also has the Warlock\'s base crit and crit from Intellect.' : '';
      else if (!far) o.note = '';
      else if (k === 'sp' && gap && Math.abs(o.diff - gap) < x[3]) { o.flag = true; o.note = (r.setDiff.map(function (s) { return s.name + ' (' + s.n + ') gives ' + s.armory + ' on the armory, ' + s.sim + ' in the sim\'s data.'; }).join(' ')); }
      else if (k === 'sp') { o.flag = true; o.note = general + ' Demonic Knowledge (a demon out) is not in the sim\'s number here.'; }
      else if (k === 'regen') { o.flag = true; o.note = 'Regeneration from Spirit while not casting, plus mana per 5 s from gear. The sim uses the rate public log studies (Forever) measured: 6.25 + an eighth of your Spirit a second above 50 Spirit, a quarter of your Spirit a second up to 50 (the armory cuts its number down to a whole one).'; }
      else if (k === 'haste') { o.flag = true; o.note = 'A temporary haste effect at logout (a Spellstone is not in the sim\'s number here), or gear the list does not have.'; }
      else if (k === 'mana' && Math.abs(o.diff) < 0.02 * o.armory) { o.flag = true; o.note = 'Percentage bonuses to mana (talents, race) add up a little differently.'; }
      else if (k === 'health' || k === 'mana') { o.flag = true; o.note = 'Follows from ' + (k === 'health' ? 'Stamina' : 'Intellect') + ' and percentage bonuses.'; }
      else { o.flag = true; o.note = general; }
      return o;
    });
  };
  // What to add by hand to the gear so that the sheet reads like the armory ("Use the armory's numbers"): Intellect, Spirit,
  // Stamina and spell power only, before the percentage bonuses of race and talents.
  WL.armoryManual = function (rows, race, talents) {
    var out = {}, ra = WL.RACES[race] || { racials: [] }, spiPct = ra.racials.reduce(function (n, x) { return n + (x.effect === 'spiritPct' ? x.value : 0); }, 0);
    var staPct = WL.talentValue({ talents: talents || {} }, 'demonicEmbrace', 'staPct'), per = { int: 1, sp: 1, spi: 1 + spiPct / 100, sta: 1 + staPct / 100 };
    rows.forEach(function (o) { if (o.flag && own(per, o.k)) { var v = Math.round(o.diff / per[o.k]); if (v) out[o.k] = v; } });
    return out;
  };

  // ---------- the bookmarklet's code in the address: #armory=<code> ----------
  // "1." + base64url(deflated JSON), "0." + base64url(JSON) where the browser cannot compress — as share links.
  var MAX_CODE = 60000, MAX_JSON = 1e6;
  WL.armoryFromHash = function (hash) { var m = /^#armory=([01]\.[A-Za-z0-9_-]+)$/.exec(String(hash || '')); return m ? m[1] : null; };
  function b64u(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  WL.armoryEncode = function (x, noZip) {
    var bytes = new TextEncoder().encode(JSON.stringify(WL.armoryExtract(x)));
    if (noZip || !WL.canZipShare()) return Promise.resolve('0.' + b64u(bytes));
    return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(function (b) { return '1.' + b64u(new Uint8Array(b)); });
  };
  function readAll(stream) {                              // a stream's bytes, at most MAX_JSON of them
    var rd = stream.getReader(), parts = [], n = 0;
    return (function next() {
      return rd.read().then(function (r) {
        if (r.done) { var a = new Uint8Array(n), at = 0; parts.forEach(function (p) { a.set(p, at); at += p.length; }); return a; }
        n += r.value.length; if (n > MAX_JSON) { rd.cancel(); throw new Error('too big'); }
        parts.push(r.value); return next();
      });
    })();
  }
  WL.armoryDecode = function (code) {
    var bad = function () { return new Error('The armory import in the address is damaged: use the bookmark on the armory page again.'); }, m = /^([01])\.([A-Za-z0-9_-]+)$/.exec(String(code || '')), bytes;
    if (!m || m[2].length > MAX_CODE) return Promise.reject(bad());
    try { var s = atob(m[2].replace(/-/g, '+').replace(/_/g, '/')); bytes = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i); } catch (e) { return Promise.reject(bad()); }
    var p = Promise.resolve(bytes);
    if (m[1] === '1') {
      if (!WL.canZipShare()) return Promise.reject(new Error('This browser cannot open that import: paste the page source instead.'));
      try {
        var z = new DecompressionStream('deflate-raw'), w = z.writable.getWriter(), quiet = function () {};
        w.write(bytes).catch(quiet); w.close().catch(quiet); p = readAll(z.readable);
      } catch (e2) { return Promise.reject(bad()); }
    }
    return p.then(function (b) { return WL.armoryExtract(JSON.parse(new TextDecoder().decode(b))); }).catch(function () { throw bad(); });
  };
  // The bookmark: on the armory page it reduces the page's own data (the text of WL.armoryReduce) and opens the sim with it.
  WL.ARMORY_MARK = '(async function(){try{var R=%R%,s=window.characterProfileInitialState;if(location.hostname!=="worldofwarcraft.blizzard.com"||!s||!s.character){throw 0;}' +
    'var b=new TextEncoder().encode(JSON.stringify(R(s))),v="0.",t="",i;' +
    'try{b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());v="1.";}catch(e){}' +
    'for(i=0;i<b.length;i++){t+=String.fromCharCode(b[i]);}' +
    't=%U%+"#armory="+v+btoa(t).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");if(!window.open(t)){location.href=t;}' +
    '}catch(e){alert("Open your character on the official armory first, then click this bookmark.");}})()';
  WL.armoryBookmarklet = function (siteUrl) {
    var fn = WL.armoryReduce.toString().replace(/\s*\n\s*/g, ' '), js = WL.ARMORY_MARK.replace('%R%', function () { return fn; }).replace('%U%', function () { return JSON.stringify(siteUrl); });
    return 'javascript:' + encodeURIComponent(js);
  };

  // ---------- through the relay (off while WL.ARMORY_RELAY is empty) ----------
  WL.ARMORY_ERRORS = { 'not-found': 'The armory has no such character. Check the link; a character shows up some time after logging out.', 'private': 'The armory does not show this character (it may be hidden, or its data is not public).',
    busy: 'Too many imports right now: wait a minute and try again, or paste the page source below.', armory: 'The armory did not answer: try again later, or paste the page source below.', timeout: 'That took too long: try again, or paste the page source below.',
    blocked: 'The import service cannot be reached from here: paste the page source below instead.', link: 'That is not a character link of the official armory.' };
  WL.armoryFetch = function (text, opt) {
    opt = opt || {}; var link = WL.armoryParseLink(text), f = opt.fetch || (typeof fetch !== 'undefined' ? fetch : null), say = function (k) { var e = new Error(WL.ARMORY_ERRORS[k]); e.code = k; return e; };
    if (!link) return Promise.reject(say('link'));
    if (!WL.ARMORY_RELAY || !f) return Promise.reject(say('blocked'));
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, late = false, timer;
    var wait = new Promise(function (ok, no) { timer = setTimeout(function () { late = true; if (ctl) ctl.abort(); no(say('timeout')); }, opt.timeout || 15000); });
    var go = f(WL.ARMORY_RELAY + '?u=' + encodeURIComponent(link.url), { credentials: 'omit', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (r.status === 404) throw say('not-found');
      if (r.status === 451) throw say('private');
      if (r.status === 403) throw say('blocked');
      if (r.status === 429) throw say('busy');
      if (!r.ok) throw say('armory');
      return r.text();
    }).then(function (t) { return WL.armoryExtract(t); }, function (e) { throw e && e.code && own(WL.ARMORY_ERRORS, e.code) ? e : say(late ? 'timeout' : 'blocked'); });
    return Promise.race([go, wait]).then(function (x) { clearTimeout(timer); return x; }, function (e) { clearTimeout(timer); throw e; });
  };
})();
