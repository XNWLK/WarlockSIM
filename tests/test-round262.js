// Round 262 tests — the user, 2026-11-27, after the round-261 talent search ("1. yes 2. both"):
//   Fire Demo: −2 Demonic Embrace +1 Demonic Brand +1 Demonic Energies and −3 Aftermath +3 Cataclysm (2/31/18 as before).
//   Incinerate DS: −1 Aftermath −1 Improved Corruption +2 Improved Life Tap (7/11/33 → 8/11/32).
//   Master's Leggings of Shadow Wrath (10252): "if shadow wrath is better than torment, use them as upgrade. if they're worse,
//   use them as alternative" — 100 × 1,000 paired fights vs Leggings of Torment:
//   Wrack DS +0.08 ± 0.04 (better) → its legs ▲ by hand (notes.js UP_BUILD; within the noise, so the page shows "≈ About the
//   same" with "Expensive"); Shadow Demo −0.21 ± 0.06 (worse) → its legs ▼ by hand (notes.js ALT_BUILD, new: ALT is keyed by
//   the main item and Torment → Skyshroud is shared), in place of Skyshroud Leggings; Wrack DS keeps Skyshroud as its ▼.
//   The user, same day: "add a "what changed" section at the top of the bis list, detailing what the latest update was so ppl
//   aren't surprised why some things are difference" → notes.js CHANGES → data.json changes → a box under the lede.
(function () {
  var MASTERS = 10252, TORMENT = 22342, SKYSHROUD = 13170;
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  function split(b) { var s = { affliction: 0, demonology: 0, destruction: 0 }; Object.keys(b.talents).forEach(function (t) { s[WL.TALENT_BY_KEY[t].tree] += b.talents[t]; }); return s.affliction + '/' + s.demonology + '/' + s.destruction; }
  function sum(b) { return Object.keys(b.talents).reduce(function (s, k) { return s + b.talents[k]; }, 0); }

  T.run('round 262: Fire Demo talents', function () {
    T.group('round 262: Fire Demo talents');
    var b = WL.findBuild('demo_pact_fire'), t = b.talents;
    T.eq(split(b), '2/31/18', 'points per tree 2/31/18');
    T.eq(sum(b), 51, '51 points');
    T.eq(t.demonicEmbrace || 0, 0, 'Demonic Embrace 0 (round 262: 2, was 4; round 368: its 2 points to Master Summoner)');
    T.eq(t.demonicBrand, 2, 'Demonic Brand 2 (round 262: 3/3, was 2; round 368: 1 point to Fel Domination)');
    T.eq(t.demonicEnergies, 2, 'Demonic Energies 2/2 (was 1)');
    T.eq(t.aftermath, 2, 'Aftermath 2 (was 5)');
    T.eq(t.cataclysm, 3, 'Cataclysm 3/3 (new)');
    T.ok(t.unholyPower === 5 && t.improvedImp === 3 && t.masterDemonologist === 5 && t.demonicPact === 1 && t.ruin === 5 && t.agonizingFlames === 3 && t.bane === 5, 'the rest unchanged');
    T.ok(/^2\/31\/18\./.test(b.notes) && /Cataclysm/.test(b.notes), 'the build notes say 2/31/18 and name Cataclysm');
    T.eq(WL.validateBuild(b).join(' | '), '', 'a legal build');
    var d = WL.decodeBuild(WL.encodeBuild(b)).talents;
    T.ok(d.cataclysm === 3 && d.aftermath === 2 && d.demonicBrand === 2, 'survives a build code round trip');   // round 368: Brand 2
  });

  T.run('round 262: Incinerate DS talents', function () {
    T.group('round 262: Incinerate DS talents');
    var b = WL.findBuild('destro_incin_ds'), t = b.talents;
    T.eq(split(b), '8/11/32', 'points per tree 8/11/32 (was 7/11/33)');
    T.eq(sum(b), 51, '51 points');
    T.eq(t.improvedLifeTap, 2, 'Improved Life Tap 2/2 (new)');
    T.eq(t.improvedCorruption, 1, 'Improved Corruption 1 (was 2)');
    T.eq(t.aftermath, 4, 'Aftermath 4 (was 5)');
    T.ok(t.suppression === 5 && t.demonicEmbrace === 5 && t.demonicSacrifice === 1 && t.shadowAndFlame === 5 && t.incinerate === 1 && t.conflagrate === 1 && t.shadowburn === 1, 'the rest unchanged');
    T.ok(/^8\/11\/32\./.test(b.notes) && /Improved Life Tap/.test(b.notes), 'the build notes say 8/11/32 and name Improved Life Tap');
    T.eq(WL.validateBuild(b).join(' | '), '', 'a legal build');
    var d = WL.decodeBuild(WL.encodeBuild(b)).talents;
    T.ok(d.improvedLifeTap === 2 && d.aftermath === 4 && d.improvedCorruption === 1, 'survives a build code round trip');
  });

  T.run('round 262: Master\'s Leggings of Shadow Wrath on the pre-raid page (private/bis-page, local only)', function () {
    T.group('round 262: Shadow Wrath legs on the pre-raid page');
    var P = WL.PRE_RAID_BIS;
    T.ok(P.wrack_ds.legs === TORMENT && P.demo_pact_succ_sb.legs === TORMENT, 'the legs main stays Leggings of Torment (Wrack DS, Shadow Demo)');
    var nt = src('../private/bis-page/notes.js'), dj = src('../private/bis-page/data.json'), aj = src('../private/bis-page/alts.js'), tp = src('../private/bis-page/template.html');
    if (!nt || !dj || !aj || !tp) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports, D = JSON.parse(dj), B = {};
    D.builds.forEach(function (b) { B[b.key] = b; });
    T.eq((N.NOTE[MASTERS] || []).join(), 'Expensive', 'notes.js: its downside is "Expensive" (user)');
    T.ok(!(N.UP_BUILD.wrack_ds && N.UP_BUILD.wrack_ds.legs), 'notes.js UP_BUILD: no Wrack DS legs pin any more (round 294 (user: \"1. yes 2. move it to alternatives\"); +0.03 ± 0.10)');
    // round 289 (user: "the alternatives should just be the items in order up to a maximum of 15 dps loss"): ALT / ALT_BUILD gone
    T.ok(!('ALT_BUILD' in N) && !('ALT' in N), 'round 289: no ▼ pins (ALT_BUILD, ALT); the legs ▼ come by rule');
    T.ok(!/ALT_BUILD\[/.test(aj) && !/ALT\[slots\[slot\]\]/.test(aj), 'alts.js: no per-build / per-item ▼ pick any more');
    var wl = B.wrack_ds && B.wrack_ds.alts.legs, sl = B.demo_pact_succ_sb && B.demo_pact_succ_sb.alts.legs;
    var has = function (a, id) { return a && (a.alts || []).filter(function (x) { return x.id === id; })[0]; };   // round 289: among up to five ▼
    T.ok(wl && (!wl.up || wl.up.id !== MASTERS) && has(wl, MASTERS), 'page: Wrack DS legs: the Shadow Wrath legs among the ▼, not the ▲ (round 294 (user: \"1. yes 2. move it to alternatives\"))');
    T.ok(has(wl, MASTERS) && (has(wl, MASTERS).minus || []).indexOf('Expensive') >= 0, 'with its downside "Expensive"');
    T.ok(has(wl, MASTERS) && has(wl, MASTERS).tie, 'shown as about the same DPS');
    T.ok(has(wl, SKYSHROUD), 'Wrack DS legs: Skyshroud Leggings among the ▼');
    // Round 383: with the two ranks of Shadow Bolt they are better than Torment (+0.59), so by the user's rule above they are its ▲ now; either way once, with the cost.
    var sm = sl && (sl.up && sl.up.id === MASTERS ? sl.up : has(sl, MASTERS));
    T.ok(sm && (sl.up === sm) === (sm.dps > 0.5), 'page: Shadow Demo legs: the Shadow Wrath legs are the ▲ when better than Torment, else among the ▼');
    T.ok(sm && (sm.minus || []).indexOf('Expensive') >= 0, 'with its downside "Expensive"');
    T.ok(sl && !(sl.up === sm && has(sl, MASTERS)), 'Shadow Demo: not in both places');
    T.ok(/tags\(x\.minus\)/.test(tp) && /tags\(up\.minus\)/.test(tp), 'the template shows the downside on the ▲ and each ▼ (round 289: as tags)');
    T.group('What changed');
    T.ok(N.CHANGES && /^\d{4}-\d\d-\d\d$/.test(N.CHANGES.date) && N.CHANGES.items.length >= 1 && N.CHANGES.items.length <= 8, 'notes.js CHANGES: a date and 1–8 lines');
    var CD = N.CHANGES && N.CHANGES.date;   // round 277: replaced on every BiS push, so no fixed date (2026-11-27 in round 262)
    T.ok(CD >= '2026-11-27', 'its date: ' + CD + ' (from 2026-11-27, round 262)');
    T.ok(D.changes && D.changes.date === N.CHANGES.date && D.changes.items.join('|') === N.CHANGES.items.join('|'), 'data.json carries it');
    T.ok(N.CHANGES && !N.CHANGES.items.some(function (x) { return /talent|\d+\/\d+\/\d+|Cataclysm|Malevolence/i.test(x); }), 'gear only: no talent lines (round 267, user: "we only need to have stuff related to gear"; round 277: no fixed line)');
    T.ok(/<section class="changes" id="changes"/.test(tp) && /What changed<time datetime=/.test(tp) && /\.changes \{/.test(tp), 'the template has the box, its heading with the date, and its style');
    var gh = src('../private/bis-page/github/index.html'), art = src('../private/bis-page/pre-raid-bis.html');
    T.ok(gh.indexOf('"changes":{"date":"' + CD + '"') >= 0 && art.indexOf('"changes":{"date":"' + CD + '"') >= 0, 'both builds (artifact, GitHub) carry it');
    T.group('round 262: the pre-raid page');
    var SW = function (id) { return !!(WL.ITEMS[id] && / of Shadow Wrath$/.test(WL.ITEMS[id].name)); }, bad = [];
    D.builds.forEach(function (b) { Object.keys(b.alts).forEach(function (s) { var a = b.alts[s];
      if ([b.slots[s], a.up && a.up.id].filter(SW).length > 1) bad.push(b.key + ' ' + s); }); });
    T.eq(bad.join(', '), '', 'still one Shadow Wrath item per slot among main / ▲ (round 289: the ▼ list is "the items in order")');
    if (typeof document !== 'undefined' && typeof document.createElement === 'function' && gh) T.async('round 262: the "What changed" box renders (GitHub page in a frame)', function (done) {
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:absolute;left:-9999px;width:375px;height:800px'; fr.setAttribute('aria-hidden', 'true');
      fr.onload = function () { try { var d = fr.contentDocument, el = d.getElementById('changes');
        T.ok(el && !el.hidden, 'the box is shown');
        T.ok(el && /What changed/.test(el.textContent) && el.querySelector('time') && el.querySelector('time').getAttribute('datetime') === CD, 'heading "What changed" with the date ' + CD);
        var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], want = +CD.slice(8) + ' ' + MON[+CD.slice(5, 7) - 1] + ' ' + CD.slice(0, 4);
        T.ok(el && el.querySelector('time').textContent.indexOf(want) >= 0, 'the date reads "' + want + '"');
        T.eq(el ? el.querySelectorAll('li').length : 0, N.CHANGES.items.length, 'one line per change');
        T.ok(el && el.scrollWidth <= el.clientWidth + 1 && d.documentElement.scrollWidth <= fr.clientWidth + 1, 'no sideways scroll at 375 px');
      } catch (e) { T.ok(false, 'the frame could not be read', String(e)); } fr.remove(); done(); };
      fr.srcdoc = gh; document.body.appendChild(fr);
    });
    T.ok(B.demo_pact_fire && Object.keys(B.demo_pact_fire.alts).length >= 15 && B.destro_incin_ds && Object.keys(B.destro_incin_ds.alts).length >= 15, 'Fire Demo and Incinerate DS: every slot rerun');
  });
})();
