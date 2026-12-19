// Round 327 tests — the user, 2026-12-09: "i cant click the check mark for sheet crit % already includes talents and i dont
// know if it recognizes my hit and crit talents correctly", then "it doesnt look greyed out though" and "the hit part doesnt
// say anything about suppression".
//  * app/app.js critAllWhy: while the gear builder fills the sheet the crit option is locked, dimmed (label.c CSS) and says
//    why (#critAllWhy + the label's title); with the builder off: no line, no title, not dimmed.
//  * WL.talentHitCrit (app/app.js): Suppression's hit, Malevolence's Shadow crit (none when the sheet crit already includes
//    talents), the one-spell crit talents — the engine's own values (WL.talentValue).
//  * The talents on show: the Stats panel's Hit % / Crit % rows and its note, the per-build "Stats used in the fight" table
//    (a "Crit % of Shadow spells" row), index.html's "Stats used" chips (Crit … · Shadow …).
// In the browser only (frames of this page, same origin); nothing the frames do is saved (their localStorage writes are
// switched off once the page is ready).
(function () {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof location === 'undefined' ||
    !/^https?:$/.test(location.protocol) || typeof Promise === 'undefined') return;

  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var SITE = (function () { try { return new URL('../', document.currentScript.src).href; } catch (e) { return '../'; } })();
  function frame() {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:absolute;left:-9999px;top:0;width:1400px;height:900px;border:0'; f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f); return f;
  }
  async function open(f, page) {
    var old = null; try { old = f.contentDocument; } catch (e) { }
    f.src = SITE + page;
    var t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      await sleep(100);
      try {
        var w = f.contentWindow;
        if (w.document === old || w.document.readyState !== 'complete' || !w.WL || !w.WL.APP) continue;
        if (!w.WL.APP.results.length || w.WL.APP.running || (/index\.html$/.test(page) && (!w.WL.NEWUI || w.WL.NEWUI.phase !== 'ready'))) continue;
        w.Storage.prototype.setItem = function () { };              // this frame saves nothing (the tester's settings stay)
        await sleep(500);
        return w;
      } catch (e) { /* between two documents */ }
    }
    return null;
  }
  function gbSet(w, on) {
    var g = w.document.getElementById('gbOn'); if (!g || g.checked === on) return;
    g.checked = on; g.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  var num = function (x) { return x.toFixed(1).replace(/\.0$/, ''); };

  function checkPage(w, name) {
    var d = w.document, A = w.WL.APP, ca = d.getElementById('o_critAll'), lab = ca && ca.closest('label');
    T.group('round 327 (' + name + '): the locked crit option');
    T.ok(ca && lab, name + ': the crit option is on the page');
    if (!lab) return;
    gbSet(w, true);
    var why = d.getElementById('critAllWhy');
    T.ok(ca.disabled, name + ': gear builder on: the box is locked');
    T.ok(why && !why.hidden && why.offsetParent !== null && /gear builder/.test(why.textContent) && /talents are added for you/.test(why.textContent),
      name + ': gear builder on: the reason shows next to it', why ? why.textContent : 'no #critAllWhy');
    T.ok(/^Locked while the gear builder/.test(lab.title), name + ': gear builder on: the label\'s title says why', lab.title);
    T.ok(+w.getComputedStyle(lab).opacity < 0.8 && w.getComputedStyle(lab).cursor === 'not-allowed', name + ': gear builder on: the option looks locked (dimmed, not-allowed)',
      w.getComputedStyle(lab).opacity + ' ' + w.getComputedStyle(lab).cursor);
    gbSet(w, false);
    T.ok(!ca.disabled, name + ': gear builder off: the box can be ticked');
    T.ok(!why || why.hidden, name + ': gear builder off: no reason line');
    T.ok(!lab.title && +w.getComputedStyle(lab).opacity === 1, name + ': gear builder off: no title, not dimmed');
    gbSet(w, true);
    T.ok(ca.disabled && why && !why.hidden, name + ': gear builder on again: locked, the reason back');

    T.group('round 327 (' + name + '): the talents on show');
    var r = A.results.filter(function (x) { return x.build.key === 'wrack_ds'; })[0];
    T.ok(!!r, name + ': a Wrack DS row in the results');
    if (!r) return;
    var b = r.build, sup = w.WL.talentValue(b, 'suppression', 'hitPct'), mal = w.WL.talentValue(b, 'malevolence', 'shadowCritPct');
    T.ok(sup > 0 && mal > 0, name + ': Wrack DS has Suppression and Malevolence', sup + ' / ' + mal);
    var tc = w.WL.talentHitCrit(b, A.runCfg);
    T.eq(tc.hit.value, sup, name + ': WL.talentHitCrit: Suppression\'s hit is the engine\'s value');
    T.eq(tc.shadowCrit, A.runCfg.gear.critIncludesAll ? 0 : mal, name + ': WL.talentHitCrit: Malevolence\'s Shadow crit');
    var inc = JSON.parse(JSON.stringify(A.runCfg)); inc.gear.critIncludesAll = true;
    T.eq(w.WL.talentHitCrit(b, inc).shadowCrit, 0, name + ': the sheet crit already includes talents: no Malevolence added');
    var st = r.stats, T0 = A.detailParts(r).T.stats || '';
    var dv = d.createElement('div'); dv.innerHTML = T0;
    var rows = Array.prototype.map.call(dv.querySelectorAll('.stattab tr'), function (tr) { return tr.textContent.replace(/\s+/g, ' '); });
    var shRow = rows.filter(function (t) { return /^ ?Crit % of Shadow spells/.test(t); })[0] || '';
    T.ok(shRow.indexOf(A.fmt(st.critPct + mal, 2)) >= 0 && shRow.indexOf('Malevolence ' + b.talents.malevolence + '/5 +' + mal) >= 0,
      name + ': "Stats used in the fight": a Shadow crit row with Malevolence', shRow || rows.join(' | '));
    T.ok(rows.some(function (t) { return /^ ?Hit chance %/.test(t) && t.indexOf('Suppression +' + sup) >= 0; }), name + ': "Stats used in the fight": Suppression in the Hit row');
    T.ok(!/Crit % \(before talents\)/.test(T0), name + ': "Stats used in the fight": no "(before talents)" crit row');
    var hitSrc = d.getElementById('ts_hitPct'), critSrc = d.getElementById('ts_critPct'), note = d.getElementById('totNote');
    T.ok(hitSrc && /Suppression/.test(hitSrc.textContent), name + ': Stats panel: the Hit % row names Suppression', hitSrc && hitSrc.textContent);
    T.ok(critSrc && /Malevolence/.test(critSrc.textContent), name + ': Stats panel: the Crit % row names Malevolence', critSrc && critSrc.textContent);
    T.ok(note && /Talents are added for each build/.test(note.textContent) && !/before Suppression/.test(note.textContent), name + ': Stats panel note: talents added per build', note && note.textContent);
  }

  T.async('round 327: the crit option and the hit / crit talents, live', function (done) {
    var f = frame();
    (async function () {
      var wI = await open(f, 'classic.html');
      T.ok(!!wI, 'classic.html opens in a frame and gets ready');
      if (wI) checkPage(wI, 'classic.html');
      var wN = await open(f, 'index.html');
      T.ok(!!wN, 'index.html opens in a frame and gets ready');
      if (!wN) return;
      checkPage(wN, 'index.html');
      T.group('round 327 (index.html): the "Stats used" chips');
      var A = wN.WL.APP;
      // round 334: the top row is no longer Wrack DS (Phase 1 BiS: Shadow Demo leads) — its row is selected for the chips
      var wrMain = A.mainRow && A.mainRow('wrack_ds'); if (wrMain && wN.WL.NEWUI.sel !== A.id(wrMain)) { wN.WL.NEWUI.select(A.id(wrMain)); await sleep(600); }
      var chips = Array.prototype.slice.call(wN.document.querySelectorAll('.uchips .uchip'));
      var crit = chips.filter(function (c) { return /^\s*Crit/i.test(c.textContent); })[0], hit = chips.filter(function (c) { return /^\s*Hit/i.test(c.textContent); })[0];
      T.ok(crit && hit, 'the Hit and Crit chips are shown');
      if (!crit || !hit) return;
      var wr = A.results.filter(function (x) { return x.build.key === 'wrack_ds'; }), mal = wN.WL.talentValue(wr[0].build, 'malevolence', 'shadowCritPct');
      var txt = crit.textContent.replace(/\s+/g, ' ');
      T.ok(wr.some(function (r) { return txt.indexOf(num(r.stats.critPct) + '% · Shadow ' + num(r.stats.critPct + mal) + '%') >= 0; }),
        'the Crit chip of the shown Wrack DS row: crit · Shadow crit with Malevolence', txt);
      T.ok(/Malevolence 5\/5/.test(crit.title), 'the Crit chip\'s title names Malevolence and its points', crit.title);
      T.ok(/Suppression 5\/5/.test(hit.title), 'the Hit chip\'s title names Suppression and its points', hit.title);
      var meta = crit.parentNode.querySelector('.meta');
      T.ok(meta && !/crit before talents/.test(meta.textContent), 'no "(crit before talents)" under the chips', meta && meta.textContent);
      T.eq((wN.WL.NEWUI.errors || []).length, 0, 'index.html: no errors (WL.NEWUI.errors)');
    })().catch(function (e) { T.ok(false, 'round 327 live test stopped', String(e && e.stack || e)); }).then(function () {
      try { f.remove(); } catch (e) { }
      done();
    });
  });
})();
