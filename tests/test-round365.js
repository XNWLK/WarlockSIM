// Round 365 tests (2026-12-17, Xn: "can you change fire demo to the 2p demonheart instead and list the slippers as an upgrade? people
// use that spec for dungeons too and we dont tend to do a lot of shadow dmg there"). The BiS page (private/bis-page, local only):
//  * notes.js P1.PICK = the user's main items of a build's Phase 1 list: Fire Demo head Demonheart Skullcap + feet Demonheart Boots
//    (Demonheart Raiment 2: +1% hit). p1-search.js starts the list with them and no step changes those slots (descend, set / tier
//    tries, slot passes, comboStep); alts-lib notesOf('p1') passes P1.PICK and P1.UP_PAIR through.
//  * notes.js P1.UP_PAIR = a ▲ of two items that only pay off together: Fire Demo's feet ▲ = Shriekstep Slippers + Crown of the
//    Hollow Queen (head), measured by alts.js as one swap on the same paired chunks (alts-p1.json up.with), kept whatever it measures,
//    shown by the page as "▲ Shriekstep Slippers + Crown of the Hollow Queen (Head)" with the user's note; the head slot points to it.
//  * data/pre-raid-bis.js WL.P1_BIS.demo_pact_fire follows the page (head, feet, and Prism of Duality, which the search took back
//    with the Demonheart pair).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/', ps = src(B + 'p1-search.js'), al = src(B + 'alts.js'), lib = src(B + 'alts-lib.js'), nt = src(B + 'notes.js'), dt = src(B + 'data.js'), tp = src(B + 'template.html');
  var SKULL = 280887, BOOTS = 280889, CROWN = 278615, SLIP = 278463;

  T.run('Round 365: Fire Demo\'s Demonheart pair and the paired ▲ (BiS page)', function () {
    T.group('Round 365: the sim\'s Phase 1 list (data/pre-raid-bis.js)');
    var P = WL.P1_BIS && WL.P1_BIS.demo_pact_fire;
    T.ok(!!P && P.head === SKULL && P.feet === BOOTS, 'Fire Demo wears Demonheart Skullcap + Demonheart Boots (2026-12-17 (round 365); Crown of the Hollow Queen + Shriekstep Slippers before)');
    T.ok(!!P && P.trinket1 === 278304, 'Fire Demo: Prism of Duality in trinket1 (2026-12-17 (round 365): the search took it back with the Demonheart pair; Royal Seal of Eldre\'Thalas before)');
    if (WL.ITEMS[SKULL] && WL.ITEMS[BOOTS]) T.ok(WL.ITEMS[SKULL].set === 2100 && WL.ITEMS[BOOTS].set === 2100, 'both are Demonheart Raiment pieces (set 2100)');
    if (P && WL.ITEM_SETS && WL.ITEM_SETS[2100]) {
      var gb = { on: true, slots: {}, enchants: {}, manual: {} }; Object.keys(P).forEach(function (s) { gb.slots[s] = { id: P[s] }; });
      var x = WL.gearSets(gb).filter(function (y) { return y.id === 2100; })[0];
      T.eq(x ? x.worn : 0, 2, 'the list wears 2 Demonheart Raiment pieces (the 2-piece bonus)');
    }

    T.group('Round 365: notes.js, alts-lib.js, p1-search.js (private/bis-page, local only)');
    if (!ps || !al || !lib || !nt || !dt || !tp) { T.warn('private/bis-page not readable here'); return; }
    T.ok(/round 365 \(2026-12-17, Xn: "can you change fire demo to the 2p demonheart instead/.test(nt), 'notes.js quotes the request (dated round 365)');
    T.ok(/PICK: \{ demo_pact_fire: \{ head: 280887, feet: 280889 \} \}/.test(nt), 'notes.js P1.PICK: Fire Demo head Demonheart Skullcap, feet Demonheart Boots');
    T.ok(/UP_PAIR: \{ demo_pact_fire: \{ feet: \{ slots: \{ head: 278615, feet: 278463 \}/.test(nt), 'notes.js P1.UP_PAIR: Fire Demo\'s feet ▲ = Crown of the Hollow Queen + Shriekstep Slippers');
    T.ok(/o\.PICK = Object\.assign\(\{\}, P\.PICK\); o\.UP_PAIR = Object\.assign\(\{\}, P\.UP_PAIR\);/.test(lib), 'alts-lib notesOf(\'p1\') passes P1.PICK and P1.UP_PAIR through');
    T.ok(/const PICK = MODE === 'p1' \? Object\.assign\(\{\}, \(NT\.PICK \|\| \{\}\)\[k\]\) : \{\}/.test(ps), 'p1-search.js reads the picks (Phase 1 list only)');
    T.ok(/lock = Object\.assign\(\{\}, LOCKP, lock\);/.test(ps), 'p1-search.js: descend never changes a picked slot');
    T.ok(/Object\.assign\(\{\}, start0\.s, PICK\)/.test(ps), 'p1-search.js: the start list wears the picks');
    T.ok(/if \(LOCKP\[q\]\) \{/.test(ps) && /cands = cands\.filter\(c => keepsPick\(c\.s\)\)/.test(ps), 'p1-search.js: the slot passes try only other enchants in a picked slot');
    T.ok(/changedSlots\(c, cur\)\.length < 2 \|\| !keepsPick\(c\.s\)/.test(ps) && /if \(LOCKP\[q\]\) delete slots\[q\]/.test(ps), 'p1-search.js: comboStep takes no combination that changes a picked slot');
    T.ok(/filter\(q => !LOCKP\[q\]/.test(ps) && /!LOCKP\[x\.it\.slot\]/.test(ps), 'p1-search.js: the set and tier tries leave the picked slots alone');
    T.ok(/hand picks \(notes\.js P1\.PICK\), locked: /.test(ps) && /if \(!keepsPick\(cur\.s\)\) \{/.test(ps), 'p1-search.js: the build log says so, and a list without its picks is an error');
    T.ok(/const pairC = sl => /.test(al) && /'pair\|' \+ JSON\.stringify\(sl\)/.test(al) && /C\.dps\(j, N, SEEDS\[i\]\) - baseC\[i\]/.test(al), 'alts.js: the pair swap on the same paired chunks as the main list');
    T.ok(/if \(upPair\) best = Object\.assign\(\{ id: upPair\.slots\[slot\], two: false, pick: true/.test(al), 'alts.js: the pair is the slot\'s ▲ whatever it measures (the user\'s pick)');
    T.ok(/UP_PAIR: UPP365 = \{\}/.test(dt) && /o\.up\.with = up292\.with\.map/.test(dt) && /alts\[w\.slot\]\.pairUp = \{ slot: s, id: u\.id \}/.test(dt), 'data.js carries up.with, the note, and the other slot\'s pointer (pairUp)');
    T.ok(/withLine\(b, up\)/.test(tp) && /pairTag\(b, a\)/.test(tp), 'template.html: the ▲ shows the other items, the other slot a pointer');

    T.group('Round 365: the page\'s files');
    var pl = src(B + 'p1-lists.json'), PL = pl ? JSON.parse(pl) : null, F = PL && PL.builds.demo_pact_fire;
    if (!F) T.warn('p1-lists.json not readable');
    else {
      T.ok(F.slots.head === SKULL && F.slots.feet === BOOTS, 'p1-lists.json: Fire Demo wears the picks');
      T.ok(!!F.pick && F.pick.head === SKULL && F.pick.feet === BOOTS, 'p1-lists.json: Fire Demo\'s entry carries `pick`');
      T.ok(F.log.some(function (x) { return /hand picks \(P1\.PICK, locked\)/.test(x.step); }), 'p1-lists.json: its log has the hand-pick step');
      T.ok(!F.log.some(function (x) { return (x.to || []).some && (x.to || []).some(function (t) { return /^(head|feet) /.test(t) && x.d != null && /^(pass|combinations round)/.test(x.step); }); }), 'p1-lists.json: no pass or combination round changed the head or feet');
      var srt = function (o) { var r = {}; Object.keys(o).sort().forEach(function (s) { r[s] = o[s]; }); return JSON.stringify(r); };
      T.eq(srt(F.slots), srt(WL.P1_BIS.demo_pact_fire), 'data/pre-raid-bis.js WL.P1_BIS.demo_pact_fire = p1-lists.json');
    }
    var ap = src(B + 'alts-p1.json'), A = ap ? JSON.parse(ap) : null, fe = A && A.builds.demo_pact_fire && A.builds.demo_pact_fire.slots.feet;
    if (!fe) T.warn('alts-p1.json not readable');
    else {
      var u = fe.up || {};
      T.ok(fe.main === BOOTS && u.id === SLIP && u.pick === true, 'alts-p1.json: Fire Demo\'s feet main Demonheart Boots, ▲ Shriekstep Slippers (the user\'s pick)');
      T.ok(!!u.with && u.with.length === 1 && u.with[0].slot === 'head' && u.with[0].id === CROWN, 'alts-p1.json: the ▲ comes with Crown of the Hollow Queen in the head');
      T.ok(typeof u.dps === 'number' && u.se > 0 && /^Note: for raid bosses/.test(u.note || ''), 'alts-p1.json: the pair measured (' + u.dps + ' ± ' + u.se + ' DPS, ' + A.seeds.length + ' paired chunks) with the user\'s note');
      T.ok(!(fe.alts || []).some(function (x) { return x.id === SLIP; }), 'alts-p1.json: Shriekstep Slippers is no plain ▼ of the feet');
    }
    var dj = src(B + 'data.json'), D = dj ? JSON.parse(dj) : null, fb = D && D.p1 && D.p1.builds.filter(function (b) { return b.key === 'demo_pact_fire'; })[0];
    if (!fb) T.warn('data.json (p1) not readable');
    else {
      var up = fb.alts.feet.up || {};
      T.ok(up.id === SLIP && up.with && up.with[0].slot === 'head' && up.with[0].id === CROWN && !!D.items[CROWN], 'data.json: Fire Demo\'s feet ▲ with Crown of the Hollow Queen (head)');
      T.ok((up.minus || []).some(function (t) { return /^Note: for raid bosses/.test(t); }), 'data.json: the ▲ carries the user\'s note');
      T.ok(!!fb.alts.head.pairUp && fb.alts.head.pairUp.slot === 'feet' && fb.alts.head.pairUp.id === SLIP, 'data.json: the head slot points to the feet ▲');
      if (fe) T.eq(up.dps, fe.up.dps, 'data.json: the ▲\'s DPS = alts-p1.json\'s');
    }

    T.group('Round 365: the page renders the pair');
    var m1 = /\n  function withLine\(b, x\) \{[\s\S]*?\n  \}\n/.exec(tp), m2 = /\n  function pairTag\(b, a\) \{[\s\S]*?\}\n/.exec(tp);
    if (!m1 || !m2) { T.ok(false, 'template.html: withLine / pairTag found'); return; }
    var IT = {}; IT[CROWN] = { name: 'Crown of the Hollow Queen', q: 'epic', from: 'Drop: Chillhowl', raid: 'Barrow Deeps' }; IT[SLIP] = { name: 'Shriekstep Slippers', q: 'epic' };
    var f = new Function('IT', 'esc', 'qOf', 'swSlot', 'srcOf', 'raidTag', m1[0] + m2[0] + '; return { withLine: withLine, pairTag: pairTag };')(IT,
      function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
      function () { return 4; }, function (s) { return { head: 'Head', feet: 'Feet' }[s] || s; }, function (id) { return IT[id].from || ''; }, function () { return ''; });
    var h = f.withLine({ key: 'demo_pact_fire' }, { id: SLIP, with: [{ slot: 'head', id: CROWN }] });
    T.ok(/<span class="ohp">\+<\/span> <a class="nm q4" data-id="278615"[^>]*>Crown of the Hollow Queen<\/a> <span class="ohp">\(Head\)<\/span>/.test(h) && /Drop: Chillhowl/.test(h), '▲ line: "+ Crown of the Hollow Queen (Head)" and where it drops', h);
    T.eq(f.withLine({ key: 'x' }, { id: SLIP }), '', 'a plain ▲ has no extra line');
    var p = f.pairTag({ key: 'demo_pact_fire' }, { pairUp: { slot: 'feet', id: SLIP } });
    T.ok(/<button type="button" class="tag note swgo" data-slot="feet"/.test(p) && /Part of the Feet ▲ \(with Shriekstep Slippers\): see Feet/.test(p), 'head slot: a button that opens the Feet slot', p);
    T.eq(f.pairTag({ key: 'x' }, {}), '', 'no pointer without a pair');
  });
})();
