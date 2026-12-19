// Round 299 tests — import from the official armory (user: "implement a way for people to import their character through their
// official armory link … it should take the gear and enchants, talents, stats").
//  * app/armory.js: links, reading the page source, gear / enchants / stone / race / talents, build match, sheet comparison, the
//    bookmark's code (#armory=), the relay client (off).
//  * tools/armory-relay.js: the same trimming, the link check, the origin check.
//  * classic.html / app/app.js: the dialog and its ways in. The character here is made up.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function thrown(fn) { try { fn(); } catch (e) { return e; } return null; }
  function st(o) { return Object.keys(o).map(function (k) { return { type: { type: k, name: k }, value: o[k], is_equip_bonus: true }; }); }
  function perm(id, text) { return { display_string: 'Enchanted: ' + text, enchantment_id: id, enchantment_slot: { id: 0, type: 'PERMANENT' }, source_item: { id: 1, name: 'Enchant' } }; }
  function item(id, name, inv, stats, o) { return Object.assign({ id: id, name: name, quality: { type: 'RARE' }, inventory_type: { type: inv }, item_subclass: { id: 1 }, stats: st(stats || {}), enchantments: [], spells: [], media: { x: 1 } }, o || {}); }
  var ID_OF = {}; Object.keys(WL.ARMORY_TALENT_IDS).forEach(function (id) { ID_OF[WL.ARMORY_TALENT_IDS[id]] = +id; });
  function specs(t, over) {
    return ['affliction', 'demonology', 'destruction'].map(function (tr) {
      var l = Object.keys(t).filter(function (k) { return WL.TALENT_BY_KEY[k].tree === tr; }).map(function (k) { return { id: ID_OF[k], name: WL.TALENT_BY_KEY[k].name, rank: t[k], description: 'x', icon: { url: 'x' } }; });
      return { active: true, id: tr, name: tr, spentPoints: l.length, talents: l.concat((over || {})[tr] || []) };
    });
  }
  var WRACK = WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0];
  function stat(e, v) { return { enum: e, slug: e, value: { type: 'WHOLE', value: v }, details: { base: { value: 1 } } }; }
  function character(o) {
    return Object.assign({ name: 'Tester', surname: 'Madeup', slug: 'tester-madeup', region: 'eu', level: 60, race: { id: 7, enum: 'GNOME', name: 'Gnome' }, 'class': { id: 9, enum: 'WARLOCK', name: 'Warlock' }, faction: { enum: 'ALLIANCE' },
      ruleset: { name: 'PvP' }, lastUpdatedTimestamp: { epoch: 1, iso8601: '2026-11-20T10:00:00Z' }, guild: { name: 'Nobody' }, gear: gear(), specs: specs(WRACK.talents),
      stats: { basic: { primary: [stat('HEALTH', 3000), stat('MANA', 5000)] }, groups: [{ name: 'A', stats: [stat('INTELLECT', 150), stat('STAMINA', 120)] }, { name: 'B', stats: [stat('SPELLPOWER', 160), stat('MANAREGEN', 110), stat('CRITICALSTRIKE', 1.41), stat('HASTE', 0)] }], overview: [stat('SPIRIT', 140), stat('INTELLECT', 150)] } }, o || {});
  }
  function gear() {
    return {
      head: item(18727, 'Crimson Felt Hat', 'HEAD', { INTELLECT: 10, STAMINA: 8, SPELL_POWER: 30, SPIRIT: 10 }),
      back: item(272411, 'Arcanoweave Cloak', 'CLOAK', { INTELLECT: 8, HIT_RATING: 10, SPELL_POWER: 16 }, { enchantments: [perm(884, 'Armor +60')] }),
      chest: item(280057, 'Robes of Dark Summons', 'ROBE', { STAMINA: 14, HIT_RATING: 18, SPELL_POWER: 21 }, { enchantments: [perm(8492, 'Spell Power +6 and Armor +40')] }),
      leftFinger: item(22433, 'Don Mauricio\'s Band of Domination', 'FINGER', { STAMINA: 10, CRIT_RATING: 14, SPELL_POWER: 11 }),
      rightFinger: item(12543, 'Songstone of Ironforge', 'FINGER', { INTELLECT: 7, SPELL_POWER: 18, SPELL_PENETRATION: 2 }),
      leftTrinket: item(272438, 'Weakness Analyzer', 'TRINKET', { SPELL_POWER: 18 }, { spells: [{ spell: { id: 1 }, description: 'Use: Increases your critical strike chance.' }] }),
      rightTrinket: item(12930, 'Briarwood Reed', 'TRINKET', {}, { spells: [{ description: 'Equip: Increases damage and healing done by magical spells and effects by up to 15. This effect is doubled in Marsh and Swamp areas.' }] }),
      wrist: item(13409, 'Tearfall Bracers of Shadow Wrath', 'WRIST', { SHADOW_RESISTANCE: 11, BONUS_STAT_SHADOW_DAMAGE_DONE: 22 }, { bonus_list: [13062], enchantments: [perm(929, 'Stamina +7')] }),
      tabard: item(5976, 'Guild Tabard', 'TABARD', {}),
      weapon: item(17780, 'Blade of Eternal Darkness', 'WEAPONMAINHAND', { SPELL_POWER: 62 }, { quality: { type: 'EPIC' }, enchantments: [perm(8217, 'Revelation'),
        { display_string: 'Spellstone 3', enchantment_id: 8061, enchantment_slot: { id: 8 }, source_item: { id: 13603, name: 'Major Spellstone' } }] }),
      offhand: item(22253, 'Tome of the Lost', 'HOLDABLE', { INTELLECT: 7, STAMINA: 8, SPELL_POWER: 18 }),
    };
  }
  function state(o) { return { character: character(o), summary: {}, supportedArmoryTabs: [] }; }
  function page(s) {
    return '<!doctype html><html><head><script>var other = {"a": "}"};<' + '/script><script id="character-profile-mount-initial-state">var characterProfileInitialState = ' + JSON.stringify(s).replace(/</g, '\\u003c') + ';<' + '/script></head><body>x</body></html>';
  }
  function cfgWith(r) { var c = JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)); c.gearMode = null; c.gearBuilder = { on: true, slots: r.slots, enchants: r.enchants, manual: {} }; var s = WL.gearSheet(c.gearBuilder, c).sheet; Object.keys(s).forEach(function (k) { c.gear[k] = s[k]; }); c.gear.critIncludesAll = false; return c; }

  T.run('round 299: links', function () {
    T.group('round 299: armory links');
    var ok = function (s) { var l = WL.armoryParseLink(s); return l ? l.region + ' ' + l.slug : null; }, B = 'https://worldofwarcraft.blizzard.com';
    T.eq(ok(B + '/en-us/forever/eu/armory/character/tester-madeup'), 'eu tester-madeup', 'a link with its locale');
    T.eq(ok('  ' + B + '/forever/us/armory/character/tester-madeup/  '), 'us tester-madeup', 'without a locale, with a slash and spaces around');
    T.eq(ok('worldofwarcraft.blizzard.com/de-de/forever/eu/armory/character/tester-madeup?x=1#y'), 'eu tester-madeup', 'without https, with a query');
    T.eq(WL.armoryParseLink('http://worldofwarcraft.blizzard.com/fr-fr/forever/eu/armory/character/t%C3%A9ster-m').url, B + '/en-us/forever/eu/armory/character/t%C3%A9ster-m', 'rebuilt: https, the English page, the name kept');
    [['javascript:alert(1)//worldofwarcraft.blizzard.com/forever/eu/armory/character/a-b', 'javascript:'], ['https://worldofwarcraft.blizzard.com.evil.example/forever/eu/armory/character/a-b', 'a lookalike host (suffix)'],
      ['https://evil.example/worldofwarcraft.blizzard.com/forever/eu/armory/character/a-b', 'the host in a path'], ['https://worldofwarcraft-blizzard.com/forever/eu/armory/character/a-b', 'a lookalike host'],
      ['https://worldofwarcraft.blizzard.com@evil.example/forever/eu/armory/character/a-b', 'user info'], ['https://x@worldofwarcraft.blizzard.com/forever/eu/armory/character/a-b', 'user info on the right host'], [B + ':8443/forever/eu/armory/character/a-b', 'a port'],
      ['https://sub.worldofwarcraft.blizzard.com/forever/eu/armory/character/a-b', 'a subdomain'], [B + '/en-us/character/eu/realm/name', 'another path'], [B + '/forever/xx/armory/character/a-b', 'an unknown region'], [B + '/forever/eu/armory/character/a-b/pvp', 'a longer path'],
      [B + '/forever/eu/armory/character/a%2Fb', 'a hidden slash'], [B + '/forever/eu/armory/character/..%2F..', 'dots'], [B + '/forever/eu/armory/character/<b>', 'markup'], ['https:\\\\worldofwarcraft.blizzard.com\\forever\\eu\\armory\\character\\a-b', 'backslashes'],
      ['ftp://worldofwarcraft.blizzard.com/forever/eu/armory/character/a-b', 'ftp'], ['', 'nothing'], [null, 'null'], ['WFG1:abc', 'a code'], [B + '/forever/eu/armory/character/' + new Array(400).join('a'), 'too long']].forEach(function (x) { T.eq(ok(x[0]), null, 'refused: ' + x[1]); });
  });

  T.run('round 299: reading', function () {
    T.group('round 299: reading the page');
    var s = state({ guild: { name: 'a } b { "quoted" \\ </' + 'script><script>alert(1)</' + 'script> ;' } });
    s.character.gear.head.name = 'Hat } of {"x"} \\" </' + 'script>';
    var a = WL.armoryExtract(page(s));
    T.eq(a.character.gear.head.name, 'Hat } of {"x"} \\" </' + 'script>', 'braces, quotes, backslashes and script tags inside strings');
    var raw = '<script>var characterProfileInitialState = ' + JSON.stringify(s) + ';<' + '/script>';
    T.eq(WL.armoryExtract(raw).character.gear.head.name, s.character.gear.head.name, 'the same with the tags left as they are');
    T.eq(JSON.stringify(WL.armoryExtract(JSON.stringify(s))), JSON.stringify(a), 'bare JSON reads the same');
    T.eq(JSON.stringify(WL.armoryExtract(s)), JSON.stringify(a), 'and the object itself');
    T.eq(JSON.stringify(WL.armoryExtract(a)), JSON.stringify(a), 'reducing a reduced character changes nothing');
    T.eq(WL.armoryExtract('<html><script id="model" type="application/json">' + JSON.stringify({ a: { b: s } }) + '<' + '/script>').character.name, 'Tester', 'from the model script');
    T.eq(WL.armoryExtract('x characterProfileInitialState = {broken; ' + page(s)).character.name, 'Tester', 'a broken first mention is passed over');
    T.ok(!/guild|Nobody|media|faction|epoch/.test(JSON.stringify(a)), 'only what is needed is kept');
    T.ok(JSON.stringify(a).length < 8000, 'and it is small');
    var msg = function (t) { var e = thrown(function () { WL.armoryExtract(t); }); return e ? e.code : 'no error'; };
    T.eq(msg(''), 'empty', 'nothing pasted'); T.eq(msg('hello there'), 'text', 'some text'); T.eq(msg('<html><head></head></html>'), 'none', 'another page');
    T.eq(msg(page(s).slice(0, 900)), 'damaged', 'a page cut off'); T.eq(msg('{"character": {"gear": '), 'damaged', 'broken JSON'); T.eq(msg({ a: 1 }), 'none', 'an object without a character'); T.eq(msg(new Array(6000003).join('x')), 'big', 'far too long');
    T.ok(!/\beval\b|new Function|innerHTML|document\./.test(src('../app/armory.js') || ' '), 'no eval and no page elements in app/armory.js');
    T.ok(WL.armoryLooksLike(page(s)) && !WL.armoryLooksLike('WFS1:abc'), 'an armory page is recognised');
  });

  T.run('round 299: character', function () {
    T.group('round 299: the character');
    var r = WL.armoryToSim(page(state()));
    T.eq([r.name, r.region, r.ruleset, r.race, r.level, r.updated].join('|'), 'Tester Madeup|EU|PvP|gnome|60|2026-11-20T10:00:00Z', 'who it is');
    T.eq(JSON.stringify(r.slots), JSON.stringify({ head: { id: 18727 }, back: { id: 272411 }, chest: { id: 280057 }, wrist: { id: 13409 }, finger1: { id: 22433 }, finger2: { id: 12543 }, trinket1: { id: 272438 }, trinket2: { id: 12930 }, mainHand: { id: 17780 }, offHand: { id: 22253 } }), 'items in their slots: left ring / trinket first');
    T.eq(r.items + ' ' + r.itemsKnown, '10 10', 'all ten known, the tabard not counted');
    T.eq(JSON.stringify([r.enchants.chest, r.enchants.wrist, r.enchants.mainHand]), '[{"id":8492},{"id":929},{"id":8217}]', 'enchants by their own ids (Revelation)');
    T.eq(r.enchants.back.custom.name + JSON.stringify(r.enchants.back.custom.stats), 'Armor +60{}', 'an enchant the list does not have: kept by name');
    T.eq(r.enchantCount + ' ' + r.enchantsKnown, '4 3', 'and counted; the stone is no enchant');
    T.eq(r.stone, 'spellstone', 'the Spellstone on the weapon');
    T.ok(r.notes.items.length === 1 && /Guild Tabard/.test(r.notes.items[0]) && r.notes.enchants.length === 1 && !r.notes.talents.length && !r.notes.other.length, 'notes: the tabard and that enchant only');
    T.eq(r.points.join('/'), '35/11/5', 'talent points (Wrack DS)');
    T.eq(JSON.stringify(r.stats), JSON.stringify({ health: 3000, mana: 5000, spi: 140, int: 150, sta: 120, sp: 160, regen: 110, crit: 1.41, haste: 0 }), 'the armory\'s numbers');
    T.ok(thrown(function () { WL.armoryToSim(state({ 'class': { enum: 'MAGE', name: 'Mage' } })); }).code === 'class', 'not a Warlock: refused');
    r = WL.armoryToSim(state({ level: 41, race: { enum: 'DWARF', name: 'Dwarf' }, gear: {}, specs: [], isOutdated: true }));
    T.ok(r.race === null && r.notes.other.length === 4 && /Level 41/.test(r.notes.other.join()) && /Dwarf/.test(r.notes.other.join()) && /out of date/.test(r.notes.other.join()) && /no gear/.test(r.notes.other.join()), 'level, race, out of date, no gear: noted');
    T.eq(r.notes.talents.join(), 'The armory shows no talents.', 'no talents'); T.eq(WL.armoryBuild(r.talents), null, 'and no build');
    T.eq(['HUMAN', 'ORC', 'UNDEAD', 'SCOURGE', 'TROLL'].map(function (e) { return WL.armoryToSim(state({ race: { enum: e } })).race; }).join(), 'human,orc,undead,undead,troll', 'the races');
    T.ok(WL.armoryToSim({ character: { gear: null, 'class': { enum: 'WARLOCK' }, specs: 'x', stats: 5, name: { a: 1 }, level: 'x', race: 3 } }).name === 'Character', 'a character of the wrong shapes does not break it');
  });

  T.run('round 299: gear', function () {
    T.group('round 299: gear');
    var g = gear(), to = function (x) { return WL.armoryToSim(state({ gear: x })); }, r;
    // every item of the list this fixture uses has exactly the armory's stats, with the sim's own rating rates
    T.eq(WL.armoryStat('HIT_RATING', 18).join() + ' ' + WL.armoryStat('CRIT_RATING', 14).join() + ' ' + WL.armoryStat('HASTE_RATING', 20).join(), 'hitPct,1.8 critPct,1 hastePct,2', 'ratings: 10 hit, 14 crit, 10 haste = 1%');
    T.eq(WL.armoryStat('SPELL_PENETRATION', 2).join(), 'pierce,2', 'the armory\'s Spell Piercing is Spell Pierce');
    T.ok(WL.armoryStat('constructor', 1) === null && WL.armoryStat('STRENGTH', 5) === null, 'no other stats');
    r = to({ head: item(999999001, 'Hood <b>of</b> Tests', 'HEAD', { SPELL_POWER: 40, CRIT_RATING: 28, MANA_REGENERATION: 5, ARCANE_RESISTANCE: 9, MYSTERY: 3 }, { quality: { type: 'EPIC' }, spells: [{ description: 'Equip: Increases damage done by Shadow spells and effects by up to 12.' }, { description: 'Equip: Makes you glow.' }] }) });
    T.eq(JSON.stringify(r.slots.head.custom), JSON.stringify({ name: 'Hood <b>of</b> Tests', slot: 'head', stats: { sp: 40, critPct: 2, mp5: 5, shadowSp: 12 }, id: 999999001, quality: 'epic' }), 'an unknown item: the armory\'s stats and its plain Equip lines');
    T.ok(/not in the sim's list/.test(r.notes.items[0]) && /Makes you glow/.test(r.notes.items[0]) && /MYSTERY/.test(r.notes.items[0]) && !/ARCANE/.test(r.notes.items[0]), 'noted, with what is not simulated');
    T.eq(r.items + ' ' + r.itemsKnown, '1 0', 'and counted as not known');
    r = to({ wrist: item(13409, 'Tearfall Bracers of Fiery Wrath', 'WRIST', { BONUS_STAT_FIRE_DAMAGE_DONE: 22 }, { bonus_list: [13099] }) });
    T.eq(JSON.stringify(r.slots.wrist), JSON.stringify({ custom: { name: 'Tearfall Bracers of Fiery Wrath', slot: 'wrist', stats: { fireSp: 22 }, id: 13409, quality: 'rare' } }), 'a random version with other stats than the listed one: the rolled stats');
    r = to({ head: item(10504, 'Green Lens of Shadow Wrath', 'HEAD', { STAMINA: 10, BONUS_STAT_SHADOW_DAMAGE_DONE: 36 }, { bonus_list: [1861] }) });
    T.eq(JSON.stringify(r.slots.head), '{"id":105041861}', 'a random version the list has under its own number');
    r = to({ head: item(18727, 'Crimson Felt Hat', 'HEAD', { INTELLECT: 10, STAMINA: 8, SPELL_POWER: 35, SPIRIT: 10 }) });
    T.ok(r.slots.head.id === 18727 && /\+35 spell power/.test(r.notes.items[0]) && /\+30 spell power/.test(r.notes.items[0]), 'a listed item whose numbers differ: the listed ones, with a note');
    r = to({ weapon: item(812, 'Glowing Brightwood Staff', 'TWOHWEAPON', { SPELL_POWER: 50, INTELLECT: 29, SPIRIT: 9, STAMINA: 15 }, { enchantments: [perm(7662, '+65 Spell Power')] }), offhand: g.offhand });
    T.ok(r.slots.mainHand.id === 812 && r.enchants.mainHand.id === 7662 && !r.slots.offHand && r.items === 1 && /two-handed/.test(r.notes.items.join()), 'a two-hander: no off hand');
    r = to({ weapon: item(999999002, 'New Staff', 'TWOHWEAPON', { SPELL_POWER: 80 }, { item_subclass: { id: 10 } }) });
    T.ok(r.slots.mainHand.custom.slot === 'twoHand' && r.slots.mainHand.custom.weapon === 'staff', 'an unknown staff is two-handed');
    r = to({ weapon: g.weapon, offhand: item(999999003, 'Old Shield', 'SHIELD', { SPELL_POWER: 5 }) });
    T.ok(!r.slots.offHand && /cannot use it/.test(r.notes.items.join()), 'a shield is left out');
    r = to({ head: { name: 'No id' }, chest: null, neck: 5, 'constructor': g.head, __proto__: {} });
    T.eq(r.items, 0, 'empty and odd entries: nothing');
    var w = JSON.parse(JSON.stringify(g.weapon)); w.enchantments = [perm(999991, 'Spell Power +33'), { display_string: 'Firestone 4', enchantment_id: 1, enchantment_slot: { id: 8 }, source_item: { id: 13701, name: 'Major Firestone' } }];
    r = to({ weapon: w });
    T.ok(r.stone === 'firestone' && r.enchants.mainHand.custom.stats.sp === 33 && r.enchants.mainHand.custom.id === 999991, 'a Firestone; an unknown enchant with spell power counts');
    w.enchantments = [{ display_string: 'Brilliant Wizard Oil', enchantment_id: 2, enchantment_slot: { id: 8 }, source_item: { id: 20749, name: 'Brilliant Wizard Oil' } }];
    r = to({ weapon: w }); T.ok(r.stone === null && !r.enchants.mainHand && /Wizard Oil/.test(r.notes.other.join()), 'an oil: noted, no stone');
    var rr = JSON.parse(JSON.stringify(g.leftFinger)); rr.enchantments = [perm(8492, 'x')]; r = to({ leftFinger: rr }); T.ok(!r.enchants.finger1 && /takes no enchant/.test(r.notes.enchants.join()), 'an enchant on a ring: left out');
    var ET = function (t) { return JSON.stringify(WL.armoryEnchantText('Enchanted: ' + t).stats); };
    T.eq([ET('Spell Power +6 and Armor +40'), ET('+16 Spell Power'), ET('All Stats +4'), ET('Haste +1%'), ET('Spell Hit +10'), ET('Shadow Damage +20'), ET('Mana Regen 4 per 5 sec.'), ET('Intellect +9'), ET('Speed Increase'), ET('Strength +15')].join(' '),
      '{"sp":6} {"sp":16} {"int":4,"spi":4,"sta":4} {"hastePct":1} {"hitPct":1} {"shadowSp":20} {"mp5":4} {"int":9} {} {}', 'enchant texts');
    var set = function (n) { return { set: { item_set: { id: 183, name: 'Dreadmist Raiment' }, effects: [{ required_count: 3, is_active: true, display_string: 'Set: Increases damage and healing done by magical spells and effects by up to ' + n + '.' }] } }; };
    var three = function (n) { return { hand: item(16705, 'Dreadmist Wraps', 'HAND', { INTELLECT: 9, STAMINA: 13, HIT_RATING: 10, SPIRIT: 14 }, set(n)), shoulder: item(16701, 'Dreadmist Mantle', 'SHOULDER', { INTELLECT: 15, STAMINA: 14, SPELL_POWER: 11 }, set(n)), waist: item(16702, 'Dreadmist Belt', 'WAIST', { INTELLECT: 14, STAMINA: 10, SPELL_POWER: 9, SPELL_PENETRATION: 1, SPIRIT: 9 }, set(n)) }; };
    var SP3 = WL.ITEM_SETS[183].bonuses.filter(function (b) { return b.n === 3; })[0].stats.sp;
    r = to(three(SP3)); T.eq(r.setDiff.length, 0, 'a set bonus as in the sim\'s data');
    r = to(three(SP3 + 6)); T.eq(JSON.stringify(r.setDiff), JSON.stringify([{ name: 'Dreadmist Raiment', n: 3, armory: SP3 + 6, sim: SP3 }]), 'a set bonus with another number: noted');
  });

  T.run('round 299: talents and build', function () {
    T.group('round 299: talents and build');
    T.eq(Object.keys(ID_OF).sort().join(), WL.TALENTS.map(function (t) { return t.key; }).sort().join(), 'every talent of the sim has its armory id');
    WL.BUILDS.forEach(function (b) {
      if (b.custom) return;
      var r = WL.armoryToSim(state({ specs: specs(b.talents) })), m = WL.armoryBuild(r.talents, r.name);
      T.ok(m.key === b.key && !m.build, b.short + ': its own talents are recognised');
    });
    var r = WL.armoryToSim(state({ specs: [{ id: 'affliction', talents: [{ id: 1, name: 'improved corruption', rank: 4 }, { id: 2, name: 'New Talent', rank: 2 }, { id: ID_OF.suppression, name: 'Unterdrückung', rank: 9 }, { id: ID_OF.wrack, name: 'x', rank: 0 }] }] }));
    T.eq(JSON.stringify(r.talents), '{"improvedCorruption":4,"suppression":5}', 'by id in any language, by name otherwise; ranks checked');
    T.ok(/New Talent \(2\)/.test(r.notes.talents[0]) && /9 points/.test(r.notes.talents[1]) && /9 of 51/.test(r.notes.talents[2]), 'unknown talent, too many points, missing points: noted');
    var t = JSON.parse(JSON.stringify(WRACK.talents)); t.nightfall = 1; t.soulHarvesting = 1;
    var m = WL.armoryBuild(t, 'Tester Madeup');
    T.ok(m.key === null && m.closest === 'wrack_ds' && m.shared === 50 && m.build.rotation.join() === WRACK.rotation.join() && m.build.sacrifice === 'imp' && m.build.gearOf === 'wrack_ds' && m.build.talents.nightfall === 1, 'one point elsewhere: a new build with Wrack DS\'s priority and demon');
    T.eq(WL.validateBuild(m.build).join(), '', 'and it is legal'); T.eq(WL.BUILDS.filter(function (b) { return b.key === 'wrack_ds'; })[0].talents.nightfall, 2, 'the built-in build is untouched');
    var back = WL.decodeBuild(WL.encodeBuild(m.build)); T.ok(back.short === 'Tester Madeup (armory)' && JSON.stringify(back.rotation) === JSON.stringify(m.build.rotation) && JSON.stringify(back.talents) === JSON.stringify(t), 'it goes through a build code');
    // round 307: a 35/11/5 character is exactly Wrack DS again; the 34/11/6 ones (Wrack DS in rounds 302–306): Wrack DS as the
    // closest build, an own build with their talents
    t = JSON.parse(JSON.stringify(WRACK.talents));
    r = WL.armoryToSim(state({ specs: specs(t) })); m = WL.armoryBuild(r.talents, r.name);
    T.ok(r.points.join('/') === '35/11/5' && m.key === 'wrack_ds' && !m.build, 'a 35/11/5 character: exactly Wrack DS');
    t.improvedCorruption = 4; t.cataclysm = 1;
    r = WL.armoryToSim(state({ specs: specs(t) })); m = WL.armoryBuild(r.talents, r.name);
    T.eq(r.points.join('/'), '34/11/6', 'a 34/11/6 character is read');
    T.ok(m.key === null && m.closest === 'wrack_ds' && m.shared === 50 && m.build.gearOf === 'wrack_ds' && m.build.talents.improvedCorruption === 4 && m.build.talents.cataclysm === 1 &&m.build.rotation.join() === WRACK.rotation.join() && JSON.stringify(m.build.rules) === JSON.stringify(WRACK.rules) && JSON.stringify(m.build.actWhen) === JSON.stringify(WRACK.actWhen) && m.build.sacrifice === 'imp', 'it opens an own build copied from Wrack DS, with its own talents');
    T.eq(WL.validateBuild(m.build).join(), '', 'a legal build');
    t = JSON.parse(JSON.stringify(WRACK.talents)); delete t.wrack; delete t.siphonLife; delete t.demonicSacrifice; m = WL.armoryBuild(t, '');
    T.ok(m.build.rotation.indexOf('wrack') < 0 && m.build.rotation.indexOf('siphonLife') < 0 && m.build.rotation[m.build.rotation.length - 1] === 'shadowBolt' && !m.build.sacrifice && m.build.pet, 'talents that are missing: their spells go, Shadow Bolt fills, a demon stays out');
    T.ok(/Shadow Bolt added/.test(m.notes.join()) && /no demon sacrificed/.test(m.notes.join()), 'and that is said');
    T.eq(WL.validateBuild(m.build).filter(function (e) { return !/51 points|needs \d+ point/.test(e); }).join(), '', 'nothing else is wrong with it');
    var own1 = { key: 'custom_x', custom: true, short: 'Mine', talents: { suppression: 5 }, rotation: ['shadowBolt'], oil: 'none' };
    WL.BUILDS.push(own1); T.eq(WL.armoryBuild({ suppression: 5 }).key, 'custom_x', 'your own build with these talents is found too'); WL.BUILDS.pop();
  });

  T.run('round 299: sheet', function () {
    T.group('round 299: the sheets side by side');
    var r = WL.armoryToSim(state()), c = cfgWith(r), s = WL.armorySheet(c, 'gnome', r.talents), before = JSON.stringify(c);
    T.eq(s.int, 110 + 3 + 10 + 8 + 7 + 7, 'Intellect: base + Gnome + items');
    T.near(s.sta, (65 - 1 + 8 + 14 + 10 + 8 + 7) * 1.15, 1e-9, 'Stamina with Demonic Embrace'); T.eq(s.spi, 115 + 10, 'Spirit');
    T.eq(s.sp, 30 + 16 + 21 + 6 + 11 + 18 + 18 + 15 + 62 + 18, 'spell power: no buffs, no stone, no demon');
    T.near(s.crit, 1.7 + s.int / 60 + 1, 0.06, 'crit: base, Intellect, the ring'); T.eq(s.haste, 0, 'no haste (the stone is left out)');
    T.eq(JSON.stringify(c), before, 'the settings are not changed');
    var same = WL.armoryCompare({ int: s.int, sta: Math.round(s.sta), spi: s.spi, sp: s.sp, crit: 1.41, haste: 0 }, s, r);
    T.ok(same.every(function (x) { return !x.flag; }) && same.filter(function (x) { return x.k === 'crit'; })[0].note, 'equal numbers: nothing flagged, the crit line explained');
    T.eq(Object.keys(WL.armoryManual(same, 'gnome', r.talents)).length, 0, 'and nothing to add');
    var rows = WL.armoryCompare({ int: s.int + 31, sta: s.sta + 23, spi: s.spi, sp: s.sp + 6, crit: 9 }, s, Object.assign({}, r, { setDiff: [{ name: 'Dreadmist Raiment', n: 3, armory: 18, sim: 12 }] }));
    T.eq(rows.filter(function (x) { return x.flag; }).map(function (x) { return x.k; }).join(), 'int,sta,sp', 'what differs is flagged'); T.ok(/Dreadmist Raiment \(3\) gives 18/.test(rows.filter(function (x) { return x.k === 'sp'; })[0].note), 'a set bonus explains its spell power');
    T.ok(rows.every(function (x) { return x.k === 'spi' || x.note; }), 'every difference has its line');
    var man = WL.armoryManual(rows, 'gnome', r.talents); T.eq(JSON.stringify(man), '{"int":31,"sta":20,"sp":6}', 'the differences as additions: Stamina before Demonic Embrace');
    c.gearBuilder.manual = man; var sh = WL.gearSheet(c.gearBuilder, c).sheet; Object.keys(sh).forEach(function (k) { c.gear[k] = sh[k]; });
    var s2 = WL.armorySheet(c, 'gnome', r.talents); T.ok(s2.int === s.int + 31 && Math.abs(s2.sta - s.sta - 23) < 0.01 && s2.sp === s.sp + 6, 'with them the sheet reads like the armory');
    T.eq(JSON.stringify(WL.armoryManual([{ k: 'spi', flag: true, diff: 11 }], 'human', {})), '{"spi":10}', 'Spirit before the Human bonus');
  });

  T.async('round 299: hash', function (done) {
    T.group('round 299: the bookmark');
    var G = 'round 299: the bookmark', s = state();
    T.eq(WL.armoryFromHash('#armory=1.abc_-'), '1.abc_-', 'the code in an address'); T.eq([WL.armoryFromHash('#share=1.abc'), WL.armoryFromHash('#armory=2.abc'), WL.armoryFromHash('#armory=1.a+b'), WL.armoryFromHash('')].join(), ',,,', 'nothing else is one');
    T.eq(WL.shareFromHash('#armory=1.abc'), null, 'and it is no share link');
    var bm = WL.armoryBookmarklet('https://xnwlk.github.io/WarlockSIM/'), js = decodeURIComponent(bm.slice(11));
    T.ok(bm.indexOf('javascript:') === 0 && bm.length < 6000 && !/[\n" <>]/.test(bm), 'the bookmark: one short line (' + bm.length + ' characters)');
    T.ok(js.indexOf('https://xnwlk.github.io/WarlockSIM/') > 0 && js.indexOf('characterProfileInitialState') > 0 && !/fetch\(|XMLHttp|cookie|localStorage/.test(js), 'it reads the page\'s data and opens the sim, nothing else');
    T.eq(thrown(function () { new Function(js); }), null, 'and it is valid script');
    var enc = function (zip) { return WL.armoryEncode(s, !zip); };
    enc(false).then(function (code) {
      T.group(G); T.eq(code.slice(0, 2), '0.', 'a plain code');
      return WL.armoryDecode(code).then(function (o) { T.group(G); T.eq(JSON.stringify(o), JSON.stringify(WL.armoryExtract(s)), 'comes back the same'); });
    }).then(function () {
      if (!WL.canZipShare() || typeof Blob === 'undefined') return;
      return enc(true).then(function (code) {
        T.group(G); T.ok(code.slice(0, 2) === '1.' && code.length < 4000, 'a compressed code (' + code.length + ' characters)');
        return WL.armoryDecode(code).then(function (o) { T.group(G); T.eq(WL.armoryToSim(o).slots.mainHand.id, 17780, 'comes back as the character'); });
      });
    }).then(function () {
      var bad = ['', '1.', '0.!!!', '0.eyJhIjoxfQ', '1.AAAA', '0.' + new Array(60002).join('A')];
      return bad.reduce(function (p, b) { return p.then(function () { return WL.armoryDecode(b).then(function () { T.group(G); T.ok(false, 'a damaged code is refused: ' + b.slice(0, 12)); }, function (e) { T.group(G); T.ok(/damaged|browser/.test(e.message), 'a damaged code is refused: ' + b.slice(0, 12)); }); }); }, Promise.resolve());
    }).then(done, function (e) { T.group(G); T.ok(false, 'threw ' + e); done(); });
  });

  T.async('round 299: relay', function (done) {
    var G = 'round 299: the relay'; T.group(G);
    T.eq(WL.ARMORY_RELAY, '', 'off as shipped');
    var link = 'https://worldofwarcraft.blizzard.com/en-us/forever/eu/armory/character/tester-madeup', asked = [], was = WL.ARMORY_RELAY;
    var res = function (status, body) { return function (u) { asked.push(u); return Promise.resolve({ status: status, ok: status === 200, text: function () { return Promise.resolve(body); } }); }; };
    var code = function (f, l, ms) { return WL.armoryFetch(l || link, { fetch: f, timeout: ms || 1000 }).then(function (o) { return o.character.name; }, function (e) { return e.code; }); };
    var want = [];
    code(res(200, '{}')).then(function (c) {
      want.push(c); WL.ARMORY_RELAY = 'https://relay.example/';
      return code(res(200, JSON.stringify(WL.armoryReduce(state()))));
    }).then(function (c) { want.push(c); return code(res(404, '')); }).then(function (c) { want.push(c); return code(res(451, '')); }).then(function (c) { want.push(c); return code(res(429, '')); })
      .then(function (c) { want.push(c); return code(res(504, '')); }).then(function (c) { want.push(c); return code(function () { return Promise.reject(new TypeError('x')); }); })
      .then(function (c) { want.push(c); return code(function () { return new Promise(function () {}); }, null, 30); }).then(function (c) { want.push(c); return code(res(200, '{}'), 'https://evil.example/x'); })
      .then(function (c) {
        want.push(c); WL.ARMORY_RELAY = was; T.group(G);
        T.eq(want.join(), 'blocked,Tester,not-found,private,busy,armory,blocked,timeout,link', 'off, answered, not found, private, busy, armory down, blocked, timeout, a wrong link');
        T.ok(want.every(function (k) { return k === 'Tester' || WL.ARMORY_ERRORS[k]; }), 'each with its own text');
        T.eq(asked[0], 'https://relay.example/?u=' + encodeURIComponent(link), 'only the rebuilt link is sent');
        var R = src('../tools/armory-relay.js');
        if (!R) { T.warn('tools/armory-relay.js not readable here'); done(); return; }
        T.ok(R.indexOf('const armoryReduce = ' + WL.armoryReduce.toString() + ';') > 0, 'the relay trims with the same function');
        T.ok(/NOT DEPLOYED/.test(R) && !/console\.|Cookie|credentials/.test(R.replace(/\/\/.*$/gm, '')), 'no logging, no cookies');
        if (typeof Response === 'undefined' || typeof Request === 'undefined' || typeof Headers === 'undefined') { done(); return; }
        var calls = [], page1 = page(state()), W = new Function('fetch', 'caches', R.replace('export default {', 'return {'))(function (u, o) { calls.push(u); return Promise.resolve(new Response(/nobody/.test(u) ? '' : /empty/.test(u) ? '<html></html>' : page1, { status: /nobody/.test(u) ? 404 : 200 })); }, undefined);
        var ask = function (q, origin, method) { var h = new Map(origin ? [['origin', origin]] : []); return W.fetch({ method: method || 'GET', url: 'https://relay.example/?u=' + encodeURIComponent(q), headers: { get: function (k) { return h.get(k.toLowerCase()) || null; } } }, {}, {}); };
        var X = 'https://xnwlk.github.io', out = [];
        ask(link, X).then(function (r) { out.push(r.status + ' ' + r.headers.get('Access-Control-Allow-Origin')); return r.text(); }).then(function (t) { T.group(G); T.eq(t, JSON.stringify(WL.armoryReduce(state())), 'the relay answers with the trimmed character'); return ask(link, 'https://evil.example'); })
          .then(function (r) { out.push(r.status); return ask(link, null); }).then(function (r) { out.push(r.status); return ask(link, 'http://localhost:8765'); }).then(function (r) { out.push(r.status); return ask('https://evil.example/forever/eu/armory/character/a-b', X); })
          .then(function (r) { out.push(r.status); return ask(link, X, 'POST'); }).then(function (r) { out.push(r.status); return ask(link, X, 'OPTIONS'); }).then(function (r) { out.push(r.status); return ask(link.replace('tester', 'nobody'), X); }).then(function (r) { out.push(r.status); return ask(link.replace('tester', 'empty'), X); })
          .then(function (r) { out.push(r.status); T.group(G); T.eq(out.join(), '200 ' + X + ',403,403,200,400,405,204,404,451', 'its answers: ours, another site, no origin, localhost, another page, POST, preflight, not there, no character'); T.ok(calls.every(function (u) { return u.indexOf('https://worldofwarcraft.blizzard.com/en-us/forever/eu/armory/character/') === 0; }), 'it only ever asks the armory'); done(); })
          .catch(function (e) { T.group(G); T.ok(false, 'threw ' + e); done(); });
      }).catch(function (e) { WL.ARMORY_RELAY = was; T.group(G); T.ok(false, 'threw ' + e); done(); });
  });

  T.run('round 299: page', function () {
    T.group('round 299: the page');
    var h = src('../classic.html'), a = src('../app/app.js');
    if (!h || !a) { T.warn('classic.html / app.js not readable here (file://)'); return; }
    T.eq((h.match(/data-armopen/g) || []).length, 3, 'three buttons: quick setup, gear builder, import / output');
    ['armDlg', 'armLink', 'armGo', 'armOpen', 'armMsg', 'armText', 'armMark', 'armOut', 'armClose'].forEach(function (id) { T.ok(h.indexOf('id="' + id + '"') > 0, '#' + id); });
    T.ok(h.indexOf('<script src="app/armory.js"></script>') < h.indexOf('<script src="app/app.js"></script>') && h.indexOf('app/armory.js') > 0, 'app/armory.js is loaded before app/app.js');
    T.ok(/rel="noopener noreferrer"/.test(h.slice(h.indexOf('id="armOpen"'), h.indexOf('id="armOpen"') + 200)), 'the armory opens without a link back');
    var block = a.slice(a.indexOf('function armRender'), a.indexOf('function armUse'));
    T.ok(/esc\(r\.name\)/.test(block) && /'<li>' \+ esc\(x\)/.test(block) && /esc\(x\.note\)/.test(block), 'what comes from the page is escaped');
    T.ok(/armoryFromHash\(location\.hash\)/.test(a) && /armTakes\(\$\('gbCode'\)\.value\)/.test(a) && /armTakes\(v\)/.test(a) && /armTakes\(\$\('edCode'\)\.value\)/.test(a), 'the address and all three code boxes take it');
  });
})();
