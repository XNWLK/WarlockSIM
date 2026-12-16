// Round 289 tests — the pre-raid BiS page redesign (private/bis-page, local only). The user: "we only show 1 upgrade and 1
// alternative, but there's so many items that qualify as alternatives, so i want to redesign the page to include up to 5
// alternatives. the upgrade can stay as a single one, but i want up to 5 alternatives ... also make the top section fit better,
// it seems a little too tight, we can go wider", then, after the mock-ups (proposals/redesign-287.html): "as for the bis list:
// we dont need light mode. the alternatives should just be the items in order up to a maximum of 15 dps loss. show where it
// drops. option A looks great".
//  * alts.js: up to 5 ▼ per slot, closest first, at most 15 DPS below the main (paired 20 × 1,000 fights), from every item of
//    the slot the weights put near the main (screened, then measured in full); no hand-picked ▼ (notes.js ALT / ALT_BUILD gone),
//    no "cheap" rule; the ▲ logic as before.
//  * data.json: per slot `alts: [{ id, dps, se, tie, minus, src }]` (no `alt`); items carry a stats line (st).
//  * template.html: Option A — dark only, up to 1400 px, header (title + lede | What changed, tabs below), the sheet with ▲ / ▼ n
//    badges, the sticky panel (Main with stats, ▲ Upgrade, ▼ Alternatives ranked with a bar and where each drops).
//  * 2026-12-16 (round 363, user: "also remove the dps limit on alternatives. populate the 5 alternatives regardless of dps"):
//    no loss limit any more (15 DPS before): alts.js MAXLOSS = Infinity unless ALTS_MAXLOSS sets one, alts.json rule.maxLoss and
//    data.json altMaxLoss / p1.altMaxLoss null, up to 5 ▼ per slot however much DPS they lose; the page scales each slot's bars
//    to the biggest loss in that slot and says "No other item for this slot" when there is none.
(function () {
  var RUNE = 22339;
  function src(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return x.status === 200 || x.status === 0 ? x.responseText : ''; } catch (e) { return ''; } }
  var nt = src('../private/bis-page/notes.js'), aj = src('../private/bis-page/alts.js'), ar = src('../private/bis-page/alts-run.js'), al = src('../private/bis-page/alts.json'),
    dj = src('../private/bis-page/data.json'), tp = src('../private/bis-page/template.html'), dt = src('../private/bis-page/data.js'),
    gh = src('../private/bis-page/github/index.html'), art = src('../private/bis-page/pre-raid-bis.html'), rd = src('../private/bis-page/README.md');
  var have = nt && aj && al && dj && tp && dt && gh && art;

  T.run('round 289: notes.js and alts.js (private/bis-page, local only)', function () {
    T.group('round 289: the ▼ rule');
    if (!have) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports;
    T.ok(!('ALT' in N) && !('ALT_BUILD' in N), 'notes.js: no hand-picked ▼ any more (ALT, ALT_BUILD gone)');
    T.ok(N.UP_ONLY && N.UP_ONLY[RUNE], 'notes.js: Rune Band of Wizardry is still UP_ONLY (round 259; since round 312 the main ring of four builds, so only Wrack DS is left)');
    T.ok(N.CHEAP_OK && N.CHEAP_OK[272393], 'notes.js: Magician\'s Cord still shows its vendor cost as its downside');
    T.ok(N.UP && N.UP_BUILD && N.UP_TRY && N.EXCLUDE && N.NOTE, 'notes.js: the ▲ picks, EXCLUDE and NOTE stay');
    T.ok(/the alternatives should just be the items in order up to a maximum of 15 dps loss/.test(nt) && /the alternatives should just be the items in order up to a maximum of 15 dps loss/.test(aj), 'notes.js and alts.js quote the user');
    T.ok(/populate the 5 alternatives regardless of dps/.test(aj), 'alts.js quotes the user (2026-12-16, round 363)');
    T.ok(/MAXALTS = \+process\.env\.ALTS_MAX \|\| 5/.test(aj) && /MAXLOSS = \+process\.env\.ALTS_MAXLOSS \|\| Infinity, LIM = isFinite\(MAXLOSS\)/.test(aj) && /const inReach = \(v, v0\) => !LIM \|\| /.test(aj), 'alts.js: up to 5 ▼, no loss limit unless ALTS_MAXLOSS sets one, no "within reach by weights" cut without one (2026-12-16 (round 363); at most 15 DPS below the main before)');
    T.ok(!/const cheap = /.test(aj) && !/ALT\[slots\[slot\]\]/.test(aj) && !/ALT_BUILD\[/.test(aj), 'alts.js: no "cheap" rule, no ALT / ALT_BUILD pins');
    T.ok(/up\.(slice\(0, 2\)|filter\(\(x, i\) => i < 2 \|\| x\.forced\))\.forEach\(x => \{ const r = (swap\(slot, x\.id\)|upTry\(x\.id\));/.test(aj) && /const wins = r => r\.d > \(\/\^finger\/\.test\(slot\) \? 0 : 0\.5\) && r\.d > 2 \* r\.se;/.test(aj) && /UP_BUILD\[k\]\[slot\]/.test(aj) && /UP\[slots\[slot\]\]/.test(aj), 'alts.js: the ▲ logic as before (top two by weights, UP_TRY, UP_BUILD, UP; 2026-12-11: plus every candidate that turns a set effect or 6 Pierce on, alts-lib ranked() forced)');
    T.ok(/!EXCLUDE\[x\.id\] && \(!best \|\| x\.id !== best\.id\)/.test(aj) && !/UP_ONLY\[x\.id\]/.test(aj) && /upOnly307\(x\.id\)/.test(dt), 'alts.js: the ▼ pool leaves out the removed items and the ▲; UP_ONLY items are left out in data.js only next to their own ▲ (round 308)');
    T.ok(/Math\.max\(0\.3, 2 \* se\)/.test(aj), 'alts.js: a tie is still within max(0.3, 2 se)');
    T.ok(/out\.rule && out\.rule\.swOneAlt/.test(ar) && /\[r\.main, r\.up && r\.up\.id\]/.test(ar), 'alts-run.js: one Shadow Wrath item among main / ▲ (the ▼ list only with ALTS_SW_ONE=1)');
    T.ok(/up to 5 alternatives/.test(rd) && /no loss limit any more/.test(rd) && /however much DPS they lose/.test(rd), 'README.md documents the rule (2026-12-16 (round 363): no loss limit; 15 DPS before)');
  });

  T.run('round 289: alts.json and data.json (private/bis-page, local only)', function () {
    T.group('round 289: the ▼ lists');
    if (!have) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    var mod = { exports: {} }; new Function('module', nt)(mod);
    var N = mod.exports, A = JSON.parse(al), D = JSON.parse(dj);
    T.ok(A.rule && A.rule.max === 5 && A.rule.maxLoss === null, 'alts.json: rule max 5, no max loss (null; 2026-12-16 (round 363); 15 before)');
    T.ok(A.fights === 1000 && A.seeds.length === 20, 'alts.json: 20 paired chunks × 1,000 fights (' + A.seeds.length + ' × ' + A.fights + ')');
    T.eq(Object.keys(A.builds).length, 5, 'five builds');
    var bad = [], shape = [], n = 0, counts = [0, 0, 0, 0, 0, 0], worst = 0;
    Object.keys(A.builds).forEach(function (k) { Object.keys(A.builds[k].slots).forEach(function (s) {
      var r = A.builds[k].slots[s], list = r.alts, names = {};
      if (!Array.isArray(list) || 'alt' in r) { shape.push(k + ' ' + s); return; }
      counts[list.length]++;
      list.forEach(function (x, i) { n++;
        var it = WL.ITEMS[x.id], tie = Math.abs(x.dps) < Math.max(0.3, 2 * x.se);
        if (!it) { bad.push(k + ' ' + s + ' unknown ' + x.id); return; }
        if (x.id === r.main || (r.up && x.id === r.up.id)) bad.push(k + ' ' + s + ' ▼ is the main or the ▲: ' + it.name);
        if (N.EXCLUDE[x.id]) bad.push(k + ' ' + s + ' removed item: ' + it.name);   // round 308: an UP_ONLY item may be here; data.js keeps it off the page next to its own ▲
        worst = Math.min(worst, x.dps);   // 2026-12-16 (round 363): no loss limit (more than 15 DPS lost was an error before)
        if (x.dps > 0 && !tie) bad.push(k + ' ' + s + ' beats the main beyond the noise: ' + it.name + ' +' + x.dps);
        if (!!x.tie !== tie) bad.push(k + ' ' + s + ' tie flag: ' + it.name);
        if (i && list[i - 1].dps < x.dps) bad.push(k + ' ' + s + ' not closest first');
        if (names[it.name]) bad.push(k + ' ' + s + ' two of ' + it.name); names[it.name] = 1;
        if (!WL.gearFits(s, it)) bad.push(k + ' ' + s + ' does not fit: ' + it.name);
        if (typeof x.src !== 'string') bad.push(k + ' ' + s + ' no source: ' + it.name);
      });
      if (list.length > 5) bad.push(k + ' ' + s + ' more than 5');
    }); });
    T.eq(shape.join(', '), '', 'every slot has an `alts` list, no single `alt`');
    T.eq(bad.join('; '), '', n + ' ▼ in all: none is the main / the ▲ / a removed item, none beats the main beyond the noise, closest first, one per name, each with its source (2026-12-16 (round 363): any loss; none losing more than 15 DPS before)');
    var slots = counts.reduce(function (a, b) { return a + b; }, 0);
    T.ok(counts[5] >= 0.9 * slots && !counts[0] && !counts[1] && !counts[2], 'nearly every slot has five ▼, regardless of the DPS they lose (0–5: ' + counts.join(' / ') + '; 2026-12-16 (round 363); "most slots" (≥ 40) with the 15 DPS limit before)');
    T.ok(worst < -15, 'the ▼ go past the old 15 DPS limit (the biggest loss listed: ' + worst + ' DPS; 2026-12-16 (round 363); none past −15 before)');
    T.group('round 289: data.json');
    T.ok(D.altMax === 5 && D.altMaxLoss === null && D.altSeeds === 20 && D.altFights === 1000, 'data.json: the rule and the measure for the page (altMaxLoss null = no loss limit, 2026-12-16 (round 363); 15 before)');
    T.ok(D.p1 && D.p1.altMax === 5 && D.p1.altMaxLoss === null, 'data.json p1: up to 5 ▼, altMaxLoss null (2026-12-16 (round 363))');
    T.ok(/const lossOf = R => R && R\.maxLoss > 0 && R\.maxLoss < Infinity \? R\.maxLoss : null;/.test(dt) && /altMaxLoss: lossOf\(A\.rule\)/.test(dt) && /altMaxLoss: lossOf\(A1\.rule\)/.test(dt), 'data.js: altMaxLoss from the alts files\' rule, null without a limit (2026-12-16 (round 363))');
    // round 292 (user: "yes check which ones should be upgrades", then "yes do both"): data.js takes the ▲ from the whole
    // measured pool (alts.json `above`: the items that beat the main) unless the user pinned it (notes.js UP / UP_BUILD), and
    // the other items that beat the main head the ▼ list with their "+" DPS — so data.json's ▼ = those items (and a displaced
    // ▲ that still gains), then alts.json's ▼, in DPS order, up to five; no longer index for index the alts.json list
    var dbad = [], wins = function (x) { return x.dps > 0.5 && x.dps > 2 * x.se; };
    D.builds.forEach(function (b) { Object.keys(b.alts).forEach(function (s) { var a = b.alts[s], src = A.builds[b.key].slots[s], main = b.slots[s];
      if ('alt' in a || !Array.isArray(a.alts)) { dbad.push(b.key + ' ' + s + ' shape'); return; }
      var pin = (N.UP_BUILD[b.key] || {})[s] || N.UP[main], upId = a.up && a.up.id;
      var lead = (src.above || []).filter(function (x) { return !N.EXCLUDE[x.id] && x.id !== main && x.id !== upId; });
      if (src.up && src.up.id !== upId && src.up.dps > 0 && !src.up.two) lead.push(src.up);   // a displaced ▲ that still gains
      var rest = src.alts.filter(function (x) { return !N.EXCLUDE[x.id] && x.id !== upId && !lead.some(function (y) { return y.id === x.id; }); });
      if (a.alts.length !== Math.min(5, lead.length + rest.length)) dbad.push(b.key + ' ' + s + ' count ' + a.alts.length);
      if (!pin && a.up && src.up && a.up.id !== src.up.id && !(src.above || []).some(function (x) { return x.id === a.up.id && x.dps === a.up.dps && wins(x); })) dbad.push(b.key + ' ' + s + ' ▲ changed without a measured win');
      if (!pin) (src.above || []).forEach(function (x) { if (!N.EXCLUDE[x.id] && wins(x) && (!a.up || x.dps > a.up.dps) && !(/ of Shadow Wrath$/.test(WL.ITEMS[main].name) && / of Shadow Wrath$/.test(WL.ITEMS[x.id].name))) dbad.push(b.key + ' ' + s + ' ' + WL.ITEMS[x.id].name + ' should be the ▲'); });
      a.alts.forEach(function (x, i) {
        if (['id', 'dps', 'se', 'tie', 'minus', 'src'].some(function (f) { return !(f in x); })) dbad.push(b.key + ' ' + s + ' fields of ' + x.id);
        var from = lead.concat(rest).filter(function (y) { return y.id === x.id; })[0];
        if (!from || from.dps !== x.dps || (i && a.alts[i - 1].dps < x.dps) || x.id === upId || x.id === main) dbad.push(b.key + ' ' + s + ' order / numbers of ' + x.id);
        if (N.NOTE[x.id] && JSON.stringify(x.minus) !== JSON.stringify(N.NOTE[x.id])) dbad.push(b.key + ' ' + s + ' NOTE of ' + x.id);
        if (!D.items[x.id] || !D.items[x.id].tip) dbad.push(b.key + ' ' + s + ' item / tooltip of ' + x.id);
      });
      if (!D.items[b.slots[s]] || typeof D.items[b.slots[s]].st !== 'string') dbad.push(b.key + ' ' + s + ' stats line');
    }); });
    T.eq(dbad.join('; '), '', 'every slot (round 292): the ▲ is the best measured item that passes the ▲ rule unless pinned; up to 5 ▼ in DPS order (the other items that beat the main first, then alts.json\'s), any DPS lost (2026-12-16 (round 363); at most 15 before), with id / dps / se / tie / minus (NOTE first) / src; every item with its tooltip; main items with a stats line');
  });

  T.run('round 289: the template and the built pages (private/bis-page, local only)', function () {
    T.group('round 289: Option A');
    if (!have) { T.warn('private/bis-page not readable here (not in the repository, or file://)'); return; }
    T.ok(!/prefers-color-scheme: light/.test(tp) && !/data-theme/.test(tp) && /color-scheme: dark/.test(tp), 'dark only: no light theme, no theme switch (user: "we dont need light mode")');
    T.ok(!/mockbar|Mock-up|dummy/i.test(tp), 'no mock-up bar or dummy data');
    T.ok(/\.wrap \{ max-width: 1400px/.test(tp), 'the page is up to 1400 px wide ("we can go wider")');
    T.ok(/header \{ display: grid; grid-template-columns: minmax\(0, 1\.45fr\) minmax\(0, 1fr\)/.test(tp) && /\.tabs \{ grid-column: 1 \/ -1/.test(tp), 'the header: title + lede left of What changed, the tabs in a full-width row');
    T.ok(/<section class="changes" id="changes"/.test(tp) && /What changed<time datetime=/.test(tp), 'the What changed box stays');
    T.ok(tp.indexOf('WoW' + 'Sims Gear Sets') >= 0 && /https:\/\/claude\.ai\/artifact\/XTSRosVJixivwEGRS9z7bc/.test(tp), 'the lede keeps the gear-sets link (round 287)');
    T.ok(/\.a-wrap \{ display: grid; grid-template-columns: minmax\(0, 1\.4fr\) minmax\(400px, 1fr\)/.test(tp) && /\.a-side \{ position: sticky/.test(tp), 'the sheet left, the sticky panel right');
    T.ok(/class="cnt"/.test(tp) && /<b class="cu">▲<\/b>/.test(tp) && /'<b class="cd">▼ ' \+ n/.test(tp), 'slots carry ▲ / ▼ n badges');
    T.ok(/▼ Alternatives/.test(tp) && /<ol class="rank">/.test(tp) && /class="bar"/.test(tp) && /full bar = ' \+ MAXLOSS \+ ' DPS/.test(tp), 'the panel ranks the ▼ with a bar of the DPS lost (full bar = the limit if a list has one)');
    T.ok(/full = MAXLOSS \|\| big;/.test(tp) && /full bar = the biggest loss in this slot, ' \+ f1\(big\) \+ ' DPS\)/.test(tp) && /'No other item for this slot'/.test(tp) && /maxLoss: D\.p1\.altMaxLoss \|\| 0/.test(tp),
      'no limit (altMaxLoss null): each slot\'s bars run to the biggest loss in that slot ("full bar = the biggest loss in this slot"), an empty list says "No other item for this slot" (2026-12-16 (round 363); full bar = 15 DPS, "Nothing else within 15 DPS" before)');
    T.ok(/'<span class="src">' \+ esc\(x\.src \|\| srcOf\(x\.id\)\)/.test(tp), 'each ▼ shows where it drops (user: "show where it drops")');
    T.ok(/≈ About the same DPS/.test(tp) && /function dpsTxt\(x\) \{ return (\(x\.est \? [^\n]*?: ''\) \+ \()?x\.tie \?/.test(tp), 'a tie shows "≈ About the same DPS", no sign');
    T.ok(/tags\(x\.minus\)/.test(tp) && /tags\(up\.minus\)/.test(tp), 'downside tags on the ▲ and each ▼');
    T.ok(/narrow && s\[0\] === open \? panelHtml\(b\)/.test(tp), 'on a phone the panel opens under the tapped slot');
    T.ok(/IT\[id\]\.st/.test(tp), 'the main item shows its stats line');
    T.ok(/Talents on Wowhead/.test(tp) && /From these items and enchants/.test(tp) && /reviewView\(\)/.test(tp) && /allView\(\)/.test(tp), 'talents link, stats strip, Enchants and All builds tabs stay');
    T.ok(/up to ' \+ MAXALTS \+ ' other items for the slot, closest first, ' \+ \(MAXLOSS \? 'that lose at most ' \+ MAXLOSS \+ ' DPS against the main one' : 'however much DPS they lose against the main one'\)/.test(tp), 'the notes explain the ▼ rule ("however much DPS they lose" without a limit, 2026-12-16 (round 363); "that lose at most 15 DPS" before)');
    T.group('round 289: the built pages');
    [['pre-raid-bis.html', art, true], ['github/index.html', gh, false]].forEach(function (x) {
      var m = /<script id="data" type="application\/json">([\s\S]*?)<\/script>/.exec(x[1]), d = null;
      try { d = m && JSON.parse(m[1]); } catch (e) { d = null; }
      T.ok(!!d && d.builds.length === 5 && d.builds.every(function (b) { return Object.keys(b.alts).every(function (s) { return Array.isArray(b.alts[s].alts) && !('alt' in b.alts[s]); }); }), x[0] + ': its data has the ▼ lists');
      T.ok(!!d && !!d.reviewTab === x[2] && (!x[2] || Array.isArray(d.review)), x[0] + ': ' + (x[2] ? 'with' : 'without') + ' the Enchants tab');
      T.ok(/url\(icons\.jpg\)/.test(x[1]) && x[1].indexOf('__DATA__') < 0 && /max-width: 1400px/.test(x[1]), x[0] + ': icons from icons.jpg, the data filled in, the new layout');
    });
  });

  // in a browser (tests/index.html): the GitHub page in frames of 375 / 1000 / 1400 px
  if (typeof document !== 'undefined' && typeof document.createElement === 'function' && gh) [375, 1000, 1400].forEach(function (W) {
    T.async('round 289: the GitHub page at ' + W + ' px', function (done) {
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:absolute;left:-9999px;width:' + W + 'px;height:900px'; fr.setAttribute('aria-hidden', 'true');
      fr.onload = function () { setTimeout(function () { try { var d = fr.contentDocument, p = d.getElementById('apanel');
        T.group('round 289: the page at ' + W + ' px');
        T.ok(d.documentElement.scrollWidth <= fr.clientWidth + 1, 'no sideways scroll (' + d.documentElement.scrollWidth + ' / ' + fr.clientWidth + ')');
        T.ok(!!p && p.querySelectorAll('.rank li').length <= 5, 'the panel shows up to five ▼');
        var narrow = W <= 760, side = !!d.querySelector('.a-side #apanel');
        T.ok(side === !narrow, narrow ? 'the panel sits in the sheet, under the open slot' : 'the panel sits beside the sheet');
        var sl = d.querySelectorAll('button[data-slot]')[3]; sl.click();
        var p2 = d.getElementById('apanel'), want = sl.getAttribute('data-slot');
        T.ok(p2 && d.querySelector('button[data-slot="' + want + '"]').getAttribute('aria-pressed') === 'true' && (!narrow || p2.previousElementSibling === d.querySelector('button[data-slot="' + want + '"]')), 'a click opens that slot' + (narrow ? ' (its panel right under it)' : ''));
        T.ok(d.activeElement && d.activeElement.getAttribute('data-slot') === want, 'the focus stays on the slot (keyboard)');
      } catch (e) { T.ok(false, 'the frame could not be read', String(e)); } fr.remove(); done(); }, 50); };
      fr.srcdoc = gh; document.body.appendChild(fr);
    });
  });
})();
