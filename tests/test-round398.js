// Round 398 tests (2026-12-25, Xn: "i'm thinking we make the 4p the default since it also provides a bonus against demons  so at worst
// it's equal and at best it's better", "yes do both, add the box for other types and other builds too (if they have bonuses)"):
//  * Fire Demo's Phase 1 gear wears four Demonheart Raiment pieces: +21 spell power, against Demons only.
//  * The BiS page (private/bis-page, local only): vsworth.js measures the swaps that gain DPS against one kind of enemy → data.js addVs
//    → builds[].vs → template.html vsHtml ("Against one kind of enemy" under the list).
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/';
  T.run('Round 398: Fire Demo 4 Demonheart pieces, and the swaps against one kind of enemy', function () {
    T.group('Round 398: Fire Demo\'s Phase 1 gear');
    var P = WL.P1_BIS && WL.P1_BIS.demo_pact_fire;
    T.ok(P && P.head === 280887 && P.chest === 280883 && P.legs === 280886 && P.feet === 280889, 'Demonheart Skullcap, Robes, Leggings and Boots');
    var gb = { on: true, slots: {}, enchants: {}, manual: {} }; Object.keys(P || {}).forEach(function (s) { gb.slots[s] = { id: P[s] }; });
    var fx = function (bt) { var c = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG))); c.gearBuilder = gb; c.fight.bossType = bt;
      return WL.setEquipFx(c).filter(function (x) { return WL.fxHolds(c, x.equip); }).map(function (x) { return x.equip.sp; }); };
    T.eq(JSON.stringify(fx('demon')), '[21]', 'against a Demon the set gives +21 spell power');
    T.eq(JSON.stringify(fx('')), '[]', 'and nothing on a boss of no kind');

    T.group('Round 398: the BiS page');
    var dj = src(B + 'data.json'), tp = src(B + 'template.html'); if (!dj || !tp) { T.warn('private/bis-page not readable here'); return; }
    T.ok(/vsHtml\(b\) \+ swHtml\(b\)/.test(tp), 'template.html: the box stands above the Set bonuses box');
    var D = JSON.parse(dj), L = [['pre', D.builds], ['p1', D.p1.builds]];
    L.forEach(function (z) {
      T.ok(!!(D.vsWorth && D.vsWorth[z[0]]), z[0] + ': data.json holds the measured swaps');
      z[1].forEach(function (b) {
        var bad = [];
        (b.vs || []).forEach(function (v) {
          if (!WL.BOSS_TYPES.some(function (t) { return t.key === v.type; })) bad.push('type ' + v.type);
          v.rows.concat(v.all ? [v.all] : []).forEach(function (r) {
            if (!(r.vs.d > 0.5 && r.vs.d > 2 * r.vs.se)) bad.push(v.type + ' gain ' + r.vs.d);
            r.changes.forEach(function (c) { if ((b.slots[c[0]] || null) !== c[1]) bad.push(v.type + ' ' + c[0] + ' is not the list\'s item'); if (c[2] && (!D.items[c[2]] || !WL.ITEMS[c[2]])) bad.push('item ' + c[2]); });
          });
        });
        T.ok(b.vs && b.vs.some(function (v) { return v.rows.length; }) && !bad.length, z[0] + ' ' + b.key + ': every swap replaces an item of the list and gains more than its noise', bad.join(' / '));
      });
    });
    var f = D.p1.builds.filter(function (b) { return b.key === 'demo_pact_fire'; })[0], d = (f.vs || []).filter(function (v) { return v.type === 'demon'; })[0];
    T.ok(d && (d.ownSet || []).some(function (s) { return /Demonheart Raiment \(4 pieces\)/.test(s); }), 'Fire Demo, Demons: the box names the 4-piece bonus the list wears');
  });
})();
