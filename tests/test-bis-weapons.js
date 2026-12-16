// BiS page tests (private/bis-page, local only), 2026-12-11. The user (relayed): "for the weapons calculate the best weapons as a
// 1h+oh and as 2h, so what i mean is lets say ironbark is bis and there's a staff that's 2nd best then that one is listed as 2nd best
// as usual, but then lets say sageblade+therazanes is technically 3rd best it should list that combo as the 2nd alternative" (the
// 10× fight count asked with it was dropped: "keep the numbers everywhere as they are. but i still wand the 1h+oh comparison with 2h").
//  * alts.js weaponRow: the main hand's ▲ / ▼ are whole weapon setups ranked together (two-hander + 65 Spell Power, or one-hander +
//    off hand, each enchanted); data.js setupRow maps them; template.html ohLine shows the off hand of a setup.
//  * Until the main hands are measured again, alts.json / alts-p1.json hold no setup rows: those checks only warn.
(function () {
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var B = '../private/bis-page/', aj = src(B + 'alts.js'), dt = src(B + 'data.js'), tp = src(B + 'template.html'), rd = src(B + 'README.md'),
    al = src(B + 'alts.json'), a1 = src(B + 'alts-p1.json'), nt = src(B + 'notes.js'), lb = src(B + 'alts-lib.js'), tj = src(B + 'trinkets.js'), rc = src(B + 'rcache.js'), dj = src(B + 'data.json');
  var have = aj && dt && tp;

  T.run('BiS weapons: whole setups (private/bis-page, local only)', function () {
    T.group('BiS weapons: two-handers and one-hander + off hand ranked together');
    if (!have) { T.warn('private/bis-page not readable here'); return; }
    T.ok(/sageblade\+therazanes is\s*\n?\s*\/\/ technically 3rd best it should list that combo as the 2nd alternative|sageblade\+therazanes is technically 3rd best/.test(aj), 'alts.js quotes the request');
    T.ok(/const W2 = 7662, SP30 = 2504, REV = 8217, OHE = 7661/.test(aj), 'alts.js: +65 Spell Power (two-hand), Spell Power +30, Revelation, +6 Int +5 Spi (off hand)');
    T.ok(/function weaponRow\(\)/.test(aj) && /rows\.mainHand = weaponRow\(\)/.test(aj) && /ALTS_WEAPON_SETUPS !== '0'/.test(aj), 'alts.js: the main-hand row is weaponRow (ALTS_WEAPON_SETUPS=0: the old per-item row)');
    T.ok(/all = twos\.concat\(ones\)/.test(aj), 'alts.js: two-handers and one-hand setups in one pool, ranked together');
    T.ok(/\{ id: x\.id, oh: null, em: W2, eo: null, two: true \}/.test(aj) && /\{ id: x\.id, oh: o\.id, em: em1, eo: eo1 \}/.test(aj), 'alts.js: a two-hander with +65 SP; a one-hander with its best off hand by weights, both enchanted');
    T.ok(/em1 = mainOne && ench\.mainHand != null \? ench\.mainHand : SP30/.test(aj) && /eo1 = slots\.offHand && ench\.offHand != null \? ench\.offHand : OHE/.test(aj), 'alts.js: the list\'s own one-hand / off-hand enchants, else Spell Power +30 / +6 Int +5 Spi');
    T.ok(/em: em1 === REV \? SP30 : REV/.test(aj), 'alts.js: the best one-hand setup also with the other enchant (Revelation / Spell Power +30)');
    T.ok(/twos\.filter\(w => !same\(w\)\)\.sort\(byV\)\.slice\(0, 3\), ones\.filter\(w => !same\(w\)\)\.sort\(byV\)\.slice\(0, 3\)/.test(aj), 'alts.js: the ▼ pool always holds the top 3 of each kind');
    T.ok(/twos\.filter\(w => !same\(w\)\)\.sort\(byV\)\.slice\(0, 2\), ones\.filter\(w => !same\(w\)\)\.sort\(byV\)\.slice\(0, 2\), all\.filter\(w => w\.forced\)/.test(aj), 'alts.js: ▲ candidates: the top 2 of each kind + every setup that turns a set effect or 6 Pierce on');
    T.ok(/one setup per item pair/.test(aj) && /\.slice\(0, MAXALTS\)/.test(aj) && /x\.r\.d >= -MAXLOSS/.test(aj), 'alts.js: one setup per item pair, the same 5-item ▼ rule (no loss limit unless ALTS_MAXLOSS sets one: 2026-12-16 (round 363); 15 DPS before)');
    T.ok(/x\.id !== main\.id && !L\.clash\(main\.id, x\.id\)/.test(aj), 'alts.js: the main one-hander with another off hand is the off-hand row\'s, not a setup');
    T.ok(/if \(slot === 'offHand' && WL\.ITEMS\[slots\.mainHand\]\.slot === 'twoHand'\) return;/.test(aj), 'alts.js: the off-hand row stays (other off hands with the same main hand)');
    T.ok(/const setupRow = \(k, s, r\) =>/.test(dt) && /if \(r\.setups\) \{ alts\[s\] = setupRow\(k, s, r\); return; \}/.test(dt), 'data.js: setup rows mapped by setupRow');
    T.ok(/a\.oh = x\.oh; a\.ohSrc =/.test(dt) && /a\.ohEnch = x\.ohEnch; if \(whOf\(x\.eo\)\) a\.ohWh = whOf\(x\.eo\)/.test(dt) && /if \(whOf\(x\.em\)\) a\.wh = whOf\(x\.em\)/.test(dt), 'data.js: a setup carries both enchants with their links and where the off hand drops');
    T.ok(/WL\.ITEMS\[x\.oh\]\.name \+ ': ' \+ d/.test(dt), 'data.js: the off hand\'s downsides carry its name');
    T.ok(/function ohLine\(b, x\)/.test(tp) && /raidTag\(x\.id\) \+ '<\/span>' \+ ohLine\(b, x\) \+ (petTag\(b, x\) \+ )?tags\(x\.minus\)/.test(tp) && /src\(up\.id\) \+ ohLine\(b, up\)/.test(tp), 'template.html: a setup\'s ▲ / ▼ shows its off hand (name, enchant, source)');
    T.ok(/data-id="' \+ x\.oh \+ '" data-b="' \+ b\.key \+ '"/.test(tp), 'template.html: the off hand has its own tooltip and Wowhead link');
    T.ok(/whole weapon setups, ranked together/.test(tp), 'template.html: the caption explains the setups');
    T.ok(/weapon setups/i.test(rd), 'README.md documents the setups');
    T.ok(/iterations: 1000/.test(dt) && /const N = \+process\.argv\[2\] \|\| 1000,/.test(aj) && /over 1,000 boss fights/.test(tp), 'the fight counts stay 1,000 (page DPS, ▲ / ▼ chunks)');
  });

  T.run('BiS weapons: the setup rows measured (private/bis-page, local only)', function () {
    T.group('BiS weapons: alts-p1.json / alts.json main hands');
    if (!have) { T.warn('private/bis-page not readable here'); return; }
    [['alts.json', al], ['alts-p1.json', a1]].forEach(function (f) { if (!f[1]) return; var A = JSON.parse(f[1]);
      Object.keys(A.builds).forEach(function (k) { var r = A.builds[k].slots.mainHand;
        if (!r || !r.setups) { T.warn(f[0] + ' ' + k + ': no setup row yet (the rerun is still to run)'); return; }
        // 2026-12-16 (round 363): no loss limit (A.rule.maxLoss null), so the ▼ may lose any DPS (none below −15 DPS before)
        var lim = A.rule && A.rule.maxLoss > 0 ? A.rule.maxLoss : Infinity;
        var al2 = r.alts || [], ok = al2.length <= 5 && al2.every(function (x, i) { return x.dps >= -lim && (!i || x.dps <= al2[i - 1].dps); });
        T.ok(ok, f[0] + ' ' + k + ': ≤ 5 ▼, best first, ' + (isFinite(lim) ? 'none below −' + lim + ' DPS' : 'any DPS lost (no limit, 2026-12-16 (round 363); none below −15 DPS before)'));
        T.ok(al2.concat(r.up ? [r.up] : []).every(function (x) { return x.two ? x.em === 7662 && !x.oh : !!x.oh && x.em != null && x.eo != null; }), f[0] + ' ' + k + ': every setup complete (two-hander + 65 SP, or one-hander + off hand, both enchanted)');
        var pairs = {}; T.ok(al2.every(function (x) { var p = x.id + '+' + (x.oh || 0); if (pairs[p]) return false; pairs[p] = 1; return true; }), f[0] + ' ' + k + ': one setup per item pair'); }); });
  });

  // 2026-12-11 (user: "yes", keep Gnome for Incinerate DS on the pre-raid tab): each tab its own best race
  T.run('BiS: each tab its own race (private/bis-page, local only)', function () {
    T.group('BiS: per-list race (notes.js PRE_RACE)');
    if (!have || !nt || !lb) { T.warn('private/bis-page not readable here'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    T.ok(mod.exports.PRE_RACE && mod.exports.PRE_RACE.destro_incin_ds === 'gnome', 'notes.js: PRE_RACE keeps Gnome for Incinerate DS on the pre-raid list');
    T.ok(/raceFor = \(k, list\) => \(list !== 'p1' && PRE_RACE\[k\]\) \|\| DR\.weights\[k\]\.race/.test(lb) && /const race = k => raceFor\(k, LIST\)/.test(lb), 'alts-lib.js: raceFor(key, list); the ▲ / ▼ of a list use its race');
    T.ok(/race = AL\.raceFor\(k, p1 \? 'p1' : 'pre'\)/.test(dt), 'data.js: each tab sims with its own race');
    T.ok(/\(!P1 && \(require\('\.\/notes\.js'\)\.PRE_RACE \|\| \{\}\)\[k\]\) \|\| DR\.weights\[k\]\.race/.test(tj) && /E\.BIS_LIST !== 'p1' && \(require\('\.\/notes\.js'\)\.PRE_RACE/.test(rc), 'trinkets.js (pre-raid tab; the Phase 1 tab since 2026-12-15 the sim\'s race) and rcache.js probes take the list race');
    if (!dj) return; var D = JSON.parse(dj), pre = D.builds.filter(function (b) { return b.key === 'destro_incin_ds'; })[0], p1 = D.p1 && D.p1.builds.filter(function (b) { return b.key === 'destro_incin_ds'; })[0];
    T.ok(pre && pre.race === 'Gnome' && Math.abs(pre.dps - 887.3) < 1.5, 'data.json: pre-raid Incinerate DS is Gnome, about 887 DPS', pre && pre.race + ' ' + pre.dps);
    T.ok(p1 && p1.race === 'Gnome', 'data.json: Phase 1 Incinerate DS is Gnome, the sim\'s race (2026-12-16 (round 363); Undead before)', p1 && p1.race);
  });
})();
