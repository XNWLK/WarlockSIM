// Round 322 tests: the new layout's page new.html (static checks; Node runner and browser). The owner's rule for the new
// layout: "just as long as nothing goes missing" — every id, control, help text (title) and action of index.html exists
// on new.html, and app/app.js finds what it needs there. new.html is made by tools/build-new-html.js from
// app/new/html/*.html; this file repeats that build and fails when new.html is out of date.
// Read as text, never run: index.html, new.html, the partials, tools/build-new-html.js, app/app.js and the other page
// scripts. A small HTML reader below (the same in Node and the browser) gives elements, attributes and nesting.
(function () {
  function get(path) { try { var x = new XMLHttpRequest(); x.open('GET', path, false); x.send(); return { ok: x.status === 200 || x.status === 0, text: x.responseText || '' }; } catch (e) { return { ok: false, text: '' }; } }
  function src(path) { var r = get(path); return r.ok ? r.text : ''; }
  function list(a, n) { n = n || 12; return a.slice(0, n).join(', ') + (a.length > n ? ' … (' + a.length + ' in all)' : ''); }
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  // ---------- the HTML reader: { root, all } with elements { tag, attrs, kids, parent, text } ----------
  var VOID = ' area base br col embed hr img input link meta param source track wbr ', RAW = ' script style textarea title ';
  var BLOCK = ' address article aside blockquote details dialog div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul ';
  function decode(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, function (m, e) {
      var l = e.toLowerCase();
      if (l.charAt(0) === '#') return String.fromCharCode(l.charAt(1) === 'x' ? parseInt(l.slice(2), 16) : +l.slice(1));
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00a0' }[l];
    });
  }
  function attrs(s) {
    var o = {}, m, re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    while ((m = re.exec(s))) o[m[1].toLowerCase()] = decode(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : '');
    return o;
  }
  function parse(html) {
    var root = { tag: '#root', attrs: {}, kids: [], parent: null, text: '' }, cur = root, all = [], low = html.toLowerCase(), m;
    var re = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;
    while ((m = re.exec(html))) {
      if (m[1]) {                                                    // an end tag closes up to its element (else ignored)
        var t = m[1].toLowerCase(), n = cur;
        while (n !== root && n.tag !== t) n = n.parent;
        if (n !== root) cur = n.parent;
      } else if (m[2]) {
        var tag = m[2].toLowerCase(), a = m[3] || '';
        if ((tag === 'option' || tag === 'optgroup') && cur.tag === 'option') cur = cur.parent;      // ends HTML leaves out
        if (tag === 'li' && cur.tag === 'li') cur = cur.parent;
        if ((tag === 'dt' || tag === 'dd') && (cur.tag === 'dt' || cur.tag === 'dd')) cur = cur.parent;
        if ((tag === 'td' || tag === 'th' || tag === 'tr') && (cur.tag === 'td' || cur.tag === 'th')) cur = cur.parent;
        if (tag === 'tr' && cur.tag === 'tr') cur = cur.parent;
        if (BLOCK.indexOf(' ' + tag + ' ') >= 0 && cur.tag === 'p') cur = cur.parent;
        var el = { tag: tag, attrs: attrs(a), kids: [], parent: cur, text: '' };
        cur.kids.push(el); all.push(el);
        if (RAW.indexOf(' ' + tag + ' ') >= 0) {                     // script, style, textarea, title: text up to the end tag
          var end = low.indexOf('</' + tag, re.lastIndex);
          if (end < 0) end = html.length;
          el.text = html.slice(re.lastIndex, end);
          re.lastIndex = end < html.length ? html.indexOf('>', end) + 1 : end;
        } else if (!/\/\s*$/.test(a) && VOID.indexOf(' ' + tag + ' ') < 0) cur = el;
      } else if (m[0].charAt(0) !== '<' || m[0] === '<') cur.text += m[0];
    }
    return { root: root, all: all };
  }
  function idMap(doc) { var o = {}; doc.all.forEach(function (e) { var k = e.attrs.id; if (k != null) (o[k] = o[k] || []).push(e); }); return o; }
  function inside(e, anc) { if (!anc) return false; for (var n = e.parent; n; n = n.parent) if (n === anc) return true; return false; }
  function cls(e) { return (' ' + norm(e.attrs['class'] || '') + ' '); }
  function opts(sel) {
    var out = [];
    (function walk(n) { n.kids.forEach(function (k) { if (k.tag === 'option') out.push((k.attrs.value != null ? k.attrs.value : norm(decode(k.text))) + (k.attrs.selected != null ? '*' : '')); else walk(k); }); })(sel);
    return out.join('|');
  }
  function optLabels(sel) {                                         // each option's value and the words it shows
    var out = [];
    (function walk(n) { n.kids.forEach(function (k) { if (k.tag === 'option') out.push((k.attrs.value != null ? k.attrs.value : '') + '=' + norm(decode(k.text))); else walk(k); }); })(sel);
    return out.join('|');
  }
  function count(doc, fn) { var o = {}; doc.all.forEach(function (e) { fn(e).forEach(function (k) { o[k] = (o[k] || 0) + 1; }); }); return o; }
  function scripts(doc) { return doc.all.filter(function (e) { return e.tag === 'script' && e.attrs.src != null; }).map(function (e) { return e.attrs.src; }); }

  var CACHE = null;
  function pages() {
    if (CACHE) return CACHE;
    var i = src('../index.html'), n = src('../new.html');
    CACHE = { idx: i, nw: n };
    if (i && n) { CACHE.I = parse(i); CACHE.N = parse(n); CACHE.ii = idMap(CACHE.I); CACHE.nn = idMap(CACHE.N); }
    return CACHE;
  }
  // The id families and ids that plan section 4 names: the scan below must find them all (else it went blind).
  var PLAN_FAMILIES = ['b_', 'd_', 'c_', 'g_', 'tv_', 'ts_', 'ws_', 'bn_', 'cdOn_', 'cdRace_'], PLAN_FULL = ['gbName', 'gbHits'];
  // Id families the scan cannot see: the gear builder's own item / own enchant fields (app.js gbFields(prefix) and
  // gbReadFields(prefix) with 'gbs_' / 'gbe_').
  var MORE_FAMILIES = ['gbs_', 'gbe_'];
  // Ids the page scripts make themselves (in markup strings: full ids and the prefixes of id families such as b_ …) and
  // the ids they look up with $('x') / getElementById('x').
  function scriptIds(P) {
    var full = {}, pre = {}, look = {};
    scripts(P.I).filter(function (s) { return /^(app|engine)\//.test(s); }).forEach(function (s) {
      var t = src('../' + s), m, re = /\bid=\\?"([A-Za-z][\w-]*)(\\?"|')/g, re2 = /\.id\s*=\s*'([\w-]+)'(\s*\+)?/g, re3 = /(?:\$|getElementById)\('([\w-]+)'(\s*\+)?/g;
      while ((m = re.exec(t))) { if (m[2].indexOf('"') >= 0) full[m[1]] = 1; else pre[m[1]] = 1; }
      while ((m = re2.exec(t))) { if (m[2]) pre[m[1]] = 1; else full[m[1]] = 1; }
      while ((m = re3.exec(t))) { if (m[2]) pre[m[1]] = 1; else look[m[1]] = 1; }
    });
    return { full: full, look: look, pre: Object.keys(pre).filter(function (p) { return /_$/.test(p); }) };
  }

  T.run('round 322: new.html is made from its partials (tools/build-new-html.js)', function () {
    T.group('new layout: the build');
    var tool = src('../tools/build-new-html.js'), page = src('../new.html');
    if (!tool || !page) { T.warn('new.html or tools/build-new-html.js not readable here (file://)', ''); return; }
    var mod = { exports: {} }, req = function (n) { return n === 'path' ? { resolve: function () { return ''; }, join: function () { return ''; } } : {}; };
    new Function('require', 'module', '__dirname', tool)(req, mod, '');    // the tool itself, loaded as a module
    var B = mod.exports;
    T.ok(B && typeof B.build === 'function' && /GENERATED FILE/.test(B.BANNER), 'the build tool gives build() and its note when it is loaded as a module');
    var res = B.build(function (name) { var r = get('../app/new/html/' + name); return r.ok ? r.text : null; });
    var a = page.replace(/\r\n/g, '\n').split('\n'), b = res.html.split('\n'), i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    T.ok(i === a.length && i === b.length, 'new.html is up to date with app/new/html/*.html (else run: node tools/build-new-html.js)',
      'first difference at line ' + (i + 1) + ': ' + JSON.stringify((a[i] || '').slice(0, 100)) + ' / partials: ' + JSON.stringify((b[i] || '').slice(0, 100)));
    var used = res.used, twice = Object.keys(used).filter(function (n) { return used[n] > 1; });
    T.ok(!twice.length, 'no partial is included twice (its ids would be doubled)', list(twice));
    var PLAN = ['00-shell.html', '10-header.html', '20-toolbar.html', '30-ranking.html', '40-dock.html', '45-dock-extra.html', '50-column.html',
      '55-gear.html', '60-editor.html', '70-charts.html', '75-tools.html', '80-dialogs.html'];
    var lost = PLAN.filter(function (n) { return !used[n]; });
    T.ok(!lost.length, 'the twelve partials of the plan are all in new.html', 'not included: ' + list(lost));
    T.ok(/^<!DOCTYPE html>\n<!-- GENERATED FILE/.test(page.replace(/\r\n/g, '\n')), 'new.html starts with the doctype and the note that it is generated');
  });

  T.run('round 322: every id of index.html is on new.html, once', function () {
    T.group('new layout: ids');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var ii = P.ii, nn = P.nn, keys = Object.keys(ii);
    T.ok(keys.length > 200, 'index.html read: ' + keys.length + ' ids');
    var missing = keys.filter(function (k) { return !nn[k]; }), twice = Object.keys(nn).filter(function (k) { return nn[k].length > 1; });
    T.ok(!missing.length, 'every id of index.html is on new.html', 'missing: ' + list(missing));
    T.ok(!twice.length, 'no id is used twice on new.html', 'twice: ' + list(twice));
    var S = scriptIds(P), looked = Object.keys(S.look).filter(function (k) { return ii[k]; }), gone = looked.filter(function (k) { return !nn[k]; });
    T.ok(looked.length > 150 && !gone.length, 'every id the page scripts look up ($(…) / getElementById) that index.html has is on new.html (' + looked.length + ')', 'missing: ' + list(gone));
    var blind = PLAN_FAMILIES.filter(function (f) { return S.pre.indexOf(f) < 0; }).concat(PLAN_FULL.filter(function (k) { return !S.full[k]; }));
    T.ok(!blind.length, 'the scan of the page scripts finds the id families and ids of the plan (' + PLAN_FAMILIES.join(' ') + ', ' + PLAN_FULL.join(', ') + ')', 'not found: ' + list(blind));
    var fam = S.pre.concat(MORE_FAMILIES.filter(function (f) { return S.pre.indexOf(f) < 0; }));
    var only = Object.keys(nn).filter(function (k) { return !ii[k]; });
    var clash = only.filter(function (k) { return k === 'steps' || S.full[k] || S.look[k] || fam.some(function (p) { return k.indexOf(p) === 0; }); });
    T.ok(!clash.length, 'no id made for new.html is one the page scripts make or look up themselves (' + fam.join(' ') + ' …, steps)', 'clash: ' + list(clash));
    T.ok(!nn.steps, 'no element with the id "steps" (app.js hides it after the first Sim!; the step strip is #stepStrip)');
  });

  // Help texts reworded on purpose on new.html, each with its new words (hook P5 4.1): index.html's "(right panel)" /
  // "(left panel)" would be wrong there (the Stats card and the settings tabs share one column, on either side); only the
  // bracket changed. Any other wording of these two is still a WARN.
  var REWORDED = {
    resetStats: 'Reset gear values, race, the crit option and Engineering to the defaults. Buffs, consumables and fight settings (the tabs below) are not touched.',
    resetSide: 'Reset raid buffs, boss debuffs, boss armor, consumables, fight settings, pet scaling and options to the defaults. Your stats (the Stats card above) are not touched.',
    // round 323 (P9, plan 1.9): the layout switch leads to the other page, so each page names the other layout
    layoutSwitch: 'Open the classic layout of this page, with your settings',
  };
  function planned(k, t) { return Object.prototype.hasOwnProperty.call(REWORDED, k) && norm(t || '') === REWORDED[k]; }

  T.run('round 322: each id is the same control as on index.html', function () {
    T.group('new layout: same controls');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var ii = P.ii, nn = P.nn;
    var ATTR = ['type', 'min', 'max', 'step', 'value', 'checked', 'selected', 'multiple', 'disabled', 'readonly', 'name', 'maxlength', 'for', 'aria-controls', 'href', 'target', 'download', 'accept'];
    var tag = [], attr = [], data = [], opt = [], relabel = [], noTitle = [], reworded = [];
    Object.keys(ii).forEach(function (k) {
      var a = ii[k][0], b = nn[k] && nn[k][0]; if (!b) return;
      if (a.tag !== b.tag) tag.push(k + ' (' + a.tag + ' → ' + b.tag + ')');
      ATTR.forEach(function (x) { if (a.attrs[x] !== b.attrs[x]) attr.push(k + ' ' + x + ': ' + JSON.stringify(a.attrs[x]) + ' → ' + JSON.stringify(b.attrs[x])); });
      Object.keys(a.attrs).forEach(function (x) { if (/^data-/.test(x) && a.attrs[x] !== b.attrs[x]) data.push(k + ' ' + x); });
      if ((a.tag === 'select' || a.tag === 'datalist') && opts(a) !== opts(b)) opt.push(k);
      else if ((a.tag === 'select' || a.tag === 'datalist') && optLabels(a) !== optLabels(b)) relabel.push(k);
      if (a.attrs.title != null) { if (b.attrs.title == null) noTitle.push(k); else if (norm(a.attrs.title) !== norm(b.attrs.title) && !planned(k, b.attrs.title)) reworded.push(k); }
    });
    T.ok(!tag.length, 'every id keeps its element (a button stays a button, a <details> a <details> …)', list(tag));
    T.ok(!attr.length, 'every id keeps type, min / max / step, value, checked, name, for, aria-controls, href …', list(attr));
    T.ok(!data.length, 'every id keeps its data-* attributes and their values', list(data));
    T.ok(!opt.length, 'every list (<select>) keeps its options, their values and the default choice', list(opt));
    if (relabel.length) T.warn('the words of a list\'s options changed on new.html', list(relabel, 40));
    else T.ok(true, 'every list\'s options show the same words as on index.html');
    T.ok(!noTitle.length, 'every id keeps its help text (title)', 'no title: ' + list(noTitle));
    if (reworded.length) T.warn('help texts (title) reworded on new.html', list(reworded, 40));
    else T.ok(true, 'every id\'s help text (title) is word for word the one of index.html (planned rewordings: ' + Object.keys(REWORDED).join(', ') + ')');
    var tI = count(P.I, function (e) { return e.attrs.title != null ? [norm(e.attrs.title)] : []; }), tN = count(P.N, function (e) { return e.attrs.title != null ? [norm(e.attrs.title)] : []; });
    Object.keys(REWORDED).forEach(function (k) {                    // a planned rewording stands in for index.html's words
      var a = ii[k] && ii[k][0], b = nn[k] && nn[k][0];
      if (a && b && a.attrs.title != null && planned(k, b.attrs.title)) { var o = norm(a.attrs.title); tN[o] = (tN[o] || 0) + 1; }
    });
    var lostT = Object.keys(tI).filter(function (t) { return (tN[t] || 0) < tI[t]; });
    if (lostT.length) T.warn('help texts (title) of index.html not in new.html\'s markup (a module may make them)', list(lostT.map(function (t) { return JSON.stringify(t.slice(0, 60)); }), 20));
    else T.ok(true, 'every help text (title) of index.html is in new.html\'s markup (' + Object.keys(tI).length + ')');
  });

  T.run('round 322: the actions without an id (data-* attributes)', function () {
    T.group('new layout: actions');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var pairs = function (e) { return Object.keys(e.attrs).filter(function (x) { return /^data-/.test(x); }).map(function (x) { return x + '=' + e.attrs[x]; }); };
    var dI = count(P.I, pairs), dN = count(P.N, pairs), lost = Object.keys(dI).filter(function (k) { return (dN[k] || 0) < dI[k]; });
    T.ok(!lost.length, 'every data-* attribute of index.html, with its value, is on new.html as often (' + Object.keys(dI).length + ')', list(lost));
    ['data-qgear', 'data-qside', 'data-armopen', 'data-tlzoom', 'data-apltab', 'data-aplfmt', 'data-label', 'data-armed'].forEach(function (x) {
      var has = function (e) { return e.attrs[x] != null ? [x] : []; }, i = count(P.I, has)[x] || 0, n = count(P.N, has)[x] || 0;
      T.ok(i > 0 && n >= i, x + ': ' + n + ' on new.html (index.html: ' + i + ')');
    });
    var qb = P.nn.quickbar && P.nn.quickbar[0], out = P.N.all.filter(function (e) { return (e.attrs['data-qgear'] != null || e.attrs['data-qside'] != null) && !inside(e, qb); });
    T.ok(qb && !out.length, 'the Quick setup buttons (data-qgear / data-qside) are inside #quickbar');
  });

  T.run('round 322: what app/app.js needs from the page (plan 1.4)', function () {
    T.group('new layout: contracts');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var ii = P.ii, nn = P.nn, one = function (k) { return nn[k] && nn[k][0]; };
    var DET = ['editor', 'compare', 'tools', 'lenSheet', 'advFight', 'cheatBox', 'gbNext', 'gbOpt', 'charts', 'edSimpleBox', 'edRulesBox', 'edRanksBox'];
    var notDet = DET.filter(function (k) { return !one(k) || one(k).tag !== 'details'; });
    T.ok(!notDet.length, DET.map(function (k) { return '#' + k; }).join(', ') + ' are <details> (app.js opens them and reads .open)', list(notDet));
    var rs = one('results'), rk = rs ? rs.kids.map(function (e) { return e.tag; }) : [];
    T.ok(rs && rs.tag === 'table' && rk.indexOf('thead') >= 0 && rk.indexOf('tbody') >= 0, '#results is a table with a thead and a tbody (app.js writes the rows into "#results tbody")', rk.join(' '));
    var tabs = P.N.all.filter(function (e) { return cls(e).indexOf(' tabs ') >= 0; });
    T.eq(tabs.length, 1, 'one element has the class "tabs" (app.js switches every .tabs [role=tab] and its pane)');
    var row = tabs.filter(function (e) { return one('tab_buffs') && inside(one('tab_buffs'), e); })[0];
    var tabIds = row ? P.N.all.filter(function (e) { return inside(e, row) && e.attrs.role === 'tab'; }).map(function (e) { return e.attrs.id || '(a tab without id)'; }) : [];
    T.eq(tabIds.join(' '), 'tab_buffs tab_cons tab_fight tab_gear', 'that row holds the settings tabs: Buffs & debuffs, Consumables, Fight & pets, Gear');
    var noPane = tabIds.filter(function (k) { var c = one(k) && one(k).attrs['aria-controls']; return !c || !one(c) || one(c).attrs.role !== 'tabpanel'; });
    T.ok(tabIds.length && !noPane.length, 'each settings tab names its pane (aria-controls → a tabpanel)', list(noPane));
    T.eq(one('tab_gear') && one('tab_gear').attrs['aria-controls'], 'pane_gear', '#tab_gear opens #pane_gear');
    var set = one('settings'), pg = one('pane_gear');
    T.ok(set && pg && !inside(pg, set), '#pane_gear is outside #settings (gear inputs must not run the settings\' change handler)');
    T.ok(pg && one('gearTop') && inside(one('gearTop'), pg) && one('gear') && inside(one('gear'), one('gearTop')), '#pane_gear > #gearTop > #gear (app.js moves #gear into #gearTop)');
    // app.js scopes handlers by these boxes ($('gear').addEventListener, closest('#editor') …): every id inside one of them
    // on index.html is inside it on new.html. The plan moves the Upgrades box (#gbNext) out of #gear into the dock.
    var SCOPES = ['settings', 'editor', 'quickbar', 'gear', 'tools', 'compare', 'charts', 'lenSheet', 'armDlg', 'aplDlg', 'layoutDlg', 'tourCard',
      'shareOut', 'stale', 'simBar', 'advFight', 'cheatBox', 'gbOpt', 'gbNext', 'refBar', 'presetMenu', 'totalTable', 'cdTl', 'edTrees', 'edTl'];
    var MOVED = { gbNext: 'gear', gbNextBody: 'gear' }, left = [];
    SCOPES.forEach(function (s) {
      var a = ii[s] && ii[s][0], b = one(s); if (!a) return;
      P.I.all.forEach(function (e) {
        var k = e.attrs.id; if (k == null || !inside(e, a) || MOVED[k] === s) return;
        if (one(k) && !inside(one(k), b)) left.push(k + ' (not in #' + s + ')');
      });
    });
    T.ok(!left.length, 'every id inside #settings, #editor, #quickbar, #gear, #tools, the dialogs … on index.html is inside it on new.html', list(left));
    var into = set ? P.N.all.filter(function (e) { var k = e.attrs.id; return k != null && ii[k] && inside(e, set) && !inside(ii[k][0], ii.settings[0]); }).map(function (e) { return e.attrs.id; }) : ['#settings missing'];
    T.ok(!into.length, 'no control of index.html moved into #settings (its change handler reads every setting)', list(into));
    var STUBS = ['layoutBtn', 'layoutDlg', 'layoutTitle', 'layoutClose', 'ly_left', 'ly_right', 'ly_stack', 'layoutReset', 'layoutNow', 'presetSel'];
    var cs = one('compatStubs'), inStubs = cs ? P.N.all.filter(function (e) { return e.attrs.id != null && inside(e, cs); }).map(function (e) { return e.attrs.id; }) : [];
    T.ok(cs && cs.attrs.hidden != null, '#compatStubs is there and hidden');
    T.eq(inStubs.slice().sort().join(' '), STUBS.slice().sort().join(' '), 'the compat stubs hold exactly the ids the plan allows there (the classic Layout button and dialog, presetSel)');
    // references inside the page: what does not resolve on new.html must not resolve on index.html either
    var refs = function (doc, map) {
      var o = {};
      doc.all.forEach(function (e) {
        ['for', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'data-proxy'].forEach(function (x) {
          if (e.attrs[x] != null) e.attrs[x].split(/\s+/).filter(Boolean).forEach(function (r) { if (!map[r]) o[x + '=' + r] = 1; });
        });
      });
      return o;
    };
    var rI = refs(P.I, ii), rN = Object.keys(refs(P.N, nn)).filter(function (k) { return !rI[k]; });
    T.ok(!rN.length, 'every for / aria-controls / aria-labelledby / data-proxy on new.html names an id that is there', list(rN));
  });

  T.run('round 322: the new layout\'s own markup (views, reveal kinds)', function () {
    T.group('new layout: views and reveal');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var nn = P.nn, one = function (k) { return nn[k] && nn[k][0]; };
    var KIND = /^(view:(char|build|io)|ctab:[\w-]+|dock:[\w-]+|chart:[\w-]+|unfold:(char|dock|charts))$/, bad = [];
    P.N.all.forEach(function (e) {
      var v = e.attrs['data-reveal']; if (v == null) return;
      v.split(/\s+/).filter(Boolean).forEach(function (k) {
        var tab = /^ctab:/.test(k) && one(k.slice(5));
        if (!KIND.test(k) || (/^ctab:/.test(k) && !(tab && tab.attrs.role === 'tab'))) bad.push((e.attrs.id || e.tag) + ' ' + k);
      });
    });
    T.ok(!bad.length, 'every data-reveal is a known kind (view, ctab, dock, chart, unfold) and every ctab names a tab button', list(bad));
    var want = { cvChar: 'view:char', editor: 'view:build', tools: 'view:io', compare: 'dock:compare', lenSheet: 'chart:racial',
      pane_buffs: 'ctab:tab_buffs', pane_cons: 'ctab:tab_cons', pane_fight: 'ctab:tab_fight', pane_gear: 'ctab:tab_gear' };
    var wrong = Object.keys(want).filter(function (k) { return !one(k) || (' ' + norm(one(k).attrs['data-reveal'] || '') + ' ').indexOf(' ' + want[k] + ' ') < 0; });
    T.ok(!wrong.length, 'the plan\'s reveal kinds: #cvChar view:char, #editor view:build, #tools view:io, #compare dock:compare, #lenSheet chart:racial, each settings pane its tab', list(wrong));
    T.ok(one('char') && /^(char|build|io)$/.test(one('char').attrs['data-view'] || ''), '#char has a column view (data-view)');
    var views = {}; P.N.all.forEach(function (e) { if (e.tag === 'button' && e.attrs['data-view'] != null) views[e.attrs['data-view']] = 1; });
    T.eq(Object.keys(views).sort().join(' '), 'build char io', 'view buttons: Character & fight (char), Build editor (build), Codes & batch (io)');
    T.ok(!P.N.all.some(function (e) { return e.attrs['data-dtab'] != null; }), 'no data-dtab in new.html\'s markup (app.js\'s details tabs use it)');
    var REGIONS = ['app', 'work', 'buildPanel', 'dock', 'dockbar', 'dockbody', 'char', 'cviews', 'cbody', 'cvChar', 'cfoot', 'crail', 'chartArea', 'toast', 'stepStrip'];
    var noReg = REGIONS.filter(function (k) { return !one(k); });
    T.ok(!noReg.length, 'the regions of the frame are there (#app, #work, #dock, #char, #chartArea, #toast …)', list(noReg));
    T.ok(one('work') && ['buildPanel', 'dock', 'char', 'crail'].every(function (k) { return one(k) && inside(one(k), one('work')); }), '#work holds the ranking, the dock, the column and its rail');
    // the dock (hook P3 4): P4's boxes live in its body; its tab bar is the dock's own tablist, not app.js's details tabs
    var db = one('dockbody'), dt = one('dkTabs');
    T.ok(db && ['compare', 'gbNext'].every(function (k) { return one(k) && inside(one(k), db); }), '#compare and #gbNext are inside #dockbody (45-dock-extra.html stays included in the dock\'s body)');
    T.ok(dt && dt.attrs.role === 'tablist' && inside(dt, one('dockbar')) && cls(dt).indexOf(' dtabs ') < 0 && cls(dt).indexOf(' tabs ') < 0,
      'the dock\'s tab bar #dkTabs is a role=tablist inside #dockbar (not .dtabs / .tabs: app.js\'s own tab rows)');
  });

  T.run('round 322: scripts and styles of new.html', function () {
    T.group('new layout: scripts and styles');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var si = scripts(P.I), sn = scripts(P.N);
    T.eq(sn.filter(function (s) { return s.indexOf('app/new/') !== 0; }).join(' '), si.join(' '), 'new.html loads the scripts of index.html, in the same order');
    var at = sn.indexOf('app/app.js'), core = sn.indexOf('app/new/core.js'), boot = sn.indexOf('app/new/boot.js');
    T.eq(sn.slice(core + 1, at).join(' '), ['header', 'ranking', 'dock', 'dock-extra', 'column', 'gear', 'editor', 'charts'].map(function (m) { return 'app/new/' + m + '.js'; }).join(' '),
      'app/new/core.js, then the eight area modules, right before app/app.js');
    T.ok(core > 0 && boot === sn.length - 1 && boot === at + 1, 'app/new/boot.js comes right after app/app.js, last');
    var theme = P.N.all.filter(function (e) { return e.tag === 'script' && e.attrs.src === 'app/new/theme.js'; })[0], head = P.N.all.filter(function (e) { return e.tag === 'head'; })[0];
    T.ok(theme && head && inside(theme, head), 'app/new/theme.js (the Theme button\'s early script) is in the head');
    var css = P.N.all.filter(function (e) { return e.tag === 'link' && /stylesheet/.test(e.attrs.rel || '') && /^app\/new\//.test(e.attrs.href || ''); }).map(function (e) { return e.attrs.href.slice(8); });
    T.eq(css.join(' '), 'classic.css base.css header.css ranking.css dock.css dock-extra.css column.css gear.css editor.css charts.css', 'the style files: classic.css, base.css, then the eight areas');
    var files = sn.concat(css.map(function (c) { return 'app/new/' + c; })).filter(function (f) { return f.indexOf('app/new/') === 0; });
    var none = files.filter(function (f) { return !get('../' + f).ok; });
    T.ok(!none.length, 'every app/new/ file new.html loads is there (' + files.length + ')', list(none));
    T.ok(!P.N.all.some(function (e) { return e.tag === 'style'; }), 'no inline <style> on new.html (the look is in app/new/*.css)');
  });

  // Round 323 (P9, plan 1.9): the layout switch. One button #layoutSwitch on each page (app/layout-switch.js gives it its
  // click), the pick in 'wfs.layoutPick', and a tiny script in index.html's head that moves on to new.html when the pick
  // is 'new' (keeping "?…" and "#…"). new.html never moves by itself. The live test drives it (test-new-layout-live.js).
  T.run('round 323: the layout switch (both pages)', function () {
    T.group('new layout: the layout switch');
    var P = pages(); if (!P.I || !P.N) { T.warn('index.html or new.html not readable here (file://)', ''); return; }
    var bI = P.ii.layoutSwitch && P.ii.layoutSwitch[0], bN = P.nn.layoutSwitch && P.nn.layoutSwitch[0];
    var hI = P.I.all.filter(function (e) { return e.tag === 'header'; })[0], hN = P.N.all.filter(function (e) { return e.tag === 'header'; })[0];
    T.ok(bI && bI.tag === 'button' && bI.attrs.type === 'button' && inside(bI, hI) && norm(bI.text) === 'Try the new layout' && bI.attrs.hidden == null,
      'index.html: the button "Try the new layout" (#layoutSwitch) in the header, shown');
    T.ok(bI && /themebtn/.test(bI.attrs['class'] || '') && P.ii.layoutBtn && bI.parent === P.ii.layoutBtn[0].parent, 'index.html: it sits next to the Layout button, in the same look (themebtn)');
    T.ok(bN && bN.tag === 'button' && inside(bN, hN) && norm(bN.text) === 'Classic layout' && bN.attrs.hidden == null, 'new.html: the button "Classic layout" (#layoutSwitch) in the header, shown');
    T.ok(bI && bN && bI.attrs.title && bN.attrs.title && /new layout/.test(bI.attrs.title) && /classic layout/.test(bN.attrs.title), 'each button\'s help text names the layout it opens');
    var si = scripts(P.I), sn = scripts(P.N);
    T.ok(si.indexOf('app/layout-switch.js') >= 0 && si.indexOf('app/layout-switch.js') < si.indexOf('app/app.js') && sn.indexOf('app/layout-switch.js') >= 0,
      'both pages load app/layout-switch.js (before app/app.js; it reads WL.APP only when clicked)');
    var sw = src('../app/layout-switch.js');
    T.ok(/'wfs\.layoutPick'/.test(sw) && /'new' : 'classic'/.test(sw) && /'new\.html' : 'index\.html'/.test(sw) && /location\.search \+ hash/.test(sw),
      'app/layout-switch.js: a click stores the pick (\'new\' / \'classic\') and opens the other page with the settings (#share=…)');
    T.ok(sw && !/location\.replace|localStorage\.getItem\(KEY\)/.test(sw), 'app/layout-switch.js never moves a page by itself (only a click does)');
    var inl = function (doc) { return doc.all.filter(function (e) { return e.tag === 'script' && e.attrs.src == null; }); };
    var redir = inl(P.I).filter(function (e) { return /wfs\.layoutPick/.test(e.text); });
    var firstEl = P.I.all.filter(function (e) { return e.tag === 'script' || e.tag === 'header' || (e.tag === 'link' && /stylesheet/.test(e.attrs.rel || '')); })[0];
    T.ok(redir.length === 1 && firstEl === redir[0], 'index.html: one head script for the pick, before the style sheets and the page (so nothing else loads first)');
    T.ok(redir.length === 1 && /localStorage\.getItem\('wfs\.layoutPick'\) === 'new'/.test(redir[0].text) &&
      /location\.replace\('new\.html' \+ location\.search \+ location\.hash\)/.test(redir[0].text) && /try \{[\s\S]*\} catch \(e\)/.test(redir[0].text),
      'index.html: with the pick \'new\' it moves on to new.html, keeping "?…" and "#…" (storage off: it stays)');
    T.ok(!inl(P.N).some(function (e) { return /layoutPick|location\.replace/.test(e.text); }) && !/layoutPick/.test(src('../app/new/theme.js')),
      'new.html never moves by itself (no redirect script)');
  });

  T.run('round 322: the hook points in app/app.js', function () {
    T.group('new layout: app/app.js');
    var app = src('../app/app.js'), core = src('../app/new/core.js'), boot = src('../app/new/boot.js');
    if (!app || !core) { T.warn('app/app.js or app/new/core.js not readable here (file://)', ''); return; }
    T.ok(app.indexOf('WL.APP = (function () {') >= 0 && app.indexOf('if (WL.NEWUI) (function (N) {') >= 0 && app.indexOf('N._init(WL.APP);') >= 0,
      'the bridge: WL.APP on both pages; on new.html the hook points and the modules\' init');
    var NAMES = ['render', 'renderStatbar', 'renderSimStatus', 'showStale', 'initSettings', 'renderTotals', 'tabCounts', 'renderConsSlots', 'renderCheat',
      'renderCdTl', 'renderSetupBar', 'renderRefBar', 'renderPresets', 'edStart', 'renderEditor', 'renderRuleEd', 'renderTimeline', 'renderQuickOut',
      'renderPts', 'renderGear', 'renderGearEdit', 'renderTrinketUse', 'renderGbOpt', 'renderNext', 'renderCompareOptions', 'renderCompare', 'chOptions',
      'renderChart', 'renderBuffChart', 'renderLen', 'renderSetups', 'renderBatch', 'lyApply', 'tourShow', 'shareBase'];
    var unbound = NAMES.filter(function (n) { return app.indexOf(n + ' = N.wrap(\'' + n + '\', ' + n + ');') < 0; });
    T.ok(!unbound.length, 'the ' + NAMES.length + ' hook points of the plan are re-bound on new.html', list(unbound));
    var decl = NAMES.filter(function (n) { return app.split('\n  function ' + n + '(').length !== 2 || app.split('function ' + n + '(').length !== 2; });
    T.ok(!decl.length, 'each of them is one plain function of app/app.js (so the re-binding reaches every caller)', list(decl));
    T.eq(app.split('if (detailRaw) return { T: T, head: h };').length - 1, 1, 'detail() gives its parts to WL.APP.detailParts (one line)');
    T.ok(app.indexOf("shareBase = (function (f) { return function () { return f().replace(/\\/(?:new|classic)\\.html$/, '/'); }; })(shareBase);") >= 0,
      'share links made on new.html (or classic.html) open the site\'s front page; index.html\'s links are unchanged');
    // the hook patch after wave 1 (build/hooks-applied.md): what the area modules read through WL.APP besides the plan's list
    var HOOKS = ['get quick() { return quick; }', 'get quickSel() { return quickSel; }', 'get ptVals() { return ptVals; }', 'get heldCustoms() { return heldCustoms; }',
      'get CH_STATS() { return CH_STATS; }', 'get CH_MAX() { return CH_MAX; }', 'get CH_LEN() { return CH_LEN; }', 'setChart: function (c) { chart = c; }',
      'petName: function (k) { return PET_NAMES[k] || k; }', 'quickFromSheet: function () { return quickFromSheet; }', 'buildSig: function () { return buildSig; }',
      'gbSave: function () { return gbSave; }', 'shownRotation: function () { return shownRotation; }', 'actLabel: function () { return actLabel; }',
      'auraName: function () { return auraName; }', 'auraKeys: function () { return auraKeys; }'];
    var noHook = HOOKS.filter(function (h) { return app.indexOf(h) < 0; });
    T.ok(!noHook.length, 'WL.APP also gives the ' + HOOKS.length + ' members of the hook patch (quick sim, chart lists, setChart, petName, gbSave, rotation and aura names)', list(noHook));
    T.ok(/if \(WL\.LAYOUT === 'new'\) W = Math\.max\(340, Math\.min\(1500, cw\)\);/.test(app) && /if \(WL\.LAYOUT === 'new' && W >= 620\) direct = true;/.test(app),
      'renderChart on new.html only: drawn up to 1500 px wide, every line named at its end (index.html: 1100 px, names up to four lines)');
    T.ok(/WL\.LAYOUT = 'new';/.test(core) && /WL\.NEWUI = NEWUI;/.test(core) && /NEWUI\.override\('lyApply'/.test(core) && /NEWUI\.override\('render'/.test(core),
      'app/new/core.js makes WL.NEWUI, and its own overrides: lyApply (nothing) and render (the ranking, then the dock)');
    T.ok(/_ready\(\)/.test(boot), 'app/new/boot.js starts the modules\' ready()');
    T.ok(/function scrollIn\(t, block\) \{[\s\S]{0,400}app\.contains\(t\) && getComputedStyle\(app\)\.display === 'grid'[\s\S]{0,300}window\.scrollTo\(/.test(core),
      'core\'s reveal / focusStep keep M\'s frame in place (the window goes back to the frame\'s top when a scroll into view moved it)');
  });

  // the ranking's build cell (owner, 2026-12-12: "i dont like how the edit a copy button overlaps. also the "best X" gets
  // cut off for all specs"; asked icon or words: "words"): the row's "Edit a copy" sits in a place of its own at the first
  // line's end, never floated over the tags; the tree tag says "best Demonology" in full (round 344) and the second
  // line is never cut
  T.run('the ranking\'s build cell: Edit a copy in its own place, the tree tags whole', function () {
    T.group('new layout: ranking rows');
    var js = src('../app/new/ranking.js'), css = src('../app/new/ranking.css');
    if (!js || !css) { T.warn('app/new/ranking.js or ranking.css not readable here (file://)', ''); return; }
    var row = (js.match(/function mainRowHtml\([\s\S]*?\n  \}\n/) || [''])[0];
    var l1 = row.indexOf('<div class="l1">'), ed = row.indexOf('data-editcopy="'), l2 = row.indexOf('<div class="l2">');
    T.ok(l1 > 0 && ed > l1 && l2 > ed, 'the row\'s button[data-editcopy] is drawn inside the first line (div.l1), before the second line starts');
    T.ok(/\(b\.custom \? 'Edit this build' : 'Edit a copy'\) \+ '<\/button>/.test(row) && /'Edit a copy in the build editor'/.test(row),
      'the button says "Edit a copy" ("Edit this build" for your own builds), its help text "Edit a copy in the build editor"');
    // the rules for the button itself (its invisible ::after tap area on touch screens is absolute, inside the button)
    var actRules = (css.match(/[^{}]*td\.bn \.act[^{}]*\{[^}]*\}/g) || []).filter(function (r) {
      return r.split('{')[0].split(',').some(function (s) { return /td\.bn \.act(:[a-z-]+)?\s*$/.test(s.trim()); });
    });
    T.ok(actRules.length && !actRules.some(function (r) { return /position:\s*absolute|transform:/.test(r.split('{')[1]); }), 'ranking.css never floats the button over the cell (no position: absolute on td.bn .act)', actRules.join(' | '));
    T.ok(!/\.l2 > \.ctag[^{]*\{[^}]*(text-overflow|overflow:\s*hidden)/.test(css) && !/td\.bn \.l2 \{[^}]*overflow:\s*hidden/.test(css) && !/td\.bn \{[^}]*max-width/.test(css),
      'ranking.css never cuts the second line or its tree tags (no overflow: hidden / ellipsis there, no max-width on the name cell)');
    var code = (js.match(/  var TREE_SHORT = [\s\S]*?\n  function treeTags\(r\) \{[\s\S]*?\n  \}\n/) || [''])[0];
    if (!code) { T.ok(false, 'ranking.js has TREE_SHORT and treeTags()'); return; }
    var A = { buildName: function () {
      return '<span class="split">2/31/18</span>Shadow Demo<span class="bsub">Orc' +
        '<span class="ctag t-demonology" title="Best build with at least 25 Demonology points: always shown, however far behind it is">best Demonology</span>' +
        '<span class="ctag t-affliction" title="Best build with at least 25 Affliction points: always shown, however far behind it is">best Affliction</span></span>';
    } };
    var tags = new Function('A', code + '\nreturn treeTags;')(A)({});
    // round 344 (Xn: "fit the full words like affliction, demonology and destruction"): the tags keep app.js's full words
    T.ok(/>best Demonology<\/span>/.test(tags) && />best Affliction<\/span>/.test(tags), 'the tags read "best Demonology" / "best Affliction" in the row', tags);
    T.ok(/title="Best build with at least 25 Demonology points/.test(tags) && /title="Best build with at least 25 Affliction points/.test(tags), 'their help text is app.js\'s', tags);
  });
})();
