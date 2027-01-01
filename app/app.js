// UI for Xn's Forever Warlock Sim: stat bar -> run every build × race (+ "No race" baseline) -> stat weights -> ranked table with expandable details.
(function () {
  var cfg = WL.pageDefaultConfig();   // round 211: WL.DEFAULT_CONFIG + the page's gear mode (Pre-BiS)
  // raceOpen[buildKey]: the build's other races are shown under its row (round 44: one row per build, best race first).
  // dirty: settings changed after the last run → the results are marked as out of date (round 44).
  var results = [], weights = {}, open = {}, raceOpen = {}, logMode = {}, runCfg = cfg, running = false, dirty = false;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (x, d) { return (x == null || !isFinite(x)) ? '–' : x.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };

  // Round 327 (user, 2026-12-09: "i dont know if it recognizes my hit and crit talents correctly"): what a build's hit and
  // crit talents add, as the engine counts them, for the pages to show — Suppression's hit (engine/stats.js, all spells),
  // Malevolence's crit on Shadow spells (engine/spelltable.js; not when "Sheet crit % already includes talents" is ticked,
  // c.gear.critIncludesAll: then it is in the sheet already), Agonizing Flames on Searing Pain and Fire and Brimstone on
  // Conflagrate (spelltable.js, always). Values from WL.talentValue, nothing of its own. Both layouts (dock.js too).
  WL.talentHitCrit = function (build, c) {
    var tal = (build && build.talents) || {}, b = { talents: tal };
    var one = function (k, fld) { var t = WL.TALENT_BY_KEY[k]; return { key: k, name: t.name, pts: tal[k] || 0, ranks: t.ranks, value: WL.talentValue(b, k, fld) }; };
    var inc = !!(c && c.gear && c.gear.critIncludesAll), mal = one('malevolence', 'shadowCritPct');
    return {
      hit: one('suppression', 'hitPct'),
      shadowCrit: inc ? 0 : mal.value, malevolence: mal, critIncluded: inc,
      spells: [['searingPain', 'agonizingFlames', 'spCritPct'], ['conflagrate', 'fireAndBrimstone', 'conflagCritPct']].map(function (x) {
        var t = one(x[1], x[2]); t.spell = x[0]; return t;
      }).filter(function (t) { return t.value > 0; }),
    };
  };

  // ---------- round 322: the bridge to the new layout (new.html, app/new/*.js) ----------
  // WL.APP (both pages): read access to this page's state (getters) and its functions. Each function calls the name's
  // current binding, so the new layout's wrappers apply. On new.html (WL.NEWUI, made by app/new/core.js) the names at the
  // end of this block are re-bound to WL.NEWUI.wrap wrappers: every caller in this file and every listener added later
  // goes through them; then the new layout's modules start (their init). shareBase is wrapped on both pages: a link made
  // on new.html or classic.html opens the site's front page (index.html: unchanged). detailRaw: see detail().
  var detailRaw = false;
  shareBase = (function (f) { return function () { return f().replace(/\/(?:new|classic)\.html$/, '/'); }; })(shareBase);
  WL.APP = (function () {
    var A = {
      get results() { return results; }, get weights() { return weights; }, get cfg() { return cfg; }, get runCfg() { return runCfg; },
      get running() { return running; }, get dirty() { return dirty; }, get open() { return open; }, get raceOpen() { return raceOpen; },
      get pins() { return pins; }, get myRace() { return myRace; }, get allRaces() { return allRaces; }, get refRun() { return refRun; },
      get prevRun() { return prevRun; }, get simProg() { return simProg; }, get ed() { return ed; }, get quickRunning() { return quickRunning; },
      get chart() { return chart; }, get setups() { return setups; }, get STATS() { return STATS; }, get WSTAT_NAMES() { return WSTAT_NAMES; },
      get quick() { return quick; }, get quickSel() { return quickSel; }, get ptVals() { return ptVals; }, get heldCustoms() { return heldCustoms; },   // the build editor's quick sim (hook P7-1)
      get CH_STATS() { return CH_STATS; }, get CH_SCALE() { return CH_SCALE; }, get CH_MAX() { return CH_MAX; }, get CH_LEN() { return CH_LEN; },   // the Charts section's stats, its "every build" count, its fight lengths (hooks P4-1, P4-6)
      stop: function () { if (stopCur) stopCur(); },                  // what Stop does while a run is on
      detailParts: function (r) { detailRaw = true; try { return detail(r); } finally { detailRaw = false; } },   // { T: tab bodies, head }
      select: function (key) { Object.keys(open).forEach(function (k) { delete open[k]; }); if (key) open[key] = true; render(); },
      applySnapshot: function (s) { var u = WL.applySettings(cfg, typeof s === 'string' ? JSON.parse(s) : s); initSettings(); renderTotals(); markDirty(); return u; },
      setTour: function (list) { TOUR = list; },                      // from a module's ready() (TOUR is set further down)
      setChart: function (c) { chart = c; },                          // new.html's Charts tabs give app.js back the open tab's chart (hook P8-1)
      petName: function (k) { return PET_NAMES[k] || k; },             // 'succubus' → 'Succubus', as the classic details say it (hook P3-3)
      snapshot: function () { return JSON.stringify(WL.settingsSnapshot(cfg)); },
      checkShipped: function () { checkShipped(results); },           // round 383 (tests): the start-up check of the shipped rows again
      chartOld: function (c) { return chartOld(c); },                 // round 383: '' or why the chart is out of date
      get lenOld() { return lenOld(); },                              // round 383: the same for Racials by fight length
      isShipped: function () {                                        // the built-in rows shown are data/default-results.js's
        var D = WL.DEFAULT_RESULTS, mine = results.filter(function (r) { return !r.build.custom; });
        return !!D && mine.length === D.results.length && JSON.stringify(snapNoCut(runCfg)) === D.settings &&
          mine.every(function (r, i) { return r.build.key === D.keys[i] && r.race === D.results[i].race && r.dps === D.results[i].dps; });
      },
    };
    var F = {                                                         // each name's current binding: A[name](...) calls it
      render: function () { return render; }, renderStatbar: function () { return renderStatbar; }, renderSimStatus: function () { return renderSimStatus; },
      renderRefBar: function () { return renderRefBar; }, renderTotals: function () { return renderTotals; }, renderGear: function () { return renderGear; },
      renderEditor: function () { return renderEditor; }, renderCompare: function () { return renderCompare; },
      renderCompareOptions: function () { return renderCompareOptions; }, renderChart: function () { return renderChart; }, chOptions: function () { return chOptions; },
      scaleGear: function () { return scaleGear; }, scaleText: function () { return scaleText; }, scaleLoad: function () { return scaleLoad; }, scaleIsDef: function () { return scaleIsDef; },   // round 329
      renderLen: function () { return renderLen; }, renderQuickOut: function () { return renderQuickOut; }, initSettings: function () { return initSettings; },
      readSettings: function () { return readSettings; }, markDirty: function () { return markDirty; }, showStale: function () { return showStale; },
      run: function () { return run; }, best: function () { return best; }, bestRow: function () { return bestRow; }, mainRow: function () { return mainRow; },
      baseRow: function () { return baseRow; }, rowsForView: function () { return rowsForView; }, hiddenBuilds: function () { return hiddenBuilds; },
      otherRaces: function () { return otherRaces; }, racesShown: function () { return racesShown; }, isBase: function () { return isBase; },
      id: function () { return id; }, split: function () { return split; }, buildName: function () { return buildName; }, icon: function () { return icon; },
      prioDamage: function () { return prioDamage; }, weightCells: function () { return weightCells; }, refTag: function () { return refTag; },
      moveTag: function () { return moveTag; }, rankMoves: function () { return rankMoves; }, raceCell: function () { return raceCell; },
      racePct: function () { return racePct; }, runByRace: function () { return runByRace; }, cmpBuilds: function () { return cmpBuilds; },
      detail: function () { return detail; }, treesHtml: function () { return treesHtml; }, talentArrows: function () { return talentArrows; },
      weightsBlock: function () { return weightsBlock; }, histBlock: function () { return histBlock; }, uptimeBlock: function () { return uptimeBlock; },
      manaBlock: function () { return manaBlock; }, timelineBlock: function () { return timelineBlock; }, dotChartBlock: function () { return dotChartBlock; },
      dotEndBlock: function () { return dotEndBlock; }, gearTabHtml: function () { return gearTabHtml; }, mathHtml: function () { return mathHtml; },
      spellName: function () { return spellName; }, rankedName: function () { return rankedName; }, iconKeyOf: function () { return iconKeyOf; }, colorOf: function () { return colorOf; },
      schoolColor: function () { return schoolColor; }, spellTipByKey: function () { return spellTipByKey; }, fmt: function () { return fmt; },
      esc: function () { return esc; }, shareUrl: function () { return shareUrl; }, shareLink: function () { return shareLink; }, copyText: function () { return copyText; },
      copyResults: function () { return copyResults; }, resultsText: function () { return resultsText; }, editFromResults: function () { return editFromResults; },
      compareFrom: function () { return compareFrom; }, savePins: function () { return savePins; }, saveRef: function () { return saveRef; },
      quickSim: function () { return quickSim; }, tabCounts: function () { return tabCounts; }, renderConsSlots: function () { return renderConsSlots; },
      renderCheat: function () { return renderCheat; }, renderCdTl: function () { return renderCdTl; }, renderSetupBar: function () { return renderSetupBar; },
      renderPresets: function () { return renderPresets; }, edStart: function () { return edStart; }, renderRuleEd: function () { return renderRuleEd; },
      renderTimeline: function () { return renderTimeline; }, renderPts: function () { return renderPts; }, renderGearEdit: function () { return renderGearEdit; },
      renderTrinketUse: function () { return renderTrinketUse; }, renderGbOpt: function () { return renderGbOpt; }, renderNext: function () { return renderNext; },
      renderBuffChart: function () { return renderBuffChart; }, renderSetups: function () { return renderSetups; }, renderBatch: function () { return renderBatch; },
      tourShow: function () { return tourShow; }, shareBase: function () { return shareBase; },
      quickFromSheet: function () { return quickFromSheet; }, buildSig: function () { return buildSig; },   // hook P7-1
      edRemove: function () { return edRemove; },                     // round 372: the ranking's ✕ on a row of yours (ranking.js)
      gbSave: function () { return gbSave; },                         // the gear builder's items into 'wfs.gearBuilder' (hook P6-6)
      shownRotation: function () { return shownRotation; }, actLabel: function () { return actLabel; }, auraName: function () { return auraName; }, auraKeys: function () { return auraKeys; },   // hook P4-7
    };
    Object.keys(F).forEach(function (k) { A[k] = function () { return F[k]().apply(null, arguments); }; });
    return A;
  })();
  if (WL.NEWUI) (function (N) {                                       // new.html only: the hook points, then the modules' init
    render = N.wrap('render', render); renderStatbar = N.wrap('renderStatbar', renderStatbar); renderSimStatus = N.wrap('renderSimStatus', renderSimStatus);
    showStale = N.wrap('showStale', showStale); initSettings = N.wrap('initSettings', initSettings); renderTotals = N.wrap('renderTotals', renderTotals);
    tabCounts = N.wrap('tabCounts', tabCounts); renderConsSlots = N.wrap('renderConsSlots', renderConsSlots); renderCheat = N.wrap('renderCheat', renderCheat);
    renderCdTl = N.wrap('renderCdTl', renderCdTl); renderSetupBar = N.wrap('renderSetupBar', renderSetupBar); renderRefBar = N.wrap('renderRefBar', renderRefBar);
    renderPresets = N.wrap('renderPresets', renderPresets); edStart = N.wrap('edStart', edStart); renderEditor = N.wrap('renderEditor', renderEditor);
    renderRuleEd = N.wrap('renderRuleEd', renderRuleEd); renderTimeline = N.wrap('renderTimeline', renderTimeline); renderQuickOut = N.wrap('renderQuickOut', renderQuickOut);
    renderPts = N.wrap('renderPts', renderPts); renderGear = N.wrap('renderGear', renderGear); renderGearEdit = N.wrap('renderGearEdit', renderGearEdit);
    renderTrinketUse = N.wrap('renderTrinketUse', renderTrinketUse); renderGbOpt = N.wrap('renderGbOpt', renderGbOpt); renderNext = N.wrap('renderNext', renderNext);
    renderCompareOptions = N.wrap('renderCompareOptions', renderCompareOptions); renderCompare = N.wrap('renderCompare', renderCompare); chOptions = N.wrap('chOptions', chOptions);
    renderChart = N.wrap('renderChart', renderChart); renderBuffChart = N.wrap('renderBuffChart', renderBuffChart); renderLen = N.wrap('renderLen', renderLen);
    renderSetups = N.wrap('renderSetups', renderSetups); renderBatch = N.wrap('renderBatch', renderBatch); lyApply = N.wrap('lyApply', lyApply);
    tourShow = N.wrap('tourShow', tourShow); shareBase = N.wrap('shareBase', shareBase);
    N._init(WL.APP);
  })(WL.NEWUI);

  // One colour per damage source (shadow = violets, fire = warm, pet = greens). Used by the split bar, spell table and log.
  var COLORS = {
    shadowBolt: '#7B4FD6', shadowBoltMax: '#5B2FC0', corruption: '#4B3AA6', baneOfAgony: '#A27BEA', baneOfDoom: '#35286F', siphonLife: '#C4A6F5',
    wrack: '#6A2D9E', drainLife: '#8C7CC9', shadowburn: '#D0B0FF', deathCoil: '#5C4B8C',
    immolate: '#E0662F', incinerate: '#F2A03D', conflagrate: '#B8401C', soulFire: '#F5CD5E', searingPain: '#D98530',
    hellfire: '#C9302C', rainOfFire: '#EE7B5B',
    'pet:melee': '#2F8F5F', 'pet:lashOfPain': '#5CC08A', 'pet:firebolt': '#3AA776', 'pet:brand': '#8FD6A8', touchOfTheGrave: '#8A8F98',
    'pet:fireShield': '#B5E3C6',                                       // round 330: the Imp's Fire Shield on the tank [A139]
  };
  var ACTION_ICON = { curseOfElements: 'curseOfElements', curseOfExhaustion: 'talent_curseOfExhaustion', shadowTrance: 'shadowTrance', bane: 'baneOfDoom', baneOfAgony: 'baneOfAgony', corruption: 'corruption',
    siphonLife: 'siphonLife', immolate: 'immolate', conflagrate: 'conflagrate', shadowburn: 'shadowburn', soulFire: 'soulFire',
    wrack: 'wrack', wrackDots: 'wrack', shadowBolt: 'shadowBolt', shadowBoltMax: 'shadowBolt', incinerate: 'incinerate', drainLife: 'drainLife', searingPain: 'searingPain', hellfire: 'hellfire', rainOfFire: 'rainOfFire',
    lifeTapPet: 'lifeTap', lifeTapBelow: 'lifeTap', lifeTapNeed: 'lifeTap', soulFireShards: 'soulFire', searingPainBrand: 'searingPain', shadowburnSnF: 'shadowburn', conflagrateSnF: 'conflagrate', conflagrateExpire: 'conflagrate', multiDot: 'corruption', shadowBoltSpread: 'talent_improvedShadowBolt', isbUpkeep: 'talent_improvedShadowBolt', shadowBoltR2LowMana: 'shadowBolt', deathCoil: 'deathCoil', deathCoilFinisher: 'deathCoil', havocAuto: 'baneOfHavoc',
    swapToImp: 'pet_imp', swapToSuccubus: 'pet_succubus', searingPainExecute: 'searingPain', searingPainDecimation: 'searingPain' };
  ACTION_ICON.harvestAuto = 'drainSoul';                                // round 330: Drain Soul on a dying add (Soul Harvesting) [A140]
  // Stat weights (round 44): the table shows SP first (DPS per 1 SP), the others as spell-power equivalents
  // (weight ÷ SP weight: "1% hit is worth 12 SP"); Spell Pierce in the details only until round 211 (user: "add spell
  // pierce to the stat sp per 1 bar at the top where the builds are").
  var STATS = [
    { k: 'sp', label: 'per 1 SP', unit: '1 SP', c: '--c-sp' }, { k: 'hitPct', label: 'per 1% hit', unit: '1% hit', c: '--c-hit' },
    { k: 'critPct', label: 'per 1% crit', unit: '1% crit', c: '--c-crit' }, { k: 'hastePct', label: 'per 1% haste', unit: '1% haste', c: '--c-haste' },
    { k: 'int', label: 'per 1 Int', unit: '1 Int', c: '--c-int' },
    { k: 'pierce', label: 'per 1 Spell Pierce', unit: '1 Spell Pierce', c: '--c-pierce' },   // round 211 (user): in the table too
  ];
  var STATS_ALL = STATS.concat([
    { k: 'spellPen', label: 'per 1 Spell Penetration', unit: '1 Spell Penetration', c: '--c-pierce' }, { k: 'spi', label: 'per 1 Spirit', unit: '1 Spirit', c: '--c-int' },
    { k: 'sta', label: 'per 1 Stamina', unit: '1 Stamina', c: '--c-int' }, { k: 'mp5', label: 'per 1 MP5', unit: '1 MP5', c: '--c-hit' }]);   // round 374: Stamina   // round 157: Spell Penetration, Spirit, MP5 when chosen
  var WSTAT_NAMES = { sp: 'Spell power', hitPct: 'Hit', critPct: 'Crit', hastePct: 'Haste', int: 'Intellect', pierce: 'Spell Pierce', spellPen: 'Spell Penetration', spi: 'Spirit', sta: 'Stamina', mp5: 'MP5' };
  function wKeys(c) {                                     // round 157: the chosen stat weights (spell power always)
    var sel = ((c || runCfg).options || {}).weightStats || WL.STAT_WEIGHT_KEYS;
    return WL.WEIGHT_STATS.filter(function (k) { return k === 'sp' || sel.indexOf(k) >= 0; });
  }
  var RACIAL_ICON = { 'Blood Fury': 'racial_bloodFury', 'Berserking': 'racial_berserking', 'Eureka!': 'racial_eureka' };
  // Dark or light label text depending on the segment colour (relative luminance).
  function textOn(hex) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? '#1E1A2B' : '#FFFFFF';
  }
  // icon(key, title, cls, tipHtml): with tipHtml the icon gets a rich hover tooltip instead of the plain title.
  // Round 330: spells whose icon is their talent's (data/icons.js has no entry of their own): Health Funnel (spell 11695 uses the
  // Improved Health Funnel picture), Curse of Exhaustion. Set once, so the new layout's WL.ICONS checks see them too.
  if (WL.ICONS) [['healthFunnel', 'talent_improvedHealthFunnel'], ['curseOfExhaustion', 'talent_curseOfExhaustion'], ['shadowBoltMax', 'shadowBolt']].forEach(function (p) { if (!WL.ICONS[p[0]] && WL.ICONS[p[1]]) WL.ICONS[p[0]] = WL.ICONS[p[1]]; });
  function icon(key, title, cls, tip) {
    var src = WL.ICONS[key] || (key === 'curseOfExhaustion' ? WL.ICONS.talent_curseOfExhaustion : null);   // round 330: the talent's icon
    if (!src) return '';
    return '<img class="ico' + (cls ? ' ' + cls : '') + '" src="' + src + '" alt="' + esc(title) + '"' +
      (tip ? ' data-tip="' + esc(tip) + '"' : ' title="' + esc(title) + '"') + '>';
  }

  // ---------- tooltips (text generated from Wowhead data by tools/gen-tooltips.ps1) ----------
  var PET_TEXT = {   // pet spells are not in the archived raw file; text from research/wowhead_spell_details.md
    firebolt: 'Deals (57.1% of Spell Power) Fire damage to a target.',
    lashOfPain: 'An instant attack that lashes the target, causing (42.9% of Spell Power) Shadow damage.',
    fireShield: 'Surrounds a friendly target with a Fire Shield: every melee attack that hits it causes 13 Fire damage to the attacker. Lasts 3 min.',   // round 330 [A139]
  };
  var ACTION_SPELLS = { bane: ['baneOfDoom', 'baneOfAgony'], shadowTrance: ['shadowBolt'], lifeTapPet: ['lifeTap'], lifeTapBelow: ['lifeTap'], lifeTapNeed: ['lifeTap'], wrackDots: ['wrack'],
    multiDot: ['curseOfElements', 'corruption', 'baneOfAgony', 'immolate', 'siphonLife'], shadowburnSnF: ['shadowburn'], conflagrateSnF: ['conflagrate'], conflagrateExpire: ['conflagrate'], shadowBoltSpread: ['shadowBolt'], shadowBoltMax: ['shadowBoltMax'], isbUpkeep: ['shadowBolt'], deathCoil: ['deathCoil'], deathCoilFinisher: ['deathCoil'],
    searingPainBrand: ['searingPain'], soulFireShards: ['soulFire'], searingPainExecute: ['searingPain'], searingPainDecimation: ['searingPain'] };
  function para(s) { return esc(s).replace(/\n/g, '<br>'); }
  function spellMeta(s) {
    var parts = [];
    if (s.kind === 'channel') parts.push('Channeled ' + s.duration + ' s');
    else parts.push(s.cast ? s.cast + ' s cast' : 'Instant');
    if (s.cost) parts.push(s.cost + ' mana');
    if (s.cd) parts.push(s.cd >= 60 ? (s.cd / 60) + ' min cooldown' : s.cd + ' s cooldown');
    if (s.aoe) parts.push('hits every target within ' + s.radius + ' yd');
    if (s.duration && s.kind !== 'channel' && s.kind !== 'direct') parts.push(s.duration >= 60 ? (s.duration / 60) + ' min' : s.duration + ' s');
    return parts.join(' · ');
  }
  // Round 210 (user: "the same tooltip thing with spells and buffs and anything with a popup that's a relevant thing from
  // the game"): tooltips laid out as the game draws them; #tip shows them in the game's dark box (tipShow), this page's
  // notes (.tt-rule) in a box under it.
  function ttRow(l, r) { return '<div class="tt-row"><span>' + l + '</span>' + (r ? '<span>' + r + '</span>' : '') + '</div>'; }
  function secs(x) { return x >= 60 && x % 60 === 0 ? (x / 60) + ' min' : (+x.toFixed(2)) + ' sec'; }
  // Round 331 [A146]: the range as the build has it (Grim Reach on Affliction spells, Destructive Reach on Destruction spells), as the game shows it
  function rangeOf(s, b, key) {
    var base = WL.SPELLS[key] || {}, r = s.range != null ? s.range : base.range, tree = s.tree || base.tree;
    if (!r) return '';
    var p = b && b.talents ? (tree === 'destruction' ? WL.talentValue(b, 'destructiveReach', 'rangePct') : tree === 'affliction' ? WL.talentValue(b, 'grimReach', 'rangePct') : 0) : 0;
    return (+(r * (1 + p / 100)).toFixed(2)) + ' yd range';
  }
  function spellBlock(key, b, nf) {
    var s = WL.spellsFor(cfg, b && b.talents ? b : null)[key];   // the rank in use (book ranks option, round 42; the build's own ranks, round 317)
    if (s && nf && s.nf) s = s.nf;                        // round 317: the Shadow Bolt cast under Shadow Trance
    if (!s) return '';
    if (!(WL.SPELL_TEXT || {})[s.id] && s.id !== (WL.SPELLS[key] || {}).id) {   // round 317: a rank without game text of its own
      var dmg = s.base != null ? (+s.base.toFixed(1)) + ' ' + ({ shadow: 'Shadow ', fire: 'Fire ' }[s.school] || '') + 'damage on average (+' + (+(100 * s.coef).toFixed(1)) + '% of Spell Power)' : s.tickBase != null ? (+s.tickBase.toFixed(1)) + ' damage every ' + s.tickEvery + ' s (+' + s.tickCoef + ' × spell power per tick)' + (s.duration ? ' for ' + s.duration + ' s' : '')
        : s.manaBase != null ? 'Converts ' + s.healthCost + ' + Spirit health into ' + s.manaBase + ' + Spirit mana' : '';
      var cast0 = s.kind === 'channel' ? 'Channeled' : s.cast ? secs(s.cast) + ' cast' : 'Instant';
      return '<div class="tt-row tt-head"><span class="tt-name">' + esc(s.name) + '</span><span class="tt-rank">Rank ' + s.rank + (s.book ? ' (AQ20 book)' : '') + '</span></div>' +
        ttRow(s.cost ? s.cost + ' Mana' : '', rangeOf(s, b, key)) + ttRow(cast0, s.cd ? secs(s.cd) + ' cooldown' : '') +
        '<div class="tt-body">' + esc(dmg) + '</div>';
    }
    var cast = s.kind === 'channel' ? 'Channeled' : s.cast ? secs(s.cast) + ' cast' : 'Instant';
    return '<div class="tt-row tt-head"><span class="tt-name">' + esc(s.name) + '</span>' + (s.rank ? '<span class="tt-rank">Rank ' + s.rank + '</span>' : '') + '</div>' +
      ttRow(s.cost ? s.cost + ' Mana' : '', rangeOf(s, b, key)) + ttRow(cast, s.cd ? secs(s.cd) + ' cooldown' : '') +
      '<div class="tt-body">' + para((WL.SPELL_TEXT || {})[s.id] || '') + '</div>';
  }
  // Bane of Havoc is not a priority action: with 2+ targets the engine casts it on target 2 by itself (one GCD since the patch of 2026-11-10). It is
  // shown at the top of the priority list anyway, so the Destruction builds visibly use it (user report, round 40).
  var HAVOC_LABEL = 'Bane of Havoc on target 2 (automatic with 2+ targets: at the pull and whenever it is missing)';
  // A precast (round 127, user) is not a priority action either: when the run's settings name one and this build can
  // precast it, it is shown first, before everything else. Whether a build can depends on its talents only, so the
  // baseline race does for the spell table.
  function precastFor(b, c) {
    if (!(c.fight && c.fight.precast)) return null;
    return WL.precastOf(b, c, WL.buildSpellTable(b, WL.computeStats(b, WL.BASELINE_RACE, c), c));
  }
  function precastName(k) { return (WL.SPELLS[k] || {}).name || k; }
  var PRECAST_RULE = 'Started before the pull so that the cast finishes as the fight timer starts: it lands at second 0, its cast time costs no fight time, its mana is already spent and its cooldown starts at second 0. Your cooldowns are not used for it.';
  function shownRotation(b, c) {
    var rot = WL.effectiveRotation(b, c);
    if (harvestOn(b, c)) rot = ['harvestAuto'].concat(rot);                // round 330 [A140]
    if ((c.fight.targets || 1) >= 2 && b.talents.baneOfHavoc) rot = ['havocAuto'].concat(rot);
    return precastFor(b, c) ? ['precastAuto'].concat(rot) : rot;
  }
  // Round 330 (user: "implement the talents that haven't been implemented yet") [A140]: Drain Soul on a dying add (Soul
  // Harvesting with "Add dies under Drain Soul every (s)") is not a priority action either: the engine casts it by itself
  // when an add is due (after Bane of Havoc). Shown at the top of the list like Bane of Havoc.
  function harvestOn(b, c) { return (c.fight.soulHarvestEvery || 0) > 0 && ((b.talents || {}).soulHarvesting || 0) > 0; }
  function harvestLabel(c) { return 'Drain Soul on a dying add every ' + c.fight.soulHarvestEvery + ' s (automatic with Soul Harvesting: at your next free moment, one global cooldown; Soul Harvest for 10 s when it dies)'; }
  // Round 157: the spells behind a priority key of the build's own (a rule: its spell; a group: its actions' spells).
  function ownSpells(a, b) {
    var m = /^rule:(\d+)$/.exec(a || ''), r = m && b && b.rules && b.rules[+m[1]]; if (r) return [r.spell];
    var g = /^group:(.+)$/.exec(a || ''); if (g && b && b.groups && b.groups[g[1]]) return b.groups[g[1]].reduce(function (o, x) { return o.concat(ACTION_DMG[x] || ACTION_SPELLS[x] || ownSpells(x, b) || [x]); }, []);
    return null;
  }
  function actIcon(a, b) { if (a === 'precastAuto') return precastFor(b, runCfg); var o = ownSpells(a, b); return o ? (ACTION_ICON[o[0]] || o[0]) : ACTION_ICON[a]; }
  function actLabel(a, b) {                                   // b: the build, for actions with numbers of their own (round 104)
    return a === 'havocAuto' ? HAVOC_LABEL : a === 'harvestAuto' ? harvestLabel(runCfg) : a === 'precastAuto' ? 'Precast: ' + precastName(precastFor(b, runCfg)) + ' (lands as the fight starts)' : WL.actionLabel(b, a) + (WL.ACTIONS[a] && WL.ACTIONS[a].filler && WL.SPELLS[a] && b && b.ranks ? WL.rankTag(WL.spellsFor(runCfg || cfg, b)[a]) : '');   // round 383: the filler's rank
  }
  function actionTip(a, b) {
    if (a === 'precastAuto') return spellBlock(precastFor(b, runCfg), b) + '<div class="tt-rule">' + esc(PRECAST_RULE) + '</div>';
    if (a === 'havocAuto') return spellBlock('baneOfHavoc') + '<div class="tt-rule">' + esc(HAVOC_LABEL) + '</div>';
    if (a === 'harvestAuto') return spellBlock('drainSoul') + '<div class="tt-rule">' + esc(harvestLabel(runCfg)) + '</div>';   // round 330
    if (a === 'swapToImp' || a === 'swapToSuccubus') {             // mid-fight pet swap (round 35)
      var to = a === 'swapToImp' ? 'Imp' : 'Succubus';
      return '<div class="tt-name">Pet swap at execute → ' + to + '</div><div class="tt-meta">Once per fight · needs Demonic Sacrifice, Demonic Pact, Fel Domination</div>' +
        '<div class="tt-body">Demonic Sacrifice on the active pet (instant, off the GCD — its buff replaces the old one), Fel Domination (off the GCD), ' +
        'Summon ' + to + ' (10 s − 5.5 s Fel Domination − 4 s Master Summoner 2/2 = a 0.5 s cast inside one GCD; mana −50% −40%). From then on the new pet fights and the new sacrifice buff applies.</div>' +
        '<div class="tt-rule">Priority rule: ' + esc(WL.ACTIONS[a].label) + '</div>';
    }
    if (a === 'activateTrinket') {                                    // round 219
      return '<div class="tt-name">Activate trinket</div><div class="tt-meta">Off the global cooldown · every on-use trinket you wear</div>' +
        '<div class="tt-body">Uses each on-use trinket of your gear that is ready (not the mana ones — those are used when their mana is missing). ' +
        'It takes no time: the priority goes on to the next action at once. With it in the priority, the "Use" setting of each trinket in the gear builder is not read, except "never". ' +
        'Its effect shows as a row of its own in the timeline.</div><div class="tt-rule">Priority rule: ' + esc(actLabel(a, b)) + '</div>';
    }
    return (ACTION_SPELLS[a] || ownSpells(a, b) || [a]).filter(function (k) { return WL.SPELLS[k]; }).map(function (k) { return spellBlock(k, b, a === 'shadowTrance'); }).join('<hr>') + '<div class="tt-rule">Priority rule: ' + esc(actLabel(a, b)) + '</div>';
  }
  function racialTip(rc) {
    return '<div class="tt-row tt-head"><span class="tt-name">' + esc(rc.name) + '</span><span class="tt-rank">Racial</span></div>' + ttRow(rc.cd ? 'Instant' : 'Passive', rc.cd ? secs(rc.cd) + ' cooldown' : '') +
      '<div class="tt-body">' + para((WL.SPELL_TEXT || {})[rc.id] || '') + '</div>' +
      '<div class="tt-rule">' + esc(racialRule(rc)) + '</div>';
  }
  // How the sim uses a racial cooldown (Eureka!: an 8 s buff since the patch of 2026-10-16; no pop-timing option of its own since round 88).
  // First use of the short cooldowns (options.activesPolicy, round 87).
  function activesWhen() {
    var a = (runCfg.options || {}).activesPolicy || 'doom';
    return a === 'pull' ? 'on the pull' : a === 'execute' ? 'when the boss drops below ' + runCfg.fight.executePct + '%' :
      a === 'custom' ? 'at the times on your cooldown timeline (anything not placed there: at the first Bane of Doom explosion, or earlier, before a filler cast, if waiting would cost more than a quarter of a use)' :
      'when the first Bane of Doom explodes (a cooldown for which waiting would cost more than a quarter of a use before the expected end of the fight: earlier, right before the first filler cast, once the opening DoTs are up; builds that never cast it: once the opening DoTs are up, right before the first filler cast; Blood Fury and Power Infusion wait for the last ' + ((runCfg.options || {}).activesAmpLeft != null ? runCfg.options.activesAmpLeft : 17) + ' s of an Amplify Curse Bane of Agony; Berserking on the pull)';   // rounds 248, 305
  }
  function racialRule(rc) {
    if (!rc.dmgPct) return 'First used ' + activesWhen() + ', then whenever it is ready — right before a damaging spell (never before a curse or Life Tap)';
    var pol = (runCfg.options || {}).activesPolicy || 'doom';                // round 302: under 'doom' and unplaced on a timeline, before a filler
    return (pol === 'pull' || pol === 'execute' ? 'First allowed ' + activesWhen() : pol === 'custom' ? 'Used at the times on your cooldown timeline (nothing placed there: right before a filler cast, the first once the opening DoTs are up)' :
      'First used right before a filler cast, once the opening DoTs are up (it does not wait for the Bane of Doom explosion)') + ', then whenever it is ready' + (pol === 'doom' ? ', again before a filler' : '') + '. For ' + rc.duration + ' s every damaging spell that finishes while it is up deals ' + rc.dmgPct + '% more and costs ' + rc.costRedPct + '% less ' +
      '(a channel: each tick while it is up; never DoT ticks). Popped right before a long cast (Shadow Bolt, Searing Pain, Incinerate, Soul Fire, a channel)';
  }
  // Round 148 (user): talents the sim does not simulate, or only in part, or only with a setting — a mark on the talent in
  // every tree (build editor, details, compare) and a line in its tooltip. The full notes are in MECHANICS.md.
  var TALENT_SIM = {
    soulHarvesting: ['cond', 'Only matters when "Add dies under Drain Soul every (s)" is set (Fight & pets): Drain Soul on the dying add, then Soul Harvest for 10 s.'],   // round 330 [A140]
    improvedHealthFunnel: ['cond', 'Only matters with Health Funnel in the priority (round 330e: more healing, less health cost and threat, castable on a demon at full health).'],
    demonicAegis: ['part', 'Partly simulated: the health regeneration of your Demon Armor × 1.15 / 1.30 counts (Fight & pets → Demon Armor); its armor and Shadow resistance do nothing (the boss does not hit you).'],   // round 330 [A141]
    improvedVoidwalker: ['cond', 'Only matters with the Voidwalker Torment & Suffering or Sacrifice on (Your demon, Fight & pets; round 330e).'],
    improvedFelhunter: ['cond', 'Only matters with the Felhunter Tainted Blood, Spell Lock or Devour Magic on (Your demon, Fight & pets; round 330e).'],
    grimReach: ['cond', 'Only matters when Your distance to the boss is set (Fight & pets): your Affliction spells reach 10 / 20% farther (30 yd → 33 / 36 yd; Drain Life 20 → 22 / 24 yd); a spell that does not reach is not cast.'],   // round 331 [A146]
    destructiveReach: ['cond', 'Only matters when Your distance to the boss is set (Fight & pets): your Destruction spells reach 10 / 20% farther (30 yd → 33 / 36 yd; Shadow Bolt is one; for Rain of Fire where you can aim it, not its radius); a spell that does not reach is not cast.'],   // round 331 [A146]
    improvedImp: ['cond', 'The Firebolt bonus always counts; the Fire Shield bonus only with "Imp\'s Fire Shield on the tank" on (Fight & pets).'],   // round 330 [A139]
    // round 330e [A142]: Fel Vitality's health and Demonic Energies' heal count toward the demon's health; both are fully simulated now
    improvedSayaad: ['part', 'Partly simulated: the Lash of Pain bonus counts; Soothing Kiss with its setting on (Your demon); Seduction and Lesser Invisibility are not cast in a boss fight (round 330e).'],
    felConcentration: ['cond', 'Only matters when "Take a hit every (s)" is set (Fight & pets).'],
    intensity: ['cond', 'Only matters when "Take a hit every (s)" is set (Fight & pets).'],
    masterSummoner: ['cond', 'Only used when a demon is summoned in the fight: a pet swap in the priority, or a dead demon summoned again (Fight & pets: Damage taken, Summon a dead demon again; round 330e).'],   // round 368: both Demonology builds take it; the text named only the pet swap
    felDomination: ['cond', 'Only used when a demon is summoned in the fight: a pet swap in the priority, or a dead demon summoned again (Fight & pets: Damage taken, Summon a dead demon again; round 330e).'],
    baneOfHavoc: ['cond', 'Only with 2 or 3 targets (Fight & pets).'],
    curseOfExhaustion: ['cond', 'Only cast when the priority has "Curse of Exhaustion" (it replaces your Curse of the Elements); the slow changes no damage.'],   // round 330 [A144]
    pyroclasm: ['cond', 'Its stuns land only on extra targets (2 or 3 targets; the boss is immune); they change no damage.'],
  };
  var SIM_MARK = { none: ['✕', 'Not simulated'], part: ['½', 'Partly simulated'], cond: ['if', 'Only with a setting'] };
  function simMark(t) {
    var m = TALENT_SIM[t.key]; if (!m) return '';
    return '<span class="sim ' + m[0] + '" title="' + esc(m[1]) + '" aria-label="' + esc(SIM_MARK[m[0]][1]) + '">' + SIM_MARK[m[0]][0] + '</span>';
  }
  function talentTip(t, n) {
    var txt = (WL.TALENT_TEXT || {})[t.key] || [];
    var h = '<div class="tt-name">' + esc(t.name) + '</div><div class="tt-meta">Rank ' + n + '/' + t.ranks + '</div>';   // round 210: as in the game
    var rq = t.req && WL.TALENT_BY_KEY[t.req];                            // round 186: what the arrow into it means
    if (rq) h += '<div class="tt-meta">Requires ' + (t.reqQty || 1) + ' point' + ((t.reqQty || 1) === 1 ? '' : 's') + ' in ' + esc(rq.name) + '</div>';
    h += '<div class="tt-body">' + para(txt[n ? n - 1 : 0] || '') + '</div>';
    if (n && n < t.ranks) h += '<div class="tt-next">Next rank:</div><div class="tt-body">' + para(txt[n] || '') + '</div>';
    if (!n) h += '<div class="tt-rule">Not taken in this build · ' + esc(WL.TREES[t.tree].name) + '</div>';
    if (TALENT_SIM[t.key]) h += '<div class="tt-rule">In the sim: ' + esc(TALENT_SIM[t.key][1]) + '</div>';
    return h;
  }
  // Round 384: b = the build whose fights are shown: its own spell rank and range (Shadow Demo's Shadow Bolt is Rank 2), not the highest rank's.
  function spellTipByKey(k, b) {
    if (k === 'pet:firebolt') return '<div class="tt-name">Firebolt (Imp)</div><div class="tt-meta">2 s cast · 115 mana</div><div class="tt-body">' + para(PET_TEXT.firebolt + '\nYour demon picks its next spell only every ' + WL.PET_STEP_S + ' s, so a Firebolt goes out every 2.43 s (every 1.62 s from about 23.5% haste on).') + '</div>';
    if (k === 'pet:lashOfPain') return '<div class="tt-name">Lash of Pain (Succubus)</div><div class="tt-meta">Instant · 160 mana · 12 s cooldown</div><div class="tt-body">' + para(PET_TEXT.lashOfPain) + '</div>';
    if (k === 'pet:brand') return talentTip(WL.TALENT_BY_KEY.demonicBrand, 3);
    if (k === 'pet:fireShield') return '<div class="tt-name">Fire Shield (Imp)</div><div class="tt-meta">Instant · 165 mana · on the tank</div><div class="tt-body">' + para(PET_TEXT.fireShield) + '</div>';   // round 330 [A139]
    return WL.SPELLS[k] ? spellBlock(k, b) : '';
  }
  var tipEl = null;
  // Round 403 (Xn: "how long is "pays off" though"): "still pays off" in the shown priority explains itself, with the seconds for
  // this build, gear and settings (WL.dotEndTimes: a few fights, worked out at the first hover).
  var payRuns = {}, payAt = null;                                       // id → { b, race, cfg, tip }; payAt: the words under the mouse
  function payLabel(html, r, b) {                                       // html: a priority label, escaped
    var id = b.key + ':' + r.race, p = payRuns[id];
    if (!p || p.b !== b || p.cfg !== runCfg) p = payRuns[id] = { b: b, race: r.race, cfg: runCfg, tip: null };
    return html.replace(/still pays off/g, '<span class="hashelp" title="" data-pay="' + esc(id) + '" data-tip="' + esc(p.tip || payTip(p, undefined)) + '">$&</span>');
  }
  function payTip(p, rows) {                                            // rows: undefined = not worked out yet, null = none
    var off = p.cfg.options && p.cfg.options.dotEndCheck === false, h = '<div class="tt-name">Still pays off</div><div class="tt-body">';
    if (off) return h + 'The end-of-fight DoT check is off (Fight &amp; pets → Options): a DoT is recast while at least 2 ticks fit, Bane of Agony while 12 s are left.</div>';
    h += 'Near the end a DoT cannot run its full time any more. It is recast only if the ticks that still land do at least as much damage as your next spell would in the same time.</div>';
    if (rows === undefined) return h + '<div class="tt-meta">Working out the seconds for this build …</div>';
    if (!rows) return h;
    var hv = function (x) { return Math.round(2 * x) / 2; };
    return h + '<table><tr><td><b>Recast if the boss lives at least</b></td><th></th></tr>' + rows.map(function (x) {
      var lo = hv(x.lo), hi = hv(x.hi);
      return '<tr><td>' + esc(spellName(x.spell)) + (x.trance ? ' (Nightfall bolt ready)' : '') + '</td><th>' + (hi - lo > 1 ? lo + ' to ' + hi : 'about ' + hi) + ' s</th></tr>';
    }).join('') + '</table>' + (rows.some(function (x) { return hv(x.hi) - hv(x.lo) > 1; }) ? '<div class="tt-rule">A range: it depends on which spell is ready at that moment.</div>' : '') +
      '<div class="tt-rule">For the gear and settings of this run.</div>';
  }
  function payFill(t) {                                                 // the first hover: show the text at once, then the seconds
    var id = t.getAttribute('data-pay'), p = payRuns[id]; if (!p || p.tip || p.busy) return;
    p.busy = true;
    setTimeout(function () {
      var rows = null; try { rows = WL.dotEndTimes(p.b, p.race, p.cfg); } catch (e) { rows = null; }
      p.tip = payTip(p, rows); p.busy = false;
      if (payRuns[id] !== p) return;
      Array.prototype.forEach.call(document.querySelectorAll('[data-pay]'), function (x) { if (x.getAttribute('data-pay') === id) x.setAttribute('data-tip', p.tip); });
      if (payAt && payAt.t.getAttribute('data-pay') === id && document.contains(payAt.t)) tipShow(payAt.e);
    }, 30);
  }
  function tipShow(e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) return;
    payAt = t.hasAttribute('data-pay') ? { t: t, e: { target: t, clientX: e.clientX, clientY: e.clientY } } : null;
    if (payAt) payFill(t);
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    tipEl.innerHTML = t.getAttribute('data-tip');
    var notes = Array.prototype.map.call(tipEl.querySelectorAll('.tt-rule'), function (n) { var h = n.innerHTML; n.parentNode.removeChild(n); return h; });   // round 210
    tipEl.innerHTML = '<div class="tipg">' + tipEl.innerHTML + '</div>' + (notes.length ? '<div class="tipx">' + notes.join('<br>') + '</div>' : '');
    tipEl.hidden = false;
    tipMove(e);
  }
  function tipMove(e) {
    if (!tipEl || tipEl.hidden) return;
    if (payAt) { payAt.e.clientX = e.clientX; payAt.e.clientY = e.clientY; }
    var pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var x = e.clientX + pad, y = e.clientY + pad;
    if (x + w > window.innerWidth - 8) x = Math.max(8, e.clientX - w - pad);
    if (y + h > window.innerHeight - 8) y = Math.max(8, e.clientY - h - pad);
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  }
  function tipHide(e) {
    if (!tipEl) return;
    var to = e.relatedTarget;
    if (to && to.closest && to.closest('[data-tip]')) return;
    payAt = null; tipEl.hidden = true;
  }
  document.addEventListener('mouseover', tipShow);
  document.addEventListener('mousemove', tipMove);
  document.addEventListener('mouseout', tipHide);
  // Keep settings (armor note, total stats, tab counts) in sync while editing; the next Run uses them.
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!(t.closest && t.closest('#settings'))) return;
    // The preset stays shown after choosing it (it used to jump back to "— choose —", which looked like it did nothing —
    // user report, round 40); editing one of the fields it sets shows "— choose —" again.
    if (t.id === 'durVarMode') durVarUi();   // round 315
    if (t.hasAttribute('data-mkind')) mselRead(t.getAttribute('data-mkind').split(':')[0]);   // round 394
    if (t.id === 'encPreset') applyEncounter(t.value);
    else if (['duration', 'durVar', 'durVarMode', 'durVarSec', 'latencyMs', 'channelEndDelayMs', 'o_clipReact', 'moveEvery', 'moveDuration', 'hitEvery', 'distance', 'targets', 'o_multiDot'].indexOf(t.id) >= 0) $('encPreset').value = '';
    // Consumables: one per group - ticking one unticks the rest of its group [A57]
    if (t.id && t.id.indexOf('c_') === 0 && t.checked) {
      var g = cfg.consumables[t.id.slice(2)].group;
      Object.keys(cfg.consumables).forEach(function (k) { if (cfg.consumables[k].group === g && 'c_' + k !== t.id) $('c_' + k).checked = false; });
    }
    // Boss debuffs of the same group do not stack (Sunder / Expose Armor, Faerie Fire / Curse of Recklessness — round 68):
    // ticking one unticks the other.
    if (t.id && t.id.indexOf('d_') === 0 && t.checked) {
      var dg = (cfg.debuffs[t.id.slice(2)] || {}).group;
      if (dg) Object.keys(cfg.debuffs).forEach(function (k) { if (cfg.debuffs[k].group === dg && 'd_' + k !== t.id) $('d_' + k).checked = false; });
    }
    if (t.id && t.id.indexOf('b_') === 0 && t.checked) {               // raid buffs of one group do not stack either (round 118)
      var bg = (cfg.buffs[t.id.slice(2)] || {}).group;
      if (bg) Object.keys(cfg.buffs).forEach(function (k) { if (cfg.buffs[k].group === bg && 'b_' + k !== t.id) $('b_' + k).checked = false; });
      var bt = cfg.buffs[t.id.slice(2)];                             // … nor do buffs that cannot be up together (`excl` tags; none today)
      if (bt) Object.keys(cfg.buffs).forEach(function (k) { if (WL.buffsClash(bt, cfg.buffs[k])) $('b_' + k).checked = false; });
    }
    if (t.id === 'cdSelT') cdSetSelTime(parseFloat(t.value));          // seconds box of the selected timeline block (round 92)
    readSettings();
    if (t.id === 'showPct') { if (results.length && !running) { render(); showStale(); } return; }   // display only (round 66)
    if (t.id !== 't_race') markDirty();   // the Stats race only changes the Total column, not the run
  });
  document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('#totalTable')) { readSettings(); markDirty(); } });
  $('cheatClear').addEventListener('click', function () {   // cheat mode (round 166): everything back to the real dice
    Array.prototype.forEach.call(document.querySelectorAll('#cheatList input[data-cheat]'), function (i) { i.checked = false; });
    readSettings(); markDirty();
  });
  // Out-of-date results (round 44, after the Havoc report in round 40): any settings change after a run marks the
  // table as stale until the next Sim!.
  // Round 55: "changed" = the settings differ from the run's (changing a value back clears it again).
  function markDirty() { if (!results.length || running) return; dirty = !sameSettings(); showStale(); }
  function showStale() {
    var pend = running || dirty ? [] : pendingBuilds();                 // round 55: new builds with unchanged settings
    var noW = running || dirty || pend.length || !results.length ? [] : bestRaceJobs(WL.BUILDS).filter(function (x) { return !weights[x.b.key]; });   // round 66
    $('stale').hidden = running || dirty || !(pend.length || noW.length);   // round 178: "settings changed" is in the Sim bar (the list kept jumping)
    renderSimStatus();                                                  // round 177: the Sim bar's dot
    $('results').classList.toggle('old', dirty && !running);   // round 178: was 'stale' — the notice box's class, it padded the table
    $('staleMsg').innerHTML = dirty
      ? '<b>Settings changed since this run.</b> The results below are from the previous settings; Sim! reruns every build.'
      : noW.length ? '<b>' + noW.length + ' shown build' + (noW.length === 1 ? '' : 's') + ' without stat weights:</b> ' + noW.map(function (x) { return esc(x.b.short); }).join(', ') +
        '. The settings are unchanged, so Sim! only measures ' + (noW.length === 1 ? 'its' : 'their') + ' stat weights.'
      : '<b>' + pend.length + ' build' + (pend.length === 1 ? '' : 's') + ' not simulated yet:</b> ' + pend.map(function (b) { return esc(b.short); }).join(', ') +
        '. The settings are unchanged, so Sim! only simulates ' + (pend.length === 1 ? 'this build' : 'these') + ' and adds ' + (pend.length === 1 ? 'it' : 'them') + ' to the list.';
  }
  // Advanced (APL) tabs (round 177)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-apltab]'); if (!b) return;
    aplTab = b.getAttribute('data-apltab'); if (ruleEd) ruleEd = null; renderRuleEd();
  });
  // Details tabs (round 177)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-dtab]'); if (!b) return;
    var box = b.closest('td') || document; dTab = b.getAttribute('data-dtab');
    Array.prototype.forEach.call(box.querySelectorAll('[data-dtab]'), function (x) { x.setAttribute('aria-selected', x === b); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-dpanel]'), function (x) { x.hidden = x.getAttribute('data-dpanel') !== dTab; });
  });
  // Settings tabs
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.tabs [role=tab]');
    if (!b || b.hasAttribute('data-dtab')) return;   // round 177: the details' tabs switch above
    Array.prototype.forEach.call(document.querySelectorAll('.tabs [role=tab]'), function (x) {
      var on = x === b; x.setAttribute('aria-selected', on); $(x.getAttribute('aria-controls')).hidden = !on;
    });
  });

  // ---------- settings ----------
  var numFields = [
    ['duration', 'fight', 'duration'], ['durVar', 'fight', 'durationVarPct'], ['durVarSec', 'fight', 'durationVarSec'], ['iterations', 'fight', 'iterations'], ['weightIterations', 'fight', 'weightIterations'],
    ['executePct', 'fight', 'executePct'], ['seed', 'fight', 'seed'],
    ['g_sp', 'gear', 'sp'], ['g_hitPct', 'gear', 'hitPct'], ['g_critPct', 'gear', 'critPct'], ['g_hastePct', 'gear', 'hastePct'],
    ['g_pierce', 'gear', 'pierce'], ['g_spellPen', 'gear', 'spellPen'], ['g_int', 'gear', 'int'], ['g_spi', 'gear', 'spi'], ['g_mp5', 'gear', 'mp5'],
    ['g_sta', 'gear', 'sta'], ['g_shadowSp', 'gear', 'shadowSp'], ['g_fireSp', 'gear', 'fireSp'],
    ['showPct', 'options', 'showWithinPct'],
    ['latencyMs', 'fight', 'latencyMs'], ['channelEndDelayMs', 'fight', 'channelEndDelayMs'], ['travelMs', 'fight', 'travelMs'], ['moveEvery', 'fight', 'moveEvery'], ['moveDuration', 'fight', 'moveDuration'], ['hitEvery', 'fight', 'hitEvery'], ['targets', 'fight', 'targets'],
    ['distance', 'fight', 'distance'],   // round 331: your distance to the boss (yd) [A146]
    ['healAmount', 'fight', 'healAmount'], ['healEvery', 'fight', 'healEvery'],   // round 119: healing you receive
    ['leechFactor', 'fight', 'leechFactor'],   // round 318: what a leech heals, × its damage
    ['tankHitEvery', 'fight', 'tankHitEvery'],   // round 330: the boss's hits on the tank (Fire Shield) [A139]
    ['soulHarvestEvery', 'fight', 'soulHarvestEvery'],   // round 330: an add dies under your Drain Soul every N s (Soul Harvesting) [A140]
    ['petDmgTaken', 'fight', 'petDmgTaken'], ['petSacrificeBelow', 'fight', 'petSacrificeBelow'], ['petDevourPerMin', 'fight', 'petDevourPerMin'],   // round 330e: your demon [A142]
  ];
  // Encounter presets (W11): fill the fight fields; everything else stays as it is.
  // Round 288 (user: "yes do it as one package."): each also sets the channel-end delay to its default 150 ms, as it sets the latency.
  // Round 291 (user: "yes add the clip reaction with a setting to turn it off?"): and the clip reaction to its default (on).
  var ENCOUNTERS = {
    default:    { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 1 },
    short:      { duration: 90, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 1 },
    long:       { duration: 300, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 1 },
    move:       { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 20, moveDuration: 3, hitEvery: 0, distance: 0, targets: 1 },
    heavyMove:  { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 15, moveDuration: 5, hitEvery: 0, distance: 0, targets: 1 },
    twoTargets: { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 2 },
    twoDots:    { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 2, multiDot: true },
    threeDots:  { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 3, multiDot: true },
    latency:    { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 150, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 0, distance: 0, targets: 1 },
    hits:       { duration: 120, durationVarPct: 10, durationVarMode: 'sec', durationVarSec: 5, latencyMs: 0, channelEndDelayMs: 150, clipReaction: true, moveEvery: 0, moveDuration: 0, hitEvery: 2, distance: 0, targets: 1 },   // round 78
  };
  function applyEncounter(k) {
    var p = ENCOUNTERS[k]; if (!p) return;
    Object.keys(p).forEach(function (f) { cfg.fight[f] = p[f]; });
    cfg.fight.multiDot = !!p.multiDot;                  // presets without multi-DoT switch it off
    numFields.forEach(function (f) { if (f[1] === 'fight') $(f[0]).value = cfg.fight[f[2]]; });
    $('o_multiDot').checked = cfg.fight.multiDot;
    $('o_clipReact').checked = cfg.fight.clipReaction !== false;   // round 291
    $('durVarMode').value = cfg.fight.durationVarMode === 'sec' ? 'sec' : 'pct'; durVarUi();   // round 316: presets carry the ± 5 s default
  }
  var boxFields = [['o_coe', 'options', 'useCurseOfElements'], ['o_pet', 'options', 'includePetDamage'], ['o_critAll', 'gear', 'critIncludesAll'],
    ['o_multiDot', 'fight', 'multiDot'], ['o_ltMove', 'fight', 'lifeTapWhileMoving'], ['o_clipReact', 'fight', 'clipReaction'],   // o_clipReact: round 291
    ['o_demonArmor', 'fight', 'demonArmor'],   // round 330: your Demon Armor [A141]
    ['o_bookRanks', 'options', 'bookRanks'], ['o_dotEnd', 'options', 'dotEndCheck'],
    ['o_fireShield', 'fight', 'fireShield'],   // round 330: the Imp's Fire Shield on the tank [A139]
    ['o_eng', 'professions', 'engineering'],
    ['o_petResummon', 'fight', 'petResummon'], ['o_petTaunt', 'fight', 'petTaunt'], ['o_petTaintedBlood', 'fight', 'petTaintedBlood'],   // round 330e: your demon [A142]
    ['o_petSpellLock', 'fight', 'petSpellLock'], ['o_petSoothingKiss', 'fight', 'petSoothingKiss']];
  function initSettings() {
    preBisShow();                       // round 211: Pre-BiS → the gear builder holds the list of the build under "Value for"
    // Buffs that cannot be up together (`excl` tags, none today): a loaded code may have several of them on. Show what the
    // sim counts — the first listed — not a tick that does nothing.
    var actB = WL.activeBuffs(cfg);
    Object.keys(cfg.buffs).forEach(function (k) { var b = cfg.buffs[k]; if (b.on && b.excl && actB.indexOf(b) < 0) b.on = false; });
    // Stats table: editable Sheet (gear) inputs + read-only Total, built once so typing keeps focus
    $('totalTable').innerHTML = '<thead><tr><th>Stat</th><th class="n">Sheet (gear)</th><th class="n">Total</th><th>Added on top of the sheet</th></tr></thead><tbody>' +
      TOTAL_ROWS.map(function (r) {
        return '<tr><td class="stat" style="--c:var(' + (r.c || '--line') + ')"><b></b><label for="g_' + r.k + '">' + r.label + '</label></td>' +
          '<td class="n gin">' + (r.gear ? '<input id="g_' + r.k + '" type="number"' + (r.d ? ' step="0.1"' : '') + '>' : '–') + '</td>' +
          '<td class="n tv" id="tv_' + r.k + '"></td><td class="src" id="ts_' + r.k + '"></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="4" class="src" id="totNote"></td></tr></tfoot>';
    numFields.forEach(function (f) { $(f[0]).value = cfg[f[1]][f[2]]; });
    boxFields.forEach(function (f) { $(f[0]).checked = !!cfg[f[1]][f[2]]; });
    renderCheat();                                         // round 166
    renderLen();
    $('encPreset').value = '';                            // loaded / reset settings: no preset shown
    $('p_spPct').value = cfg.petSpPct; $('p_succAp').value = cfg.pets.succubus.melee.apPerSp; $('p_succBase').value = cfg.pets.succubus.melee.baseDps;
    var wsel = cfg.options.weightStats || WL.STAT_WEIGHT_KEYS;   // round 157
    $('wStats').innerHTML = WL.WEIGHT_STATS.map(function (k) {
      return '<label for="ws_' + k + '"><input id="ws_' + k + '" type="checkbox"' + (k === 'sp' || wsel.indexOf(k) >= 0 ? ' checked' : '') + (k === 'sp' ? ' disabled' : '') + '> ' + esc(WSTAT_NAMES[k]) + '</label>';
    }).join('');
    $('weightPrecision').value = cfg.options.weightPrecision || 0;
    function box(prefix, k, o) {
      var iconKey = ({ b_: 'buff_', d_: 'debuff_', c_: 'consumable_' })[prefix] + k;
      var isCon = prefix === 'c_', text = isCon ? o.text : (WL.SPELL_TEXT || {})[o.id] || o.text;   // o.text: round 350 (a buff whose spell is not in data/tooltips.js)
      var tip = isCon ? conTip(k) : '<div class="tt-row tt-head"><span class="tt-name">' + esc(o.name) + '</span>' + (o.cls ? '<span class="tt-rank">' + esc(o.cls) + '</span>' : '') + '</div>' +
        (text ? '<div class="tt-body">' + para(text) + '</div>' : '') +
        '<div class="tt-rule">Simulated as: ' + esc(o.desc || '') + '</div>';   // round 210: game layout
      var cnt = o.count != null ? ' <input id="bn_' + k + '" class="bcount" type="number" min="1" max="' + (o.maxCount || 5) + '" step="1" value="' + (o.count || 1) + '" title="How many (round 157)" aria-label="How many: ' + esc(o.name) + '">×' : '';
      // Round 177 (user): a compact tile — icon and name; class, text and what the sim does are in the tooltip
      return '<label class="c btile" for="' + prefix + k + '" data-tip="' + esc(tip) + '"><input id="' + prefix + k + '" type="checkbox"' + (o.on ? ' checked' : '') + '>' +
        icon(iconKey, o.name) + '<span class="btn2">' + esc(o.name) + '</span>' + cnt + '</label>';
    }
    $('buffBoxes').innerHTML = Object.keys(cfg.buffs).map(function (k) { return box('b_', k, cfg.buffs[k]); }).join('');
    $('debuffBoxes').innerHTML = Object.keys(cfg.debuffs).map(function (k) { return box('d_', k, cfg.debuffs[k]); }).join('');
    // Consumables, one block per exclusive group (order = first appearance in data/consumables.js)
    var groups = [];
    Object.keys(cfg.consumables).forEach(function (k) {
      var g = cfg.consumables[k].group, blk = groups.filter(function (x) { return x.g === g; })[0];
      if (!blk) groups.push(blk = { g: g, keys: [] });
      blk.keys.push(k);
    });
    // Round 177 (user): one slot per group — click it, pick one (or none). The check boxes stay, hidden: readSettings and the
    // settings codes read them as before.
    $('consBoxes').innerHTML = groups.map(function (blk) {
      var req = cfg.consumables[blk.keys[0]].requires;
      return '<div class="cslot"' + (req ? ' data-req="' + req + '"' : '') + '><button type="button" class="cslotbtn" data-cslot="' + esc(blk.g) + '" aria-haspopup="true" aria-expanded="false"></button>' +
        '<div class="cslotmenu" role="menu" hidden><button type="button" role="menuitemradio" data-cpick="' + esc(blk.g) + ':"><span class="cempty" aria-hidden="true"></span><span><b>None</b></span></button>' +
        blk.keys.map(function (k) { var o = cfg.consumables[k]; return '<button type="button" role="menuitemradio" data-cpick="' + esc(blk.g) + ':' + k + '" data-tip="' + esc(conTip(k)) + '">' + icon('consumable_' + k, o.name) + '<span><b>' + esc(o.name) + '</b><span class="eff">' + esc(o.desc || '') + '</span></span></button>'; }).join('') + '</div>' +
        '<span hidden>' + blk.keys.map(function (k) { return '<input id="c_' + k + '" type="checkbox"' + (cfg.consumables[k].on ? ' checked' : '') + ' aria-label="' + esc(cfg.consumables[k].name) + '">'; }).join('') + '</span></div>';
    }).join('');
    renderConsSlots();
    $('t_race').innerHTML = WL.SIM_RACE_KEYS.map(function (r) { return '<option value="' + r + '">' + esc(WL.RACES[r].name) + (WL.RACES[r].baseline ? ' (baseline)' : '') + '</option>'; }).join('');
    $('bossArmor').value = cfg.combat.bossArmor;
    $('resShadow').value = cfg.combat.targetResist.shadow; $('resFire').value = cfg.combat.targetResist.fire;
    $('o_levelRes').checked = !!(cfg.combat.levelResist && cfg.combat.levelResist.on);
    $('o_itemSummons').checked = !!cfg.itemSummons;   // round 342 (user: "calculate the dps without the pet"): Count item summons, off by default
    $('o_actives').value = cfg.options.activesPolicy || 'doom';
    $('precast').innerHTML = '<option value="">None</option>' + WL.PRECAST_SPELLS.map(function (k) { return '<option value="' + k + '">' + esc(WL.SPELLS[k].name) + '</option>'; }).join('');
    $('precast').value = WL.PRECAST_SPELLS.indexOf(cfg.fight.precast) >= 0 ? cfg.fight.precast : '';
    $('durVarMode').value = cfg.fight.durationVarMode === 'sec' ? 'sec' : 'pct'; durVarUi();   // round 315
    // Round 209 (user): boss type and zone — for the trinket effects that depend on them
    mselFill('bossType', cfg.fight.bossType); mselFill('zone', cfg.fight.zone);   // round 394: tick any number of them
    $('timeOfDay').innerHTML = WL.TIMES_OF_DAY.map(function (x) { return '<option value="' + x.key + '">' + esc(x.name) + '</option>'; }).join('');   // round 377
    $('timeOfDay').value = WL.isNight(cfg) ? 'night' : 'day';
    gbSync();                                             // gear builder on (a loaded code): its sums into the sheet
    armorNote(); renderTotals(); tabCounts(); renderCdTl(); advNote(); renderGear(); renderGearEdit();
  }
  // Round 177: a consumable's tooltip (the slots and their lists) and the slots' faces from the check boxes.
  function conTip(k) {
    var o = cfg.consumables[k];
    // Round 210: the item's own Forever tooltip (data/con-tips.js, made safe by tools/gen-tooltips.js), else one in its layout.
    var game = WL.CON_TIPS && WL.CON_TIPS[o.id] ? WL.CON_TIPS[o.id] : '<div class="tt-name">' + esc(o.name) + '</div>' + (o.text ? '<div class="tt-use">Use: ' + para(o.text) + '</div>' : '');
    // Round 271 (user: "it says auto pick best"): the auto stone — its own name, then both stones' game tooltips.
    if (o.stoneIds) game = '<div class="tt-name">' + esc(o.name) + '</div><div class="tt-use">Each build gets the stone listed in its details.</div>' +
      o.stoneIds.map(function (id) { return (WL.CON_TIPS || {})[id] || ''; }).join('');
    return game + '<div class="tt-rule">' + esc(o.cat || '') + ' · Simulated as: ' + esc(o.desc || '') + '</div>';
  }
  function renderConsSlots() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-cslot]'), function (btn) {
      var g = btn.getAttribute('data-cslot'), keys = Object.keys(cfg.consumables).filter(function (k) { return cfg.consumables[k].group === g; });
      var on = keys.filter(function (k) { return $('c_' + k) && $('c_' + k).checked; })[0], o = on && cfg.consumables[on];
      btn.innerHTML = (on ? icon('consumable_' + on, o.name) : '<span class="cempty" aria-hidden="true"></span>') +
        '<span class="cslott"><span class="cslotg">' + esc(CON_GROUPS[g] || g) + '</span><span class="cslotv">' + (on ? esc(o.name) : 'None') + '</span></span>' +
        '<span class="cslotcaret" aria-hidden="true">▾</span>';   // round 319 (user: "as a drop down"): it reads as one
      btn.classList.toggle('on', !!on);
      if (on) btn.setAttribute('data-tip', conTip(on)); else btn.removeAttribute('data-tip');
      btn.setAttribute('aria-label', (CON_GROUPS[g] || g) + ': ' + (on ? o.name : 'none') + ' — choose');
      Array.prototype.forEach.call(btn.parentNode.querySelectorAll('[data-cpick]'), function (p) {   // round 319: the list marks the current pick
        var cur = p.getAttribute('data-cpick') === g + ':' + (on || ''); p.classList.toggle('cur', cur); p.setAttribute('aria-checked', cur ? 'true' : 'false');
      });
    });
  }
  // ---------- Boss type and Zone (round 394, user: "maybe the drop down should have checkboxes so it can apply both") ----------
  // The hidden field #bossType / #zone holds the ticked keys (comma-separated); its button names them, its list has a box each.
  var MSEL = { bossType: function () { return WL.BOSS_TYPES; }, zone: function () { return WL.ZONE_TYPES; } };
  function mselFill(id, v) {
    var l = MSEL[id](), on = WL.kindList(v), box = function (x) {
      return '<label class="c"><input type="checkbox" data-mkind="' + id + ':' + esc(x.key) + '"' + (on.indexOf(x.key) >= 0 ? ' checked' : '') + '> ' + esc(x.name) + (x.is ? ' <span class="eff">' + esc(cap1(x.is)) + '</span>' : '') + '</label>';
    };
    var main = l.filter(function (x, i) { return x.key && (id !== 'bossType' || i < 9); }), more = l.filter(function (x, i) { return id === 'bossType' && i >= 9; });
    $(id + 'Menu').innerHTML = '<div class="mselgrid">' + main.map(box).join('') + '</div>' + (more.length ? '<div class="mselgrid more">' + more.map(box).join('') + '</div>' : '') +
      '<div class="mselfoot"><span class="meta">All ticked ones count together</span><button type="button" class="resetbtn" data-mclear="' + id + '">Clear</button></div>';
    $(id).value = WL.kindValue(l, on); mselBtn(id);
  }
  function mselBtn(id) {
    var n = WL.kindNames(MSEL[id](), $(id).value), b = $(id + 'Btn'), t = n.length ? n.join(', ') : 'Not set';
    b.innerHTML = '<span class="mselv">' + esc(t) + '</span>' + (n.length > 1 ? '<span class="mseln">' + n.length + '</span>' : '') + '<span class="cslotcaret" aria-hidden="true">▾</span>';
    b.classList.toggle('on', n.length > 0); b.title = n.length > 1 ? t : '';
    var c = document.querySelector('[data-mclear="' + id + '"]'); if (c) c.disabled = !n.length;
  }
  // the hidden field from the ticked boxes (before the change handler of the settings reads it)
  function mselRead(id) {
    var on = Array.prototype.filter.call(document.querySelectorAll('#' + id + 'Menu [data-mkind]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-mkind').split(':')[1]; });
    $(id).value = WL.kindValue(MSEL[id](), on); mselBtn(id);
  }
  function mselOpen(id, open) {
    Object.keys(MSEL).forEach(function (k) { var o = k === id && open, m = $(k + 'Menu'); if (m) { m.hidden = !o; $(k + 'Btn').setAttribute('aria-expanded', o ? 'true' : 'false'); } });
  }
  document.addEventListener('click', function (e) {
    var t = e.target, b = t.closest && t.closest('.mselbtn'), c = t.closest && t.closest('[data-mclear]');
    if (b) { var id = b.id.replace(/Btn$/, ''); mselOpen(id, $(id + 'Menu').hidden); return; }
    if (c) {
      var k = c.getAttribute('data-mclear'); Array.prototype.forEach.call(document.querySelectorAll('#' + k + 'Menu [data-mkind]'), function (x) { x.checked = false; });
      mselRead(k); $(k).dispatchEvent(new Event('change', { bubbles: true })); $(k + 'Btn').focus(); return;
    }
    if (!(t.closest && t.closest('.msel'))) mselOpen(null, false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    Object.keys(MSEL).forEach(function (k) { var m = $(k + 'Menu'); if (m && !m.hidden) { var f = m.contains(document.activeElement); mselOpen(null, false); if (f) $(k + 'Btn').focus(); } });
  });
  function closeConsMenus() { Array.prototype.forEach.call(document.querySelectorAll('.cslotmenu'), function (m) { m.hidden = true; }); Array.prototype.forEach.call(document.querySelectorAll('[data-cslot]'), function (b) { b.setAttribute('aria-expanded', 'false'); }); }
  document.addEventListener('click', function (e) {
    var t = e.target, b = t.closest && t.closest('[data-cslot]'), p = t.closest && t.closest('[data-cpick]');
    if (b) {                                                 // open its list under the slot (fixed: the tabs card scrolls)
      var m = b.parentNode.querySelector('.cslotmenu'), open = !m.hidden; closeConsMenus(); if (open) return;
      var r = b.getBoundingClientRect(); m.hidden = false; b.setAttribute('aria-expanded', 'true');
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
      m.style.top = (r.bottom + m.offsetHeight + 8 > window.innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + 'px';
      return;
    }
    if (p) {                                                 // pick: tick it (its group unticks the others) or untick the group
      var v = p.getAttribute('data-cpick').split(':'), g = v[0], k = v[1], box;
      closeConsMenus();
      if (k) { box = $('c_' + k); box.checked = true; }
      else { box = Object.keys(cfg.consumables).filter(function (x) { return cfg.consumables[x].group === g && $('c_' + x).checked; }).map(function (x) { return $('c_' + x); })[0]; if (!box) return; box.checked = false; }
      box.dispatchEvent(new Event('change', { bubbles: true }));
      renderConsSlots(); return;
    }
    if (!(t.closest && t.closest('.cslotmenu'))) closeConsMenus();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeConsMenus(); });
  window.addEventListener('scroll', closeConsMenus, true);   // the list stays where it was opened: close it on any scroll
  var CON_GROUPS = { flask: 'Flask', spElixir: 'Spell power elixir', shadowElixir: 'Shadow elixir', fireElixir: 'Fire elixir',
    critElixir: 'Crit elixir', manaElixir: 'Mana regeneration elixir', zanza: 'Zanza',
    blastedLands: 'Blasted Lands',                   // round 319 (was cortex: 'Cerebral Cortex')
    food: 'Food (well fed)', drink: 'Drink', rum: 'Rumsey Rum', stone: 'Weapon stone (stacks with an oil)', weapon: 'Weapon oil', potion: 'Potion (shared cooldown)', rune: 'Rune (own cooldown)',
    sapper: 'Engineering: Sapper (own 5 min cooldown)', explosive: 'Engineering: explosive (shared 1 min cooldown)',
    dragonling: 'Engineering: Arcanite Dragonling (1 h cooldown: at the pull)' };   // round 332 [A147]
  function tabCounts() {
    var on = function (o) { return Object.keys(o).filter(function (k) { return o[k].on; }).length; };
    $('cnt_cons').textContent = on(cfg.consumables);
    Array.prototype.forEach.call(document.querySelectorAll('.cslot[data-req]'), function (g) {   // dim items whose profession is off (round 177: slots)
      g.classList.toggle('off', !(cfg.professions || {})[g.getAttribute('data-req')]);
    });
    var nb = on(cfg.buffs), nd = on(cfg.debuffs);
    $('cnt_stats').textContent = nb + (nb === 1 ? ' buff · ' : ' buffs · ') + nd + (nd === 1 ? ' debuff' : ' debuffs');
  }

  // ---------- total stats (gear + raid buffs + consumables + oil + passive racials; no talents) ----------
  var TOTAL_ROWS = [
    { k: 'sp', label: 'Spell power', c: '--c-sp', gear: function (g) { return g.sp; }, tot: function (s) { return s.sp; } },
    // round 279 (user: "have the shadow spell power in the stats show the total of normal spellpower+shadow, fire total being fire+normal spellpower"): the school rows are totals, spell power included
    { k: 'shadowSp', label: 'Shadow spell power', c: '--c-sp', withSp: 1, gear: function (g) { return (g.sp || 0) + (g.shadowSp || 0); }, tot: function (s) { return s.sp + s.schoolSp.shadow; } },
    { k: 'fireSp', label: 'Fire spell power', c: '--c-sp', withSp: 1, gear: function (g) { return (g.sp || 0) + (g.fireSp || 0); }, tot: function (s) { return s.sp + s.schoolSp.fire; } },
    { k: 'hitPct', label: 'Hit %', c: '--c-hit', d: 1, gear: function (g) { return g.hitPct; }, tot: function (s, c) { return s.hitPctUncapped - c.combat.baseHitPct; } },
    { k: 'critPct', label: 'Crit %', c: '--c-crit', d: 1, gear: function (g) { return g.critPct; }, tot: function (s) { return s.critPct; } },
    { k: 'hastePct', label: 'Haste %', c: '--c-haste', d: 1, gear: function (g) { return g.hastePct; }, tot: function (s) { return s.hastePct; } },
    { k: 'pierce', label: 'Spell Pierce', c: '--c-pierce', gear: function (g) { return g.pierce; }, tot: function (s) { return s.pierce; } },
    // Round 155 (user): Spell Penetration lowers the boss's resistance down to 0 (Spell Pierce goes below it).
    { k: 'spellPen', label: 'Spell Penetration', gear: function (g) { return g.spellPen || 0; }, tot: function (s) { return s.spellPen; } },
    { k: 'int', label: 'Intellect', c: '--c-int', gear: function (g) { return g.int; }, tot: function (s) { return s.int; } },
    { k: 'spi', label: 'Spirit', gear: function (g) { return g.spi; }, tot: function (s) { return s.spi; } },
    { k: 'sta', label: 'Stamina', gear: function (g) { return g.sta; }, tot: function (s) { return s.sta; } },
    // Agility and melee crit rows: rounds 75–151; gone in round 152 (demons crit with your spell crit, Agility does nothing).
    { k: 'maxMana', label: 'Maximum mana', gear: null, tot: function (s) { return s.maxMana; } },
    { k: 'maxHealth', label: 'Maximum health', gear: null, tot: function (s) { return s.maxHealth; } },   // round 119: it pays for Life Tap
    { k: 'mp5', label: 'MP5', gear: function (g) { return g.mp5; }, tot: function (s) { return s.mp5; } },
  ];
  // Round 327 (user: "i dont know if it recognizes my hit and crit talents correctly"): the Stats panel is before talents
  // (they differ per build); the note says that each build adds its own, with the numbers of the build under the gear
  // builder's "Value for" (WL.talentHitCrit, the engine's values). s: the panel's stats (no talents).
  function talentBuild() { try { var c = gbValCtx(); return c ? c.b : null; } catch (e) { return null; } }
  // The Hit % and Crit % rows of the panel name the talent too (user: "the hit part doesnt say anything about suppression"):
  // added on top for each build, with the points of the "Value for" build; the Total stays before talents.
  function talentSrc(k) {
    var b = talentBuild(), tc = b ? WL.talentHitCrit(b, cfg) : null, per = function (t) { return t.name + ' ' + t.pts + '/' + t.ranks; };
    if (k === 'hitPct') return !b ? 'Suppression: +1 per point, per build' : tc.hit.value ? per(tc.hit) + ' +' + fmt(tc.hit.value, 0) + ' (' + b.short + ', per build)' : 'no Suppression in ' + b.short;
    if (k === 'critPct') {
      if (cfg.gear.critIncludesAll) return '';                    // the sheet has it already: nothing is added
      return !b ? 'Malevolence: +1 per point on Shadow spells, per build' : tc.shadowCrit ? per(tc.malevolence) + ' +' + fmt(tc.shadowCrit, 0) + ' on Shadow spells (' + b.short + ', per build)' : 'no Malevolence in ' + b.short;
    }
    return '';
  }
  function talentNote(s) {
    var ctx = null, b0 = talentBuild(); if (b0) ctx = { b: b0 };
    var head = 'Talents are added for each build (Suppression: hit; Malevolence: Shadow crit)';
    if (!ctx) return head + '.';
    var tc = WL.talentHitCrit(ctx.b, cfg), t = [], pts = function (x) { return x.name + ' ' + x.pts + '/' + x.ranks; };
    if (tc.hit.value) t.push(pts(tc.hit) + ' → ' + fmt(Math.min(cfg.combat.maxHitPct, s.hitPctUncapped + tc.hit.value), 1) + '% hit');
    if (tc.shadowCrit) t.push(pts(tc.malevolence) + ' → ' + fmt(s.critPct + tc.shadowCrit, 1) + '% Shadow crit');
    else if (tc.critIncluded && tc.malevolence.pts) t.push('Malevolence is in your sheet crit already');
    return head + '; ' + ctx.b.short + ': ' + (t.length ? t.join(', ') : 'neither') + '.';
  }
  function renderTotals() {
    // Weapon effects come from the Consumables tab: the Spellstone / Firestone and a weapon oil stack (round 86). The stone
    // depends on the build, so it is left out of the total and named in the note instead; the oil is in the total.
    var race = $('t_race').value || 'human';
    renderSetupBar();
    var perBuild = WL.activeConsumables(cfg).some(function (c) { return c.group === 'stone' && c.buildOil; });
    var s = WL.computeStats({ key: listMode(cfg) ? preBisShown : undefined, talents: {}, pet: null, sacrifice: null, oil: 'none', rotation: [] }, race, cfg);   // key: round 211, the Pre-BiS list shown
    var hide = /^(Gear|Stat-weight test)$/;
    TOTAL_ROWS.forEach(function (r) {
      var gv = r.gear ? r.gear(cfg.gear) : null, tv = r.tot(s, cfg), d = r.d || 0;
      var src = s.breakdown.filter(function (b) { return b.stat === r.k && !hide.test(b.source) && !/^Character sheet/.test(b.source); })
        .map(function (b) { return esc(b.source.replace(/ \[A\d+\]/g, '')) + ' ' + (b.value > 0 ? '+' : '') + fmt(b.value, d || (Math.abs(b.value) < 10 && b.value % 1 ? 1 : 0)); });
      if (r.k === 'hitPct') src = src.filter(function (x) { return !/^Base vs/.test(x); });
      if (r.withSp) src.unshift('Spell power ' + fmt(s.sp, 0));                    // round 279: the total starts from your spell power
      var tsrc = talentSrc(r.k); if (tsrc) src.unshift('<span class="talsrc">' + esc(tsrc) + '</span>');   // round 327: first (a long cell shows two lines)
      $('tv_' + r.k).textContent = fmt(tv, d);
      $('tv_' + r.k).classList.toggle('up', gv != null && Math.abs(tv - gv) > 1e-9);
      $('ts_' + r.k).innerHTML = src.join(' · ');
    });
    $('totNote').textContent = 'Hit chance vs a level-63 boss: ' + fmt(Math.min(cfg.combat.maxHitPct, s.hitPctUncapped), 1) + '% (cap ' +
      cfg.combat.maxHitPct + '%). ' + talentNote(s) + ' Weapon: ' + (perBuild ? 'Spellstone / Firestone per build, not in the total ' +
      '(Spellstone +2% haste, +21 Shadow SP · Firestone +2% crit, +21 Fire SP)' + (s.oilName !== WL.OILS.none.name ? ' + ' + s.oilName + ' (in the total).' : '; no weapon oil.') : s.oilName + '.');
  }
  // ---------- quick setup (round 110, user; gear: round 211) ----------
  // Two switches above the settings: Gear (Pre-BiS | Custom) and Buffs & consumables (Default | Max). Each changes only its
  // own part, so "both" is simply both set. Fight settings, options and professions are never touched. The preset list
  // sits in the same bar (round 115): whole setups, built-in and your own.
  // Round 211 (user: "change the quick gear setups from default & hit capped to Pre-BiS and Custom. Have Custom be naked and
  // all stats to be 0, except for the base stats at 60 (so int spirit stamina) and have Pre-BiS be the items and stats
  // straight from that artifact. make the items show up in the gear builder"; each build its own list, the user's choice):
  //   Pre-BiS — cfg.gearMode 'preBis': every build fights in its own list (data/pre-raid-bis.js; engine/stats.js WL.cfgFor).
  //             The gear builder and the Stats panel show the list of the build under "Value for". Changing anything there
  //             makes it your own gear (Custom) for every build, starting from what you see.
  //   Custom  — your own gear (round 382: the gear kept in this browser comes back); without any it starts naked (the gear builder on and empty, every Sheet (gear) value 0 except the sheet's
  //             crit, which is the level-60 base crit plus base Intellect / 60 like the character sheet; base Intellect,
  //             Spirit and Stamina are added by the sim as always). Rounds 110–210 had Default (starter gear) and
  //             Hit-capped (1000 SP, 17% hit) here instead.
  var GEAR_KEYS = ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'spellPen', 'int', 'spi', 'sta', 'mp5'];
  // Max: every raid buff, every boss debuff that stacks (no second Warlock's Curse of the Elements — that changes your
  // rotation), and the best consumable of every group. Potion: always Major Spellblasting (user, round 111; round 110 had
  // Major Mana Potion, which shares its cooldown — 04_EXPLORATION §44). No Engineering explosives: that is a profession, switched on in the Stats panel.
  var MAX_CONS = ['flaskSupremePower', 'greaterArcaneElixir', 'shadowPower', 'firePower', 'elixirMongoose', 'greaterMageblood',   // 2026-12-12: one crit elixir (Mongoose; Owl / Sages add nothing more with every raid buff up)
    'cerebralCortex', 'bakedSalmon', 'kreegsStout', 'rumseyRumBlackLabel', 'buildOil', 'wizardOil', 'majorSpellblasting', 'demonicRune'];
  // 2026-12-12 (Xn: "the max consumables setup uses brilliant wizard oil. that oil isn't in the game yet"): Wizard Oil, the best oil in the game now (Brilliant Wizard Oil is Phase 4; still in the list to pick by hand).
  // Then (Xn: "spirit of zanza isn't in the game either. kreeg is"): no Spirit of Zanza (Zul'Gurub); Kreeg's Stout Beatdown stays.
  // Round 319 (user: "turn on the best rumsey and cortex for the max preset"): + Rumsey Rum Black Label (+15 Stamina); the Cortex was already in.
  var SIDE_GROUPS = ['buffs', 'debuffs', 'consumables'];
  // Round 248 (user: "add a gear preset to realistic pre-bis and custom, called Max Pre-BiS … the maximum power available right
  // now, regardless of reputation or money constraints"): cfg.gearMode 'maxBis' — every build in its own Max Pre-BiS list
  // (data/pre-raid-bis.js WL.MAX_PRE_RAID_BIS → data/pre-bis-gear.js WL.MAX_BIS_GEAR), shown and handled like Realistic Pre-BiS.
  // Round 334 (user: "now have a p1 bis gear preset in the sim as well and make that the default"): cfg.gearMode 'p1Bis' — every
  // build in its own Phase 1 BiS list, raid loot included (data/pre-raid-bis.js WL.P1_BIS → WL.P1_BIS_GEAR); the page's default
  // gear (data/config.js WL.PAGE_GEAR_MODE), first in the quick setup.
  function listMode(c) { return c && (c.gearMode === 'p1Bis' || c.gearMode === 'preBis' || c.gearMode === 'maxBis') ? c.gearMode : null; }
  function listName(mode) { return mode === 'p1Bis' ? 'Phase 1 BiS' : mode === 'maxBis' ? 'Max Pre-BiS' : 'Realistic Pre-BiS'; }
  function listGear(mode) { return WL.gearListsFor(mode || 'preBis') || WL.PRE_BIS_GEAR; }
  function gearLabel(c) { return listMode(c) ? listName(c.gearMode) + ' gear (each build its own)' : gearText(c.gear); }   // round 211
  function gearText(g) { return g.sp + ' SP / ' + g.hitPct + '% hit / ' + g.critPct + '% crit / Int ' + g.int + ' / Spirit ' + g.spi + ' / Stamina ' + g.sta; }
  function applySidePreset(c, which) {
    if (which !== 'max') { var P = WL.pageDefaultConfig(); SIDE_GROUPS.forEach(function (g) { Object.keys(c[g]).forEach(function (k) { c[g][k].on = !!(P[g][k] && P[g][k].on); }); }); return; }   // round 212: the page's defaults (ideal Phase 1)
    var seenB = {}, seenX = {};                             // one buff per group, and of buffs that cannot be up together the first listed (`excl` tags)
    Object.keys(c.buffs).forEach(function (k) {
      var b = c.buffs[k], x = WL.buffExcl(b);
      if (b.notMax) { b.on = false; return; }                // round 350: Headmaster's Charge (party member) is never part of "max"
      b.on = !(b.group && seenB[b.group]) && !x.some(function (t) { return seenX[t]; });
      if (b.on && b.group) seenB[b.group] = 1;
      if (b.on) x.forEach(function (t) { seenX[t] = 1; });
    });
    var seen = {};
    Object.keys(c.debuffs).forEach(function (k) { var d = c.debuffs[k]; d.on = !d.coe && !(d.group && seen[d.group]); if (d.on && d.group) seen[d.group] = 1; });
    Object.keys(c.consumables).forEach(function (k) { c.consumables[k].on = MAX_CONS.indexOf(k) >= 0; });
  }
  function setupState() {                                  // which button of each switch matches the current settings
    var onList = function (c) { return JSON.stringify(SIDE_GROUPS.map(function (g) { return Object.keys(c[g]).filter(function (k) { return c[g][k].on; }); })); };
    var sideIs = function (which) { var p = JSON.parse(JSON.stringify({ buffs: cfg.buffs, debuffs: cfg.debuffs, consumables: cfg.consumables })); applySidePreset(p, which); return onList(p) === onList(cfg); };
    return { gear: cfg.gearMode === 'p1Bis' ? 'p1bis' : cfg.gearMode === 'preBis' ? 'prebis' : cfg.gearMode === 'maxBis' ? 'maxbis' : 'custom', side: sideIs('default') ? 'default' : sideIs('max') ? 'max' : null };
  }
  function renderSetupBar() {
    var st = setupState();
    var tips = { 'qgear:p1bis': 'Every build in its own Phase 1 best-in-slot gear, raid loot included (Barrow Deeps, Onyxia\'s Lair, Hyjal Summit): the default. The gear builder shows the list of the build under "Value for"; change anything there and it becomes your own gear (Custom).',   // round 334
      'qgear:prebis': 'Every build in its own pre-raid best-in-slot gear (Phase 1, no raid items). The gear builder shows the list of the build under "Value for"; change anything there and it becomes your own gear (Custom).',
      'qgear:maxbis': 'Every build in its own Max Pre-BiS gear: the strongest Phase 1 pieces and enchants (no raid items), whatever the reputation, cost or effort. The gear builder shows the list of the build under "Value for"; change anything there and it becomes your own gear (Custom).',   // round 248
      'qgear:custom': 'Your own gear: the items and enchants you put on last, kept in this browser. Without any it starts naked: every gear stat 0 (the level-60 base Intellect, Spirit, Stamina and crit stay). Put items in the gear builder or type numbers in the Stats panel.',   // round 382: kept gear comes back
      'qside:default': 'An ideal Phase 1 raid (round 212): the raid buffs of a full raid (Shaman and Paladin ones too), Sunder Armor, Faerie Fire, Judgement of Wisdom, and every Phase 1 consumable — flask, elixirs, Nightfin Soup, Wizard Oil, Major Spellblasting Potion, Demonic Rune.',
      'qside:max': 'Every raid buff, every boss debuff that stacks, and the best consumable of each group (flask, elixirs, food, weapon oil, Major Spellblasting Potion, rune).' };
    Array.prototype.forEach.call(document.querySelectorAll('#quickbar button[data-qgear], #quickbar button[data-qside]'), function (b) {
      var kind = b.hasAttribute('data-qgear') ? 'qgear' : 'qside', v = b.getAttribute('data-' + kind);
      b.setAttribute('aria-pressed', (kind === 'qgear' ? st.gear : st.side) === v);
      b.title = tips[kind + ':' + v] + ' Changes only ' + (kind === 'qgear' ? 'your gear.' : 'which buffs, debuffs and consumables are ticked.');
    });
  }
  function quickSetup(kind, which) {
    readSettings();
    var race = $('t_race').value, own = false;
    if (kind === 'gear' && (which === 'p1bis' || which === 'prebis' || which === 'maxbis')) { cfg.gearMode = which === 'p1bis' ? 'p1Bis' : which === 'maxbis' ? 'maxBis' : 'preBis'; preBisShow(true); }   // round 248: + Max Pre-BiS; round 334: + Phase 1 BiS
    else if (kind === 'gear') own = gbCustom();
    else applySidePreset(cfg, which);
    initSettings(); $('t_race').value = race; renderTotals(); markDirty(); renderGear();
    $('quickMsg').textContent = (kind === 'gear' ? (which === 'p1bis' ? 'Phase 1 BiS gear: every build in its own list, raid loot included' : which === 'prebis' ? 'Realistic Pre-BiS gear: every build in its own list' : which === 'maxbis' ? 'Max Pre-BiS gear: every build in its own list of the strongest Phase 1 pieces' : own ? 'Custom gear: your own items and enchants' : 'Custom gear: naked — put items in the gear builder or type your numbers')
      : which === 'max' ? 'Max buffs & consumables: ' + WL.activeBuffs(cfg).length + ' raid buffs, ' + WL.activeConsumables(cfg).length + ' consumables'
      : 'Default buffs & consumables') + ' — press Sim!';
  }
  // ----- Pre-BiS in the gear builder (round 211) -----
  var preBisShown = null;                                  // the build whose list the gear builder shows
  function preBisKey() {
    var ctx = gbValCtx(), k = ctx ? ctx.b.key : gbValKey, G = listGear(cfg.gearMode);   // round 248: the lists of the gear mode
    if (G[k]) return k;
    var own = WL.BUILDS.filter(function (b) { return b.key === k; })[0];   // round 390: a copy wears the list of the build it came from (as WL.cfgFor)
    if (own && own.gearOf && G[own.gearOf]) return own.gearOf;
    var first = WL.BUILDS.filter(function (b) { return G[b.key]; })[0];
    return first ? first.key : '_common';
  }
  var preBisShownMode = null;                              // round 248: the gear mode of the list shown (Realistic / Max)
  function preBisSlots(k, mode) { var G = listGear(mode || preBisShownMode || cfg.gearMode), P = (G[k] || G._common).slots, o = {}; Object.keys(P).forEach(function (s) { o[s] = { id: P[s] }; }); return o; }
  function preBisEnchants(k, mode) { var G = listGear(mode || preBisShownMode || cfg.gearMode); return JSON.parse(JSON.stringify((G[k] || G._common).enchants || {})); }   // round 213
  // Pre-BiS on: the gear builder holds the list of the build under "Value for" (its numbers fill the Stats panel). Only
  // what is shown changes with "Value for": each build fights in its own list either way.
  function preBisShow(force) {
    if (!listMode(cfg)) return;                            // round 248: Realistic or Max Pre-BiS
    var k = preBisKey();
    // Round 390: … and it really holds that list: a preset, code or undo with a list gear mode can come in over your own gear, which the
    // builder then kept (and the next Sim! took for a change of yours: Custom).
    if (!force && k === preBisShown && preBisShownMode === cfg.gearMode && preBisHeld()) return;
    preBisShown = k; preBisShownMode = cfg.gearMode;
    cfg.gearBuilder = { on: true, slots: preBisSlots(k, cfg.gearMode), enchants: preBisEnchants(k, cfg.gearMode), manual: {} };   // round 213: with its enchants
    gbSel = null; gbCmp = null; gbSync();
  }
  // Does the gear builder hold the list shown, unchanged?
  function preBisHeld() {
    var g = gb(), ids = function (sl) { var o = {}; Object.keys(sl || {}).sort().forEach(function (k) { var e = sl[k]; if (e) o[k] = e.custom ? 'c:' + JSON.stringify(e.custom) : e.id; }); return JSON.stringify(o); };
    return g.on && ids(g.slots) === ids(preBisSlots(preBisShown)) && ids(g.enchants) === ids(preBisEnchants(preBisShown)) &&   // round 213: its enchants too
      !Object.keys(g.manual || {}).some(function (k) { return +g.manual[k]; });
  }
  // A change in the gear builder or the Stats panel while Pre-BiS is on: from now on it is your own gear (Custom), for
  // every build, starting from what you see.
  function preBisCheck() {
    if (!listMode(cfg) || !preBisShown) return;            // round 248: Realistic or Max Pre-BiS
    if (preBisHeld()) return;
    var b = WL.BUILDS.filter(function (x) { return x.key === preBisShown; })[0];
    var nm = listName(cfg.gearMode);
    cfg.gearMode = null; preBisShown = null; preBisShownMode = null; gbFromList = true;
    gbMsgText = 'This is your own gear now (Custom), for every build — it started from ' + (b ? b.short + '\'s' : 'the') + ' ' + nm + ' list. ' + nm + ' in the quick setup brings the lists back.';
    renderSetupBar();
  }
  // round 169: the steps strip is gone (null-safe)
  function stepsDone() { if ($('steps')) $('steps').hidden = true; try { localStorage.setItem('wfs.simmed', '1'); } catch (e) { /* page only */ } }
  // "changed" tag on the folded Advanced block of Fight & pets: one of its settings is not at its default.
  // Round 315: length variation in % or in seconds; only the chosen one can be edited (and is used).
  function durVarUi() { var sec = $('durVarMode').value === 'sec'; $('durVar').disabled = sec; $('durVarSec').disabled = !sec; }
  function advNote() {
    var D = WL.DEFAULT_CONFIG, m = function (c) { return c.pets.succubus.melee; };
    var same = cfg.combat.bossArmor === D.combat.bossArmor && cfg.combat.targetResist.shadow === D.combat.targetResist.shadow && cfg.combat.targetResist.fire === D.combat.targetResist.fire &&
      !!cfg.combat.levelResist.on === !!D.combat.levelResist.on && (cfg.combat.resistModel || 'classic') === D.combat.resistModel && cfg.fight.durationVarPct === D.fight.durationVarPct && (cfg.fight.durationVarMode || 'pct') === (D.fight.durationVarMode || 'pct') && (cfg.fight.durationVarMode !== 'sec' || cfg.fight.durationVarSec === D.fight.durationVarSec) && cfg.fight.weightIterations === D.fight.weightIterations &&
      cfg.fight.seed === D.fight.seed && (cfg.options.showWithinPct || 0) === (D.options.showWithinPct || 0) && cfg.petSpPct === D.petSpPct &&
      m(cfg).apPerSp === m(D).apPerSp && m(cfg).baseDps === m(D).baseDps;
    $('advChanged').hidden = same;
  }
  function armorNote() {
    // Hover text of the "Boss debuffs" heading. It was two notes under the list until the buffs tab had to fit the card
    // without a scroll bar (user).
    $('armorNote').title = 'Boss armor after debuffs: ' + fmt(WL.bossArmor(cfg)) + ' → pet melee damage reduced by ' + (100 * WL.armorReduction(cfg)).toFixed(1) + '%. Base armor and resistances: Fight & pets tab.\n\n' +
      'Personal in Forever, so they do not help you: Shadow Weaving, Improved Scorch, Winter\'s Chill, Stormstrike and other Warlocks\' Improved Shadow Bolt (their tooltips say "damage you deal").';
  }
  // ---------- by fight length (round 166, user: "a table breaking down the builds by race and time frame") ----------
  // Shipped: data/length-table.js (default settings, tools/gen-length-table.js). "Redo with my settings" runs the same
  // jobs on the worker pool: every built-in build × race × 60 / 120 / 180 / 240 / 300 s.
  // lenData[n]: your own run for n targets (round 182: a targets drop-down, user — 2 and 3 with multi-DoT on)
  var lenData = {}, lenRunning = false, lenTargets = 1, lenCmp = 'best';   // lenCmp: what the % compare with — 'best' race, 'base' (no race), '180' (s)
  $('lenCmp').addEventListener('change', function () { lenCmp = $('lenCmp').value; renderLen(); });
  $('lenTargets').addEventListener('change', function () { lenTargets = +$('lenTargets').value || 1; renderLen(); });   // round 182
  function renderLen() {
    var S = WL.LENGTH_TABLE, own = lenData[lenTargets];
    var T = own || (S && (lenTargets === 1 ? S : S.targets && S.targets[lenTargets] ? Object.assign({}, S, { rows: S.targets[lenTargets] }) : null));
    if (!T) { $('lenMsg').textContent = 'No table yet: press Redo with my settings.'; $('lenTable').innerHTML = ''; return; }
    var D = T.durations, keys = WL.BUILDS.filter(function (b) { return !b.custom; }).map(function (b) { return b.key; });
    $('lenMsg').textContent = (lenTargets > 1 ? lenTargets + ' targets, your DoTs on every one (multi-DoT; Bane of Havoc for the builds that have it) · ' : '1 target · ') + (own ? lenOld() ? 'Your earlier settings' : 'Your settings' : 'Default settings') + ', ' + fmt(T.iterations) + ' fights per cell (' + (T.varText != null ? (T.varText ? 'each ' + T.varText + ' long' : 'fixed length') : 'each ± ' + T.varPct + '% long') + '), seed ' + T.seed + '. The best race of each build at each length is marked; next to each DPS its difference in % (choose against what above); -- marks the reference itself.' + (own ? '' : ' Your own settings: Redo with my settings.');
    var h = '<thead><tr><th>Build / race</th>' + D.map(function (d) { return '<th>' + d + ' s</th>'; }).join('') + '</tr></thead><tbody>';
    keys.forEach(function (bk) {
      // not WL.findBuild: that one is the test page's (the round 157 mistake again)
      var b = WL.BUILDS.filter(function (x) { return x.key === bk; })[0], rows = T.rows.filter(function (r) { return r.build === bk; }); if (!b || !rows.length) return;
      var real = rows.filter(function (r) { return r.race !== WL.BASELINE_RACE; });
      var best = D.map(function (d, i) { return Math.max.apply(null, real.map(function (r) { return r.dps[i]; })); });
      var second = D.map(function (d, i) { var s = real.map(function (r) { return r.dps[i]; }).sort(function (x, y) { return y - x; }); return s[1] != null ? s[1] : s[0]; });
      var none = rows.filter(function (r) { return r.race === WL.BASELINE_RACE; })[0], i180 = D.indexOf(180);
      // Round 166 (user: "add percentage differences"): each cell's % against the chosen reference (lenCmp).
      var pct = function (v, ref) { if (!(ref > 0)) return ''; var p = 100 * (v / ref - 1); return (p > 0 ? '+' : p < 0 ? '−' : '±') + fmt(Math.abs(p), 2) + '%'; };
      h += '<tr class="lb"><td colspan="' + (D.length + 1) + '">' + esc(b.short) + '</td></tr>';
      rows.forEach(function (r) {
        var base = r.race === WL.BASELINE_RACE;
        h += '<tr' + (base ? ' class="base"' : '') + '><td>' + esc(WL.RACES[r.race].name) + (base ? ' (baseline)' : '') + '</td>' +
          r.dps.map(function (v, i) {
            var isBest = !base && v === best[i], p;
            // Round 170 (user: "have the best race just be -- … since it represents the baseline"): the reference shows --.
            if (lenCmp === 'best') p = isBest ? '--' : pct(v, best[i]);
            else if (lenCmp === 'base') p = base ? '--' : pct(v, none && none.dps[i]);
            else p = i === i180 ? '--' : pct(v, r.dps[i180]);
            return '<td' + (isBest ? ' class="best" title="Best race at ' + D[i] + ' s"' : '') + '>' + fmt(v, 1) + (p ? '<span class="lpct">' + p + '</span>' : '') + '</td>';
          }).join('') + '</tr>';
      });
    });
    $('lenTable').innerHTML = h + '</tbody>';
  }
  // Round 383: your own table was made with other settings (its fight lengths and targets are its own, so those do not count)
  function lenSig() { var c = JSON.parse(JSON.stringify(snapNoCut(cfg))); if (c.fight) ['duration', 'targets', 'multiDot'].forEach(function (k) { delete c.fight[k]; }); return JSON.stringify(c); }
  function lenOld() { var o = lenData[lenTargets]; return !!(o && o.sig !== lenSig()); }
  $('lenRun').addEventListener('click', function () {
    if (lenRunning) return; readSettings(); lenRunning = true; $('lenRun').disabled = true;
    var D = [60, 120, 180, 240, 300], jobs = [], c0 = JSON.parse(JSON.stringify(cfg)), nT = lenTargets, sig = lenSig();
    c0.fight.targets = nT; c0.fight.multiDot = nT > 1;                  // round 182: the drop-down's target count
    WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) { WL.SIM_RACE_KEYS.forEach(function (race) { D.forEach(function (d) {
      var c = JSON.parse(JSON.stringify(c0)); c.fight.duration = d; jobs.push({ kind: 'combo', build: b, race: race, cfg: c, d: d });
    }); }); });
    var got = 0, out = {};
    WL.SimPool.run(jobs, function (j, res) { out[j.build.key + '|' + j.race + '|' + j.d] = res.r.dps; got++; $('lenMsg').textContent = 'Simulating ' + got + ' / ' + jobs.length + ' …'; }, function () {
      var rows = []; WL.BUILDS.filter(function (b) { return !b.custom; }).forEach(function (b) { WL.SIM_RACE_KEYS.forEach(function (race) { rows.push({ build: b.key, race: race, dps: D.map(function (d) { return Math.round(10 * out[b.key + '|' + race + '|' + d]) / 10; }) }); }); });
      lenData[nT] = { durations: D, iterations: c0.fight.iterations, varPct: c0.fight.durationVarPct, varText: WL.durVarText(c0.fight), seed: c0.fight.seed, rows: rows, sig: sig };
      lenRunning = false; $('lenRun').disabled = false; renderLen();
    });
  });
  // ---------- cheat mode (round 166, user): spells that always hit / always crit ----------
  function cheatSpells() {
    var out = Object.keys(WL.SPELLS).filter(function (k) { var s = WL.SPELLS[k]; return k !== 'lifeTap' && k !== 'baneOfHavoc' && s.kind !== 'utility' && !s.heal || k === 'curseOfElements' || k === 'curseOfExhaustion'; })   // !s.heal: Health Funnel (round 330e)
      .map(function (k) { return { k: k, name: WL.SPELLS[k].name, crit: WL.SPELLS[k].kind !== 'utility' }; });
    return out.concat([{ k: 'pet:firebolt', name: 'Firebolt (Imp)', crit: true }, { k: 'pet:lashOfPain', name: 'Lash of Pain (Succubus)', crit: true }, { k: 'pet:melee', name: 'Succubus melee', crit: true }]);
  }
  function cheatOf(c) { var x = (c.options && c.options.cheat) || {}; return { hit: Object.keys(x.hit || {}).filter(function (k) { return x.hit[k]; }), crit: Object.keys(x.crit || {}).filter(function (k) { return x.crit[k]; }) }; }
  function cheatText(c) { var x = cheatOf(c); return x.hit.length || x.crit.length ? 'CHEAT MODE (' + [x.hit.length ? x.hit.length + ' spell' + (x.hit.length === 1 ? '' : 's') + ' always hit' : '', x.crit.length ? x.crit.length + ' always crit' : ''].filter(Boolean).join(', ') + ' — not real numbers) · ' : ''; }
  function renderCheat() {
    var x = (cfg.options.cheat = cfg.options.cheat || { hit: {}, crit: {} });
    $('cheatList').innerHTML = '<span class="ch">Spell</span><span class="ch">100% hit</span><span class="ch">100% crit</span>' + cheatSpells().map(function (s) {
      return '<span>' + esc(s.name) + '</span><label><input type="checkbox" data-cheat="hit" data-ck="' + s.k + '"' + (x.hit[s.k] ? ' checked' : '') + ' aria-label="' + esc(s.name) + ' always hits"></label>' +
        (s.crit ? '<label><input type="checkbox" data-cheat="crit" data-ck="' + s.k + '"' + (x.crit[s.k] ? ' checked' : '') + ' aria-label="' + esc(s.name) + ' always crits"></label>' : '<span class="meta">–</span>');
    }).join('');
    var on = cheatOf(cfg); $('cheatOn').hidden = !(on.hit.length || on.crit.length);
  }
  function readSettings() {
    gbTakeTyped();                                        // gear builder on: a sheet value you changed = your addition
    numFields.forEach(function (f) { var v = parseFloat($(f[0]).value); if (isFinite(v)) cfg[f[1]][f[2]] = f[0] === 'duration' ? Math.min(3600, v) : v; });   // 3600: the limit of codes and links too (round 390)
    boxFields.forEach(function (f) { cfg[f[1]][f[2]] = $(f[0]).checked; });
    var chx = { hit: {}, crit: {} };                                      // cheat mode (round 166)
    Array.prototype.forEach.call(document.querySelectorAll('#cheatList input[data-cheat]'), function (i) { if (i.checked) chx[i.getAttribute('data-cheat')][i.getAttribute('data-ck')] = true; });
    cfg.options.cheat = chx; var con = cheatOf(cfg); $('cheatOn').hidden = !(con.hit.length || con.crit.length);
    Object.keys(cfg.buffs).forEach(function (k) {
      cfg.buffs[k].on = $('b_' + k).checked;
      var bn = $('bn_' + k); if (bn) { var v = Math.round(parseFloat(bn.value)); cfg.buffs[k].count = isFinite(v) && v > 0 ? Math.min(cfg.buffs[k].maxCount || 5, v) : 1; }   // round 157
    });
    Object.keys(cfg.debuffs).forEach(function (k) { cfg.debuffs[k].on = $('d_' + k).checked; });
    Object.keys(cfg.consumables).forEach(function (k) { cfg.consumables[k].on = $('c_' + k).checked; });
    var ba = parseFloat($('bossArmor').value); if (isFinite(ba)) cfg.combat.bossArmor = ba;
    ['Shadow', 'Fire'].forEach(function (s) { var v = parseFloat($('res' + s).value); if (isFinite(v)) cfg.combat.targetResist[s.toLowerCase()] = Math.max(0, v); });
    cfg.combat.levelResist.on = $('o_levelRes').checked;
    cfg.itemSummons = $('o_itemSummons').checked;   // round 342
    cfg.options.activesPolicy = $('o_actives').value;
    cfg.fight.precast = $('precast').value;
    cfg.fight.durationVarMode = $('durVarMode').value === 'sec' ? 'sec' : 'pct';   // round 315
    cfg.fight.bossType = $('bossType').value; cfg.fight.zone = $('zone').value; cfg.fight.timeOfDay = $('timeOfDay').value;   // round 209; time of day: round 377
    gbSync();
    armorNote(); renderTotals(); tabCounts(); renderCdTl();
    if (gb().on) renderGear();
    var num = function (id, fallback) { var v = parseFloat($(id).value); return isFinite(v) ? v : fallback; };
    cfg.petSpPct = num('p_spPct', cfg.petSpPct);
    cfg.pets.succubus.melee.apPerSp = num('p_succAp', cfg.pets.succubus.melee.apPerSp);
    cfg.pets.succubus.melee.baseDps = num('p_succBase', cfg.pets.succubus.melee.baseDps);
    cfg.fight.iterations = Math.max(1, Math.round(cfg.fight.iterations));
    cfg.fight.weightIterations = Math.max(1, Math.round(cfg.fight.weightIterations));
    cfg.options.weightStats = WL.WEIGHT_STATS.filter(function (k) { var x = $('ws_' + k); return k === 'sp' || (x && x.checked); });   // round 157
    cfg.options.weightPrecision = Math.max(0, num('weightPrecision', cfg.options.weightPrecision || 0));
    advNote();
  }

  // ---------- custom cooldown timeline (rounds 92–93, user; options.activesPolicy 'custom', A77) ----------
  // One lane per cooldown — the racial cooldown, Power Infusion and every consumable that is used in the fight — as long
  // as the longest possible fight. Every row is always shown (round 93); its checkbox is the same switch as the one in
  // the Buffs & debuffs / Consumables tab (both directions), and a switched-off row is greyed. A block = one use at that
  // time (cfg.options.activesTimeline[slot] = [seconds]); the red line after it is the cooldown, the dashed "auto" box
  // shows where it is automatic again (after its last placed use). The striped end = the fight may already be over
  // (± length variation). Click a lane to place, drag to move, click a block to edit its time or remove it.
  var cdSel = null, cdDrag = null;                        // selected block { k, t }; drag { k, idx }
  var CD_AUTO = { buff: 'Auto: at the first Bane of Doom explosion (earlier if waiting would cost a use), then whenever ready', eureka: 'Auto: before a filler cast once the DoTs are up, then whenever ready', mana: 'Auto: when that much mana is missing', cd: 'Auto: on cooldown',
    amp: 'Auto: with the next Bane of Agony (builds with the talent)', swap: 'Auto: at execute (builds with a pet-swap action)' };
  // A placed use is a second, or 'exec' / 'doom' (round 120): it then follows the execute phase / the first Bane of Doom
  // explosion in every fight instead of a fixed second. cdPos = where such a block sits on the page's timeline.
  function cdPos(x) { return typeof x === 'string' ? Math.round(WL.cdTime(x, cfg)) : x; }
  function cdSnapName(x) { return x === 'exec' ? 'the execute phase' : 'the first Bane of Doom explosion'; }
  function cdStore() {
    var tl = cfg.options.activesTimeline || (cfg.options.activesTimeline = {});
    if (tl.potion || tl.rune || tl.sapper || tl.explosive) tl = cfg.options.activesTimeline = WL.activesTimelineOf(cfg);   // round 92 slot names
    return tl;
  }
  // Racial row (round 95, user): the three cooldown racials have different timers, so the row shows one race at a time —
  // picked with the race buttons — with its real duration and cooldown. "=" (linked, default) = one list of times for all
  // three races; unlinked = each race has its own (cfg.options.activesRacialSplit).
  var CD_RACES = ['orc', 'troll', 'gnome'], cdRace = 'orc';
  function cdRacial(race) { return WL.RACES[race].racials.filter(function (x) { return x.effect === 'cooldown'; })[0]; }
  function cdRacialTip(race) {
    var x = cdRacial(race);
    return WL.RACES[race].name + ': ' + x.name + ' — ' + x.duration + ' s, ' + x.cd / 60 + ' min cooldown';
  }
  var CD_ORDER = ['majorSpellblasting', 'majorManaPotion', 'restoredManaPotion', 'demonicRune', 'goblinSapper', 'denseDynamite', 'thoriumGrenade', 'arcaniteDragonling'];
  function cdLen() { return cfg.fight.duration + WL.durVarSec(cfg.fight); }   // round 315: % or seconds
  function cdRows() {
    var act = WL.activeConsumables(cfg).map(function (c) { return c.key; }), pi = cfg.buffs.powerInfusion, prof = cfg.professions || {};
    var rc = cdRacial(cdRace), split = !!cfg.options.activesRacialSplit;
    var rows = [{ k: split ? 'racial_' + cdRace : 'racial', racial: true, name: rc.name, icon: 'race_' + cdRace, dur: rc.duration, cd: rc.cd, auto: rc.dmgPct ? 'eureka' : 'buff', on: true, box: null,
      tip: cdRacialTip(cdRace) + '. Humans and Undead have no racial cooldown. Always on' }];
    if (pi) rows.push({ k: 'pi', name: pi.name, icon: 'buff_powerInfusion', dur: pi.duration, cd: pi.cd, auto: 'buff', on: !!pi.on, ticked: !!pi.on, box: 'b_powerInfusion', tip: pi.desc });
    WL.equippedTrinkets(cfg).forEach(function (x) {                  // round 166: the gear builder's trinkets
      var u = x.fx.use; if (!u || (cfg.options.trinketUse || {})[x.slot] === 'never' || WL.itemSummonOff(cfg, u)) return;   // round 342: no row for a summon that is off
      rows.push({ k: x.slot, name: x.fx.name, icon: '', dur: u.duration || 0, cd: u.cd, auto: u.kind === 'mana' ? 'mana' : 'buff', on: true, box: null, tip: trkText(x.fx) + ' — worn in the gear builder' });
    });
    // Row order (round 94, user): Spellblasting, mana potions, rune, then the Engineering items; anything new goes last.
    var keys = Object.keys(cfg.consumables).filter(function (k) { var c = cfg.consumables[k]; return c.spPotion || c.manaRestore || c.explosive || c.guardian; });   // round 332: + the Arcanite Dragonling
    keys.sort(function (a, b) { var ia = CD_ORDER.indexOf(a), ib = CD_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    rows.push({ k: 'amplifyCurse', name: 'Amplify Curse', icon: 'talent_amplifyCurse', dur: 0, cd: 180, auto: 'amp', on: true, box: null,
      tip: 'Amplify Curse (talent): the next Bane of Agony deals more damage, 3 min cooldown. A placed time holds it back until then; it is then used with the next Bane of Agony. Only builds with the talent use this row' });
    rows.push({ k: 'petSwap', name: 'Pet swap', icon: 'talent_felDomination', dur: 0, cd: 300, auto: 'swap', on: true, box: null,
      tip: 'Mid-fight pet swap (builds with a pet-swap action in their priority): sacrifice the pet, Fel Domination, summon the other one — once per fight. A placed time replaces "at execute"' });
    keys.forEach(function (k) {
      var c = cfg.consumables[k];
      rows.push({ k: k, name: c.name, icon: 'consumable_' + k, dur: c.spPotion ? c.spPotion.duration : c.guardian ? c.guardian.duration : 0, cd: c.explosive ? c.explosive.cd : c.guardian ? c.guardian.cd : c.cd,
        auto: c.spPotion ? 'buff' : c.manaRestore ? 'mana' : 'cd', on: act.indexOf(k) >= 0, ticked: !!c.on, box: 'c_' + k, tip: c.desc,
        need: c.on && c.requires && !prof[c.requires] ? 'Needs Engineering (Stats panel)' : '' });
    });
    return rows;
  }
  function renderCdTl() {
    var on = $('o_actives').value === 'custom', box = $('cdTl');
    box.hidden = !on; $('cdClear').hidden = !on;
    if (!on) return;
    var foc = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : '';
    var D = cdLen(), F = cfg.fight, E0 = F.duration - WL.durVarSec(F), tl = cdStore(), rows = cdRows();
    var pct = function (t) { return (100 * t / D).toFixed(3) + '%'; };
    var marks = [];
    if (D > 62) marks.push({ t: 60, l: 'Doom explodes', side: 'l' });
    marks.push({ t: F.duration * (1 - F.executePct / 100), l: 'execute', side: 'r' });
    var back = (E0 < D - 1e-9 ? '<span class="cdend" style="left:' + pct(E0) + '"></span>' : '') +
      marks.map(function (m) { return '<span class="cdmark" style="left:' + pct(m.t) + '"></span>'; }).join('');
    if (cdSel && !rows.some(function (r) { return r.k === cdSel.k && (tl[r.k] || []).indexOf(cdSel.t) >= 0; })) cdSel = null;
    var h = '<div class="cdgrid">', selRow = null;
    rows.forEach(function (r) {
      var arr = (tl[r.k] || []).slice().sort(function (a, b) { return cdPos(a) - cdPos(b); }), off = r.on ? '' : ' off';
      if (r.racial) {
        var split = !!cfg.options.activesRacialSplit;
        h += '<div class="cdrow racial"><button type="button" id="cdLink" class="cdlink" aria-pressed="' + !split + '" title="' +
          (split ? 'Each race has its own times. Click to use the times shown here for all three races.' : 'Same times for all three races. Click to give each race its own times.') +
          '">' + (split ? '≠' : '=') + '</button><span class="cdraces">' + CD_RACES.map(function (rk) {
            var has = split && (tl['racial_' + rk] || []).length;
            return '<button type="button" id="cdRace_' + rk + '" class="cdrace' + (rk === cdRace ? ' on' : '') + (has ? ' has' : '') + '" data-cdrace="' + rk + '" aria-pressed="' + (rk === cdRace) + '" title="' +
              esc(cdRacialTip(rk) + (has ? ' — has placed uses' : '')) + '">' + icon('race_' + rk, WL.RACES[rk].name) + '</button>';
          }).join('') + '</span><button type="button" class="cdname" data-cdadd="' + r.k + '" title="' + esc(r.tip + ' — click to add a use at 0 s, or drag onto the lane.') + '"><span>' + esc(r.name) + '</span></button></div>';
      } else h += '<div class="cdrow' + off + '">' + (r.box
          ? '<input type="checkbox" id="cdOn_' + r.k + '" data-cdbox="' + r.box + '"' + (r.ticked ? ' checked' : '') + ' title="' + esc('Use ' + r.name + ' in the fight (the same switch as in the ' + (r.box.charAt(0) === 'b' ? 'Buffs & debuffs' : 'Consumables') + ' tab)') + '" aria-label="' + esc(r.name) + '">'
          : '<span class="cdnobox" aria-hidden="true"></span>') +
        '<button type="button" class="cdname" data-cdadd="' + r.k + '" title="' + esc(r.tip + ' — click to add a use at 0 s, or drag onto the lane.') + '">' +
        icon(r.icon, r.name) + '<span>' + esc(r.name) + '</span></button></div>';
      h += '<div class="cdlane' + off + (r.racial ? ' racial' : '') + '" data-cdk="' + r.k + '">' + back;
      if (!arr.length) h += '<span class="cdauto">' + (r.on ? CD_AUTO[r.auto] : r.need || 'Off') + '</span>';
      arr.forEach(function (raw, i) {
        var t = cdPos(raw), snap = typeof raw === 'string';
        var bad = i > 0 && t - cdPos(arr[i - 1]) < r.cd - 1e-9, ready = t + r.cd, sel = cdSel && cdSel.k === r.k && cdSel.t === raw;
        if (sel) selRow = r;
        h += '<span class="cdcool" style="left:' + pct(t) + ';width:' + pct(Math.min(r.cd, D - t)) + '"></span>';
        if (i === arr.length - 1 && ready < D - 1) h += '<span class="cdghost" style="left:' + pct(ready) + ';width:' + pct(D - ready) + '">auto</span>';
        h += '<span class="cdblk' + (bad ? ' bad' : '') + (sel ? ' sel' : '') + (snap ? ' snap' : '') + '" data-cdt="' + raw + '" style="left:' + pct(t) + ';width:' + pct(Math.max(r.dur, D * (snap ? 0.07 : 0.022))) + '" title="' +
          esc(r.name + (snap ? ' at ' + cdSnapName(raw) + ' — follows it in every fight (about ' + t + ' s here)' : ' at ' + t + ' s') + (r.on ? '' : ' — switched off: not used') + (bad ? ' — still on cooldown from the use before it (used as soon as it is ready)' : '')) + '">' +
          (snap ? (raw === 'exec' ? 'execute' : 'Doom') : r.dur ? t + ' s' : '') + '</span>';
      });
      h += '</div>';
    });
    var step = D <= 200 ? 30 : D <= 400 ? 60 : 120, ticks = '';
    for (var x = 0; x <= (E0 < D - 1e-9 ? E0 - step * 0.45 : D); x += step) ticks += '<b style="left:' + pct(x) + '">' + x + ' s</b>';
    h += '<span></span><div class="cdaxis">' + ticks + marks.map(function (m) { return '<i class="' + m.side + '" style="left:' + pct(m.t) + '">' + m.l + '</i>'; }).join('') +
      (E0 < D - 1e-9 ? '<i class="end">ends ' + fmt(E0) + '–' + fmt(D) + ' s</i>' : '') + '</div></div>';
    h += '<div class="cdfoot">' + (selRow
      ? '<span class="cdedit"><label for="cdSelT">' + esc(selRow.name) + ' at <input id="cdSelT" type="number" min="0" max="' + Math.floor(D) + '" step="1" value="' + cdPos(cdSel.t) + '"> s</label> ' +
        '<button type="button" class="resetbtn" data-cdsnap="exec" aria-pressed="' + (cdSel.t === 'exec') + '" title="Tie this use to the execute phase: it follows the moment the boss drops below ' + F.executePct + '% in every fight, whatever the fight length. Click again for a fixed second.">At execute</button>' +
        (D > 62 ? '<button type="button" class="resetbtn" data-cdsnap="doom" aria-pressed="' + (cdSel.t === 'doom') + '" title="Tie this use to the first Bane of Doom explosion: buffs are popped right before the cast it falls into. Builds that never cast Doom use it at once. Click again for a fixed second.">At the Doom explosion</button>' : '') +
        '<button type="button" id="cdSelRm" class="resetbtn">Remove</button></span>'
      : '<span>Click a lane to place a use · drag to move · click a block to edit or remove it</span>') +
      '<span class="cdkey"><span><u class="k1"></u>placed</span><span><u class="k2"></u>cooldown</span><span><u class="k3"></u>automatic again</span>' +
      (E0 < D - 1e-9 ? '<span><u class="k4"></u>fight may be over (' + WL.durVarText(F) + ')</span>' : '') + '</span></div>';
    box.innerHTML = h;
    if (foc && $(foc)) $(foc).focus();
  }
  function cdTimeAt(k, clientX) {
    var lane = document.querySelector('#cdTl .cdlane[data-cdk="' + k + '"]'); if (!lane) return 0;
    var r = lane.getBoundingClientRect(), D = cdLen();
    return Math.max(0, Math.min(Math.floor(D), Math.round(D * (clientX - r.left) / Math.max(1, r.width))));
  }
  function cdCommit() {                                   // sort, drop duplicates, refresh, mark the results stale
    var tl = cdStore();
    Object.keys(tl).forEach(function (k) {
      tl[k] = tl[k].filter(function (t, i, a) { return (t === 'exec' || t === 'doom' || isFinite(t)) && a.indexOf(t) === i; }).sort(function (a, b) { return cdPos(a) - cdPos(b); });
      if (!tl[k].length) delete tl[k];
    });
    renderCdTl(); markDirty();
  }
  $('cdTl').addEventListener('pointerdown', function (e) {
    if (e.button || e.target.closest('input, .cdrace, .cdlink, [data-cdsnap], #cdSelRm')) return;
    var blk = e.target.closest('.cdblk'), lane = e.target.closest('.cdlane'), nm = e.target.closest('.cdname'), tl = cdStore(), k, t;
    if (blk && lane) { k = lane.getAttribute('data-cdk'); t = blk.getAttribute('data-cdt'); if (t !== 'exec' && t !== 'doom') t = +t; }
    else if (lane) { k = lane.getAttribute('data-cdk'); t = cdTimeAt(k, e.clientX); (tl[k] = tl[k] || []).push(t); }
    else if (nm) { k = nm.getAttribute('data-cdadd'); t = 0; if ((tl[k] = tl[k] || []).indexOf(0) < 0) tl[k].push(0); }
    else return;
    cdSel = { k: k, t: t }; cdDrag = { k: k, idx: tl[k].indexOf(t), x0: e.clientX };
    e.preventDefault(); renderCdTl();
  });
  window.addEventListener('pointermove', function (e) {
    if (!cdDrag) return;
    var t = cdTimeAt(cdDrag.k, e.clientX), a = cdStore()[cdDrag.k];
    if (!a || a[cdDrag.idx] === t) return;
    if (typeof a[cdDrag.idx] === 'string' && Math.abs(e.clientX - cdDrag.x0) < 6) return;   // a click on a block tied to an event does not untie it; a real drag does (round 120)
    a[cdDrag.idx] = t; cdSel = { k: cdDrag.k, t: t }; renderCdTl();
  });
  window.addEventListener('pointerup', function () { if (!cdDrag) return; cdDrag = null; cdCommit(); });
  window.addEventListener('pointercancel', function () { if (!cdDrag) return; cdDrag = null; cdCommit(); });
  $('cdTl').addEventListener('click', function (e) {
    var rb = e.target.closest('.cdrace');
    if (rb) { cdRace = rb.getAttribute('data-cdrace'); cdSel = null; renderCdTl(); return; }       // show another race's racial
    if (e.target.closest('.cdlink')) {                                                              // one list for all races ↔ one per race
      var tl0 = cdStore(), wasSplit = !!cfg.options.activesRacialSplit;
      if (wasSplit) { tl0.racial = (tl0['racial_' + cdRace] || []).slice(); CD_RACES.forEach(function (rk) { delete tl0['racial_' + rk]; }); }
      else { CD_RACES.forEach(function (rk) { tl0['racial_' + rk] = (tl0.racial || []).slice(); }); delete tl0.racial; }
      cfg.options.activesRacialSplit = !wasSplit; cdSel = null; cdCommit(); return;
    }
    var sn = e.target.closest('[data-cdsnap]');                                                     // tie the selected use to an event, or back to its second (round 120)
    if (sn && cdSel) {
      var as = cdStore()[cdSel.k] || [], si = as.indexOf(cdSel.t), tok = sn.getAttribute('data-cdsnap');
      if (si < 0) return;
      var nv = cdSel.t === tok ? cdPos(tok) : tok;
      if (as.indexOf(nv) >= 0) as.splice(si, 1); else as[si] = nv;
      cdSel = { k: cdSel.k, t: nv }; cdCommit(); return;
    }
    if (!e.target.closest('#cdSelRm') || !cdSel) return;
    var a = cdStore()[cdSel.k] || [], i = a.indexOf(cdSel.t);
    if (i >= 0) a.splice(i, 1);
    cdSel = null; cdCommit();
  });
  // A row's checkbox is the switch of the Buffs & debuffs / Consumables tab: tick that one and let its own change
  // handling run (one per group, totals, tab counts, stale banner); the timeline is redrawn from there.
  $('cdTl').addEventListener('change', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-cdbox'); if (!id || !$(id)) return;
    e.stopPropagation();
    $(id).checked = e.target.checked;
    $(id).dispatchEvent(new Event('change', { bubbles: true }));
  });
  $('cdClear').addEventListener('click', function () { cfg.options.activesTimeline = {}; cdSel = null; cdCommit(); });
  function cdSetSelTime(v) {                              // the seconds box of the selected block
    if (!cdSel || !isFinite(v)) return;
    var a = cdStore()[cdSel.k] || [], i = a.indexOf(cdSel.t);
    if (i < 0) return;
    v = Math.max(0, Math.min(Math.floor(cdLen()), Math.round(v)));
    a[i] = v; cdSel = { k: cdSel.k, t: v };
    var tl = cdStore(); tl[cdSel.k] = a.filter(function (t, j, arr) { return arr.indexOf(t) === j; }).sort(function (x, y) { return cdPos(x) - cdPos(y); });
  }

  // ---------- stat bar ----------
  function chip(c, value, label) { return '<span class="chip" style="--c:var(' + c + ')"><b>' + value + '</b><span>' + label + '</span></span>'; }
  // Round 116 (user): only the four numbers people look for — spell power, hit, crit and the fight length of the run in the
  // table — and the Sim! button. The other twelve chips repeated the settings right below; "Add this run to compare" moved
  // into the batch-compare card ("Add this run").
  function renderStatbar() {
    var g = runCfg.gear, f = runCfg.fight;
    $('statbar').innerHTML =                                             // round 177: Sim! / Stop has its own place in the Sim bar
      (listMode(runCfg) ? chip('--c-sp', listName(runCfg.gearMode), 'gear, each build its own') :   // round 211: no one set of numbers (round 248: + Max Pre-BiS)
        chip('--c-sp', fmt(g.sp), 'spell power') + chip('--c-hit', fmt(g.hitPct, 1) + '%', 'hit') + chip('--c-crit', fmt(g.critPct, 1) + '%', 'crit')) +
      chip('--c-fight', f.duration + ' s' + (WL.durVarText(f) ? ' ' + WL.durVarText(f) : ''), (f.targets > 1 ? f.targets + ' targets · ' : '') + 'fight' + (WL.PRECAST_SPELLS.indexOf(f.precast) >= 0 ? ' · ' + esc(precastName(f.precast)) + ' precast' : '')) +
      '';
    $('addRunBtn').disabled = running || !results.length;
    renderSimStatus();
  }
  // ---------- the Sim bar (round 177, user: "have it at the top") ----------
  // While a run is on: a progress bar, how far, about how long, and the best DPS so far; else the last run's best build and
  // whether it is up to date. simProg = { label, done, total, t0, best } during a run.
  var simProg = null, stopCur = null;
  function renderSimStatus() {
    var box = $('simStatus'), btn = $('runBtn'); if (!box || !btn) return;
    btn.textContent = running ? 'Stop' : 'Sim!'; btn.classList.toggle('stop', running);
    btn.title = running ? 'Stop this run — the results stay as they were before it' : 'Simulate every build with these settings';
    if (running && simProg) {
      var P = simProg, f = P.total ? Math.min(1, P.done / P.total) : 0, el = (performance.now() - P.t0) / 1000, left = P.done >= Math.max(3, P.total / 10) && P.total > P.done ? el * (P.total - P.done) / P.done : 0;   // no guess from the first few
      box.innerHTML = '<span class="simprog" role="progressbar" aria-label="' + esc(P.label) + '" aria-valuemin="0" aria-valuemax="' + P.total + '" aria-valuenow="' + P.done + '"><i style="width:' + (100 * f).toFixed(1) + '%"></i></span>' +
        '<span>' + esc(P.label) + ' ' + P.done + ' / ' + P.total + (left > 0.5 ? ' · about ' + Math.ceil(left) + ' s left' : '') + '</span>' +
        (P.best ? '<span class="simbest"><b>' + fmt(P.best, 1) + '</b> DPS <span class="meta">best so far</span></span>' : '');
      return;
    }
    var top = results.length ? cmpBuilds()[0] : null;
    if (!top) { box.innerHTML = '<span class="meta">No results yet — press Sim!</span>'; return; }
    box.innerHTML = '<span class="simlast"><span class="meta">Last run</span> <b>' + fmt(top.dps, 1) + '</b> DPS <span class="meta">best: ' + esc(top.build.short) + ' (' + esc(WL.RACES[top.race].name) + ')</span></span>' +
      (dirty ? '<span class="simdot warn">● Settings changed — Sim! to update</span>' : '<span class="simdot ok">● Up to date</span>');
  }

  // ---------- run ----------
  // Round 55 (user): with the same settings as the last run, Sim! only simulates builds that have no results yet (added
  // or edited in the build editor) and slots them into the list; every other row keeps its numbers — they depend on the
  // settings, not on which other builds are on the sheet. Any change to stats, buffs / debuffs, consumables or fight /
  // pets (anything in the settings) reruns every build.
  // Compared as the settings snapshot (engine/settings-code.js: everything the user can change in the UI), not the raw
  // config: ticking a consumable and unticking it again leaves "on: false" where the default had no flag at all.
  // Round 66: the display cut-off (options.showWithinPct) only filters the table, so it does not make results stale.
  function snapNoCut(c) { var s = WL.settingsSnapshot(c); if (s.options) { s.options = Object.assign({}, s.options); delete s.options.showWithinPct; } return s; }
  function sameSettings() { return results.length > 0 && JSON.stringify(snapNoCut(cfg)) === JSON.stringify(snapNoCut(runCfg)); }
  function pendingBuilds() {         // builds on the sheet without results yet
    if (!results.length) return [];
    var have = {}; results.forEach(function (r) { have[r.build.key] = 1; });
    return WL.BUILDS.filter(function (b) { return !have[b.key]; });
  }
  function run() {
    readSettings();
    if (running) return;
    if (chartRunning) { $('runMeta').textContent = 'Another run is going (a chart or a gear check). Press Sim! again when that is done.'; return; }   // one job list at a time on the worker pool
    // Snapshot of the build list: builds added/removed in the editor during a run only count from the next run.
    var builds = WL.BUILDS.slice(), keep = sameSettings(), todo = keep ? pendingBuilds() : builds;
    var undo = { results: results.slice(), runCfg: runCfg, weights: weights, prevRun: prevRun }, phase = 'combos', hRun = null;   // round 177: Stop puts this back
    if (keep) {                                                          // drop rows / weights of removed builds
      var keys = builds.map(function (b) { return b.key; });
      results = results.filter(function (r) { return keys.indexOf(r.build.key) >= 0; });
      Object.keys(weights).forEach(function (k) { if (keys.indexOf(k) < 0) delete weights[k]; });
      // Round 375: weights of another race than the one they are measured on now ("Rank for", else the best race) are measured again
      bestRaceJobs(builds).forEach(function (x) { if (weights[x.b.key] && weights[x.b.key].race !== x.r) delete weights[x.b.key]; });
    } else {
      if (results.length) prevRun = runByRace();                         // round 110: for the rank arrows of the new run
      runCfg = JSON.parse(JSON.stringify(cfg)); weights = {};
    }
    // Round 76: the jobs run on a pool of Web Workers (app/sim-pool.js) — one per CPU core — or on the page when workers
    // are not available. Results come back without fight #1's log; WL.hydrateResult rebuilds it from its seed on demand.
    var combos = [];
    todo.forEach(function (b) { WL.SIM_RACE_KEYS.forEach(function (r) { combos.push({ kind: 'combo', b: b, build: b, race: r, cfg: runCfg }); }); });   // 5 races + "No race" baseline
    var nCombos = combos.length, out = keep ? results.slice() : [], base = out.length, done = 0, nWeights = 0, wDone = 0, t0 = performance.now();
    combos.forEach(function (j, k) { j.idx = base + k; });
    running = true; dirty = false;
    simProg = { label: keep ? 'New builds' : 'Builds', done: 0, total: nCombos, t0: performance.now(), best: 0 };
    showStale();
    $('quickMsg').textContent = '';                                     // its "press Sim!" is done
    renderStatbar();
    stopCur = function () {                                              // round 177: Stop
      if (hRun) hRun.stop(); stopCur = null; running = false; simProg = null;
      var missing = 0;
      if (phase === 'combos') { results = undo.results; runCfg = undo.runCfg; weights = undo.weights; prevRun = undo.prevRun; }
      else missing = bestRaceJobs(builds).filter(function (x) { return !weights[x.b.key]; }).length;
      dirty = !sameSettings();
      renderStatbar(); render(); showStale(); renderCompareOptions(); renderGear();
      $('runMeta').textContent = phase === 'combos' ? 'Stopped — the results below are those of the run before.'
        : 'Stopped during the stat weights — ' + missing + ' build' + (missing === 1 ? ' has' : 's have') + ' none yet; Sim! measures ' + (missing === 1 ? 'it' : 'them') + '.';
    };
    function progress() {
      if (simProg) { if (done < nCombos) simProg.done = done; else { if (simProg.label !== 'Stat weights') simProg = { label: 'Stat weights', done: 0, total: 0, t0: performance.now(), best: simProg.best }; simProg.done = wDone; simProg.total = nWeights; } renderSimStatus(); }
      $('runMeta').textContent = (done < nCombos ? 'Simulating ' + (keep ? 'new builds ' : 'builds ') + done + ' / ' + nCombos
        : 'Stat weights ' + wDone + ' / ' + nWeights) + '… (' + WL.SimPool.mode() + ')';
    }
    // Round 157: the chosen stats (wKeys), and with a precision target batches of new fights: batch 0 uses the run's seed,
    // batch i the seed + i × 7919; after each batch the builds whose weights are not yet ± the target (95%, in spell power)
    // run another one, at most 10. wAcc[build] collects the weights of every batch.
    var wAcc = {}, WMAX = 10;
    function weightJobs(batch, only) {                                   // shown builds without stat weights yet
      // Round 79: with as many fights per weight run as per combo, the unchanged "base" run is exactly the best-race row
      // (same build, race, settings and seeds), so its DPS is reused instead of simulated again (7 → 6 runs per build).
      var keys = wKeys(), list = [], reuse = !batch && runCfg.fight.weightIterations === runCfg.fight.iterations;
      var c = runCfg; if (batch) { c = JSON.parse(JSON.stringify(runCfg)); c.fight.seed = runCfg.fight.seed + batch * 7919; }
      bestRaceJobs(builds).filter(function (x) { return only ? only[x.b.key] : !weights[x.b.key]; }).forEach(function (x) {
        var ks = WL.weightKeysFor(keys, x.r);                             // round 374: Stamina always for Undead
        var acc = { race: x.r, base: reuse ? x.row.dps : null, by: {}, left: (reuse ? 0 : 1) + ks.length, cfg: c };
        (reuse ? [] : [null]).concat(ks).forEach(function (k) {
          list.push({ kind: 'weight', b: x.b, build: x.b, race: x.r, cfg: c, n: runCfg.fight.weightIterations, stat: k, acc: acc });
        });
      });
      return list;
    }
    function settle(key, race) {                                         // mean of the batches, and its ± (95%) per stat
      var L = wAcc[key], n = L.length, w = {}, err = {};
      Object.keys(L[0]).forEach(function (k) {
        var m = L.reduce(function (a, x) { return a + x[k]; }, 0) / n; w[k] = m;
        if (n > 1) { var v = L.reduce(function (a, x) { return a + (x[k] - m) * (x[k] - m); }, 0) / (n - 1); err[k] = 1.96 * Math.sqrt(v / n); }
      });
      return { race: race, w: w, err: n > 1 ? err : null, batches: n };
    }
    function precise(o) {                                                // every chosen weight (not spell power itself) within ± target SP
      var t = runCfg.options.weightPrecision || 0; if (!(t > 0)) return true;
      if (!o.err) return false;
      var sp = o.w.sp; if (!(sp > 1e-9)) return true;
      return Object.keys(o.err).every(function (k) { return k === 'sp' || o.err[k] / sp <= t; });
    }
    function finished() {
      running = false; dirty = !sameSettings(); simProg = null; stopCur = null;   // settings edited during the run → stale
      renderStatbar(); render(); showStale(); renderCompareOptions(); renderGear();   // renderGear: item values use the new stat weights (round 148)
      openShared();                                                      // a share link's build (round 140)
      var secs = ((performance.now() - t0) / 1000).toFixed(1), how = WL.SimPool.mode() === 'page' ? '' : ' on ' + WL.SimPool.mode();   // e.g. "on workers (7)"
      $('runMeta').textContent = cheatText(runCfg) + (!keep
        ? results.length + ' combos × ' + fmt(runCfg.fight.iterations) + ' fights + stat weights (' + fmt(runCfg.fight.weightIterations) +
          ' fights each) in ' + secs + ' s' + how + ' · seed ' + runCfg.fight.seed
        : !nCombos && !nWeights ? 'Nothing new to simulate: the settings are unchanged and every build has results · seed ' + runCfg.fight.seed
        : 'Added ' + todo.length + ' build' + (todo.length === 1 ? '' : 's') + ' (' + nCombos + ' combos × ' + fmt(runCfg.fight.iterations) +
          ' fights' + (nWeights ? ' + stat weights' : '') + ') in ' + secs + ' s' + how + '; the other builds keep their results (same settings) · seed ' + runCfg.fight.seed);
    }
    function runWeights(batch, only) {
      batch = batch || 0;
      var wj = weightJobs(batch, only); nWeights += wj.length; phase = 'weights'; progress();
      var pend = {};
      hRun = WL.SimPool.run(wj, function (j, res) {
        var a = j.acc; if (j.stat) a.by[j.stat] = res.dps; else a.base = res.dps;
        if (--a.left === 0) {
          var k = j.b.key; if (!batch) wAcc[k] = [];
          wAcc[k].push(WL.combineWeights(runCfg, a.base, a.by, j.b, a.race));
          var o = settle(k, a.race); weights[k] = o;
          if (batch + 1 < WMAX && !precise(o)) pend[k] = 1;
        }
        wDone++; progress();
      }, function () {
        if (Object.keys(pend).length) runWeights(batch + 1, pend); else finished();
      });
    }
    progress();
    hRun = WL.SimPool.run(combos, function (j, res) {
      out[j.idx] = WL.hydrateResult(res.r, j.b, runCfg); done++;
      if (j.race !== WL.BASELINE_RACE && simProg && res.r.dps > simProg.best) simProg.best = res.r.dps;   // the best so far, in the Sim bar
      progress();
    }, function () {
      results = out.slice();                                            // combos done → show table, then stat weights
      render(); runWeights();
    });
  }
  // Round 76 (performance): the default results shipped with the page (data/default-results.js, tools/gen-default-results.js).
  // Used on start-up only when the settings and the built-in builds are exactly the ones they were simulated with; the
  // numbers are those of a live run (same engine, same seeds). Your own builds are then simulated on top as usual.
  function useShipped() {
    var D = WL.DEFAULT_RESULTS; if (!D) return false;
    readSettings();
    var builtins = WL.BUILDS.filter(function (b) { return !b.custom; });
    if (JSON.stringify(snapNoCut(cfg)) !== D.settings || JSON.stringify(builtins) !== D.builds) return false;
    var rc = JSON.parse(JSON.stringify(cfg)), byKey = {}; builtins.forEach(function (b) { byKey[b.key] = b; });
    var list = D.results.map(function (r, i) { return WL.hydrateResult(JSON.parse(JSON.stringify(r)), byKey[D.keys[i]], rc); });
    // Self-check: fight #1 of every row re-simulated here must match the file exactly — else the engine changed since the
    // file was made, or this browser rounds differently → live run. Round 383: only the best row (its analytics open first)
    // before the page shows; the other rows in idle time after that (checkShipped).
    var top = list.reduce(function (m, r, i) { return r.dps > list[m].dps ? i : m; }, 0);
    if (!D.probe || list[top].firstFight.dps !== D.probe[top]) return false;
    runCfg = rc; results = list; checkShipped(list);
    weights = JSON.parse(JSON.stringify(D.weights));
    dirty = false; renderStatbar(); render(); showStale(); renderCompareOptions(); renderGear();
    $('runMeta').textContent = 'Default results: ' + results.length + ' combos × ' + fmt(runCfg.fight.iterations) + ' fights + stat weights, shipped with the page ' +
      '(identical to a live run with these settings) · seed ' + runCfg.fight.seed + '. Change a setting and press Sim! to rerun.';
    return true;
  }
  // Round 383: the rows useShipped has not checked, a few at a time while the page has nothing else to do. One that differs: the
  // shipped numbers go and everything is simulated live, as at start-up. Ends when another run has replaced these rows.
  function checkShipped(list) {
    var i = 0, rc = runCfg, D = WL.DEFAULT_RESULTS;
    var idle = function (f) { if (window.requestIdleCallback) window.requestIdleCallback(f, { timeout: 2000 }); else setTimeout(f, 50); };
    (function next() {
      idle(function (dl) {
        if (runCfg !== rc) { if (running) setTimeout(next, 500); return; }   // (Stop puts them back)
        var ok = true;
        do { if (i < list.length) { ok = list[i].firstFight.dps === D.probe[i]; i++; } } while (ok && i < list.length && dl && dl.timeRemaining() > 25);
        if (ok) { if (i < list.length) next(); return; }
        (function live() {                                               // your own builds may be on their way (or a chart): after that
          if (running || chartRunning || batchRunning || quickRunning) { setTimeout(live, 300); return; }
          if (runCfg !== rc) return;
          results = []; weights = {}; render(); renderCompareOptions(); renderGear(); run();
        })();
      });
    })();
  }
  function bestRaceJobs(builds) {   // stat weights only for builds that are shown (best race within the display cut-off)
    // Round 375 (Xn: "Follow Rank for"): with a "Rank for" race, the weights are measured on that race's row (an Undead player
    // gets Undead's weights, Stamina included); without one, on each build's best race as before.
    return builds.map(function (b) {
      var best = bestRow(b.key), mine = myRace ? raceRowOf(b.key, myRace) : null, row = mine || best;
      return best && withinCut(best) ? { kind: 'weights', b: b, r: row.race, row: row } : null;
    }).filter(Boolean);
  }
  function raceRowOf(key, race) { return results.filter(function (x) { return x.build.key === key && x.race === race && !isBase(x); })[0] || null; }
  // "No race" baseline rows (user, round 28, A62): one per build, never a build's best race, shown whenever the build is.
  function isBase(r) { return r.race === WL.BASELINE_RACE; }
  function bestRow(key) {           // a build's best row among the real races
    return results.filter(function (x) { return x.build.key === key && !isBase(x); }).sort(function (a, c) { return c.dps - a.dps; })[0];
  }
  function baseRow(key) { return results.filter(function (x) { return x.build.key === key && isBase(x); })[0]; }
  // "Rank for" (round 116, user): the race the list is ranked for. '' = each build's best race (the rule since round 44);
  // a race = every build is listed with that race's row, and "best", the cut-off, the tree tags and the rank
  // arrows are all taken among the rows of that race. Remembered per browser. Stat weights: of the build's best race, or since
  // round 375 of the "Rank for" race at the time of Sim! (their card names the race).
  var myRace = '';
  // Round 343 (Xn: "set the default to best race"): every visit starts on each build's best race; a "Rank for" pick (or a click on a
  // race heading) lasts for that visit only, and the one an older version remembered is dropped.
  try { localStorage.removeItem('wfs.myRace'); } catch (e) { /* page only */ }
  function mainRow(key) {            // the row a build is listed with
    if (myRace) { var r = results.filter(function (x) { return x.build.key === key && x.race === myRace; })[0]; if (r) return r; }
    return bestRow(key);
  }
  // Best build of each tree (at least minPoints in it) is always shown, however far behind it is, and tagged
  // (user: Affliction in round 28, Demonology and Destruction in round 29). [options.alwaysShowBestTrees]
  // Returns [{ tree, minPoints, key }] for the trees that have a qualifying build in this run (cached per results list).
  function treePoints(b, tree) { return Object.keys(b.talents).reduce(function (s, k) { return s + (WL.TALENT_BY_KEY[k].tree === tree ? b.talents[k] : 0); }, 0); }
  var anchorCache = { res: null, len: -1, val: [] };
  function anchors() {
    if (anchorCache.res === results && anchorCache.len === results.length && anchorCache.race === myRace) return anchorCache.val;
    var val = ((runCfg.options || {}).alwaysShowBestTrees || []).map(function (o) {
      var top = null;
      results.forEach(function (r) {
        if (isBase(r) || (myRace && r.race !== myRace) || treePoints(r.build, o.tree) < o.minPoints) return;
        if (!top || r.dps > top.dps) top = r;
      });
      return top ? { tree: o.tree, minPoints: o.minPoints, key: top.build.key } : null;
    }).filter(Boolean);
    anchorCache = { res: results, len: results.length, race: myRace, val: val };
    return val;
  }
  function isAnchor(b) { return anchors().some(function (a) { return a.key === b.key; }); }
  // Display cut-off (user, round 17): only rows within options.showWithinPct % of the best DPS are shown.
  // Every build is still simulated, so a build comes back as soon as the settings make it competitive.
  // Always shown: your builds, the best Affliction build (round 28). Baseline rows follow their build's best race row.
  function cutPct() { var p = (cfg.options || {}).showWithinPct; return p > 0 ? p : 0; }   // live (round 66): applies at once
  // Pins (round 66, user): the 📌 button on a row keeps that build shown whatever the cut-off; kept in this browser.
  var pins = {};
  // "Show all races" switch above the table (round 82, user: the race toggle was not seen as clickable). raceOpen[bk]
  // overrides it per build; flipping the switch clears the overrides. Remembered per browser.
  var allRaces = false;
  try { allRaces = localStorage.getItem('wfs.allRaces') === '1'; } catch (e) { allRaces = false; }
  function racesShown(bk) { return raceOpen[bk] != null ? raceOpen[bk] : allRaces; }
  try { (JSON.parse(localStorage.getItem('wfs.pins') || '[]') || []).forEach(function (k) { pins[k] = 1; }); } catch (e) { pins = {}; }
  function savePins() { try { localStorage.setItem('wfs.pins', JSON.stringify(Object.keys(pins))); } catch (e) { /* page only */ } }
  function withinCut(r) {
    var p = cutPct();
    if (r.build.custom || pins[r.build.key] || isAnchor(r.build)) return true;
    if (isBase(r)) { var br = mainRow(r.build.key); return !!br && withinCut(br); }
    return !p || r.dps >= best() * (1 - p / 100) - 1e-9;
  }
  function hiddenBuilds() {
    return buildKeys().map(mainRow).filter(Boolean).filter(function (r) { return !withinCut(r); }).sort(function (a, b) { return b.dps - a.dps; });
  }

  // ---------- helpers ----------
  function split(b) {
    var s = { affliction: 0, demonology: 0, destruction: 0 };
    Object.keys(b.talents).forEach(function (k) { s[WL.TALENT_BY_KEY[k].tree] += b.talents[k]; });
    return s.affliction + '/' + s.demonology + '/' + s.destruction;
  }
  // twoLines (results table, round 29 compaction): split + name on the first line, race + tags on a second, smaller line.
  function buildName(r, twoLines) {
    var tags = anchors().filter(function (a) { return a.key === r.build.key; }).map(function (a) {
      var tn = WL.TREES[a.tree].name;
      return '<span class="ctag t-' + a.tree + '" title="Best build with at least ' + a.minPoints + ' ' + esc(tn) + ' points: always shown, however far behind it is">best ' + esc(tn) + '</span>';
    }).join('') + (r.build.custom ? '<span class="ctag">yours</span>' : '');
    var race = esc(WL.RACES[r.race].name) + (isBase(r) ? ' — baseline' : '');
    if (twoLines) return '<span class="split">' + split(r.build) + '</span>' + esc(r.build.short) + '<span class="bsub">' + race + tags + '</span>';
    return '<span class="split">' + split(r.build) + '</span>' + esc(r.build.short) + tags + ' <span class="meta">(' + race + ')</span>';
  }
  // Round 316 (user: "include amplify curse in the rotation logs and rotation settings etc, i cant see it anywhere"): the talent is
  // used by the engine itself (off the global cooldown, right before a Bane of Agony; rounds 153 / 200 / 248) — a line for it.
  function ampLine(b, cls, suffix) {
    var tl = b.talents || {}, rot = b.rotation || [];
    if (!tl.amplifyCurse || !rot.some(function (a) { return a === 'bane' || a === 'baneOfAgony' || a === 'multiDot' || /^rule:/.test(a); })) return '';
    var tip = 'Amplify Curse (talent): the next Bane of Agony that lands deals 50% more on every tick. 3 min cooldown, off the global cooldown. A Bane that misses keeps it for the next one. Blood Fury and Power Infusion wait for the last ticks of that Bane.';
    return '<li' + (cls ? ' class="' + cls + '"' : '') + '>' + icon('talent_amplifyCurse', 'Amplify Curse', '', tip) + ' Amplify Curse right before Bane of Agony, whenever it is ready (3 min cooldown)' + (suffix || '') + '</li>';
  }
  // Round 317: " (Rank N)" for a log entry of a spell cast at a rank other than "Highest" (the build's own ranks).
  function rankText(e) { return e && e.rank != null ? ' (Rank ' + e.rank + ')' : ''; }
  // The "Spell ranks" list of build b (round 317, user: pick the rank of each spell the priority casts, and of the Shadow
  // Bolt cast under Shadow Trance): a dropdown per spell with more than one rank; "Highest" = the highest trainer rank (the
  // AQ20 book rank with that option on). attr = the select's data attribute (data-edrank in the editor, data-rankof="<key>"
  // on a build's details).
  function rankLabel(s, k) {
    var dmg = k === 'lifeTap' ? s.manaBase + ' + Spirit mana for ' + s.healthCost + ' + Spirit health'
      : s.base != null && s.tickBase != null ? (+s.base.toFixed(1)) + ' dmg + ' + (+s.tickBase.toFixed(1)) + ' per tick'
      : s.base != null ? (+s.base.toFixed(1)) + ' dmg' : s.tickBase != null ? (+s.tickBase.toFixed(1)) + ' dmg per tick' : '';
    var t = s.kind === 'channel' ? s.duration + ' s channel' : s.cast ? s.cast + ' s' : 'instant';
    return 'Rank ' + s.rank + ' — ' + [dmg, k === 'lifeTap' ? '' : s.cost + ' mana', t].filter(Boolean).join(', ') + (s.book ? ' (AQ20 book)' : '');
  }
  function ranksHtml(b, attr) {
    var list = WL.rankableSpells(b), R = b.ranks || {};
    if (!list.length) return '';
    return '<div class="kv rankkv">' + list.map(function (k) {
      var sk = k === 'nightfall' ? 'shadowBolt' : k, hi = WL.highestRank(sk, cfg), cur = R[k] != null && WL.rankEntry(sk, R[k]) ? R[k] : '';
      var name = k === 'nightfall' ? 'Nightfall (Shadow Trance) Shadow Bolt' : WL.SPELLS[k].name;
      var opts = '<option value=""' + (cur === '' ? ' selected' : '') + '>Highest (Rank ' + hi.rank + ')</option>' + WL.SPELL_RANKS[sk].map(function (r) {
        return '<option value="' + r.rank + '"' + (cur === r.rank ? ' selected' : '') + '>' + esc(rankLabel(WL.spellAtRank(sk, r), sk)) + '</option>';
      }).slice().reverse().join('');
      return '<span>' + icon(iconKeyOf(sk), name) + ' ' + esc(name) + '</span><span><select ' + attr + ' data-rk="' + k + '" aria-label="' + esc(name) + ' rank">' + opts + '</select></span>';
    }).join('') + '</div>';
  }
  // A rank picked on a build's details: the build (a copy of a built-in one) opens in the build editor with it, as Import APL does.
  // The ranks a saved build keeps: only those of spells its "Spell ranks" list shows (a spell it no longer casts goes back to Highest).
  function keptRanks(b) {
    var r = WL.cleanRanks(b.ranks); if (!r) return undefined;
    var list = WL.rankableSpells(b), o = {};
    Object.keys(r).forEach(function (k) { if (list.indexOf(k) >= 0) o[k] = r[k]; });
    return Object.keys(o).length ? o : undefined;
  }
  function rankFromResults(key, k, v) {
    var src = WL.BUILDS.filter(function (y) { return y.key === key; })[0]; if (!src) return;
    edStart(src); $('editor').open = true;
    edSetRank(k, v);
    var save = addTxt(ed.editing ? 1 : 0);
    edMsg((src.custom ? 'Editing "' + src.short + '"' : 'Loaded a copy of "' + src.short + '"') + ' with the new spell rank — press "' + save + '" to keep it.');
    if ($('editor').scrollIntoView) $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function edSetRank(k, v) {
    var n = parseInt(v, 10);
    ed.b.ranks = ed.b.ranks || {};
    if (n > 0) ed.b.ranks[k] = n; else delete ed.b.ranks[k];
    if (!Object.keys(ed.b.ranks).length) delete ed.b.ranks;
    renderEditor();
  }
  // Round 383: the name with " (Rank N)" when build b casts it at a rank other than "Highest" (Shadow Demo's Shadow Bolt filler).
  function rankedName(k, b) { var q = baseKey(k); return spellName(k) + (b && b.ranks && WL.SPELLS[q] ? WL.rankTag(WL.spellsFor(cfg, b)[q]) : ''); }
  function spellName(k) {
    if (WL.SPELLS[k]) return WL.SPELLS[k].name;
    if (k === 'pet:melee') return 'Pet melee';
    if (k === 'pet:lashOfPain') return 'Lash of Pain (Succubus)';
    if (k === 'pet:firebolt') return 'Firebolt (Imp)';
    if (k === 'pet:brand') return 'Demonic Brand (pet bonus)';
    if (k === 'pet:fireShield') return 'Fire Shield (Imp)';                                       // round 330 [A139]
    if (k === 'touchOfTheGrave') return 'Touch of the Grave';
    if (k === 'amplifyCurse') return 'Amplify Curse';                 // round 316
    if (k === 'soulHarvest') return 'Soul Harvest';                   // round 330: the buff of Soul Harvesting [A140]
    if (k === 'daze') return 'Daze (Aftermath)';                        // round 330 [A144]
    if (k === 'stun') return 'Stun (Pyroclasm)';
    if (k === 'heal') return 'Healing received';                                                  // log entries of the health model (round 119)
    if (k === 'health') return 'low health';
    if (k === 'demonicSacrifice') return 'Demonic Sacrifice';                                     // pet swap (round 35)
    if (k === 'felDomination') return 'Fel Domination';
    if (k.indexOf('summon:') === 0) return 'Summon ' + (PET_NAMES[k.slice(7)] || k.slice(7));
    if (k.indexOf('pet_') === 0) return (PET_NAMES[k.slice(4)] || k.slice(4)) + ' arrives';
    // Round 332 [A147]: the Arcanite Dragonling's rows — item:<key> (its melee) and item:<key>:<spell> (Flame Buffet, Flame Breath)
    var gk = /^item:(\w+):(\w+)$/.exec(k), gc = gk && WL.CONSUMABLES[gk[1]], gs = gc && gc.guardian && gc.guardian[gk[2]];
    if (gs) return gs.name + ' (' + gc.name + ')';
    if (k.indexOf('item:') === 0) { var c = WL.CONSUMABLES[k.slice(5)]; return c ? c.name + (c.guardian ? ' (melee)' : '') : k; }   // Engineering explosives
    if (k.indexOf('trinket:ench') === 0) { var ef = (WL.ENCHANT_FX || {})[k.slice(12)]; return ef ? ef.name + ' (enchant)' : k; }   // round 241: Dismantle's hits
    if (k.indexOf('trinket:set') === 0) { var sf = (WL.SET_FX || {})[k.slice(11)]; return sf ? sf.name + ' (set bonus)' : k; }   // round 210
    if (k.indexOf('trinket:') === 0) { var tf = (WL.TRINKET_FX || {})[k.slice(8)] || (WL.ITEM_FX || {})[k.slice(8)]; return tf ? tf.name : k; }   // round 235: other gear (Blade of Eternal Darkness)
    if (k === 'isb') return 'Improved Shadow Bolt';                                               // per-target ISB (round 39)
    var xt = /^x(\d):(\w+)$/.exec(k);                                                              // multi-DoT extra target
    if (xt) return spellName(xt[2]) + ' (target ' + xt[1] + ')';
    return k;
  }
  function baseKey(k) { var xt = /^x\d:(\w+)$/.exec(k); return xt ? xt[1] : k; }
  function colorOf(k) { k = baseKey(k); return COLORS[k] || (k.indexOf('item:') === 0 ? '#C9A227' : '#8A8F98'); }
  // Round 177 (user: damage bars coloured by school): Shadow purple, Fire red, the pet's melee grey, items gold. Demonic Brand
  // follows the pet (Imp: Fire, else Shadow), as in the engine.
  function schoolOf(k, b) {
    k = baseKey(k);
    if (k === 'pet:firebolt' || k === 'pet:fireShield') return 'fire'; if (k === 'pet:lashOfPain' || k === 'touchOfTheGrave') return 'shadow'; if (k === 'pet:melee') return 'phys';   // fireShield: round 330
    if (k === 'pet:brand') return b && b.pet === 'imp' ? 'fire' : 'shadow';
    if (k.indexOf('item:') === 0) return 'item';
    return (WL.SPELLS[k] && WL.SPELLS[k].school) || 'phys';
  }
  function schoolColor(k, b) { return 'var(--sch-' + schoolOf(k, b) + ')'; }
  function iconKeyOf(k) { k = baseKey(k);
    if (k === 'demonicSacrifice' || k === 'felDomination' || k === 'amplifyCurse') return 'talent_' + k;   // amplifyCurse: round 316
    if (k.indexOf('summon:') === 0) return 'pet_' + k.slice(7);
    if (k === 'pet:brand') return 'talent_demonicBrand';            // round 45: the brand bonus had no icon
    if (k === 'pet:fireShield') return 'pet_imp';                   // round 330: no Fire Shield icon embedded [A139]
    if (k === 'daze') return 'talent_aftermath'; if (k === 'stun') return 'talent_pyroclasm'; if (k === 'curseOfExhaustion') return 'talent_curseOfExhaustion';   // round 330
    return k === 'pet:lashOfPain' ? 'lashOfPain' : k === 'pet:firebolt' ? 'firebolt' : k === 'pet:melee' ? 'pet_succubus' : k.indexOf('item:') === 0 ? 'consumable_' + k.slice(5).split(':')[0] : k; }   // round 332: the dragonling's spells take its icon
  // Tracked auras (engine keys) → label, icon, group. Buffs on you vs effects on the boss. (W4, W5)
  var AURAS = {
    coe: ['Curse of the Elements', 'curseOfElements', 'boss'], coex: ['Curse of Exhaustion (slow)', 'talent_curseOfExhaustion', 'boss'],   // coex, daze, stun: round 330 [A144]
    daze: ['Dazed (Aftermath)', 'talent_aftermath', 'boss'], stun: ['Stunned (Pyroclasm)', 'talent_pyroclasm', 'boss'], isb: ['Improved Shadow Bolt', 'talent_improvedShadowBolt', 'boss'],
    brand: ['Demonic Brand (charges left)', 'talent_demonicBrand', 'boss'],
    'dot:corruption': ['Corruption', 'corruption', 'boss'], 'dot:immolate': ['Immolate (DoT)', 'immolate', 'boss'],
    'dot:baneOfAgony': ['Bane of Agony', 'baneOfAgony', 'boss'], 'dot:baneOfDoom': ['Bane of Doom', 'baneOfDoom', 'boss'],
    'dot:siphonLife': ['Siphon Life', 'siphonLife', 'boss'],
    amp: ['Amplified Bane of Agony (Amplify Curse)', 'talent_amplifyCurse', 'boss'],   // round 316
    shadowTrance: ['Shadow Trance (Nightfall)', 'shadowTrance', 'you'], decimation: ['Decimation', 'talent_decimation', 'you'],
    snfShadow: ['Shadow and Flame: more Shadow damage', 'talent_shadowAndFlame', 'you'], snfFire: ['Shadow and Flame: more Fire damage', 'talent_shadowAndFlame', 'you'],
    eureka: ['Eureka!', 'racial_eureka', 'you'], bloodFury: ['Blood Fury', 'racial_bloodFury', 'you'], berserking: ['Berserking', 'racial_berserking', 'you'],
    spPotion: ['Spellblasting Potion', 'consumable_majorSpellblasting', 'you'], powerInfusion: ['Power Infusion', 'buff_powerInfusion', 'you'],
    soulHarvest: ['Soul Harvest (Soul Harvesting)', 'talent_soulHarvesting', 'you'],   // round 330 [A140]
    flameBuffet: ['Flame Buffet (Arcanite Dragonling)', 'consumable_arcaniteDragonling', 'boss'], dragonling: ['Arcanite Dragonling (fighting)', 'consumable_arcaniteDragonling', 'you'],   // round 332 [A147]
  };
  // [label, icon, group] for an aura key; 'dot2:corruption' = a DoT on extra target 2 (multi-DoT, group 'extra').
  // Round 219: an on-use trinket's effect ('tr:trinket1' / 'tr:trinket2'), named after the trinket of the results shown.
  var TR_NAMES = {};
  function auraInfo(k) {
    if (AURAS[k]) return AURAS[k];
    var tr = /^tr:(trinket\d|offHand|mainHand|chest|back|head)$/.exec(k); if (tr) return [(TR_NAMES[tr[1]] || 'Trinket') + (/^trinket/.test(tr[1]) ? ' (on-use trinket)' : ' (on-use ' + WL.gearSlot(tr[1]).name.toLowerCase() + ')'), '', 'you'];   // round 265: Book of the Dead
    var xt = /^dot(\d):(\w+)$/.exec(k);
    if (xt) { var base = AURAS['dot:' + xt[2]]; return [(base ? base[0] : spellName(xt[2])) + ' (target ' + xt[1] + ')', base ? base[1] : xt[2], 'extra']; }
    var xd = /^deb(\d):(\w+)$/.exec(k);                              // CoE / ISB on an extra target (round 39)
    if (xd) { var bd = AURAS[xd[2]]; return [(bd ? bd[0] : xd[2]) + ' (target ' + xd[1] + ')', bd ? bd[1] : '', 'extra']; }
    return null;
  }
  function auraName(k) { var a = auraInfo(k); return a ? a[0] : k; }
  function auraKeys(obj) {   // boss effects, extra targets, then your buffs, each in AURAS order; unknown keys last
    var order = Object.keys(AURAS);
    var ord = function (k) {
      var xt = /^dot(\d):(\w+)$/.exec(k); if (xt) return xt[1] * 100 + order.indexOf('dot:' + xt[2]);
      var xd = /^deb(\d):(\w+)$/.exec(k); if (xd) return xd[1] * 100 - 10 + order.indexOf(xd[2]);   // debuffs before that target's DoTs
      return order.indexOf(k);
    };
    return Object.keys(obj).sort(function (a, b) {
      var ia = auraInfo(a), ib = auraInfo(b), ga = ia ? ia[2] : 'z', gb = ib ? ib[2] : 'z';
      return ga !== gb ? (ga < gb ? -1 : 1) : ord(a) - ord(b);
    });
  }
  // Best DPS of the list: over every real race, or over the rows of your race if you picked one (round 116).
  function best() { return results.reduce(function (m, r) { return !isBase(r) && (!myRace || r.race === myRace) && r.dps > m ? r.dps : m; }, 0); }
  // One row per build = its best race (round 44, user; replaces the "Best race / All races" switch). The other races and
  // the "No race" baseline open underneath with the race toggle.
  function buildKeys() { var seen = {}; results.forEach(function (r) { seen[r.build.key] = 1; }); return Object.keys(seen); }
  function rowsForView() {
    return buildKeys().map(mainRow).filter(Boolean).filter(withinCut).sort(function (a, b) { return b.dps - a.dps; });
  }
  function otherRaces(r) {           // the build's other real races (best first), then its baseline
    var rest = results.filter(function (x) { return x.build.key === r.build.key && x !== r && !isBase(x); }).sort(function (a, c) { return c.dps - a.dps; });
    var b0 = baseRow(r.build.key);
    return b0 ? rest.concat([b0]) : rest;
  }
  function id(r) { return r.build.key + '|' + r.race; }
  function dmgKeys(r) {
    return Object.keys(r.bySpell).filter(function (k) { return r.bySpell[k].dmg > 0; }).sort(function (a, c) { return r.bySpell[c].dmg - r.bySpell[a].dmg; });
  }

  // ---------- table ----------
  function ncols() { return 14; }   // round 211: + Spell Pierce weight
  // "Spells & damage" (round 45, user — replaces the separate priority strip and damage split bar; renamed in round 46):
  // the damaging spells in priority order (left = checked first), each once at its first place (Shadow Trance + the
  // Shadow Bolt filler = one Shadow Bolt; damage on extra targets counts toward the spell), with a bar in the spell's
  // colour (length = its share relative to the row's biggest source) and the % below. Non-damaging actions (curses,
  // Life Tap, pet swaps, racial cooldowns) are left out — the full priority is in the details. Pet, Demonic Brand, Touch of
  // the Grave and explosives come after a divider.
  // Round 46 (user): the Warlock part has a fixed width of 8 slots, so the pet part lines up in every row; Bane of Doom
  // and Bane of Agony (mutually exclusive: one Bane per target) share ONE slot with a diagonally split icon (Doom top
  // left, Agony bottom right), their damage added together; the bar shows both parts in their own colours.
  var ACTION_DMG = { havocAuto: ['baneOfHavoc'], harvestAuto: ['drainSoul'], precastAuto: [] };   // the precast takes no slot of its own: its spell keeps its place in the priority
  var OWN_SLOTS = 8;
  var PRIO_MIN_PCT = 1;                                    // round 186: smallest share (%) of the damage shown in "Spells & damage"
  function prioDamage(r, dur) {
    var b = r.build, byBase = {}, total = 0;
    Object.keys(r.bySpell).forEach(function (k) {
      var d = r.bySpell[k].dmg; if (!(d > 0)) return;
      var bk = baseKey(k); byBase[bk] = (byBase[bk] || 0) + d; total += d;
    });
    if (!total) return '';
    var BANES = ['baneOfDoom', 'baneOfAgony'], hasBane = BANES.filter(function (k) { return byBase[k]; });
    var slotOf = function (k) { return hasBane.length > 1 && BANES.indexOf(k) >= 0 ? 'bane' : k; };   // both banes → one slot
    var amount = function (s) { return s === 'bane' ? hasBane.reduce(function (a, k) { return a + byBase[k]; }, 0) : byBase[s]; };
    var shown = {}, own = [], rules = {};
    shownRotation(b, runCfg).forEach(function (a) {
      (ACTION_DMG[a] || ACTION_SPELLS[a] || ownSpells(a, b) || [a]).forEach(function (k) {
        if (!byBase[k]) return;
        var s = slotOf(k);
        (rules[s] = rules[s] || []).indexOf(actLabel(a, b)) < 0 && rules[s].push(actLabel(a, b));
        if (!shown[s]) { shown[s] = 1; own.push(s); }
      });
    });
    var rest = [];
    Object.keys(byBase).forEach(function (k) { var s = slotOf(k); if (!shown[s] && rest.indexOf(s) < 0) rest.push(s); });
    rest.sort(function (x, y) { return amount(y) - amount(x); });
    var mine = rest.filter(function (k) { return k.indexOf('pet:') !== 0 && k !== 'touchOfTheGrave' && k.indexOf('item:') !== 0; });
    var other = rest.filter(function (k) { return mine.indexOf(k) < 0; });
    var prioNo = {}; own.forEach(function (s, i) { prioNo[s] = i + 1; });
    // Round 73 (user): Death Coil is shown last among your own spells (it only finishes the fight), keeping its priority number.
    var mineAll = own.filter(function (s) { return s !== 'deathCoil'; }).concat(mine, own.indexOf('deathCoil') >= 0 ? ['deathCoil'] : []);
    var slots = own.concat(mine, other), max = Math.max.apply(null, slots.map(amount));
    // Round 186 (user): spells (yours or the pet's) under PRIO_MIN_PCT of the damage are left out of this preview; the
    // details' tables still list every spell. Priority numbers stay those of the full list.
    var big = function (s) { return 100 * amount(s) / total >= PRIO_MIN_PCT; };
    mineAll = mineAll.filter(big); other = other.filter(big);
    // Round 190 (user): ordered by their share of the damage (largest first), not by the priority; the tooltip keeps the priority #.
    var byAmt = function (x, y) { return amount(y) - amount(x); }; mineAll.sort(byAmt); other.sort(byAmt);
    var extra = function (k) {                        // damage on the extra targets, for the tooltip
      var xs = Object.keys(r.bySpell).filter(function (x) { return x !== k && baseKey(x) === k && r.bySpell[x].dmg > 0; });
      return xs.length ? ' (incl. ' + xs.map(function (x) { return spellName(x).replace(/^.*\(/, '').replace(')', '') + ' ' + fmt(r.bySpell[x].dmg / dur, 1); }).join(', ') + ')' : '';
    };
    var cell = function (s, i) {
      var amt = amount(s), pct = 100 * amt / total, rule = rules[s] ? '<br>Priority #' + prioNo[s] + ': ' + esc(rules[s].join(' · ')) : '';
      var ico, bar;
      if (s === 'bane') {
        var parts = hasBane.map(function (k) { return { k: k, amt: byBase[k] }; });
        var tip = spellTipByKey('baneOfDoom', r.build) + '<hr>' + spellTipByKey('baneOfAgony', r.build) + '<div class="tt-rule">Together ' + fmt(pct, 1) + '% of the damage · ' + fmt(amt / dur, 1) + ' DPS: ' +
          parts.map(function (p) { return spellName(p.k) + ' ' + fmt(100 * p.amt / total, 1) + '% (' + fmt(p.amt / dur, 1) + ' DPS' + extra(p.k) + ')'; }).join(' · ') +
          '<br>One Bane per target: Doom while it will explode in time, Agony otherwise — so they share one slot.' + rule + '</div>';
        ico = '<span class="ico ico2" role="img" aria-label="Bane of Doom / Bane of Agony" data-tip="' + esc(tip) + '">' +
          '<img src="' + (WL.ICONS.baneOfDoom || '') + '" alt=""><img class="cut" src="' + (WL.ICONS.baneOfAgony || '') + '" alt=""></span>';
        bar = '<i class="pbar"><span class="pbarin" style="width:' + (100 * amt / max).toFixed(1) + '%">' + parts.map(function (p) {
          return '<b style="width:' + (100 * p.amt / amt).toFixed(1) + '%;background:' + schoolColor(p.k, r.build) + (p.k === 'baneOfAgony' ? ';opacity:.6' : '') + '"></b>'; }).join('') + '</span></i>';   // round 177: by school
      } else {
        var tip1 = spellTipByKey(s, r.build) + '<div class="tt-rule">' + fmt(pct, 1) + '% of the damage · ' + fmt(amt / dur, 1) + ' DPS' + extra(s) + rule + '</div>';
        ico = icon(iconKeyOf(s), spellName(s), '', tip1);
        bar = '<i class="pbar"><b style="width:' + (100 * amt / max).toFixed(1) + '%;background:' + schoolColor(s, r.build) + '"></b></i>';
      }
      return '<span class="pd">' + ico + bar + '<span class="pct">' + (pct < 0.95 ? '<1' : Math.round(pct)) + '%</span></span>';
    };
    return '<span class="pdown">' + mineAll.map(cell).join('') + '</span>' +
      (other.length ? '<span class="pdsep" aria-hidden="true"></span>' + other.map(function (k) { return cell(k, -1); }).join('') : '');
  }
  // Stat weight cells (round 44): SP = DPS per 1 SP; the others as spell-power equivalents (weight ÷ SP weight).
  function weightCells(b) {
    var w = weights[b.key];
    if (!w) return STATS.map(function () { return '<td class="wt"><span class="meta">…</span></td>'; }).join('');
    var sp = w.w.sp, wbest = null;
    ['hitPct', 'critPct', 'hastePct'].forEach(function (k) { if (!wbest || w.w[k] > w.w[wbest]) wbest = k; });   // same unit (per 1%) only
    return STATS.map(function (s) {
      var v = w.w[s.k]; if (v == null) return '<td class="wt"><span class="meta" title="Not chosen in Fight &amp; pets → Advanced → Stat weights for">–</span></td>';   // round 157
      var eq = s.k !== 'sp' && sp > 1e-9 ? v / sp : null;
      var shown = s.k === 'sp' ? v.toFixed(2) : eq != null ? eq.toFixed(s.k === 'int' || s.k === 'pierce' ? 2 : 1) : v.toFixed(2);
      return '<td class="wt' + (s.k === wbest ? ' top' : '') + '" style="--c:var(' + s.c + ')" title="' +
        esc(s.unit + ' = ' + v.toFixed(3) + ' DPS' + (eq != null ? ' = ' + eq.toFixed(2) + ' spell power' : '') + ' · computed on ' + WL.RACES[w.race].name) + '">' + shown + '</td>';
    }).join('');
  }
  // Round 194 (user: "all the numbers are so close that the bars dont show a meaningful difference"): no DPS bar under the
  // DPS numbers any more (rounds 45–193: a bar against the best build); the "vs best" column carries the difference.
  var PIN_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M10.5 1.5l4 4-2 1-2.5 2.5.5 3-1.5 1.5-3-3-3.5 3.5-.9-.9L5.1 9.6l-3-3L3.6 5.1l3 .5L9.1 3.1z" fill="currentColor"/></svg>';
  // Rank arrows (round 110, user): after a rerun with other settings, every build shows how many places it gained (▲) or
  // lost (▼) against the run before — the listed race then vs now (best race, or your race), counted among the builds that
  // are in both runs, so adding or removing a build moves nobody. prevRun = that earlier run's DPS per build and race.
  var prevRun = null;
  // Round 157 (idea 8): a reference run. "Set as reference" keeps this run's DPS per build and race; every row then shows its
  // change against the same build and race in it, until cleared. Kept in this browser.
  var refRun = null;
  try { refRun = JSON.parse(localStorage.getItem('wfs.refRun') || 'null'); } catch (e) { refRun = null; }
  function saveRef() { try { if (refRun) localStorage.setItem('wfs.refRun', JSON.stringify(refRun)); else localStorage.removeItem('wfs.refRun'); } catch (e) { /* page only */ } }
  function refTag(r) {
    if (!refRun || !refRun.by || isBase(r)) return '';
    var was = (refRun.by[r.build.key] || {})[r.race]; if (!(was > 0)) return '';
    var d = (r.dps / was - 1) * 100;
    return '<span class="refd" title="' + esc('Reference run: ' + fmt(was, 1) + ' DPS for this build and race') + '" style="color:var(' + (Math.abs(d) < 0.005 ? '--muted' : d > 0 ? '--good' : '--bad') + ')">' +
      (d > 0 ? '+' : '') + d.toFixed(2) + '% vs ref</span>';
  }
  function renderRefBar() {
    var el = $('refBar'); if (!el) return;
    if (refRun) el.innerHTML = '<span class="meta" title="' + esc(refRun.label || '') + '">Reference: ' + esc(new Date(refRun.at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })) + '</span>' +
      '<button type="button" class="resetbtn" id="refClear" title="Stop comparing with the reference run">Clear</button>';
    else el.innerHTML = '<button type="button" class="resetbtn" id="refSet" title="Keep this run as the reference: every row then shows how much it gains or loses against it, for the same build and race"' + (results.length && !running ? '' : ' disabled') + '>Set as reference</button>';
  }
  function runByRace() {              // { buildKey: { race: dps } } of the real races
    var o = {}; results.forEach(function (r) { if (!isBase(r)) (o[r.build.key] = o[r.build.key] || {})[r.race] = r.dps; }); return o;
  }
  function listedDps(by) {            // the DPS a build is listed with: your race's, else its best race's
    if (!by) return null;
    if (myRace) return by[myRace] != null ? by[myRace] : null;
    var m = null; Object.keys(by).forEach(function (k) { if (m == null || by[k] > m) m = by[k]; }); return m;
  }
  function rankMoves() {
    if (!prevRun) return {};
    var now = runByRace(), keys = Object.keys(now).filter(function (k) { return listedDps(prevRun[k]) != null && listedDps(now[k]) != null; }), out = {};
    var order = function (src) { return keys.slice().sort(function (a, b) { return listedDps(src[b]) - listedDps(src[a]); }); };
    var was = order(prevRun), is = order(now);
    keys.forEach(function (k) { out[k] = { by: was.indexOf(k) - is.indexOf(k), was: was.indexOf(k) + 1, prev: listedDps(prevRun[k]), now: listedDps(now[k]) }; });
    return out;
  }
  function moveTag(m) {
    if (!m) return '';
    var d = (m.now / m.prev - 1) * 100, n = Math.abs(m.by);
    var tip = (m.by ? (m.by > 0 ? 'Up ' : 'Down ') + n + (n === 1 ? ' place' : ' places') : 'Same place') + ' since the previous run (was #' + m.was + '). DPS ' +
      fmt(m.prev, 1) + ' → ' + fmt(m.now, 1) + ' (' + (d >= 0 ? '+' : '') + d.toFixed(2) + '%)';
    return '<span class="mv ' + (m.by > 0 ? 'up' : m.by < 0 ? 'down' : 'same') + '" title="' + esc(tip) + '">' + (m.by > 0 ? '▲' + n : m.by < 0 ? '▼' + n : '–') + '</span>';
  }
  function render() {
    var tb = document.querySelector('#results tbody'), top = best(), rows = rowsForView(), moves = rankMoves();
    $('moveNote').hidden = !Object.keys(moves).length;
    renderRefBar();                                                       // round 157
    if (ed.b && !quickRunning) renderQuickOut();                          // the quick-sim panel can show a sheet build's results
    if (!rows.length) { tb.innerHTML = '<tr><td colspan="' + ncols() + '" class="meta">Simulating…</td></tr>'; return; }
    var rank = 0;
    tb.innerHTML = rows.map(function (r) {
      var d = (r.dps / top - 1) * 100, key = id(r), isOpen = !!open[key], b = r.build, bk = b.key;
      rank++;
      var pets = (b.sacrifice ? '<span class="sac" title="Sacrificed: ' + esc(b.sacrifice) + '">' + icon('pet_' + b.sacrifice, 'Sacrificed ' + b.sacrifice) + '</span>' : '') +
                 (b.pet ? icon('pet_' + b.pet, 'Active: ' + b.pet) : '');
      var others = otherRaces(r), rOpen = racesShown(bk), nReal = others.filter(function (x) { return !isBase(x); }).length;
      var raceTd = '<td><div class="racecell">' + icon('race_' + r.race, WL.RACES[r.race].name + (myRace ? ' (the race you rank for)' : ' (best race for this build)'), 'lg') +
        (others.length ? '<button type="button" class="rtog" data-races="' + esc(bk) + '" aria-expanded="' + rOpen + '" title="' + (rOpen ? 'Hide' : 'Show') +
          ' the other races and the no-race baseline">' + (rOpen ? 'Hide' : '+' + nReal + ' races') + '<span class="chev" aria-hidden="true"></span></button>' : '') + '</div></td>';
      var h = '<tr class="row' + (isOpen ? ' open' : '') + '" tabindex="0" data-id="' + esc(key) + '" aria-expanded="' + isOpen + '">' +
        '<td class="n meta rankcell"><button type="button" class="pinbtn" data-pin="' + esc(bk) + '" aria-pressed="' + !!pins[bk] + '" title="' +
          (pins[bk] ? 'Pinned: always shown, whatever the cut-off. Click to unpin.' : 'Pin: keep this build shown when a cut-off hides builds behind the best') +
          '" aria-label="' + (pins[bk] ? 'Unpin ' : 'Pin ') + esc(b.short) + '">' + PIN_SVG + '</button>' + rank + moveTag(moves[bk]) + '</td>' +
        '<td class="bname">' + buildName(r, true) + '</td>' + raceTd +
        '<td><div class="pets">' + (pets || '<span class="none">–</span>') + '</div></td>' +
        '<td><div class="pdrow">' + prioDamage(r, r.avgDuration || r.firstFight.duration) + '</div></td>' +
        '<td class="n dps" title="Mean of ' + fmt(r.iterations) + ' fights; ± = 95% confidence of the mean"><b>' + fmt(r.dps, 1) + '</b><span class="err">±' + fmt(r.dpsErr, 1) + '</span>' + refTag(r) + '</td>' +
        '<td class="n delta ' + (Math.abs(d) < 1e-9 ? 'best' : 'neg') + '">' + (Math.abs(d) < 1e-9 ? 'best' : d.toFixed(2) + '%') + '</td>' +
        raceCell(r) + weightCells(b) + '</tr>';
      if (isOpen) h += '<tr class="detail"><td colspan="' + ncols() + '"><div class="dwrap">' + detail(r) + '</div></td></tr>';
      if (rOpen) others.forEach(function (x) { h += raceRow(x, r, top); });
      return h;
    }).join('') + hiddenNote();
  }
  // A race sub-row under its build (round 44): race, DPS, vs the build's best race, vs best overall, vs no race.
  function raceRow(x, bestOfBuild, top) {
    var key = id(x), isOpen = !!open[key], base = isBase(x), dB = (x.dps / bestOfBuild.dps - 1) * 100, d = (x.dps / top - 1) * 100;
    var h = '<tr class="row racerow' + (base ? ' baserow' : '') + (isOpen ? ' open' : '') + '" tabindex="0" data-id="' + esc(key) + '" aria-expanded="' + isOpen + '">' +
      '<td></td><td class="rname">' + esc(WL.RACES[x.race].name) + (base ? ' <span class="meta">— baseline: Human base stats, no racials</span>' :
        ' <span class="meta">' + WL.RACES[x.race].racials.map(function (y) { return esc(y.name); }).join(', ') + '</span>') + '</td>' +
      '<td>' + (base ? '<span class="norace" title="No race: Human base stats, no racials (baseline)">–</span>' : icon('race_' + x.race, WL.RACES[x.race].name)) + '</td>' +
      '<td></td><td class="meta rvs">' + (dB > 0 ? '+' : '') + dB.toFixed(2) + '% vs ' + esc(WL.RACES[bestOfBuild.race].name) + '</td>' +
      '<td class="n dps"><b>' + fmt(x.dps, 1) + '</b><span class="err">±' + fmt(x.dpsErr, 1) + '</span>' + refTag(x) + '</td>' +
      '<td class="n delta ' + (d > 0 ? 'best' : 'neg') + '">' + (d > 0 ? '+' : '') + d.toFixed(2) + '%</td>' + raceCell(x) + '<td colspan="' + STATS.length + '"></td></tr>';
    if (isOpen) h += '<tr class="detail"><td colspan="' + ncols() + '"><div class="dwrap">' + detail(x) + '</div></td></tr>';
    return h;
  }
  // What the race adds (racials + stat offsets): this row vs the same build's "No race" baseline row (round 28).
  function racePct(r) { var b0 = baseRow(r.build.key); return b0 && !isBase(r) ? (r.dps / b0.dps - 1) * 100 : null; }
  function raceCell(r) {
    if (isBase(r)) return '<td class="n meta basecell" title="This row is the baseline: Human base stats, no racials">baseline</td>';
    var d = racePct(r);
    if (d == null) return '<td class="n meta">–</td>';
    return '<td class="n" title="' + esc(WL.RACES[r.race].name) + ' vs no race (' + fmt(baseRow(r.build.key).dps, 1) + ' DPS): racials + stat offsets" style="color:var(' +
      (Math.abs(d) < 0.005 ? '--muted' : d > 0 ? '--good' : '--bad') + ')">' + (d > 0 ? '+' : '') + d.toFixed(2) + '%</td>';
  }
  function hiddenNote() {
    var hid = hiddenBuilds(), top = best();
    if (!hid.length) return '';
    return '<tr class="hidnote"><td colspan="' + ncols() + '" class="meta">' + hid.length + ' more build' + (hid.length > 1 ? 's are' : ' is') + ' simulated but hidden (more than ' +
      cutPct() + '% behind the best): ' + hid.map(function (r) { return split(r.build) + ' ' + esc(r.build.short) + ' ' + fmt(r.dps, 1) + ' (' + ((r.dps / top - 1) * 100).toFixed(1) + '%)'; }).join(' · ') +
      '. Change the cut-off in Fight &amp; pets → Advanced (0 = show all), or show a build again by pinning it (📌) while the cut-off is 0.</td></tr>';
  }

  // ---------- detail ----------
  // Details of one row (round 45 layout, user): actions → three cards (summary · stat weights · races) → the fight
  // pictures (DoT chart, timeline) → stats table with every source inline → spells → talents → smaller cards (priority,
  // vs the others, mana, distribution, uptime) → how the build was found (folded) → event log.
  // Round 271 (user: "can you separate spellstone and firestonne so i can freely choose?"): the stone the build fought with —
  // its own (auto), or the one chosen in Consumables for every build (engine/stats.js WL.stoneKey), naming the build's own then.
  function stoneText(b) {
    var k = WL.stoneKey(b, runCfg), own = WL.OILS[b.oil] ? b.oil : 'none';
    return WL.OILS[k].name + (k !== own ? ' (chosen in Consumables; the build lists ' + WL.OILS[own].name + ')' : '');
  }
  // Round 327 (user: "i dont know if it recognizes my hit and crit talents correctly"): the build's crit talents as rows of
  // "Stats used in the fight" — Shadow spells with Malevolence, Searing Pain with Agonizing Flames, Conflagrate with Fire
  // and Brimstone (the last two only when the build casts them) — each row's sources: the crit of every spell + the talent.
  // Suppression's hit is in the Hit row already (engine/stats.js breakdown). The row's 6th item: its own source list.
  function critTalentRows(r, st) {
    var tc = WL.talentHitCrit(r.build, runCfg), base = ['Crit % (every spell)', st.critPct], rows = [];
    var lab = function (t) { return t.name + ' ' + t.pts + '/' + t.ranks; };
    if (tc.shadowCrit) rows.push(['Crit % of Shadow spells', st.critPct + tc.shadowCrit, 'shadowCritPct', 2, false, [base, [lab(tc.malevolence), tc.shadowCrit]]]);
    tc.spells.forEach(function (t) {
      if (r.bySpell[t.spell]) rows.push(['Crit % of ' + spellName(t.spell), st.critPct + t.value, t.spell + 'CritPct', 2, false, [base, [lab(t), t.value]]]);
    });
    return rows;
  }
  function detail(r) {
    var b = r.build, st = r.stats, top = best(), dur = (r.avgDuration || r.firstFight.duration);
    var total = Object.keys(r.bySpell).reduce(function (a, k) { return a + r.bySpell[k].dmg; }, 0);
    // Round 177 (user): headline numbers on top, the rest in tabs (dTab = the open one, kept while the page is open).
    var h = '', T = { overview: '', gear: '', damage: '', fight: '', mana: '', stats: '', build: '', log: '' };
    T.gear = gearTabHtml(r);                                  // round 221
    // edit a copy of this build / compare it with another one (round 44)
    h += '<div class="dactions">' +
      '<button type="button" data-editcopy="' + esc(b.key) + '">' + (b.custom ? 'Edit this build' : 'Edit a copy in the build editor') + '</button>' +
      '<button type="button" data-cmp="' + esc(id(r)) + '">Compare with another build</button>' +
      '<button type="button" data-share="' + esc(id(r)) + '" title="Copies a link that opens the sim with the settings of this run and this build opened">Share this build</button></div>';

    // ---- row 1: summary · stat weights · races ----
    var exP = r.execPct != null ? r.execPct : 35, exGain = r.dpsPre ? (r.dpsExec / r.dpsPre - 1) * 100 : null;
    T.overview += '<div class="dcard"><h2>Summary</h2><div class="kv">' +
      kv('Mean DPS (' + fmt(r.iterations) + ' fights)', '<b>' + fmt(r.dps, 1) + '</b> ± ' + fmt(r.dpsErr, 1)) +
      (r.dpsPre != null ? kv('Above ' + exP + '% boss health', fmt(r.dpsPre, 1)) +
        kv('Execute (below ' + exP + '%)', fmt(r.dpsExec, 1) + ' <span style="color:var(' + (exGain >= 0 ? '--good' : '--bad') + ')">(' + (exGain >= 0 ? '+' : '') + exGain.toFixed(1) + '%)</span>') : '') +
      kv('Median · worst – best fight', fmt(r.dpsMedian, 1) + ' · ' + fmt(r.dpsMin, 0) + ' – ' + fmt(r.dpsMax, 0)) +
      kv('vs best overall', ((r.dps / top - 1) * 100).toFixed(2) + '%') + kv('Life Taps per fight', fmt(r.lifeTaps, 1)) +
      (r.tps != null ? '<span title="Threat you generate per second: your damage (Searing Pain counts double, less with Demonic Brand), reduced by Suppression. Your pet\'s damage is the pet\'s threat.">Threat per second</span><span class="n">' +
        fmt(r.tps, 1) + ' <span class="meta">' + fmt(100 * r.tps / r.dps, 0) + '% of the DPS</span></span>' : '') +
      (r.clipped > 0.05 ? kv('Channels clipped per fight', fmt(r.clipped, 1)) : '') +
      (r.pushback && (r.pushback.n > 0.05 || r.pushback.resisted > 0.05) ? kv('Pushbacks per fight', fmt(r.pushback.n, 1) + ' · ' + fmt(r.pushback.time, 1) + ' s lost' + (r.pushback.resisted > 0.05 ? ' · ' + fmt(r.pushback.resisted, 1) + ' resisted' : '')) : '') +   // round 78
      (b.pet ? kv('Pet out of mana (fight #1)', fmt(r.firstFight.petOomTime, 0) + ' s') : '') +
      (r.firstFight.swapAt != null ? kv('Pet swap (fight #1)', clock(r.firstFight.swapAt) + ' → ' + (PET_NAMES[(b.rotation.indexOf('swapToImp') >= 0 ? 'imp' : 'succubus')])) : '') +
      kv('Weapon stone', esc(stoneText(b))) + '</div></div>';
    T.overview += weightsBlock(r);
    var same = results.filter(function (x) { return x.build.key === b.key; }).sort(function (a, c) { return c.dps - a.dps; });
    var sameTop = same.filter(function (x) { return !isBase(x); })[0];
    T.overview += '<div class="dcard"><h2>Races for this build</h2><div class="kv">' + same.map(function (x) {
      var rp = racePct(x), me = x.race === r.race;
      return '<span>' + (isBase(x) ? '<span class="norace">–</span>' : icon('race_' + x.race, WL.RACES[x.race].name)) + ' ' + (me ? '<b>' : '') + esc(WL.RACES[x.race].name) + (me ? '</b>' : '') +
        (isBase(x) ? ' <span class="meta">baseline</span>' : '') + '</span><span class="n">' + fmt(x.dps, 1) + ' <span class="meta">' + (x === sameTop ? 'best' : ((x.dps / sameTop.dps - 1) * 100).toFixed(2) + '%') + '</span>' +
        (rp != null ? ' <span style="color:var(' + (rp >= 0 ? '--good' : '--bad') + ')" title="What the race adds vs no race">' + (rp >= 0 ? '+' : '') + rp.toFixed(2) + '%</span>' : '') + '</span>';
    }).join('') + '</div><p class="meta">DPS · vs this build\'s best race · <span style="color:var(--good)">what the race adds</span> vs the no-race baseline.</p></div>';

    // ---- the fight: DoT chart, timeline ----
    T.fight += dotChartBlock(r);
    T.fight += dotEndBlock(r);
    T.fight += timelineBlock(r);

    // ---- stats table: value + every source inline (round 45) ----
    var pctOf = function (m) { return (m - 1) * 100; };
    var statRows = [['Intellect', st.int, 'int', 1], ['Spirit', st.spi, 'spi', 1], ['Maximum mana', st.maxMana, 'maxMana', 0], ['Stamina', st.sta, 'sta', 1], ['Maximum health', st.maxHealth, 'maxHealth', 0],
      ['Spell power', st.sp, 'sp', 0], ['Shadow spell power', st.sp + st.schoolSp.shadow, 'shadowSp', 0], ['Fire spell power', st.sp + st.schoolSp.fire, 'fireSp', 0],   // round 279: totals (were '+ Shadow / + Fire' extras)
      ['Hit chance %', st.hitPct, 'hitPct', 1], ['Crit % (every spell)', st.critPct, 'critPct', 2]].concat(critTalentRows(r, st), [['Haste %', st.hastePct, 'hastePct', 1],
      ['Spell Pierce', st.pierce, 'pierce', 0], ['Spell Penetration', st.spellPen, 'spellPen', 0],
      ['Shadow damage (auras)', pctOf(st.mult.shadow), 'shadowDmgPct', 1, true], ['Fire damage (auras)', pctOf(st.mult.fire), 'fireDmgPct', 1, true], ['All damage (auras)', pctOf(st.mult.all), 'allDmgPct', 1, true]]);
    T.stats += '<div class="wide"><h2>Stats used in the fight</h2><div class="scroll"><table class="stattab"><thead><tr><th>Stat</th><th class="n">Value</th><th>Where it comes from</th></tr></thead><tbody>' +
      statRows.filter(function (s) { return !(s[4] || /Sp$|pierce|spellPen|haste/.test(s[2])) || Math.abs(s[1]) > 1e-9; }).map(function (s) {
        var src = s[5] ? s[5].map(function (x, i) { return '<span class="src">' + esc(x[0]) + ' <b>' + (i && x[1] > 0 ? '+' : '') + fmt(x[1], x[1] % 1 ? 2 : 0) + '</b></span>'; }).join('') :   // round 327: the talent crit rows
          st.breakdown.filter(function (x) { return x.stat === s[2]; }).map(function (x) {
          return '<span class="src">' + esc(x.source.replace(/ \[A\d+\]/g, '')) + ' <b>' + (x.value > 0 ? '+' : '') + fmt(x.value, Math.abs(x.value) < 10 && x.value % 1 ? 1 : 0) + (s[4] ? '%' : '') + '</b></span>';
        }).join('');
        var val = s[4] ? (s[1] > 0 ? '+' : '') + fmt(s[1], 1) + '%' : fmt(s[1], s[3]);
        return '<tr><td>' + esc(s[0]) + '</td><td class="n"><b>' + val + '</b></td><td class="srcs">' + (src || '<span class="meta">–</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="meta">Talent damage modifiers (Shadow Mastery, Improved Corruption, …) are not in these rows: they add up per spell.</p></div>';

    // ---- spells ----
    var keys = Object.keys(r.bySpell).sort(function (a, c) { return r.bySpell[c].dmg - r.bySpell[a].dmg; });
    var topDmg = keys.length ? r.bySpell[keys[0]].dmg : 0;             // round 177: the bars' full length
    T.damage += '<div class="wide"><h2>Spells (average per fight) <span class="meta" style="text-transform:none;letter-spacing:0;font-weight:400">— click a spell to see how its damage is calculated</span></h2><div class="scroll"><table><thead><tr>' +
      '<th>Spell</th><th title="Share of the damage; the bar is as long as the share, against the biggest source, coloured by school (Shadow purple, Fire red)">Damage done</th><th class="n">DPS</th><th class="n" title="Threat per second from this source. Pet damage is the pet\'s threat, not yours.">Threat/s</th>' +
      '<th class="n" title="Damage per execute time: damage ÷ seconds spent casting it (cast time, channel time, or the GCD for instants). DoTs count all their ticks.">DPET</th>' +
      '<th class="n">Casts</th><th class="n">Hits</th><th class="n">Ticks</th>' +
      '<th class="n">Crit %</th><th class="n">Miss %</th><th class="n" title="Average damage of one hit or tick, crits included (round 157)">Avg hit</th><th class="n">Dmg / cast</th><th class="n">Busy s</th></tr></thead><tbody>' +
      keys.map(function (k) {
        var x = r.bySpell[k], att = x.landed + x.misses, crits = x.crits + x.tickCrits, ev = x.hits + x.ticks;
        var mk = id(r) + '|' + k, mx = WL.explainSpell(r.build, r.race, runCfg, k, r.stats, r.table), mOpen = mx && !!mathOpen[mk];   // show the maths (round 138)
        return '<tr' + (mx ? ' class="mrow' + (mOpen ? ' open' : '') + '" data-math="' + esc(mk) + '" tabindex="0" aria-expanded="' + mOpen + '" title="' + (mOpen ? 'Hide' : 'Show') + ' how this is calculated"' : '') +
          '><td><span class="sw" style="background:' + colorOf(k) + '"></span>' + icon(iconKeyOf(k), spellName(k), '', spellTipByKey(k, r.build)) + ' ' + esc(rankedName(k, r.build)) + (mx ? '<span class="mchev" aria-hidden="true"></span>' : '') + '</td>' +
          '<td class="dmgcell">' + (total && x.dmg > 0 ? '<span class="dmgbar"><i style="width:' + (100 * x.dmg / topDmg).toFixed(1) + '%;background:' + schoolColor(k, b) + '"></i></span><span class="n">' + fmt(100 * x.dmg / total, 1) + '%</span>' : '<span class="meta">–</span>') + '</td><td class="n">' + fmt(x.dmg / dur, 1) + '</td><td class="n">' + (x.threat ? fmt(x.threat / dur, 1) : '–') + '</td>' +
          '<td class="n">' + (x.castTime > 1e-9 && x.dmg ? fmt(x.dmg / x.castTime, 0) : '–') + '</td>' +
          '<td class="n">' + (x.casts ? fmt(x.casts, 1) : '–') + '</td><td class="n">' + (x.hits ? fmt(x.hits, 1) : '–') + '</td>' +
          '<td class="n">' + (x.ticks ? fmt(x.ticks, 1) : '–') + '</td><td class="n">' + (ev ? fmt(100 * crits / ev, 1) : '–') + '</td>' +
          '<td class="n">' + (att ? fmt(100 * x.misses / att, 1) : '–') + '</td><td class="n">' + (ev && x.dmg ? fmt(x.dmg / ev, 0) : '–') + '</td><td class="n">' + (x.casts && x.dmg ? fmt(x.dmg / x.casts, 0) : '–') + '</td>' +
          '<td class="n">' + (x.castTime ? fmt(x.castTime, 1) : '–') + '</td></tr>' +
          (mOpen ? '<tr class="mathrow"><td colspan="13">' + mathHtml(r, mx) + '</td></tr>' : '');
      }).join('') + '</tbody></table></div></div>';

    // ---- talents ----
    // Talent trees laid out like the in-game calculator (7 rows × 4 columns); untaken talents are greyed out.
    T.build += '<div class="wide"><h2>Talents · ' + split(b) + '</h2>' + treesHtml(b) + '</div>';

    // ---- smaller cards ----
    var rcd = WL.RACES[r.race].racials.filter(function (x) { return x.effect === 'cooldown'; })[0];
    var rotShown = shownRotation(b, runCfg), preAct = rotShown[0] === 'precastAuto' ? rotShown.shift() : null;
    var preSet = runCfg.fight.precast && WL.PRECAST_SPELLS.indexOf(runCfg.fight.precast) >= 0 ? runCfg.fight.precast : null;
    T.build += '<div class="dcard"><h2>Rotation priority</h2><ol class="prio">' +
      (preAct ? '<li>' + icon(actIcon(preAct, b), actLabel(preAct, b), '', actionTip(preAct, b)) + ' ' + esc(actLabel(preAct, b)) + ' <span class="meta">(set by Precast in Fight &amp; pets)</span></li>' : '') +
      (rcd ? '<li>' + icon(RACIAL_ICON[rcd.name], rcd.name, '', racialTip(rcd)) + ' ' + esc(rcd.name) + ': ' + esc(racialRule(rcd).replace(/^Used /, '')) + '</li>' : '') +
      ampLine(b, '') +   // round 316
      rotShown.map(function (a) {
      return '<li>' + icon(actIcon(a, b), actLabel(a, b), '', actionTip(a, b)) + ' ' + payLabel(esc(actLabel(a, b)), r, b) +
        (a === 'curseOfElements' && b.rotation[0] === 'curseOfElements' ? ' <span class="meta">(needs to be first because other casters need it immediately)</span>' :   // round 316 (user)
         a === 'havocAuto' ? ' <span class="meta">(added by Targets ≥ 2)</span>' :
         a === 'harvestAuto' ? ' <span class="meta">(added by Add dies under Drain Soul every (s))</span>' :   // round 330
         b.rotation.indexOf(a) < 0 ? ' <span class="meta">(added by the Multi-DoT option)</span>' : '') + '</li>';
    }).join('') + '<li>' + icon('lifeTap', 'Life Tap', '', spellTipByKey('lifeTap')) + ' Life Tap whenever mana is below the next spell\'s cost</li></ol>' +
      // round 278 (user): this rotation as APL text for another Forever sim, or an APL text into a copy of this build
      '<div class="btnrow"><button type="button" class="resetbtn" data-aplout="' + esc(b.key) + '" title="This rotation, as simulated, as APL text for another Forever sim (or as JSON)">Export APL</button>' +
      '<button type="button" class="resetbtn" data-aplin="' + esc(b.key) + '" title="Paste another Forever sim\'s APL text (or JSON): opens ' + (b.custom ? 'this build' : 'a copy of this build') + ' in the build editor with that rotation">Import APL</button></div>' +
      '<p class="meta aplhelp">APL: the rotation text another Forever sim uses — paste the export into that sim\'s rotation import, or paste its export here. Cooldowns, racials and potions are settings here, not rotation lines.</p>' +
      (preSet && !preAct ? '<p class="meta"><b>No precast:</b> this build cannot precast ' + esc(precastName(preSet)) + ' (it does not have the spell, or its talents make it an instant), so it starts the fight as usual.</p>' : '') +
      '<p class="meta">Racial cooldowns, the Spellblasting potion and Power Infusion are first popped ' + activesWhen() + ', then whenever ready' + (/^(pull|execute)$/.test((runCfg.options || {}).activesPolicy) ? '' : ' (Eureka!: right before a filler cast)') + '; channels are clipped when a higher-priority action is ready.' +
      (WL.activeConsumables(runCfg).some(function (c) { return c.manaRestore || c.spPotion; }) ? ' Mana potions / runes are used when at least their amount of mana is missing.' : '') + '</p>' +
      (b.timeline && b.timeline.length ? '<p class="meta"><b>Fight timeline:</b> ' + b.timeline.length + ' spells at fixed times (' +
        Math.min.apply(null, b.timeline.map(function (e) { return e.t; })).toFixed(1) + '–' + Math.max.apply(null, b.timeline.map(function (e) { return e.t; })).toFixed(1) +
        ' s), cast before the priority and marked "timeline" in the log; the priority fills the gaps and takes over after it.</p>' : '') + '</div>';
    var rkh = ranksHtml(b, 'data-rankof="' + esc(b.key) + '"');          // round 317: spell ranks
    if (rkh) T.build += '<div class="dcard"><h2>Spell ranks</h2>' + rkh + '<p class="meta">The rank each spell is cast at. Highest = the highest rank from the trainer' +
      (cfg.options && cfg.options.bookRanks ? ' (here the AQ20 book rank: Fight &amp; pets → Options)' : '') + '. Picking another one opens ' + (b.custom ? 'this build' : 'a copy of this build') + ' in the build editor with it.</p></div>';
    var others = {};
    results.forEach(function (x) { if (x.build.key !== b.key && !isBase(x) && (!others[x.build.key] || x.dps > others[x.build.key].dps)) others[x.build.key] = x; });
    T.overview += '<div class="dcard"><h2>This build vs the others</h2><div class="kv">' + Object.keys(others).map(function (k) { return others[k]; })
      .sort(function (a, c) { return c.dps - a.dps; }).map(function (x) {
        var d = (r.dps / x.dps - 1) * 100;
        return '<span>' + buildName(x) + '</span><span class="n" style="color:var(' + (d >= 0 ? '--good' : '--bad') + ')">' + (d >= 0 ? '+' : '') + d.toFixed(2) + '%</span>';
      }).join('') + '</div></div>';
    T.mana += manaBlock(r); T.overview += histBlock(r); T.fight += uptimeBlock(r);

    // ---- about the build (folded): a plain description, no research history (round 112, user) ----
    if (b.notes) T.build += '<div class="wide"><details class="bd"><summary>About this build</summary><p class="meta notes">' + esc(b.notes) + '</p></details></div>';

    var mode = logMode[id(r)] || 'casts';
    var ev = r.log.filter(function (e) { return mode === 'all' || e.type === 'cast' || (e.type === 'buff' && e.spell === 'amplifyCurse') || e.type === 'racial' || e.type === 'consumable' || e.type === 'clip' || e.type === 'recast' || e.type === 'miss' || e.type === 'skip' || e.type === 'pushback' || e.type === 'pushResist'; });
    T.log += '<div class="wide"><h2>Rotation log · fight #1 (' + ev.length + ' events)</h2>' +
      '<div class="seg" role="group" aria-label="Log detail" style="margin-bottom:8px">' +
      '<button type="button" data-log="casts" data-id="' + esc(id(r)) + '" aria-pressed="' + (mode === 'casts') + '">Casts only</button>' +
      '<button type="button" data-log="all" data-id="' + esc(id(r)) + '" aria-pressed="' + (mode === 'all') + '">Every event</button></div>' +
      '<div class="log"><table><thead><tr><th class="n">Time</th><th>Event</th><th>Spell</th><th class="n">Damage</th><th class="n">Mana</th><th>Note</th></tr></thead><tbody>' +
      ev.map(function (e) {
        var cls = e.type === 'cast' ? 'cast' : (e.type === 'tick' || e.type === 'apply' || e.type === 'debuff' || e.type === 'pet') ? 'minor' : '';
        var note = [];
        if (e.precast != null) note.push('precast: its ' + e.precast.toFixed(2) + ' s cast ended as the fight started');
        else if (e.castTime != null) note.push(e.castTime ? e.castTime.toFixed(2) + ' s cast' : 'instant');
        if (e.timeline) note.push('timeline'); if (e.trance) note.push('Shadow Trance'); if (e.moving) note.push('while moving'); if (e.eureka) note.push('Eureka!');
        if (e.n) note.push('tick ' + e.n + (e.of ? '/' + e.of : '') + (e.part != null ? ' (part ' + e.part + ')' : '')); if (e.gain) note.push('+' + e.gain + ' mana');
        if (e.for) note.push('for ' + spellName(e.for));
        if (e.type === 'buff' && e.spell === 'amplifyCurse') note.push('talent, off the global cooldown: the next Bane of Agony that lands deals × ' + (1 + (WL.talentValue ? WL.talentValue(b, 'amplifyCurse', 'boaPct') : 50) / 100).toFixed(1) + ' on every tick; 3 min cooldown');   // round 316
        if (e.amp) note.push(e.type === 'apply' ? 'amplified (Amplify Curse): every tick × ' + e.amp : 'Amplify Curse: × ' + e.amp);   // round 316
        if (e.rev) note.push('Revelation: +100% crit');                     // round 243 (the user's Revelation rules)
        if (e.harvest) note.push('on a dying add: it dies as the global cooldown ends (Soul Harvesting)');   // round 330 [A140]
        if (e.type === 'buff' && e.spell === 'soulHarvest') note.push('10 s: Spirit regeneration also while casting, and higher (Soul Harvesting)');
        if (e.type === 'recast') note.push('cast again: its ' + e.left + ' s left go on in the new one'); if (e.carry) note.push('+' + e.carry + ' s from the one before');
        if (e.delay) note.push('cast +' + e.delay.toFixed(2) + ' s'); if (e.cut) note.push('channel −' + e.cut.toFixed(2) + ' s'); if (e.type === 'pushResist') note.push('no pushback (' + e.pct + '% chance)');   // round 78
        if (e.type === 'remove') note.push('replaced: one curse of yours per target');   // round 330 [A144]
        if (e.type === 'immune') note.push('the boss is immune to stuns');
        if (e.slow) note.push(e.slow + '% slower' + (e.ampSlow ? ' (Amplify Curse)' : ''));
        if (e.resisted) note.push('fully resisted (binary spell: the boss has resistance left)');   // round 239 [A128]
        if (e.glance) note.push('glancing blow'); if (e.dodge) note.push('dodged');                  // round 332: the dragonling's swings [A147]
        if (e.fbStacks) note.push('Flame Buffet ×' + e.fbStacks + ' on the boss: +80 × its coefficient a stack');
        if (e.type === 'debuff' && e.stacks) note.push('Flame Buffet: ' + e.stacks + ' stack' + (e.stacks > 1 ? 's' : '') + ' for 45 s — every Fire hit and tick on the boss +80 × its coefficient a stack');
        if (e.type === 'skip' && e.timeline) note.push('skipped on your fight timeline: ' + (e.health ? 'not enough health before the next entry was due' : e.range ? 'the boss was out of range' : 'it could not be cast'));   // round 383
        else if (e.type === 'skip') note.push('not recast: ' + e.left + ' s left, would add ' + fmt(e.value) + ' < ' + fmt(e.cost) + ' from ' + spellName(e.filler));
        return '<tr class="' + cls + '"><td class="n">' + clock(e.t) + '</td><td>' + esc(e.type) + '</td>' +
          '<td><span class="sw" style="background:' + colorOf(e.spell) + '"></span>' + esc(spellName(e.spell) + rankText(e)) + '</td>' +
          '<td class="n' + (e.crit ? ' crit' : '') + '">' + (e.dmg != null ? fmt(e.dmg) + (e.crit ? ' crit' : '') : '') +
          (e.vulnPct ? '<span class="vuln" title="Spell Pierce: +' + e.vulnPct + '% vulnerable damage — ' + fmt(e.vulnDmg) + ' of the ' + fmt(e.dmg) + ' damage">+' + e.vulnPct + '% vuln (' + fmt(e.vulnDmg) + ')</span>' : '') +
          (e.resistPct ? '<span class="resisted" title="Partial resist (boss resistance): ' + e.resistPct + '% of this hit was resisted' + (e.resistDmg != null ? ' — ' + fmt(e.resistDmg) + ' damage lost' : '') + '">−' + e.resistPct + '% resisted' + (e.resistDmg != null ? ' (' + fmt(e.resistDmg) + ')' : '') + '</span>' : '') + '</td>' +
          '<td class="n">' + fmt(e.mana) + '</td><td class="meta">' + esc(note.join(' · ')) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    // the headline numbers (round 177): DPS, threat, casts per minute, time spent Life Tapping (a Warlock is never out of mana
    // in the sim: it taps — so that is the mana number that tells)
    var casts = WL.ownCasts(r), apm = dur > 0 ? casts / dur * 60 : 0;
    // Round 183 (user): the damage split — your pet's share of the total (its attacks, spells and Demonic Brand's bonus hits)
    var petDmg = Object.keys(r.bySpell).filter(function (k) { return baseKey(k).indexOf('pet:') === 0; }).reduce(function (n, k) { return n + (r.bySpell[k].dmg || 0); }, 0);
    var petPct = total > 0 ? 100 * petDmg / total : 0;
    var tile = function (label, value, sub, tip) { return '<div class="kpi"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="kl">' + label + '</span><b>' + value + '</b>' + (sub ? '<span class="ks">' + sub + '</span>' : '') + '</div>'; };
    h += '<div class="kpis">' + tile('DPS', fmt(r.dps, 1), '± ' + fmt(r.dpsErr, 1), 'Mean of ' + fmt(r.iterations) + ' fights, ± 95% range of that mean') +
      (r.tps != null ? tile('Threat per second', fmt(r.tps, 1), fmt(100 * r.tps / r.dps, 0) + '% of the DPS') : '') +
      tile('Casts per minute', fmt(apm, 1), fmt(casts, 0) + ' casts per fight', 'Your casts, Life Taps included (not the pet\'s)') +
      tile('Dmg split', 'You ' + fmt(100 - petPct, 0) + '% · Pet ' + fmt(petPct, 0) + '%', b.pet ? fmt(petDmg / dur, 1) + ' DPS from the ' + (PET_NAMES[b.pet] || 'pet') : 'no pet out',
        'Share of the total damage: yours (spells, DoTs, items, racials) and your pet\'s (its attacks and spells, and Demonic Brand\'s bonus hits)') + '</div>';
    if (detailRaw) return { T: T, head: h };
    var TABS = [['overview', 'Overview'], ['gear', 'Gear'], ['damage', 'Damage'], ['fight', 'DoTs & timeline'], ['mana', 'Mana & health'], ['stats', 'Stats'], ['build', 'Talents & rotation'], ['log', 'Log']];
    if (!T[dTab]) dTab = 'overview';
    h += '<div class="dtabs" role="tablist" aria-label="Details">' + TABS.map(function (x) {
      return '<button type="button" role="tab" data-dtab="' + x[0] + '" aria-selected="' + (x[0] === dTab) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    TABS.forEach(function (x) { h += '<div class="dgrid dpanel" data-dpanel="' + x[0] + '"' + (x[0] === dTab ? '' : ' hidden') + '>' + T[x[0]] + '</div>'; });
    return h;
  }
  var dTab = 'overview';                                    // the details' open tab (round 177)
  // Round 221 (user: "when you open a build, i want there to be a gear tab between overview and damage that shows the gear
  // it's wearing … right now if i open lets say the demo build, the gear builder still shows wrack ds"): the gear this row
  // fought in — with Realistic Pre-BiS the build's own list (WL.cfgFor), else the gear builder as it was for the run (the same
  // for every build), or only the typed-in Stats values. Hover an item: its in-game tooltip (data-gitem).
  function runGear(b) {
    var c = WL.cfgFor(b, runCfg), g = c && c.gearBuilder;
    return { g: g && g.on && g.slots && Object.keys(g.slots).length ? g : null, preBis: !!listMode(runCfg), mode: listMode(runCfg), cfg: c };   // round 248: Realistic or Max Pre-BiS
  }
  function gearTabHtml(r) {
    var b = r.build, G = runGear(b), g = G.g;
    var head = G.preBis ? listName(G.mode) + ' · ' + esc(b.short) : 'Your gear builder';
    var note = G.preBis ? 'Each build fights in its own ' + listName(G.mode) + ' list (with its enchants); this is ' + esc(b.short) + '\'s.'
      : 'This run used your own gear (Custom): every build wore the same items.';
    if (!g) return '<div class="wide dgear"><h2>Gear</h2><p class="meta">This run used the gear numbers typed in the Stats panel, not items (the gear builder was off), so there are no items to show.</p></div>';
    var slot = function (s) {
      var e = g.slots[s.key], it = WL.gearItem(e), off = s.key === 'offHand' && WL.gearOffHandBlocked(g);
      var en = it && !off && s.enchant ? WL.gearEnchant(g.enchants && g.enchants[s.key]) : null, id = e && !e.custom ? e.id : null;
      var name = off ? 'Blocked by a two-handed weapon' : it ? esc(it.name) : 'Empty';
      var gx = it && !off ? [en ? 'Enchant: ' + en.name + (gbStatText(en.stats) ? ' (' + gbStatText(en.stats) + ')' : '') : '', gbItemFxText(e) ? 'In the sim: ' + gbItemFxText(e) : '', it.from || ''].filter(Boolean).join('\n') : '';
      return '<div class="gbslot' + (it && !off ? ' full' : '') + '"' + (it && !off && id != null ? ' data-gitem="' + esc(id) + '" tabindex="0"' : '') + (gx ? ' data-gx="' + esc(gx) + '"' : '') + '>' +
        gbIconHtml(it && !off ? it : null, 34, it && !off ? it.name.charAt(0).toUpperCase() : '') +
        '<span class="gbtxt"><span class="gbsn">' + esc(s.name) + (it && !off && it.from ? ' · <span class="dgfrom">' + esc(it.from) + '</span>' : '') + '</span>' +
        '<span class="gbin"' + (it && !off ? ' style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '"' : '') + '>' + name + '</span>' +
        (en ? '<span class="gben">' + esc(en.name) + '</span>' : '') + '</span></div>';
    };
    var col = function (c) { return WL.GEAR_SLOTS.filter(function (s) { return s.col === c && (g.slots[s.key] || (s.key !== 'shirt' && s.key !== 'tabard')); }).map(slot).join(''); };
    var sh = WL.gearSheet(g, G.cfg), keys = ['sp', 'shadowSp', 'fireSp', 'hitPct', 'critPct', 'hastePct', 'pierce', 'int', 'spi', 'sta', 'mp5'];
    var sums = keys.filter(function (k) { return sh.sheet[k]; }).map(function (k) { return '<span><b>' + gbNum(sh.sheet[k], k) + '</b> ' + esc(statLabel(k)) + '</span>'; }).join('');
    var btn = G.preBis && cfg.gearMode === G.mode && listGear(G.mode)[b.key] ? '<button type="button" data-gearshow="' + esc(b.key) + '">Show it in the gear builder</button>' : '';
    return '<div class="wide dgear"><h2>Gear · ' + head + '</h2><p class="meta">' + note + ' Hover an item for its tooltip.</p>' +
      '<div class="dgcols"><div class="gbcol">' + col('left') + '</div><div class="gbcol">' + col('right') + '</div><div class="gbcol">' + col('weapons') + '</div></div>' +
      '<p class="dgsums">' + sums + '</p><p class="meta">Items, enchants and set bonuses together, crit with Intellect / 60 (as the character sheet). ' + btn + '</p>' +
      gbSetsHtml(sh.setList) + '</div>';
  }
  // Round 221: "Show it in the gear builder" — the gear builder shows that build's Realistic Pre-BiS list ("Value for" = that build).
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-gearshow]'); if (!t) return;
    var k = t.getAttribute('data-gearshow'), vs = $('gbValFor');
    gbValKey = k; if (vs) vs.value = k;
    if (listMode(cfg)) { preBisShow(true); renderTotals(); }
    renderGear();
    var gr = $('gear'); if (gr) { if (gr.tagName === 'DETAILS') gr.open = true; gr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  // Round 221: the item tooltip on the Gear tab's items (the gear builder's own listeners only cover #gear).
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-gitem]');
    if (!el) { if (gbTipFor && gbTipFor.el.hasAttribute('data-gitem')) gbTipHide(); return; }
    if (!gbTipFor || gbTipFor.el !== el) gbTipShow(el, e.clientX, e.clientY);
  });
  document.addEventListener('mousemove', function (e) { if (gbTipFor && gbTipFor.el.hasAttribute('data-gitem')) { gbTipFor.x = e.clientX; gbTipFor.y = e.clientY; gbTipPlace(e.clientX, e.clientY, gbTipFor.el); } });
  document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-gitem]'); if (el && el.matches(':focus-visible')) gbTipShow(el, null, null); else if (gbTipFor && gbTipFor.el.hasAttribute('data-gitem')) gbTipHide(); });
  // Show the maths (round 138, user): one damage source of a build, step by step with its own stats and the run's settings
  // (engine/explain.js). Opened by clicking its row in the details' spell table; which ones are open is kept per row.
  var mathOpen = {};
  function mathHtml(r, x) {
    return '<div class="mathbox"><h3>How ' + esc(x.title) + ' is calculated <span class="meta">— ' + esc(r.build.short) + ', ' + esc(WL.RACES[r.race].name) + ', with the settings of this run</span></h3>' +
      (x.steps.length ? '<ol class="math">' + x.steps.map(function (s) {
        return '<li><span class="ml">' + esc(s.label) + '</span><span class="mc">' + esc(s.calc) + '</span><b class="mr">' + esc(s.result) + '</b></li>';
      }).join('') + '</ol>' : '') +
      x.notes.map(function (t) { return '<p class="meta">' + esc(t) + '</p>'; }).join('') +
      '<p class="meta">All the rules: <a href="https://github.com/XNWLK/WarlockSIM/blob/main/MECHANICS.md" target="_blank" rel="noopener">How it\'s calculated</a>.</p></div>';
  }
  // Round 186 (user): arrows from a prerequisite talent to the talent that needs it, as in the game. Grid items behind the
  // icons: straight down the column (or sideways in a row; else sideways along the prerequisite's row, then down). Lit once
  // the prerequisite has the points the talent needs.
  function talentArrows(tr, tal) {
    return WL.TALENTS.filter(function (x) { return x.tree === tr && x.req && WL.TALENT_BY_KEY[x.req]; }).map(function (x) {
      var r = WL.TALENT_BY_KEY[x.req], on = (tal[r.key] || 0) >= (x.reqQty || 1) ? ' on' : '', side = x.col > r.col ? 'right' : 'left';
      var lo = Math.min(r.col, x.col) + 1, hi = Math.max(r.col, x.col) + 2;
      if (r.col === x.col) return '<i class="tarrow down' + on + '" data-arrow="' + r.key + '>' + x.key + '" style="grid-column:' + (x.col + 1) + ';grid-row:' + (r.row + 1) + '/' + (x.row + 2) + '"></i>';
      if (r.row === x.row) return '<i class="tarrow ' + side + on + '" data-arrow="' + r.key + '>' + x.key + '" style="grid-row:' + (x.row + 1) + ';grid-column:' + lo + '/' + hi + '"></i>';
      return '<i class="tarrow ' + side + ' bend' + on + '" style="grid-row:' + (r.row + 1) + ';grid-column:' + lo + '/' + hi + '"></i>' +
        '<i class="tarrow down bend' + on + '" data-arrow="' + r.key + '>' + x.key + '" style="grid-column:' + (x.col + 1) + ';grid-row:' + (r.row + 1) + '/' + (x.row + 2) + '"></i>';
    }).join('');
  }
  // A build's three talent trees, read-only (details and compare; the editor draws its own clickable ones).
  function treesHtml(b) {
    return '<div class="trees">' + ['affliction', 'demonology', 'destruction'].map(function (tr) {
      var pts = 0, cells = '';
      WL.TALENTS.filter(function (t) { return t.tree === tr; }).forEach(function (t) {
        var n = b.talents[t.key] || 0; pts += n;
        cells += '<div class="tcell' + (n ? (n === t.ranks ? ' max' : ' part') : ' off') + '" style="grid-row:' + (t.row + 1) + ';grid-column:' + (t.col + 1) + '">' + icon('talent_' + t.key, t.name + ' ' + n + '/' + t.ranks, '', talentTip(t, n)) + '<span class="rk">' + n + '/' + t.ranks + '</span>' + simMark(t) + '</div>';
      });
      return '<div class="tree t-' + tr + '"><div class="thead">' + icon('tree_' + tr, WL.TREES[tr].name) + ' <b>' + WL.TREES[tr].name + '</b> <span class="meta">' + pts + '</span></div>' +   // t-<tree>: round 177
        '<div class="tgrid">' + talentArrows(tr, b.talents) + cells + '</div></div>';
    }).join('') + '</div>';
  }
  // W4: average uptime of every tracked buff / debuff over all fights.
  function uptimeBlock(r) {
    TR_NAMES = (r.firstFight && r.firstFight.trNames) || {};          // round 219
    var u = r.uptimePct || {}, keys = auraKeys(u).filter(function (k) { return u[k] > 0.05; });
    if (!keys.length) return '';
    var grp = '';
    return '<div><h2>Buff &amp; debuff uptime (average of ' + fmt(r.iterations) + ' fights)</h2><div class="uptime">' + keys.map(function (k) {
      var ai = auraInfo(k), g = ai ? ai[2] : 'you', head = g !== grp ? '<span class="uhead">' + (g === 'boss' ? 'On the boss' : g === 'extra' ? 'On the extra targets' : 'On you') + '</span>' : '';
      grp = g;
      return head + '<span class="ulabel">' + icon(ai ? ai[1] : '', auraName(k)) + ' ' + esc(auraName(k)) + '</span>' +
        '<span class="ubar"><span style="width:' + Math.min(100, u[k]).toFixed(1) + '%"></span></span><span class="n">' + fmt(u[k], 1) + '%</span>';
    }).join('') + '</div>' + ccLine(r) + '</div>';
  }
  // Round 330 [A144]: Aftermath's dazes and Pyroclasm's stuns per fight (no damage effect)
  function ccLine(r) {
    var c = r.cc; if (!c) return '';
    var p = [];
    if (c.dazes > 0) p.push(fmt(c.dazes, 1) + ' dazes (Aftermath)');
    if (c.stuns > 0) p.push(fmt(c.stuns, 1) + ' stuns on the extra targets (Pyroclasm)');
    if (c.stunImmune > 0) p.push(fmt(c.stunImmune, 1) + ' stuns the boss was immune to');
    return p.length ? '<p class="meta">Per fight: ' + esc(p.join(' · ')) + '. They change no damage.</p>' : '';
  }
  // W6: histogram of the per-fight DPS (24 bins), mean marked.
  function histBlock(r, pre) {                            // pre: a prefix for the heading (compare: 'A · ')
    var hg = r.dpsHist; if (!hg) return '';
    var W = 360, H = 116, pad = 18, max = Math.max.apply(null, hg.counts), bw = (W - 2 * pad) / hg.counts.length;
    var x = function (v) { return pad + (hg.max > hg.min ? (v - hg.min) / (hg.max - hg.min) : 0.5) * (W - 2 * pad); };
    var bars = hg.counts.map(function (c, i) {
      var bh = max ? (H - 36) * c / max : 0, lo = hg.min + i * hg.width;
      return '<rect x="' + (pad + i * bw + 0.5).toFixed(1) + '" y="' + (H - 20 - bh).toFixed(1) + '" width="' + Math.max(1, bw - 1).toFixed(1) + '" height="' + bh.toFixed(1) + '" class="hbar"><title>' +
        fmt(lo, 0) + '–' + fmt(lo + hg.width, 0) + ' DPS: ' + c + ' fights</title></rect>';
    }).join('');
    // Round 344 (Xn: "the numbers get cut off"): the mean label sat at y 7, so an 11 px+ font (new layout) lost its top; it now has
    // 6 more units of room above the bars, and stays inside the chart when the mean is near an edge.
    var mx = x(r.dps), lx = Math.min(W - pad - 34, Math.max(pad + 34, mx));
    return '<div><h2>' + (pre || '') + 'DPS distribution · ' + fmt(r.iterations) + ' fights</h2><svg class="hist" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Histogram of fight DPS">' + bars +
      '<line x1="' + mx.toFixed(1) + '" x2="' + mx.toFixed(1) + '" y1="16" y2="' + (H - 20) + '" class="hmean"/>' +
      '<text x="' + lx.toFixed(1) + '" y="13" text-anchor="middle" class="hlab">mean ' + fmt(r.dps, 1) + '</text>' +
      '<text x="' + pad + '" y="' + (H - 6) + '" class="hlab">' + fmt(hg.min, 0) + '</text>' +
      '<text x="' + (W - pad) + '" y="' + (H - 6) + '" text-anchor="end" class="hlab">' + fmt(hg.max, 0) + '</text></svg>' +
      '<p class="meta">Mean ' + fmt(r.dps, 1) + ' ± ' + fmt(r.dpsErr, 1) + ' (95% confidence) · spread (1 SD) ' + fmt(r.dpsSd, 1) + ' · median ' + fmt(r.dpsMedian, 1) + '</p></div>';
  }
  // Health (round 119): what Life Tap and your own spells cost, what came back, how low it got, time spent waiting for it.
  function healthRows(r) {
    var h = r.health; if (!h) return '';
    return kv('Health spent on Life Tap per fight', fmt(h.tapAvg, 0)) +
      (h.selfAvg > 0.5 ? kv('Health lost to your own spells and items', fmt(h.selfAvg, 0)) : '') +
      kv('Health healed back per fight', fmt(h.healedAvg, 0) + (h.leechAvg > 0.5 ? ' + ' + fmt(h.leechAvg, 0) + ' drained' : '') + (h.sacAvg > 0.5 ? ' + ' + fmt(h.sacAvg, 0) + ' Felhunter' : '') + (h.regenAvg > 0.5 ? ' + ' + fmt(h.regenAvg, 0) + ' regeneration' : '')) +   // round 318: regeneration
      (h.funnelAvg > 0.5 ? kv('Health spent on Health Funnel per fight', fmt(h.funnelAvg, 0)) : '') +   // round 330e
      kv('Lowest health in any fight', fmt(h.min, 0) + ' / ' + fmt(h.max, 0)) +
      // Round 330 [A141]: your Demon Armor — its health regeneration counts; its armor and Shadow resistance are only listed
      (h.demonArmor ? kv('Demon Armor' + (h.demonArmor.aegis ? ' (Demonic Aegis ' + h.demonArmor.aegis + '/2)' : ''), String(+h.demonArmor.hp5.toFixed(2)) + ' health per 5 s · ' +
        String(+h.demonArmor.armor.toFixed(2)) + ' armor and ' + String(+h.demonArmor.shadowRes.toFixed(2)) + ' Shadow resistance (no effect: the boss does not hit you)') : '') +
      (h.blockedSecAvg > 0.05 ? '<span style="color:var(--bad)">Waiting for health to Life Tap</span><span class="n" style="color:var(--bad)">' + fmt(h.blockedSecAvg, 1) + ' s per fight</span>' : '') +
      demonHealthRows(r);
  }
  // Round 330e [A142]: your demon's health (engine/sim.js, demon health and demon abilities) — per fight, all fights.
  function demonHealthRows(r) {
    var p = r.petHealth; if (!p || !(p.max > 0) || !r.build.pet) return '';
    var heals = [[p.energiesAvg, 'Demonic Energies'], [p.funnelAvg, 'Health Funnel'], [p.devourAvg, 'Devour Magic']].filter(function (x) { return x[0] > 0.5; });
    return kv('Your demon’s maximum health', fmt(p.max, 0)) +
      (p.takenAvg + p.linkAvg > 0.5 ? kv('Damage your demon took per fight', fmt(p.takenAvg + p.linkAvg, 0) + (p.linkAvg > 0.5 ? ' (' + fmt(p.linkAvg, 0) + ' Soul Link)' : '')) : '') +
      (heals.length ? kv('Your demon healed per fight', heals.map(function (x) { return fmt(x[0], 0) + ' ' + x[1]; }).join(' + ')) : '') +
      kv('Your demon’s lowest health in any fight', fmt(p.min, 0) + ' / ' + fmt(p.max, 0)) +
      (p.deathsAvg > 0.005 ? '<span style="color:var(--bad)">Demon deaths per fight</span><span class="n" style="color:var(--bad)">' + fmt(p.deathsAvg, 2) + ' <span class="meta">in ' + fmt(p.deathFightsPct, 0) + '% of fights' +
        (p.firstDeathAvg != null ? ', first at ' + fmt(p.firstDeathAvg, 0) + ' s' : '') + ' · dead ' + fmt(p.deadTimeAvg, 1) + ' s · ' + fmt(p.resummonsAvg, 2) + ' summoned again</span></span>' : '') +
      (p.sacrificesAvg > 0.005 ? kv('Voidwalker Sacrifices per fight', fmt(p.sacrificesAvg, 2) + ' <span class="meta">absorbed ' + fmt(p.absorbedAvg, 0) + ' · ' + fmt(p.pushShieldedAvg, 1) + ' pushbacks stopped</span>') : '') +
      kv('Your demon’s threat per second', fmt(p.tpsAvg, 1));
  }
  // W3: mana summary (all fights) + mana over time in fight #1 (you, and the pet if it casts spells).
  function manaBlock(r) {
    var m = r.mana || {}, log = r.log || [], D = r.firstFight.duration, maxM = r.stats.maxMana;
    var W = 420, H = 130, padL = 34, padR = 8, padT = 8, padB = 18;
    var x = function (t) { return padL + (t / D) * (W - padL - padR); };
    var y = function (v, max) { return padT + (1 - Math.max(0, Math.min(1, v / max))) * (H - padT - padB); };
    function line(key, max) {
      var pts = [[0, key === 'mana' ? maxM : (log[0] && log[0][key]) || 0]];
      log.forEach(function (e) { if (e[key] != null) pts.push([e.t, e[key]]); });
      return pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1], max).toFixed(1); }).join(' ');
    }
    var hasPet = log.some(function (e) { return e.petMana != null; });
    var hasPetHp = !!(r.petHealth && r.petHealth.max > 0) && log.some(function (e) { return e.petHp != null; }), petHpMax = hasPetHp ? r.petHealth.max : 1;   // round 330e
    var petMax = hasPet ? Math.max.apply(null, log.map(function (e) { return e.petMana || 0; })) || 1 : 1;
    var grid = [0, 0.5, 1].map(function (f) { var yy = y(f * maxM, maxM); return '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" class="tlgrid"/>' +
      '<text x="' + (padL - 4) + '" y="' + (yy + 3).toFixed(1) + '" text-anchor="end" class="hlab">' + Math.round(100 * f) + '%</text>'; }).join('');
    var svg = '<svg class="hist" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Mana over time in fight 1">' + grid +
      '<path d="' + line('mana', maxM) + '" class="mline"/>' + (hasPet ? '<path d="' + line('petMana', petMax) + '" class="mline pet"/>' : '') +
      (hasPetHp ? '<path d="' + petHpLine(log, x, y, petHpMax) + '" class="mline" style="stroke:var(--bad)"/>' : '') +   // round 330e: the demon's health
      '<text x="' + padL + '" y="' + (H - 4) + '" class="hlab">0 s</text><text x="' + (W - padR) + '" y="' + (H - 4) + '" text-anchor="end" class="hlab">' + fmt(D, 0) + ' s</text></svg>';
    return '<div><h2>Mana &amp; health</h2><div class="kv">' +
      kv('Life Taps per fight', fmt(r.lifeTaps, 1)) + (r.movingTaps > 0.05 ? kv('… of them while moving', fmt(r.movingTaps, 1)) : '') + kv('Time spent Life Tapping', fmt(m.tapTimePct, 1) + '% of the fight') +
      kv('Lowest mana in any fight', fmt(r.minMana, 0) + ' / ' + fmt(maxM, 0)) +
      (m.spiritRegenAvg != null ? '<span title="5-second rule: Spirit only regenerates mana while you have spent none for 5 seconds. Life Tap does not restart the 5 seconds.">Mana from Spirit per fight (outside the 5-second rule)</span><span class="n">' +
        fmt(m.spiritRegenAvg, 0) + ' <span class="meta">in ' + fmt(m.fsrOutSecAvg, 1) + ' s</span></span>' : '') +
      (m.harvest ? kv('Drain Soul on dying adds per fight (Soul Harvesting)', fmt(m.harvest.castsAvg, 1) + ' <span class="meta">' + fmt(m.harvest.killsAvg, 1) + ' Soul Harvests</span>') +   // round 330 [A140]
        kv('… mana from Soul Harvest per fight (in the Spirit row)', fmt(m.harvest.manaAvg, 0)) : '') +
      (m.sacAvg > 0.5 ? kv('Mana from the Voidwalker sacrifice per fight', fmt(m.sacAvg, 0)) : '') + healthRows(r) +
      (r.firstFight.manaFromItems ? kv('Mana from item procs (fight #1)', '+' + fmt(r.firstFight.manaFromItems, 0)) : '') +   // round 235
      (r.firstFight.manaFromJow || r.firstFight.petManaFromJow ? kv('Judgement of Wisdom (fight #1)', '+' + fmt(r.firstFight.manaFromJow || 0) + ' you' +
        (r.build.pet ? ' · +' + fmt(r.firstFight.petManaFromJow || 0) + ' pet' : '')) : '') +
      (r.build.pet ? kv('Fights where the pet ran out of mana', fmt(m.petOomFightsPct, 0) + '%' + (m.petOomFightsPct > 0 ? ' (avg ' + fmt(m.petOomSecAvg, 0) + ' s)' : '')) : '') +
      (m.idleSecAvg > 0.05 ? kv('Idle time per fight (e.g. moving)', fmt(m.idleSecAvg, 1) + ' s') : '') +
      '</div>' + svg + '<p class="meta"><span class="sw" style="background:var(--accent)"></span>your mana (% of max, fight #1)' +
      (hasPet ? ' · <span class="sw" style="background:var(--c-hit)"></span>pet mana' : '') +
      (hasPetHp ? ' · <span class="sw" style="background:var(--bad)"></span>demon health (% of max)' : '') + '</p></div>';
  }
  // Round 330e: the demon's health in fight #1 (log e.petHp, written once it was hurt; full before that).
  function petHpLine(log, x, y, max) {
    var pts = [[0, max]];
    log.forEach(function (e) { if (e.petHp != null) pts.push([e.t, e.petHp]); else if (e.type === 'summon') pts.push([e.t, max]); });
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1], max).toFixed(1); }).join(' ');
  }
  // W5: timeline of fight #1 — your casts (instants drawn as their GCD), pet hits, and every tracked aura.
  var TL_PX = 8;   // pixels per second
  // Round 157 (idea 7): timeline options, kept in this browser — mana row, one row per spell, the GCD after each cast.
  var tlOpt = (function () { try { return JSON.parse(localStorage.getItem('wfs.tlOpt') || 'null') || { mana: true, split: false, gcd: false }; } catch (e) { return { mana: true, split: false, gcd: false }; } })();
  document.addEventListener('change', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-tlopt'); if (!k) return;
    tlOpt[k] = e.target.checked; try { localStorage.setItem('wfs.tlOpt', JSON.stringify(tlOpt)); } catch (x) { /* page only */ }
    render();
  });
  function timelineBlock(r) {
    TR_NAMES = (r.firstFight && r.firstFight.trNames) || {};          // round 219
    var ff = r.firstFight, log = r.log || [], D = ff.duration, rowH = 16, gap = 4, lanes = [];
    var casts = [], clips = log.filter(function (e) { return e.type === 'clip' || e.type === 'recast'; });
    log.forEach(function (e) {
      if (e.type === 'buff' && e.spell === 'amplifyCurse') { casts.push({ a: e.t, b: e.t, g: null, k: 'amplifyCurse', instant: true, tip: clock(e.t) + ' Amplify Curse (off the global cooldown: the next Bane of Agony ×1.5)' }); return; }   // round 316
      if (e.type !== 'cast') return;
      // off-GCD instants (gcd 0: Bane of Havoc, Demonic Sacrifice, Fel Domination) are drawn as a thin marker
      var end = e.t + (e.channel || (e.castTime > 1e-9 ? e.castTime : (e.gcd != null ? e.gcd : 1.5)));
      if (e.channel) { var c = clips.filter(function (x) { return x.spell === e.spell && x.t > e.t - 1e-9 && x.t < end; })[0]; if (c) end = c.t; }
      casts.push({ a: e.t, b: Math.min(end, D), g: e.gcd > 0 ? Math.min(e.t + e.gcd, D) : null, k: e.spell, instant: !e.channel && !(e.castTime > 1e-9), tip: clock(e.t) + ' ' + spellName(e.spell) + rankText(e) + (e.precast != null ? ' (precast: its ' + e.precast.toFixed(2) + ' s cast ended as the fight started)' : e.channel ? ' (channel)' : e.castTime > 1e-9 ? ' (' + e.castTime.toFixed(2) + ' s cast)' : e.gcd === 0 ? ' (instant, off the GCD)' : ' (instant, GCD)') });
    });
    // Boss health (round 34): HP falls linearly 100% → 0% over the fight [A24]; the execute phase (below executePct,
    // where Decimation gives its Soul Fire buff; its damage applies at any health since round 275) is drawn in red and marked by a dashed line through every lane.
    var exPct = (runCfg.fight && runCfg.fight.executePct != null) ? runCfg.fight.executePct : 35, exT = D * (1 - exPct / 100);
    lanes.push({ label: 'Boss health (execute < ' + exPct + '% from ' + clock(exT).replace(/\.\d+$/, '') + ')', hp: true, h: 24 });
    if (tlOpt.mana) lanes.push({ label: 'Mana', mana: true, h: 24 });
    if (tlOpt.split) {                                  // one row per spell, the most cast first
      var bySp = {}; casts.forEach(function (c) { (bySp[c.k] = bySp[c.k] || []).push(c); });
      Object.keys(bySp).sort(function (a, b) { return bySp[b].length - bySp[a].length; }).forEach(function (k) {
        lanes.push({ label: rankedName(k, r.build) + ' (' + bySp[k].length + ')', icon: iconKeyOf(k), items: bySp[k], casts: true });
      });
    } else lanes.push({ label: 'Your casts', items: casts, casts: true });
    var pets = log.filter(function (e) { return e.type === 'pet'; });
    if (pets.length) lanes.push({ label: 'Pet hits', ticks: pets.map(function (e) { return { t: e.t, k: e.spell, tip: clock(e.t) + ' ' + spellName(e.spell) + ' ' + fmt(e.dmg) + (e.crit ? ' crit' : '') }; }) });
    var au = ff.auras || {};
    // Round 316 (user: "include amplify curse in the rotation logs …"): the amplified Bane of Agony, from its landing to its
    // end (the Bane of Agony aura's interval, cut at the next Bane of Agony landing)
    if (!au.amp) {
      var bApp = log.filter(function (e) { return e.type === 'apply' && e.spell === 'baneOfAgony'; }), bIv = au['dot:baneOfAgony'] || [];
      var ampIv = bApp.map(function (e, i) {
        if (!e.amp) return null; var iv = bIv.filter(function (x) { return x[0] <= e.t + 1e-6 && x[1] > e.t; })[0], nx = bApp[i + 1];
        var end = Math.min(iv ? iv[1] : e.t + 24, nx ? nx.t : D, D); return end > e.t ? [e.t, end] : null; }).filter(Boolean);
      if (ampIv.length) au = Object.assign({}, au, { amp: ampIv });
    }
    auraKeys(au).forEach(function (k) { var ai = auraInfo(k); lanes.push({ label: auraName(k), icon: ai ? ai[1] : '', aura: k, items: au[k].map(function (x) { return { a: x[0], b: x[1], tip: auraName(k) + ' ' + clock(x[0]) + ' – ' + clock(x[1]) }; }) }); });
    var ys = [], yAcc = 16;
    lanes.forEach(function (L) { ys.push(yAcc); yAcc += (L.h || rowH) + gap; });
    var W = Math.ceil(D * TL_PX) + 10, Hh = yAcc;
    var svg = '<svg class="tl" width="' + W + '" height="' + Hh + '" role="img" aria-label="Timeline of fight 1">';
    for (var s = 0; s <= D; s += 10) svg += '<line x1="' + (s * TL_PX).toFixed(1) + '" x2="' + (s * TL_PX).toFixed(1) + '" y1="12" y2="' + Hh + '" class="tlgrid"/>' +
      '<text x="' + (s * TL_PX + 2).toFixed(1) + '" y="10" class="hlab">' + (s >= 60 ? Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) : s + 's') + '</text>';
    lanes.forEach(function (L, i) {
      var y = ys[i];
      if (L.hp) {                                   // boss health lane: area under the HP line, execute part in red
        var h = L.h, xe = exT * TL_PX, xEnd = D * TL_PX, yAt = function (p) { return (y + h * (1 - p / 100)).toFixed(1); };
        svg += '<polygon class="hp-ok" points="0,' + y + ' ' + xe.toFixed(1) + ',' + yAt(exPct) + ' ' + xe.toFixed(1) + ',' + (y + h) + ' 0,' + (y + h) + '"/>' +
          '<polygon class="hp-ex" points="' + xe.toFixed(1) + ',' + yAt(exPct) + ' ' + xEnd.toFixed(1) + ',' + (y + h) + ' ' + xe.toFixed(1) + ',' + (y + h) + '"/>';
        for (var hs = 0; hs < D; hs += 5) {         // hover: HP at each 5 s step
          var p0 = 100 * (1 - hs / D);
          svg += '<rect x="' + (hs * TL_PX).toFixed(1) + '" y="' + y + '" width="' + (Math.min(5, D - hs) * TL_PX).toFixed(1) + '" height="' + h + '" fill="transparent"><title>' +
            esc(clock(hs).replace(/\.\d+$/, '') + ' — boss at ' + p0.toFixed(0) + '% health' + (p0 < exPct ? ' (execute phase)' : '')) + '</title></rect>';
        }
        for (var ls = 30; ls < D - 8; ls += 30) svg += '<text x="' + (ls * TL_PX + 2).toFixed(1) + '" y="' + (y + h - 3) + '" class="hptxt">' + (100 * (1 - ls / D)).toFixed(0) + '%</text>';
        return;
      }
      if (L.mana) {                                    // mana row (round 157): your mana as a filled line
        var mh = L.h, mx = r.stats.maxMana || 1, pts = [[0, mx]];
        log.forEach(function (e) { if (e.mana != null) pts.push([e.t, e.mana]); });
        var my = function (v) { return (y + mh * (1 - Math.max(0, Math.min(1, v / mx)))).toFixed(1); };
        svg += '<polygon class="tl-mana" points="0,' + (y + mh) + ' ' + pts.map(function (p) { return (p[0] * TL_PX).toFixed(1) + ',' + my(p[1]); }).join(' ') + ' ' + (pts[pts.length - 1][0] * TL_PX).toFixed(1) + ',' + (y + mh) + '"/>';
        for (var ms = 0; ms < D; ms += 5) {             // hover: mana at each 5 s step
          var at = pts.filter(function (p) { return p[0] <= ms + 1e-9; }).pop();
          svg += '<rect x="' + (ms * TL_PX).toFixed(1) + '" y="' + y + '" width="' + (Math.min(5, D - ms) * TL_PX).toFixed(1) + '" height="' + mh + '" fill="transparent"><title>' + esc(clock(ms).replace(/\.\d+$/, '') + ' — mana ' + fmt(at ? at[1] : mx, 0) + ' / ' + fmt(mx, 0)) + '</title></rect>';
        }
        return;
      }
      (L.items || []).forEach(function (it) {
        if (L.casts && tlOpt.gcd && it.g != null && it.g > it.a) svg += '<rect x="' + (it.a * TL_PX).toFixed(1) + '" y="' + (y + rowH - 3) + '" width="' + Math.max(1, (it.g - it.a) * TL_PX - 1).toFixed(1) + '" height="3" class="tl-gcd"><title>' + esc('Global cooldown ' + (it.g - it.a).toFixed(2) + ' s') + '</title></rect>';
        var fill = L.aura ? 'var(--accent)' : colorOf(it.k);
        svg += '<rect x="' + (it.a * TL_PX).toFixed(1) + '" y="' + y + '" width="' + Math.max(1.5, (it.b - it.a) * TL_PX - (L.aura ? 0 : 1)).toFixed(1) + '" height="' + rowH + '" rx="2" fill="' + fill + '"' +
          (L.aura ? ' opacity=".55"' : it.instant ? ' opacity=".6"' : '') + '><title>' + esc(it.tip) + '</title></rect>';
      });
      (L.ticks || []).forEach(function (tk) {
        svg += '<rect x="' + (tk.t * TL_PX - 1).toFixed(1) + '" y="' + (y + 2) + '" width="2" height="' + (rowH - 4) + '" fill="' + colorOf(tk.k) + '"><title>' + esc(tk.tip) + '</title></rect>';
      });
    });
    // execute marker through every lane (drawn last so it sits on top)
    svg += '<line x1="' + (exT * TL_PX).toFixed(1) + '" x2="' + (exT * TL_PX).toFixed(1) + '" y1="12" y2="' + Hh + '" class="exline"><title>' +
      esc('Execute phase from ' + clock(exT) + ' (boss below ' + exPct + '% health)') + '</title></line>';
    svg += '</svg>';
    var labels = '<div class="tl-labels" style="padding-top:16px">' + lanes.map(function (L) {
      return '<div style="height:' + (L.h || rowH) + 'px;margin-bottom:' + gap + 'px"' + (L.hp ? ' class="hplab" title="' + esc(L.label) + '"' : '') + '>' +
        (L.icon ? icon(L.icon, L.label) + ' ' : '') + esc(L.hp ? 'Boss health' : L.label) + (L.hp ? '<span class="meta"> · execute ' + clock(exT).replace(/\.\d+$/, '') + '</span>' : '') + '</div>';
    }).join('') + '</div>';
    var opts = '<span class="tlopts">' + [['mana', 'Mana'], ['split', 'One row per spell'], ['gcd', 'Show the GCD']].map(function (o) {
      return '<label class="c"><input type="checkbox" data-tlopt="' + o[0] + '"' + (tlOpt[o[0]] ? ' checked' : '') + '> ' + o[1] + '</label>';
    }).join('') + '</span>';
    return '<div class="wide"><h2>Timeline · fight #1 (' + fmt(D, 1) + ' s)</h2>' + opts + '<div class="tl-wrap">' + labels + '<div class="tl-scroll">' + svg + '</div></div>' +
      '<p class="meta">Boss health falls evenly over the fight; red = execute phase (below ' + exPct + '%, where Decimation gives its Soul Fire buff), dashed line = when it starts. ' +
      'Bars in "Your casts" use the spell colours from the damage split; faded bars are instants (their GCD). Hover any bar for details.</p></div>';
  }
  // Stat weights of this build (round 44): raw DPS per unit incl. Spell Pierce, and each as spell-power equivalent.
  function weightsBlock(r) {
    var w = weights[r.build.key];
    if (!w) return '<div class="dcard"><h2>Stat weights</h2><p class="meta">' + (running ? 'Being computed…' : 'Only computed for builds shown in the table.') + '</p></div>';
    var sp = w.w.sp;
    return '<div class="dcard"><h2>Stat weights · ' + esc(WL.RACES[w.race].name) + '</h2><div class="kv wkv">' + STATS_ALL.filter(function (s) { return w.w[s.k] != null; }).map(function (s) {
      var v = w.w[s.k], eq = s.k !== 'sp' && sp > 1e-9 ? v / sp : null, e = w.err && w.err[s.k];
      var pm = e != null ? ' ± ' + (s.k === 'sp' ? e.toFixed(3) + ' DPS' : (sp > 1e-9 ? (e / sp).toFixed(2) + ' SP' : e.toFixed(3))) : '';   // round 157
      return '<span><span class="sw" style="background:var(' + s.c + ')"></span>' + esc(s.unit) + '</span><span class="n">' + v.toFixed(3) + ' DPS' +
        (eq != null ? ' <span class="meta">= ' + eq.toFixed(2) + ' SP</span>' : '') + (pm ? ' <span class="meta">' + pm + '</span>' : '') + '</span>';
    }).join('') + '</div>' +
      '<div class="btnrow"><button type="button" class="resetbtn" data-pawn="' + esc(r.build.key) + '" title="Copies these weights as a Pawn scale (spell power = 1; hit, crit and haste per rating point), to paste into the Pawn addon">Copy as Pawn scale</button></div>' +
      '<p class="meta">Computed on ' + (bestRow(r.build.key) && bestRow(r.build.key).race === w.race ? 'the build\'s best race' : esc(WL.RACES[w.race].name) + (w.race === myRace ? ' (the race you rank for)' : ' (its race in that run)')) + ' with ' + fmt(runCfg.fight.weightIterations) + ' fights per stat' + (w.batches > 1 ? ', ' + w.batches + ' runs of them with new fights (± = 95%)' : '') + ' (common random numbers). ' +
      'The table shows hit / crit / haste / Int as spell power: "1% hit = 12 SP" means 1% hit adds as much DPS as 12 spell power. ' +
      'Hit counts only up to the cap: close to it, the weight is measured over the hit that still fits. ' +   // round 382
      'Spell Pierce is measured the same way (+' + fmt((runCfg.weightDeltas || {}).pierce || 20) + ' in real fights): it only adds bonus damage to direct hits once the resistance is below 0, and none while its share is under 1% (5 Spell Pierce or fewer past 0), so its worth per point is not even.</p></div>';   // round 336 (was: "not confirmed yet", from before rounds 210–249)
  }

  // Round 157 (idea 10): a Pawn scale of a build's weights. Pawn counts ratings, so hit / crit / haste are per rating point
  // (the sim's rates: 10 / 14 / 10 per 1%); spell power = 1. The client calls Spell Pierce "Spell Piercing" (its
  // ITEM_MOD_SPELL_PENETRATION), which Pawn names SpellPenetration.
  function pawnScale(b) {
    var w = weights[b.key]; if (!w || !(w.w.sp > 1e-9)) return '';
    var sp = w.w.sp, cb = runCfg.combat, share = gbShareOf(b.key), v = function (x) { return Math.round(x / sp * 1000) / 1000; }, out = ['Class=Warlock', 'SpellPower=1'];
    if (share.shadow > 0.001) out.push('ShadowSpellDamage=' + v(sp * share.shadow));
    if (share.fire > 0.001) out.push('FireSpellDamage=' + v(sp * share.fire));
    var add = function (name, val) { if (val != null && isFinite(val)) out.push(name + '=' + v(val)); };
    add('HitRating', w.w.hitPct != null ? w.w.hitPct / cb.ratingPerHitPct : null);
    add('CritRating', w.w.critPct != null ? w.w.critPct / cb.ratingPerCritPct : null);
    add('HasteRating', w.w.hastePct != null ? w.w.hastePct / cb.ratingPerHastePct : null);
    add('Intellect', w.w.int); add('Spirit', w.w.spi); add('Stamina', w.w.sta); add('Mp5', w.w.mp5);   // round 374: Stamina (Undead)
    add('SpellPenetration', w.w.pierce);
    return '( Pawn: v1: "Warlock - ' + b.short.replace(/"/g, '') + '": ' + out.join(', ') + ' )';
  }
  document.addEventListener('click', function (e) {
    var pb = e.target.closest && e.target.closest('[data-pawn]'); if (!pb) return;
    var b = (results.filter(function (r) { return r.build.key === pb.getAttribute('data-pawn'); })[0] || {}).build; if (!b) return;
    var s = pawnScale(b); if (!s) return;
    var done = function () { pb.textContent = 'Copied'; setTimeout(function () { pb.textContent = 'Copy as Pawn scale'; }, 1500); };
    try { navigator.clipboard.writeText(s).then(done, function () { window.prompt('Pawn scale:', s); }); } catch (x) { window.prompt('Pawn scale:', s); }
  });
  // DoT uptime chart of fight #1 (round 44, user): one lane per DoT (and Curse of the Elements) on the boss — and on the
  // extra targets with multi-DoT — coloured by spell, with tick marks (tall = crit), ▲ applications, red gaps, early
  // refreshes (a DoT re-applied while it still had time left) and the execute line. Positions in % → fits any width.
  var DOT_KEYS = ['corruption', 'immolate', 'siphonLife', 'baneOfAgony', 'baneOfDoom'];
  // End-of-fight DoT check (round 53, A69): which DoT recasts were skipped near the end, how often, and why.
  function dotEndBlock(r) {
    var on = !(runCfg.options && runCfg.options.dotEndCheck === false), sk = r.dotSkips || {};
    var keys = Object.keys(sk).sort(function (a, c) { return sk[c].fightsPct - sk[a].fightsPct; });
    var h = '<div class="wide"><h2>DoTs at the end of the fight</h2>';
    if (!on) return h + '<p class="meta">The end-of-fight DoT check is off (Fight &amp; pets → Options): DoTs are recast while at least 2 ticks fit (Bane of Agony: 12 s).</p></div>';
    h += '<p class="meta">Near the end a DoT recast can no longer run its full duration. It is skipped when the ticks that still land before the boss dies (plus what the DoT enables) are worth less than the next spell in the priority would do in the same time.</p>';
    if (!keys.length) return h + '<p class="meta">No DoT recast was skipped in these fights.</p></div>';
    return h + '<div class="scroll"><table><thead><tr><th>DoT</th><th class="n" title="Share of the fights in which this recast was skipped">Skipped in</th>' +
      '<th class="n" title="Average fight time left at the first skip">Time left</th><th class="n" title="Expected damage the recast would still have added (ticks in time + what it enables)">Recast would add</th>' +
      '<th class="n" title="Expected damage of the next spell in the priority in the same time">Instead</th><th>Next spell</th></tr></thead><tbody>' +
      keys.map(function (k) {
        var x = sk[k], alts = Object.keys(x.alt).sort(function (a, c) { return x.alt[c] - x.alt[a]; });
        return '<tr><td><span class="sw" style="background:' + colorOf(k) + '"></span>' + icon(iconKeyOf(k), spellName(k), '', spellTipByKey(k)) + ' ' + esc(spellName(k)) + '</td>' +
          '<td class="n">' + fmt(x.fightsPct, 0) + '%</td><td class="n">' + fmt(x.left, 1) + ' s</td><td class="n">' + fmt(x.value, 0) + '</td>' +
          '<td class="n">' + fmt(x.cost, 0) + '</td><td>' + alts.map(function (a) { return esc(spellName(a)); }).join(', ') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="meta">Averages over the fights with a skip, at the moment of the first skip.</p></div>';
  }
  function dotChartBlock(r) {
    var ff = r.firstFight, log = r.log || [], D = ff.duration, au = ff.auras || {}, SP = WL.spellsFor(runCfg, r.build);
    var exPct = (runCfg.fight && runCfg.fight.executePct != null) ? runCfg.fight.executePct : 35, exT = D * (1 - exPct / 100);
    var pos = function (t) { return (100 * Math.max(0, Math.min(D, t)) / D).toFixed(3) + '%'; };
    // A lane = one or more parts (the two Banes share a lane: only one Bane per target, Doom then Agony at the end).
    var lanes = [];
    // Round 330 [A144]: your curse — Curse of the Elements and / or Curse of Exhaustion (one curse per target: they share a lane)
    var curseP = function (k, ak, color) { return au[ak] ? { k: k, color: color, iv: au[ak], dur: SP[k].duration, ticks: [],
      applies: log.filter(function (e) { return e.type === 'debuff' && e.spell === k; }).map(function (e) { return e.t; }),
      consumes: log.filter(function (e) { return e.type === 'remove' && e.spell === k; }).map(function (e) { return e.t; }) } : null; };
    var curses = [curseP('curseOfElements', 'coe', '#9A86D8'), curseP('curseOfExhaustion', 'coex', '#6E7FB0')].filter(Boolean);
    if (curses.length === 1 && curses[0].k === 'curseOfElements') lanes.push({ label: 'Curse of the Elements', icon: 'curseOfElements', aKeys: ['coe'], parts: [{ color: '#9A86D8', iv: au.coe,
      applies: curses[0].applies, consumes: curses[0].consumes, ticks: [], dur: SP.curseOfElements.duration }] });
    else if (curses.length) lanes.push({ label: curses.length > 1 ? 'Curse (Elements / Exhaustion)' : 'Curse of Exhaustion', icon: curses.length > 1 ? 'curseOfElements' : 'talent_curseOfExhaustion',
      aKeys: curses.map(function (p) { return p.k === 'curseOfElements' ? 'coe' : 'coex'; }), parts: curses });
    [1, 2, 3].forEach(function (ti) {
      var part = function (k) {
        var aKey = ti === 1 ? 'dot:' + k : 'dot' + ti + ':' + k, lk = ti === 1 ? k : 'x' + ti + ':' + k;
        if (!au[aKey]) return null;
        return { k: k, aKey: aKey, color: colorOf(k), iv: au[aKey], dur: SP[k].duration,
          applies: log.filter(function (e) { return (e.type === 'apply' && e.spell === lk) || (ti === 1 && k === 'immolate' && e.type === 'hit' && e.spell === 'immolate'); }).map(function (e) { return e.t; }),
          consumes: ti === 1 ? log.filter(function (e) { return e.type === 'consume' && e.spell === k; }).map(function (e) { return e.t; }) : [],
          ticks: log.filter(function (e) { return e.type === 'tick' && e.spell === lk; }) };
      };
      var suffix = ti > 1 ? ' (target ' + ti + ')' : '';
      ['corruption', 'immolate', 'siphonLife'].forEach(function (k) {
        var p = part(k); if (p) lanes.push({ label: spellName(k) + suffix, icon: k, aKeys: [p.aKey], parts: [p] });
      });
      var banes = ['baneOfDoom', 'baneOfAgony'].map(part).filter(Boolean);
      if (banes.length) lanes.push({ label: (banes.length > 1 ? 'Bane (Doom / Agony)' : spellName(banes[0].k)) + suffix, icon: banes[0].k,
        aKeys: banes.map(function (p) { return p.aKey; }), parts: banes });
    });
    var fills = fillerLanes(r, log, D);                                 // round 323: the filler spell(s), one row each
    if (!lanes.length && !fills.length) return '';
    var axis = '';
    for (var s = 0; s <= D; s += 30) axis += '<span style="left:' + pos(s) + '">' + (s >= 60 ? Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) : s + 's') + '</span>';
    var rows = lanes.map(function (L) {
      // union of the parts' up-intervals (for uptime and gaps)
      var all = [];
      L.parts.forEach(function (p) { p.iv.forEach(function (x) { all.push([x[0], Math.min(D, x[1])]); }); });
      all.sort(function (a, b) { return a[0] - b[0]; });
      var iv = [];
      all.forEach(function (x) { var last = iv[iv.length - 1]; if (last && x[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], x[1]); else iv.push([x[0], x[1]]); });
      var up = iv.reduce(function (a, x) { return a + (x[1] - x[0]); }, 0);
      var avg = L.aKeys.reduce(function (a, k) { return a + ((r.uptimePct || {})[k] || 0); }, 0);
      // early refreshes: re-applied while the previous application still had time left (Conflagrate ends Immolate early)
      var early = 0, clipped = 0, marks = '', segs = '', ticks = '', applied = 0;
      L.parts.forEach(function (p) {
        var prevEnd = -1, events = p.applies.map(function (t) { return { t: t, a: 1 }; }).concat(p.consumes.map(function (t) { return { t: t, c: 1 }; }))
          .sort(function (a, b) { return a.t - b.t; });
        events.forEach(function (e) {
          if (e.c) { prevEnd = e.t; return; }
          var left = prevEnd - e.t, isEarly = left > 0.05;
          if (isEarly) { early++; clipped += left; }
          applied++;
          marks += '<i class="dapp' + (isEarly ? ' early' : '') + '" style="left:' + pos(e.t) + '" title="' + esc(clock(e.t) + ' ' + (p.k ? spellName(p.k) : L.label) + ' applied' + (isEarly ? ' — early refresh, ' + left.toFixed(1) + ' s were left' : '')) + '"></i>';
          prevEnd = e.t + p.dur;
        });
        segs += p.iv.map(function (x) {
          return '<b style="left:' + pos(x[0]) + ';width:' + ((100 * (Math.min(D, x[1]) - x[0]) / D).toFixed(3)) + '%;background:' + p.color + '" title="' + esc((p.k ? spellName(p.k) : L.label) + ' up ' + clock(x[0]) + ' – ' + clock(x[1])) + '"></b>';
        }).join('');
        ticks += p.ticks.map(function (e) { return '<s class="' + (e.crit ? 'crit' : '') + '" style="left:' + pos(e.t) + '" title="' + esc(clock(e.t) + ' ' + (p.k ? spellName(p.k) + ' ' : '') + 'tick ' + fmt(e.dmg) + (e.crit ? ' crit' : '')) + '"></s>'; }).join('');
      });
      var gaps = '', first = iv.length ? iv[0][0] : D, prev = first;
      iv.forEach(function (x) {
        if (x[0] > prev + 0.05) gaps += '<u style="left:' + pos(prev) + ';width:' + ((100 * (x[0] - prev) / D).toFixed(3)) + '%" title="' + esc('down ' + clock(prev) + ' – ' + clock(x[0]) + ' (' + (x[0] - prev).toFixed(1) + ' s)') + '"></u>';
        prev = Math.max(prev, x[1]);
      });
      if (prev < D - 0.05) gaps += '<u class="endgap" style="left:' + pos(prev) + ';width:' + ((100 * (D - prev) / D).toFixed(3)) + '%" title="' + esc('down for the last ' + (D - prev).toFixed(1) + ' s (near the end a DoT is only re-applied while it still pays off, see "DoTs at the end of the fight")') + '"></u>';
      return '<div class="dlabel">' + icon(L.icon, L.label) + ' ' + esc(L.label) + '</div>' +
        '<div class="dtrack">' + segs + gaps + ticks + marks + '<em style="left:' + pos(exT) + '"></em></div>' +
        '<span class="n" title="Uptime in fight #1 (from the first second of the fight)">' + fmt(100 * up / D, 1) + '%</span>' +
        '<span class="n meta" title="Average uptime over all ' + fmt(r.iterations) + ' fights">' + fmt(avg, 1) + '%</span>' +
        '<span class="n meta">' + applied + '×</span>' +
        '<span class="n' + (early ? '' : ' meta') + '" title="Re-applied while it still had time left: the rest of the old one is lost">' + (early ? early + ' (' + clipped.toFixed(1) + ' s)' : '–') + '</span>';
    }).join('');
    // Round 323 (user: "can you include the filler in the timelines?"): one row per filler spell, one block per cast of it
    // (its cast time or its channel, as long as it really ran), in the spell's school colour; marks under it = its hits / ticks.
    rows += fills.map(function (F) {
      var avgD = r.avgDuration || D, bs = (r.bySpell || {})[F.k], nm = rankedName(F.k, r.build);
      var segs = F.casts.map(function (c) {
        return '<b class="dfill" style="left:' + pos(c.a) + ';width:max(1.5px, calc(' + (100 * (c.b - c.a) / D).toFixed(3) + '% - 1px));background:' + F.color + (c.instant ? ';opacity:.5' : '') + '" title="' + esc(c.tip) + '"></b>';
      }).join('');
      var ticks = F.hits.map(function (e) { return '<s class="' + (e.crit ? 'crit' : '') + '" style="left:' + pos(e.t) + '" title="' + esc(clock(e.t) + ' ' + nm + ' ' + (e.type === 'tick' ? 'tick ' : 'hit ') + fmt(e.dmg) + (e.crit ? ' crit' : '')) + '"></s>'; }).join('');
      var allPct = bs && avgD > 0 ? 100 * bs.castTime / avgD : null;
      return '<div class="dlabel">' + icon(iconKeyOf(F.k), nm) + ' ' + esc(nm + ' (filler)') + '</div>' +
        '<div class="dtrack">' + segs + ticks + '<em style="left:' + pos(exT) + '"></em></div>' +
        '<span class="n" title="Share of fight #1 spent casting it (an instant counts its global cooldown)">' + fmt(100 * F.busy / D, 1) + '%</span>' +
        '<span class="n meta" title="' + esc(bs ? 'Average over all ' + fmt(r.iterations) + ' fights: ' + fmt(bs.casts, 1) + ' casts per fight, this share of the fight spent casting it' : 'No average for this spell') + '">' + (allPct != null ? fmt(allPct, 1) + '%' : '–') + '</span>' +
        '<span class="n meta" title="' + esc('Casts in fight #1' + (bs ? ' (' + fmt(bs.casts, 1) + ' per fight on average)' : '')) + '">' + F.casts.length + '×</span>' +
        '<span class="n meta" title="A filler is not refreshed: this column is for DoTs">–</span>';
    }).join('');
    return '<div class="wide"><h2>DoTs on the target · fight #1 (' + fmt(D, 1) + ' s)</h2><div class="dotchart">' +
      '<div class="dhead"></div><div class="daxis">' + axis + '</div><span class="dh">fight #1</span><span class="dh">all fights</span><span class="dh">applied</span><span class="dh">early refresh</span>' +
      rows + '</div><p class="meta">Coloured = DoT up; red = down after it was first applied (faint red at the end: not re-applied because it no longer paid off ' +
      'before the boss dies); ▲ = applied (orange ▲ = early refresh); tick marks under the bar (tall = crit); dashed line = execute phase (below ' + exPct + '%).' +
      (fills.length ? ' Filler rows (the spell you cast when nothing above it is needed): one block per cast, as long as its cast or channel (faded = an instant one); ' +
        'the marks under it are its hits or ticks (tall = crit). For these rows the two % columns show how much of the fight went into casting it, and "applied" counts its casts.' : '') + '</p></div>';
  }
  // Round 323: the build's filler spells (its priority's fillers, a filler with a condition too, in priority order) that it
  // really cast in fight #1, with every cast of that spell (also those from other entries, e.g. a Shadow Trance bolt) read
  // from the log as timelineBlock does: a channel lasts until it ends, is clipped or cut by pushback; a cast until it ends
  // (+ pushback delay); an instant its global cooldown. hits = its hits / ticks on the main target.
  function fillerLanes(r, log, D) {
    var b = r.build, seen = {}, keys = [];
    try {
      WL.expandGroups(b).forEach(function (a) {
        var A = WL.actionOf(a, b); if (!A || !(A.filler || A.preFiller)) return;
        var k = A.rule ? A.rule.spell : a === 'wrackDots' ? 'wrack' : a;
        if (WL.SPELLS[k] && !seen[k]) { seen[k] = 1; keys.push(k); }
      });
    } catch (x) { return []; }
    var ends = log.filter(function (e) { return e.type === 'clip' || e.type === 'recast' || e.type === 'pushback'; });
    return keys.map(function (k) {
      var casts = [], busy = 0;
      log.forEach(function (e) {
        if (e.type !== 'cast' || e.spell !== k) return;
        var instant = !e.channel && !(e.castTime > 1e-9), end = e.t + (e.channel || (e.castTime > 1e-9 ? e.castTime : (e.gcd != null ? e.gcd : 1.5)));
        // a channel that missed (or was resisted) never starts: only its global cooldown, drawn faded, not counted as casting time
        var miss = e.channel && log.some(function (x) { return x.type === 'miss' && x.spell === k && Math.abs(x.t - e.t) < 1e-6; });
        if (miss) {
          var mz = Math.min(e.t + (e.gcd != null ? e.gcd : 1.5), D);
          if (mz > e.t) casts.push({ a: e.t, b: mz, instant: true, tip: clock(e.t) + ' ' + spellName(k) + rankText(e) + ' missed: the channel did not start (its global cooldown)', miss: true });
          return;
        }
        ends.forEach(function (x) {
          if (x.spell !== k || x.t < e.t - 1e-9 || x.t > end + 1e-9) return;
          if (x.type === 'pushback') { if (x.delay) end += x.delay; else if (x.cut) end -= x.cut; }
          else if (e.channel && x.t < end) end = x.t;
        });
        var a = Math.max(0, e.t), z = Math.min(end, D); if (z <= a) return;
        casts.push({ a: a, b: z, instant: instant, tip: clock(e.t) + ' ' + spellName(k) + rankText(e) + (e.precast != null ? ' (precast)' : e.channel ? ' (channel, ' + (z - a).toFixed(2) + ' s)' :
          !instant ? ' (' + (z - a).toFixed(2) + ' s cast)' : ' (instant' + (e.trance ? ', Shadow Trance' : '') + ')'), miss: false });
      });
      casts.forEach(function (c, i) {                                   // the log's times are rounded to 1 ms: never into the next cast
        var nx = casts[i + 1]; if (nx && c.b > nx.a) c.b = Math.max(c.a, nx.a);
        if (!c.miss) busy += c.b - c.a;
      });
      return { k: k, color: schoolColor(k, b), casts: casts, busy: busy,
        hits: log.filter(function (e) { return (e.type === 'hit' || e.type === 'tick') && e.spell === k && e.dmg != null; }) };
    }).filter(function (F) { return F.casts.length; });
  }

  // ---------- round 44: edit a copy / compare two builds ----------
  function editFromResults(key) {
    var src = WL.BUILDS.filter(function (b) { return b.key === key; })[0]; if (!src) return;
    edStart(src); $('editor').open = true;
    edMsg(src.custom ? 'Editing "' + src.short + '" — press "' + addTxt(1) + '" when done, or "' + addTxt(2) + '" to keep it as a second build.' : 'Loaded a copy of "' + src.short + '" — change it and press "' + addTxt() + '".');
    $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Compare two builds (round 44; round 110, user: one entry per build + a race list per side instead of one entry per
  // build × race, and most of what a build's details show, side by side: numbers, damage per source, uptimes, stats,
  // races, talents, priority, DPS spread). A = accent colour, B = teal, everywhere.
  function compareFrom(rid) {
    var key = rid.split('|')[0], race = rid.split('|')[1];
    renderCompareOptions();
    $('cmpA').value = key; cmpRaceOptions('A');
    var bestOfA = bestRow(key);
    $('cmpAR').value = bestOfA && bestOfA.race === race ? 'best' : race;
    if ($('cmpB').value === key) {                      // pick the best other build as B
      var other = cmpBuilds().filter(function (x) { return x.build.key !== key; })[0];
      if (other) { $('cmpB').value = other.build.key; cmpRaceOptions('B'); }
    }
    $('compare').open = true; renderCompare();
    $('compare').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function cmpBuilds() {             // every build's best row, best first (hidden builds too)
    var by = {};
    results.forEach(function (r) { if (!isBase(r) && (!by[r.build.key] || r.dps > by[r.build.key].dps)) by[r.build.key] = r; });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.dps - x.dps; });
  }
  // The race list of one side: "Best race" (default), every race with its DPS, the no-race baseline.
  function cmpRaceOptions(side) {
    var sel = $('cmp' + side + 'R'), key = $('cmp' + side).value, was = sel.value || 'best';
    var rows = results.filter(function (r) { return r.build.key === key; }).sort(function (x, y) { return isBase(x) - isBase(y) || y.dps - x.dps; });
    var top = rows.filter(function (r) { return !isBase(r); })[0];
    sel.innerHTML = (top ? '<option value="best">Best race (' + esc(WL.RACES[top.race].name) + ')</option>' : '') + rows.map(function (r) {
      return '<option value="' + r.race + '">' + esc(WL.RACES[r.race].name) + (isBase(r) ? ' (baseline)' : '') + ' · ' + fmt(r.dps, 1) + '</option>'; }).join('');
    sel.value = was === 'best' || rows.some(function (r) { return r.race === was; }) ? was : 'best';
  }
  function renderCompareOptions() {
    var a = $('cmpA').value, b = $('cmpB').value, tops = cmpBuilds();
    var opts = tops.map(function (r) { return '<option value="' + esc(r.build.key) + '">' + split(r.build) + ' ' + esc(r.build.short) + (r.build.custom ? ' (yours)' : '') + ' · ' + fmt(r.dps, 1) + '</option>'; }).join('');
    $('cmpA').innerHTML = opts; $('cmpB').innerHTML = opts;
    var has = function (v) { return tops.some(function (r) { return r.build.key === v; }); };
    $('cmpA').value = has(a) ? a : (tops[0] ? tops[0].build.key : '');
    $('cmpB').value = has(b) ? b : (tops[1] ? tops[1].build.key : $('cmpA').value);
    cmpRaceOptions('A'); cmpRaceOptions('B');
    if ($('compare').open) renderCompare();
  }
  function cmpRow(side) {
    var key = $('cmp' + side).value, rv = $('cmp' + side + 'R').value;
    return rv && rv !== 'best' ? results.filter(function (r) { return r.build.key === key && r.race === rv; })[0] : bestRow(key);
  }
  function renderCompare() {
    var A = cmpRow('A'), B = cmpRow('B'), out = $('cmpOut');
    if (!A || !B) { out.innerHTML = '<p class="meta">Run the sim first, then pick two builds.</p>'; return; }
    var tone = function (x, eps) { return Math.abs(x) < (eps || 0.005) ? '--muted' : x > 0 ? '--good' : '--bad'; };
    var dd = function (a, b, d) { if (!(a > 0)) return ''; var x = (b / a - 1) * 100; return '<span style="color:var(' + tone(x) + ')">' + (x > 0 ? '+' : '') + x.toFixed(d == null ? 2 : d) + '%</span>'; };
    var diff = function (x, d, unit) { if (+x.toFixed(d || 0) === 0) x = 0;   // no "-0"
      return '<span style="color:var(' + tone(x, 0.5 * Math.pow(10, -(d || 0))) + ')">' + (x > 0 ? '+' : '') + fmt(x, d || 0) + (unit || '') + '</span>'; };
    var raceOf = function (r) { return (isBase(r) ? '<span class="norace">–</span>' : icon('race_' + r.race, WL.RACES[r.race].name)) + ' ' + esc(WL.RACES[r.race].name) + (isBase(r) ? ' — baseline' : ''); };
    var nm = function (r) { return '<span class="split">' + split(r.build) + '</span>' + esc(r.build.short) + ' <span class="meta">' + raceOf(r) + '</span>'; };
    var dA = A.avgDuration || A.firstFight.duration, dB = B.avgDuration || B.firstFight.duration;
    var th = '<th class="n a">A</th><th class="n b">B</th>';
    var h = '<div class="cmpgrid">';

    // ---- headline ----
    h += '<div class="cmphead"><div><h2>A</h2><div class="bname">' + nm(A) + '</div><div class="dps"><b>' + fmt(A.dps, 1) + '</b> <span class="meta">±' + fmt(A.dpsErr, 1) + ' DPS</span></div></div>' +
      '<div class="b"><h2>B</h2><div class="bname">' + nm(B) + '</div><div class="dps"><b>' + fmt(B.dps, 1) + '</b> <span class="meta">±' + fmt(B.dpsErr, 1) + ' DPS</span> ' + dd(A.dps, B.dps) + '</div></div></div>';

    h += '<!--verdict-->';                                  // filled in below, once the damage per source is known

    // ---- numbers ----
    var row = function (label, a, b, d) { return '<tr><td>' + esc(label) + '</td><td class="n">' + a + '</td><td class="n">' + b + '</td><td class="n">' + (d || '') + '</td></tr>'; };
    var num = function (label, a, b, dec, pct) { return a == null || b == null ? '' : row(label, fmt(a, dec), fmt(b, dec), pct ? dd(a, b) : diff(b - a, dec)); };
    var mA = A.mana || {}, mB = B.mana || {}, wA = weights[A.build.key], wB = weights[B.build.key], exP = A.execPct != null ? A.execPct : 35;
    var pets = function (r) { return esc((PET_NAMES[r.build.pet] || '–') + ' / ' + (PET_NAMES[r.build.sacrifice] || '–')); };
    // DPS from your own spells / the pet / procs and items, and the crit and miss rate of your own spells (round 115)
    var part = function (r, d) {
      var o = { you: 0, pet: 0, other: 0, ev: 0, crit: 0, att: 0, miss: 0 };
      Object.keys(r.bySpell).forEach(function (k) {
        var x = r.bySpell[k], bk = baseKey(k), g = bk.indexOf('pet:') === 0 ? 'pet' : bk === 'touchOfTheGrave' || bk.indexOf('item:') === 0 ? 'other' : 'you';
        o[g] += x.dmg / d;
        if (g === 'you') { o.ev += x.hits + x.ticks; o.crit += x.crits + x.tickCrits; o.att += x.landed + x.misses; o.miss += x.misses; }
      });
      o.critPct = o.ev ? 100 * o.crit / o.ev : null; o.missPct = o.att ? 100 * o.miss / o.att : null;
      return o;
    };
    var pA = part(A, dA), pB = part(B, dB);
    h += '<div><h2>Numbers</h2><div class="scroll"><table class="cmpt"><thead><tr><th></th>' + th + '<th class="n">B vs A</th></tr></thead><tbody>' +
      num('DPS (' + fmt(A.iterations) + ' fights)', A.dps, B.dps, 1, true) +
      (A.dpsPre != null && B.dpsPre != null ? num('DPS above ' + exP + '% boss health', A.dpsPre, B.dpsPre, 1, true) + num('DPS in execute', A.dpsExec, B.dpsExec, 1, true) : '') +
      num('Median fight', A.dpsMedian, B.dpsMedian, 1, true) + num('Worst fight', A.dpsMin, B.dpsMin, 0, true) + num('Best fight', A.dpsMax, B.dpsMax, 0, true) +
      num('Spread between fights (1 SD)', A.dpsSd, B.dpsSd, 1) +
      num('DPS from your own spells', pA.you, pB.you, 1, true) +
      (pA.pet > 0.05 || pB.pet > 0.05 ? num('DPS from the pet (melee, spells, Demonic Brand)', pA.pet, pB.pet, 1) : '') +
      (pA.other > 0.05 || pB.other > 0.05 ? num('DPS from procs and items', pA.other, pB.other, 1) : '') +
      num('Crit % of your hits and ticks', pA.critPct, pB.critPct, 1) + num('Miss % of your casts', pA.missPct, pB.missPct, 1) +
      num('Threat per second', A.tps, B.tps, 1, true) +
      num('Life Taps per fight', A.lifeTaps, B.lifeTaps, 1) + num('Time spent Life Tapping (% of the fight)', mA.tapTimePct, mB.tapTimePct, 1) +
      num('Lowest mana in any fight', A.minMana, B.minMana, 0) +
      num('Mana from Spirit per fight (5-second rule)', mA.spiritRegenAvg, mB.spiritRegenAvg, 0) +
      (mA.harvest || mB.harvest ? num('Mana from Soul Harvest per fight', mA.harvest ? mA.harvest.manaAvg : 0, mB.harvest ? mB.harvest.manaAvg : 0, 0) : '') +   // round 330 [A140]
      (A.health && B.health ? num('Health spent on Life Tap per fight', A.health.tapAvg, B.health.tapAvg, 0) + num('Lowest health in any fight', A.health.min, B.health.min, 0) +
        (A.health.blockedSecAvg > 0.05 || B.health.blockedSecAvg > 0.05 ? num('Waiting for health to Life Tap (s per fight)', A.health.blockedSecAvg, B.health.blockedSecAvg, 1) : '') : '') +
      (A.clipped > 0.05 || B.clipped > 0.05 ? num('Channels clipped per fight', A.clipped, B.clipped, 1) : '') +
      (mA.idleSecAvg > 0.05 || mB.idleSecAvg > 0.05 ? num('Idle time per fight (s)', mA.idleSecAvg, mB.idleSecAvg, 1) : '') +
      (A.build.pet || B.build.pet ? row('Fights where the pet ran out of mana', A.build.pet ? fmt(mA.petOomFightsPct, 0) + '%' : '–', B.build.pet ? fmt(mB.petOomFightsPct, 0) + '%' : '–') : '') +
      row('Pet / sacrificed', pets(A), pets(B)) + row('Weapon stone', esc(stoneText(A.build)), esc(stoneText(B.build))) +
      '</tbody></table></div></div>';

    // ---- stats used in the fight + stat weights ----
    var pctOf = function (m) { return (m - 1) * 100; }, sA = A.stats, sB = B.stats;
    var st = [['Intellect', sA.int, sB.int, 0], ['Spirit', sA.spi, sB.spi, 0], ['Stamina', sA.sta, sB.sta, 0], ['Maximum mana', sA.maxMana, sB.maxMana, 0],
      ['Spell power', sA.sp, sB.sp, 0], ['Shadow spell power', sA.sp + sA.schoolSp.shadow, sB.sp + sB.schoolSp.shadow, 0, 1], ['Fire spell power', sA.sp + sA.schoolSp.fire, sB.sp + sB.schoolSp.fire, 0, 1],   // round 279: totals
      ['Hit chance %', sA.hitPct, sB.hitPct, 1], ['Crit % (every spell)', sA.critPct, sB.critPct, 2], ['Haste %', sA.hastePct, sB.hastePct, 1, 1],
      ['Spell Pierce', sA.pierce, sB.pierce, 0, 1], ['Spell Penetration', sA.spellPen, sB.spellPen, 0, 1],
      ['Shadow damage % (auras)', pctOf(sA.mult.shadow), pctOf(sB.mult.shadow), 1, 1], ['Fire damage % (auras)', pctOf(sA.mult.fire), pctOf(sB.mult.fire), 1, 1],
      ['All damage % (auras)', pctOf(sA.mult.all), pctOf(sB.mult.all), 1, 1]];
    h += '<div><h2>Stats used in the fight</h2><div class="scroll"><table class="cmpt"><thead><tr><th></th>' + th + '<th class="n">B − A</th></tr></thead><tbody>' +
      st.filter(function (s) { return !s[4] || Math.abs(s[1]) > 1e-9 || Math.abs(s[2]) > 1e-9; }).map(function (s) { return num(s[0], s[1], s[2], s[3]); }).join('') +
      (wA && wB ? STATS.filter(function (s) { return wA.w[s.k] != null && wB.w[s.k] != null; }).map(function (s) {   // round 211: a weight not chosen is left out
        var ea = s.k === 'sp' ? wA.w.sp.toFixed(2) + ' DPS' : (wA.w[s.k] / wA.w.sp).toFixed(1) + ' SP', eb = s.k === 'sp' ? wB.w.sp.toFixed(2) + ' DPS' : (wB.w[s.k] / wB.w.sp).toFixed(1) + ' SP';
        return row('Weight of ' + s.unit, ea, eb);
      }).join('') : '') + '</tbody></table></div><p class="meta">' + (listMode(runCfg || cfg) ? 'Same buffs and consumables for both; each build wears its own gear list, so the gear can differ too. The other differences come from talents, race, pet and weapon stone.'   // round 390
        : 'Same gear, buffs and consumables for both: the differences come from talents, race, pet and weapon stone.') +
      (wA && wB ? ' Stat weights are measured on each build\'s best race.' : '') + '</p></div>';

    // ---- damage per source ----
    var src = {}; Object.keys(A.bySpell).concat(Object.keys(B.bySpell)).forEach(function (k) { if ((A.bySpell[k] || {}).dmg || (B.bySpell[k] || {}).dmg) src[k] = 1; });
    var tot = function (r) { return Object.keys(r.bySpell).reduce(function (a, k) { return a + r.bySpell[k].dmg; }, 0); }, tA = tot(A), tB = tot(B);
    var dps = function (r, k, d) { return r.bySpell[k] ? r.bySpell[k].dmg / d : 0; };
    var list = Object.keys(src).sort(function (x, y) { return Math.max(dps(A, y, dA), dps(B, y, dB)) - Math.max(dps(A, x, dA), dps(B, x, dB)); });
    var maxD = list.reduce(function (m, k) { return Math.max(m, dps(A, k, dA), dps(B, k, dB)); }, 1e-9);
    var cell = function (r, k, f) { var x = r.bySpell[k]; return '<td class="n">' + (x ? f(x) : '–') + '</td>'; };
    // round 384: the rank each build casts; two different ones: both tooltips, the plain name
    var ofAB = function (k, f) { return [A, B].filter(function (r) { return r.bySpell[k]; }).map(function (r) { return f(r.build); }).filter(function (x, i, a) { return a.indexOf(x) === i; }); };
    var tipAB = function (k) { return ofAB(k, function (b) { return spellTipByKey(baseKey(k), b); }).join('<hr>'); };
    var nameAB = function (k) { var n = ofAB(k, function (b) { return rankedName(k, b); }); return n.length === 1 ? n[0] : spellName(k); };
    var casts = function (x) { return x.casts ? fmt(x.casts, 1) : '–'; };
    var critPct = function (x) { var ev = x.hits + x.ticks; return ev ? fmt(100 * (x.crits + x.tickCrits) / ev, 1) : '–'; };
    var perCast = function (x) { return x.casts && x.dmg ? fmt(x.dmg / x.casts, 0) : '–'; };
    h += '<div class="wide"><h2>Damage per source (average per fight)</h2><div class="scroll"><table class="cmpt"><thead><tr><th>Source</th>' +
      '<th class="n a">A DPS</th><th class="n a">A %</th><th title="Top bar = A, bottom bar = B; the longest bar is the biggest source of either build">A / B</th><th class="n b">B DPS</th><th class="n b">B %</th><th class="n">B − A</th>' +
      '<th class="n a">A casts</th><th class="n b">B casts</th><th class="n a">A crit %</th><th class="n b">B crit %</th><th class="n a">A dmg / cast</th><th class="n b">B dmg / cast</th></tr></thead><tbody>' +
      list.map(function (k) {
        var a = dps(A, k, dA), b = dps(B, k, dB);
        return '<tr><td><span class="sw" style="background:' + colorOf(k) + '"></span>' + icon(iconKeyOf(k), spellName(k), '', tipAB(k)) + ' ' + esc(nameAB(k)) + '</td>' +
          '<td class="n">' + (a ? fmt(a, 1) : '–') + '</td><td class="n">' + (a ? fmt(100 * A.bySpell[k].dmg / tA, 1) : '–') + '</td>' +
          '<td><span class="twin"><i style="width:' + (100 * a / maxD).toFixed(1) + '%"></i><i class="b" style="width:' + (100 * b / maxD).toFixed(1) + '%"></i></span></td>' +
          '<td class="n">' + (b ? fmt(b, 1) : '–') + '</td><td class="n">' + (b ? fmt(100 * B.bySpell[k].dmg / tB, 1) : '–') + '</td><td class="n">' + diff(b - a, 1) + '</td>' +
          cell(A, k, casts) + cell(B, k, casts) + cell(A, k, critPct) + cell(B, k, critPct) + cell(A, k, perCast) + cell(B, k, perCast) + '</tr>'; }).join('') +
      '<tr><td><b>Total</b></td><td class="n"><b>' + fmt(A.dps, 1) + '</b></td><td class="n">100.0</td><td></td><td class="n"><b>' + fmt(B.dps, 1) + '</b></td><td class="n">100.0</td><td class="n">' + diff(B.dps - A.dps, 1) + '</td><td colspan="6"></td></tr>' +
      '</tbody></table></div></div>';

    // ---- verdict: is the gap real, and where does it come from (round 115) ----
    var gap = B.dps - A.dps, gapPct = (B.dps / A.dps - 1) * 100, margin = Math.sqrt(A.dpsErr * A.dpsErr + B.dpsErr * B.dpsErr), clear = Math.abs(gap) > margin;
    var swings = list.map(function (k) { return { k: k, x: dps(B, k, dB) - dps(A, k, dA) }; }).filter(function (o) { return Math.abs(o.x) >= 0.5; });
    var top3 = function (sign) {
      return swings.filter(function (o) { return sign * o.x > 0; }).sort(function (p, q) { return sign * (q.x - p.x); }).slice(0, 3)
        .map(function (o) { return esc(spellName(o.k)) + ' ' + diff(o.x, 1); }).join(' · ');
    };
    var verdict = '<div class="wide cmpverdict"><p><b>' + (Math.abs(gap) < 0.05 ? 'A and B are level' : 'B is ' + fmt(Math.abs(gap), 1) + ' DPS (' + Math.abs(gapPct).toFixed(2) + '%) ' + (gap > 0 ? 'ahead of' : 'behind') + ' A') + '</b> — ' +
      (clear ? 'a clear difference' : 'too close to call') + ': together the two results are good to about ±' + fmt(margin, 1) + ' DPS' +
      (clear ? '.' : '. More fights per combo (Fight &amp; pets) would narrow that.') + '</p>' +
      (swings.length ? '<p class="meta">Where B gains: ' + (top3(1) || '–') + '<br>Where B loses: ' + (top3(-1) || '–') + '</p>' : '') + '</div>';

    // ---- where the time goes: seconds per fight spent on each spell (cast, channel or GCD), Life Tap, idle (round 115) ----
    var tk = {}; [A, B].forEach(function (r) { Object.keys(r.bySpell).forEach(function (k) { if (r.bySpell[k].castTime > 0.05 && k.indexOf('pet:') !== 0) tk[k] = 1; }); });
    var secs = function (r, k) { return r.bySpell[k] && r.bySpell[k].castTime ? r.bySpell[k].castTime : 0; };
    var trow = Object.keys(tk).map(function (k) { return { name: spellName(k), k: k, a: secs(A, k), b: secs(B, k) }; });
    trow.push({ name: 'Life Tap', k: 'lifeTap', a: (mA.tapTimePct || 0) / 100 * dA, b: (mB.tapTimePct || 0) / 100 * dB });
    trow = trow.filter(function (x) { return x.a > 0.05 || x.b > 0.05; }).sort(function (x, y) { return Math.max(y.a, y.b) - Math.max(x.a, x.b); });
    if (mA.idleSecAvg > 0.05 || mB.idleSecAvg > 0.05) trow.push({ name: 'Idle (moving, waiting)', a: mA.idleSecAvg || 0, b: mB.idleSecAvg || 0 });
    var maxT = trow.reduce(function (m, x) { return Math.max(m, x.a, x.b); }, 1e-9);
    h += '<div><h2>Where the time goes (seconds per fight)</h2><div class="scroll"><table class="cmpt"><thead><tr><th>Spent on</th><th title="Top bar = A, bottom bar = B">A / B</th>' + th + '<th class="n">B − A</th></tr></thead><tbody>' +
      trow.map(function (x) {
        return '<tr><td>' + (x.k ? '<span class="sw" style="background:' + colorOf(x.k) + '"></span>' + icon(iconKeyOf(x.k), x.name) + ' ' : '') + esc(x.name) + '</td>' +
          '<td><span class="twin"><i style="width:' + (100 * x.a / maxT).toFixed(1) + '%"></i><i class="b" style="width:' + (100 * x.b / maxT).toFixed(1) + '%"></i></span></td>' +
          '<td class="n">' + (x.a > 0.05 ? fmt(x.a, 1) : '–') + '</td><td class="n">' + (x.b > 0.05 ? fmt(x.b, 1) : '–') + '</td><td class="n">' + diff(x.b - x.a, 1) + '</td></tr>'; }).join('') +
      '<tr><td><b>Fight length</b></td><td></td><td class="n">' + fmt(dA, 1) + '</td><td class="n">' + fmt(dB, 1) + '</td><td></td></tr>' +
      '</tbody></table></div><p class="meta">Cast time, channel time, or the global cooldown for instants. DoTs count the time to cast them, not how long they tick.</p></div>';

    // ---- buff & debuff uptime ----
    var uA = A.uptimePct || {}, uB = B.uptimePct || {}, up = {};
    [uA, uB].forEach(function (u) { Object.keys(u).forEach(function (k) { if (u[k] > 0.05) up[k] = 1; }); });
    var grp = '';
    h += '<div><h2>Buff &amp; debuff uptime (average of all fights)</h2>' + (Object.keys(up).length ? '<div class="cmpup"><span></span><span></span><span class="ch a">A</span><span class="ch b">B</span><span class="ch">B − A</span>' +
      auraKeys(up).map(function (k) {
        var ai = auraInfo(k), g = ai ? ai[2] : 'you', head = g !== grp ? '<span class="uhead">' + (g === 'boss' ? 'On the boss' : g === 'extra' ? 'On the extra targets' : 'On you') + '</span>' : '';
        var a = uA[k] || 0, b = uB[k] || 0; grp = g;
        return head + '<span class="ulabel">' + icon(ai ? ai[1] : '', auraName(k)) + ' ' + esc(auraName(k)) + '</span>' +
          '<span class="twin"><i style="width:' + Math.min(100, a).toFixed(1) + '%"></i><i class="b" style="width:' + Math.min(100, b).toFixed(1) + '%"></i></span>' +
          '<span class="n">' + (a ? fmt(a, 1) + '%' : '–') + '</span><span class="n">' + (b ? fmt(b, 1) + '%' : '–') + '</span><span class="n">' + diff(b - a, 1) + '</span>';
      }).join('') + '</div>' : '<p class="meta">Nothing tracked for these two builds.</p>') + '</div>';

    // ---- races ----
    var rowsOf = function (r) { var by = {}; results.forEach(function (x) { if (x.build.key === r.build.key) by[x.race] = x; }); return by; };
    var rA = rowsOf(A), rB = rowsOf(B), topOf = function (by) { return Math.max.apply(null, WL.RACE_KEYS.map(function (k) { return by[k] ? by[k].dps : 0; })); }, tRA = topOf(rA), tRB = topOf(rB);
    var raceDps = function (x, topDps, me) { return !x ? '–' : (me ? '<b>' : '') + fmt(x.dps, 1) + (me ? '</b>' : '') + ' <span class="meta">' + (isBase(x) ? '' : x.dps >= topDps - 1e-9 ? 'best' : ((x.dps / topDps - 1) * 100).toFixed(2) + '%') + '</span>'; };
    h += '<div><h2>Races</h2><div class="scroll"><table class="cmpt"><thead><tr><th>Race</th>' + th + '<th class="n">B vs A</th></tr></thead><tbody>' +
      WL.SIM_RACE_KEYS.filter(function (k) { return rA[k] || rB[k]; }).map(function (k) {
        var base = k === WL.BASELINE_RACE;
        return '<tr><td>' + (base ? '<span class="norace">–</span>' : icon('race_' + k, WL.RACES[k].name)) + ' ' + esc(WL.RACES[k].name) + (base ? ' <span class="meta">baseline</span>' : '') + '</td>' +
          '<td class="n">' + raceDps(rA[k], tRA, A.race === k) + '</td><td class="n">' + raceDps(rB[k], tRB, B.race === k) + '</td><td class="n">' + (rA[k] && rB[k] ? dd(rA[k].dps, rB[k].dps) : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="meta">Bold = the rows compared above. Next to each number: how far that race is behind the build\'s best race.</p></div>';

    // ---- talents ----
    var keys = {}; Object.keys(A.build.talents).concat(Object.keys(B.build.talents)).forEach(function (k) { keys[k] = 1; });
    var tdiff = WL.TALENTS.filter(function (t) { return keys[t.key] && (A.build.talents[t.key] || 0) !== (B.build.talents[t.key] || 0); });
    h += '<div><h2>Talents that differ · ' + split(A.build) + ' vs ' + split(B.build) + '</h2>' + (tdiff.length ? '<div class="scroll"><table class="cmpt cmptal"><thead><tr><th>Talent</th>' + th + '</tr></thead><tbody>' +
      tdiff.map(function (t) { var a = A.build.talents[t.key] || 0, b = B.build.talents[t.key] || 0;
        return '<tr><td>' + icon('talent_' + t.key, t.name, '', talentTip(t, Math.max(a, b))) + ' ' + esc(t.name) + ' <span class="meta">' + esc(WL.TREES[t.tree].name) + '</span></td>' +
          '<td class="n' + (a > b ? ' more' : '') + '">' + a + '/' + t.ranks + '</td><td class="n' + (b > a ? ' more' : '') + '">' + b + '/' + t.ranks + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="meta">Same talents.</p>') + '</div>';
    h += '<div class="wide"><details class="cmpfold"><summary>Full talent trees of both builds</summary><div class="cmp2"><div><b class="cmptag">A</b> ' + split(A.build) + treesHtml(A.build) + '</div>' +
      '<div><b class="cmptag b">B</b> ' + split(B.build) + treesHtml(B.build) + '</div></div></details></div>';   // the fold sits in the talents card

    // ---- priority lists side by side ----
    var ra = shownRotation(A.build, runCfg), rb = shownRotation(B.build, runCfg);
    var lst = function (rot, other, bd) { return '<ol class="cmprot">' + rot.map(function (a) { return '<li' + (other.indexOf(a) < 0 ? ' class="only"' : '') + '>' + icon(actIcon(a, bd), actLabel(a, bd), '', actionTip(a, bd)) + ' ' + esc(actLabel(a, bd)) + '</li>'; }).join('') + '</ol>'; };
    h += '<div class="wide"><h2>Priority (highlighted = only in that build)</h2><div class="cmp2"><div><b class="cmptag">A</b>' + lst(ra, rb, A.build) + '</div><div><b class="cmptag b">B</b>' + lst(rb, ra, B.build) + '</div></div></div>';

    // ---- DPS spread ----
    h += histBlock(A, 'A · ') + histBlock(B, 'B · ');
    out.innerHTML = h.replace('<!--verdict-->', verdict) + '</div>';
  }

  // ---------- gear sets (round 44) are gone (round 115, user: "we dont need 2 settings for basically the same thing") ----------
  // Presets took their place, in the quick-setup bar. Gear sets saved in this browser before are not lost: they are listed
  // in the preset list as "Your gear sets (gear only)" and still change nothing but the Sheet (gear) values.
  var userGear = [];
  try { userGear = JSON.parse(localStorage.getItem('wfs.gearSets') || '[]') || []; } catch (e) { userGear = []; }

  function kv(k, v) { return '<span>' + esc(k) + '</span><span class="n">' + v + '</span>'; }
  function clock(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }

  // ---------- reset buttons (two clicks — no confirm() in artifacts: the first click arms the button for 3 s) ----------
  var resetTimers = {};
  function armed(id) {                  // true on the confirming second click
    var btn = $(id), label = btn.getAttribute('data-label') || 'Reset to defaults';
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed'); btn.textContent = btn.getAttribute('data-armed') || 'Click again to reset';
      resetTimers[id] = setTimeout(function () { btn.classList.remove('armed'); btn.textContent = label; }, 3000);
      return false;
    }
    clearTimeout(resetTimers[id]); btn.classList.remove('armed'); btn.textContent = label;
    return true;
  }
  // Stats panel: gear values, race, crit option, Engineering. The right-hand tabs are left alone.
  function resetStats() {
    if (!armed('resetStats')) return;
    var D = WL.pageDefaultConfig();
    cfg.gear = D.gear; cfg.professions = D.professions; cfg.gearMode = D.gearMode; gb().on = false;   // round 211: back to Pre-BiS (the page's default gear)
    initSettings();                     // refills every input from cfg; the race list starts at its first entry
    $('t_race').value = WL.RACE_KEYS[0]; renderTotals(); markDirty();
    $('runMeta').textContent = 'Stats reset to the defaults — press Sim! to simulate.';
  }
  // Round 177 (user: a "Restore defaults" button): every setting back to the default — stats, buffs, debuffs, consumables, fight
  // and pets, options (cheat mode too); the gear builder is switched off (its items stay). Builds, presets and the layout stay.
  function resetAll() {
    if (!armed('resetAll')) return;
    var D = WL.pageDefaultConfig();
    Object.keys(D).forEach(function (k) { cfg[k] = D[k]; });
    gb().on = false; if (!D.gearMode) cfg.gearMode = null;   // round 211: Pre-BiS (the page's default gear)
    initSettings(); $('t_race').value = WL.RACE_KEYS[0]; renderTotals(); markDirty();
    presetMsg('Defaults restored — press Sim!', false, 'Every setting is back to the default (stats, buffs, debuffs, consumables, fight and pets, cheat mode; the gear builder is off). Press Sim!');
  }
  // Right-hand tabs (buffs & debuffs, consumables, fight & pets). The Stats panel is left alone.
  function resetSide() {
    if (!armed('resetSide')) return;
    var D = WL.pageDefaultConfig(), race = $('t_race').value;
    ['buffs', 'debuffs', 'consumables', 'fight', 'options', 'pets', 'petSpPct'].forEach(function (k) { cfg[k] = D[k]; });
    cfg.combat.bossArmor = D.combat.bossArmor; cfg.combat.targetResist = D.combat.targetResist; cfg.combat.levelResist = D.combat.levelResist; cfg.combat.resistModel = D.combat.resistModel;
    cfg.itemSummons = D.itemSummons;   // round 342: Count item summons is in Fight & pets
    initSettings();                     // rebuilds the check boxes and refills every input from cfg
    $('t_race').value = race; renderTotals(); markDirty();
    $('runMeta').textContent = 'Buffs, debuffs, consumables and fight settings reset to the defaults — press Sim! to simulate.';
  }

  // ---------- W8: share settings as a code ----------
  function codeMsg(s, bad) { $('codeMsg').textContent = s; $('codeMsg').style.color = bad ? 'var(--bad)' : ''; }
  function makeCode() { readSettings(); $('codeBox').value = WL.encodeSettings(cfg); codeMsg('Settings code for the current settings (' + $('codeBox').value.length + ' characters). Copy it to keep or share it.'); }
  // Build code of a build on the sheet, or of the build that is open in the editor (round 115).
  function makeBuildCode() {
    var v = $('ioBuild').value, b = v === '__editor' ? ed.b : WL.BUILDS.filter(function (x) { return x.key === v; })[0];
    if (!b) { codeMsg('Pick a build first.', true); return; }
    $('codeBox').value = WL.encodeBuild(b);
    codeMsg('Build code for "' + b.short + '" (' + $('codeBox').value.length + ' characters). Copy it to keep or share it.');
  }
  function copyCode() {
    if (!$('codeBox').value) makeCode();
    var box = $('codeBox');
    var fallback = function () { box.focus(); box.select(); codeMsg('Selected — press Ctrl+C to copy.'); };
    try { navigator.clipboard.writeText(box.value).then(function () { codeMsg('Copied.'); }, fallback); } catch (e) { fallback(); }
  }
  // There are two kinds of code: settings (WFS1:…, this box) and builds (WFB1:…, the build editor's box). A code pasted
  // into the other box is loaded where it belongs instead of being refused (round 102, user).
  function codeKind(v) {
    v = String(v || '').trim();
    return v.indexOf(WL.BUILD_CODE_PREFIX) === 0 ? 'build' : v.indexOf(WL.SETTINGS_CODE_PREFIX) === 0 ? 'settings' : v.indexOf(WL.GEAR_CODE_PREFIX) === 0 ? 'gear' : null;
  }
  var NOT_A_CODE = 'That is not a code: settings codes start with WFS1:, build codes with WFB1:, gear codes with WFG1:.';
  function applySettingsCode(code) {                     // returns the text that says what was loaded
    var o = WL.decodeSettings(code), unknown = WL.applySettings(cfg, o);
    initSettings(); markDirty();
    return WL.describeSettings(o) + '. Press Sim! to simulate.' + (unknown.length ? ' Ignored (not in this version): ' + unknown.join(', ') + '.' : '');
  }
  function loadCode() {
    var v = $('codeBox').value;
    if (!codeKind(v) && armTakes(v)) { codeMsg(''); return; }              // round 299: an armory link
    if (!codeKind(v)) { codeMsg(v.trim() ? NOT_A_CODE : 'Paste a code first.', true); return; }
    try {
      if (codeKind(v) === 'build') {
        var d = edLoadBuild(WL.decodeBuild(v));
        $('edCode').value = v.trim(); $('editor').open = true;
        edMsg('Build code loaded' + (d.migrated ? ' (' + d.migrated.join('; ') + ')' : '') + (WL.validateBuild(d).length ? ' — see the checks.' : ' — press "' + addTxt() + '" to simulate it.'));
        codeMsg('Build code loaded: "' + d.short + '" is now open in the build editor below.');
        $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (codeKind(v) === 'gear') {                                    // a gear code (round 148): into the gear builder
        codeMsg(gbLoadCode(v) + ' See the gear builder at the bottom of the page.'); return;
      }
      codeMsg('Loaded: ' + applySettingsCode(v));
    } catch (e) { codeMsg(e.message, true); }
  }

  // ---------- W7: build editor (custom builds) ----------
  var ed = { editing: null, b: null };
  // "Add to the priority" dropdown (round 57): categories and short names.
  var ACTION_GROUPS = [
    ['Curses & DoTs', ['curseOfElements', 'curseOfExhaustion', 'bane', 'baneOfAgony', 'corruption', 'siphonLife', 'immolate']],
    ['Multi-target', ['multiDot', 'shadowBoltSpread']],
    ['Cooldowns & procs', ['shadowTrance', 'isbUpkeep', 'deathCoil', 'deathCoilFinisher', 'conflagrate', 'conflagrateExpire', 'conflagrateSnF', 'shadowburn', 'shadowburnSnF', 'soulFire', 'searingPainBrand', 'searingPainExecute', 'searingPainDecimation', 'wrackDots', 'shadowBoltMax']],
    ['Trinkets', ['activateTrinket']],   // round 219
    ['Pet & mana', ['lifeTapPet', 'lifeTapNeed', 'lifeTapBelow', 'swapToImp', 'swapToSuccubus', 'healthFunnel']],   // healthFunnel: round 330e
    ['Fillers (the last entry)', ['shadowBolt', 'incinerate', 'searingPain', 'drainLife', 'wrack', 'hellfire', 'rainOfFire']],
  ];
  var ACTION_SHORT = {
    curseOfElements: 'Curse of the Elements', curseOfExhaustion: 'Curse of Exhaustion (not over your Curse of the Elements)', bane: 'Bane of Doom, else Bane of Agony', baneOfAgony: 'Bane of Agony only (never Doom)',
    corruption: 'Corruption', siphonLife: 'Siphon Life', immolate: 'Immolate',
    multiDot: 'Keep DoTs on the extra targets', shadowBoltSpread: 'Shadow Bolt an extra target (for its ISB)',
    shadowTrance: 'Shadow Bolt (Nightfall rank) on Shadow Trance (Nightfall)', isbUpkeep: 'Shadow Bolt to keep ISB up',   // round 317: no "(max rank)"
    deathCoil: 'Death Coil on cooldown', deathCoilFinisher: 'Death Coil as the finisher', conflagrate: 'Conflagrate', shadowburn: 'Shadowburn on cooldown',
    shadowburnSnF: 'Shadowburn for Shadow and Flame', conflagrateSnF: 'Conflagrate for Shadow and Flame', conflagrateExpire: 'Conflagrate when Immolate is about to expire', soulFire: 'Soul Fire during Decimation', searingPainBrand: 'Searing Pain for Demonic Brand',
    searingPainExecute: 'Searing Pain in the execute phase', searingPainDecimation: 'Searing Pain to trigger Decimation', lifeTapPet: 'Life Tap to feed the pet', lifeTapNeed: 'Life Tap when the rest of the fight needs it (you set the cap)', lifeTapBelow: 'Life Tap below a mana % (you set it)', wrackDots: 'Wrack while the DoTs have time left (you set it)',
    swapToImp: 'Pet swap at execute → Imp', swapToSuccubus: 'Pet swap at execute → Succubus',
    healthFunnel: 'Health Funnel below a demon health % (you set it)',   // round 330e
    activateTrinket: 'Activate trinket (your on-use trinkets)',
    shadowBolt: 'Shadow Bolt', shadowBoltMax: 'Shadow Bolt at its highest rank above a mana % (you set it)', incinerate: 'Incinerate', searingPain: 'Searing Pain',
    drainLife: 'Drain Life', wrack: 'Wrack', hellfire: 'Hellfire (hits every target)', rainOfFire: 'Rain of Fire (hits every target)',
  };
  var PET_NAMES = { imp: 'Imp', succubus: 'Succubus', felhunter: 'Felhunter', voidwalker: 'Voidwalker' };
  function customBuilds() { return WL.BUILDS.filter(function (b) { return b.custom; }); }
  // Round 149: saved builds a game patch made illegal (Malediction's points) are kept here, not lost: listed in the editor
  // as "needs fixing" until you open and save them (or remove them). Not simulated meanwhile.
  var heldCustoms = [];
  function saveCustoms() {
    try { localStorage.setItem('wfs.customBuilds', JSON.stringify(customBuilds().map(function (b) { return { key: b.key, code: WL.encodeBuild(b) }; })
      .concat(heldCustoms.map(function (h) { return { key: h.key, code: h.code }; })))); } catch (e) { /* page only */ }
  }
  function loadCustoms() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('wfs.customBuilds') || '[]') || []; } catch (e) { list = []; }
    list.forEach(function (x) {
      try {
        var b = WL.decodeBuild(x.code), errs = WL.validateBuild(b);
        if (!errs.length) WL.BUILDS.push(makeCustom(b, x.key));
        else heldCustoms.push({ key: x.key, code: x.code, short: b.short, why: (b.migrated || []).concat(errs) });
      } catch (e) { /* skip damaged entries */ }
    });
  }
  function makeCustom(b, key) {
    return { key: key || 'custom_' + Date.now().toString(36), short: b.short || 'Custom build', name: 'Custom: ' + (b.short || 'Custom build'),
      notes: 'Your own build (build editor). Build code: ' + WL.encodeBuild(b), talents: JSON.parse(JSON.stringify(b.talents)),
      pet: b.pet || null, sacrifice: b.sacrifice || null, oil: b.oil, rotation: b.rotation.slice(), custom: true,
      timeline: b.timeline && b.timeline.length ? b.timeline.map(function (e) { return { t: e.t, k: e.k }; }) : undefined,   // round 70
      params: WL.cleanParams(b.params, WL.actionsInUse(b)),                                                                          // round 104
      rules: b.rules && b.rules.length ? JSON.parse(JSON.stringify(b.rules)) : undefined,                                   // round 157
      groups: b.groups && Object.keys(b.groups).length ? JSON.parse(JSON.stringify(b.groups)) : undefined,
      vars: b.vars && Object.keys(b.vars).length ? JSON.parse(JSON.stringify(b.vars)) : undefined,
      actWhen: b.actWhen && Object.keys(b.actWhen).length ? JSON.parse(JSON.stringify(b.actWhen)) : undefined,   // round 172: was lost
      ranks: keptRanks(b),                                                                                      // round 317: spell ranks
      gearOf: b.gearOf || undefined };   // round 281: whose Pre-BiS gear list it wears
  }
  function edStart(src) {
    ed.b = src ? { short: src.custom ? src.short : src.short + ' (copy)', talents: JSON.parse(JSON.stringify(src.talents)), pet: src.pet || null,
      sacrifice: src.sacrifice || null, oil: src.oil, rotation: src.rotation.slice(),
      timeline: src.timeline ? src.timeline.map(function (e) { return { t: e.t, k: e.k }; }) : undefined,
      params: src.params ? JSON.parse(JSON.stringify(src.params)) : undefined,
      rules: src.rules ? JSON.parse(JSON.stringify(src.rules)) : undefined, groups: src.groups ? JSON.parse(JSON.stringify(src.groups)) : undefined,   // round 157
      vars: src.vars ? JSON.parse(JSON.stringify(src.vars)) : undefined, actWhen: src.actWhen ? JSON.parse(JSON.stringify(src.actWhen)) : undefined,   // actWhen: round 172 (Wrack Succubus lost its condition here)
      ranks: src.ranks ? JSON.parse(JSON.stringify(src.ranks)) : undefined,   // round 317: spell ranks
      gearOf: src.custom ? src.gearOf : src.key }   // round 281: a copy keeps the Pre-BiS gear list of the build it came from
      : { short: 'My build', talents: {}, pet: null, sacrifice: null, oil: 'spellstone', rotation: ['curseOfElements', 'bane', 'corruption', 'immolate', 'shadowBolt'] };   // round 316: the curse first
    ed.editing = src && src.custom ? src.key : null; ed.held = null; ruleEd = null;
    ed.from = src ? src.key : null; quick = null; quickSel = null;   // round 110: the quick-sim panel starts over
    tl.sel = -1; $('edTlOn').checked = !!ed.b.timeline;
    $('edFrom').value = src ? src.key : '';
    renderEditor();
  }
  // Puts a decoded build into the editor as a new build (build code loaded, round 102).
  // Round 382: a build the editor cannot draw (a damaged code) is refused and the one before is put back: the editor keeps working.
  function edLoadBuild(d) {
    var was = { b: ed.b, editing: ed.editing, held: ed.held, from: ed.from, quick: quick, quickSel: quickSel, sel: tl.sel };
    try {
      ed.b = d; ed.editing = null; ed.held = null; ed.from = null; quick = null; quickSel = null;
      tl.sel = -1; $('edTlOn').checked = !!d.timeline; $('edFrom').value = '';
      renderEditor();
    } catch (e) {
      if (!was.b) edStart(null);
      else {
        ed.b = was.b; ed.editing = was.editing; ed.held = was.held; ed.from = was.from; quick = was.quick; quickSel = was.quickSel; tl.sel = was.sel;
        $('edTlOn').checked = !!was.b.timeline; $('edFrom').value = was.from || '';
        renderEditor();
      }
      throw new Error('That build could not be read: the code is damaged. The build in the editor stays as it was.');
    }
    return d;
  }
  function edOptions() {
    $('edFrom').innerHTML = '<option value="">Empty (0 points)</option>' + WL.BUILDS.map(function (b) {
      return '<option value="' + esc(b.key) + '">' + split(b) + ' ' + esc(b.short) + (b.custom ? ' (yours)' : '') + '</option>'; }).join('');
    $('ioBuild').innerHTML = '<option value="__editor">The build in the editor</option>' + WL.BUILDS.map(function (b) {       // input / output card
      return '<option value="' + esc(b.key) + '">' + split(b) + ' ' + esc(b.short) + (b.custom ? ' (yours)' : '') + '</option>'; }).join('');
    $('edPet').innerHTML = '<option value="">none</option>' + WL.PET_KEYS.map(function (k) { return '<option value="' + k + '">' + PET_NAMES[k] + '</option>'; }).join('');
    $('edSac').innerHTML = '<option value="">none</option><option value="imp">Imp (+15% Shadow)</option><option value="succubus">Succubus (+15% Fire)</option>' +
      '<option value="voidwalker">Voidwalker (2% mana every 4 s)</option><option value="felhunter">Felhunter (3% health every 4 s)</option>';
    $('edOil').innerHTML = Object.keys(WL.OILS).map(function (k) { return '<option value="' + k + '">' + esc(WL.OILS[k].name) + '</option>'; }).join('');
    // Round 57 (user: the list got crowded): grouped by kind, short names; the full rule is the option's hover text and
    // stays in the priority list. Actions missing from the groups land in "Other", so a new action is never hidden.
    var acts = WL.editorActions(), used = {};
    var groups = ACTION_GROUPS.map(function (g) {
      var ks = g[1].filter(function (k) { return acts.indexOf(k) >= 0; }); ks.forEach(function (k) { used[k] = 1; });
      return [g[0], ks];
    }).concat([['Other', acts.filter(function (k) { return !used[k]; })]]).filter(function (g) { return g[1].length; });
    $('edAddAct').innerHTML = groups.map(function (g) {
      return '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (k) {
        return '<option value="' + k + '" title="' + esc(WL.ACTIONS[k].label) + '">' + esc(ACTION_SHORT[k] || WL.ACTIONS[k].label) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  function renderEditor() {
    var b = ed.b, t = b.talents, total = 0;
    $('edName').value = b.short; $('edPet').value = b.pet || ''; $('edSac').value = b.sacrifice || ''; $('edOil').value = b.oil;
    $('edTrees').innerHTML = ['affliction', 'demonology', 'destruction'].map(function (tr) {
      var pts = 0, cells = '';
      WL.TALENTS.filter(function (x) { return x.tree === tr; }).forEach(function (x) {
        var n = t[x.key] || 0; pts += n;
        cells += '<div class="tcell' + (n ? (n === x.ranks ? ' max' : ' part') : ' off') + '" data-ed="' + x.key + '" style="grid-row:' + (x.row + 1) + ';grid-column:' + (x.col + 1) + '">' +
          icon('talent_' + x.key, x.name + ' ' + n + '/' + x.ranks, '', talentTip(x, n)) + '<span class="rk">' + n + '/' + x.ranks + '</span>' + simMark(x) + '</div>';
      });
      total += pts;
      return '<div class="tree t-' + tr + '"><div class="thead">' + icon('tree_' + tr, WL.TREES[tr].name) + ' <b>' + WL.TREES[tr].name + '</b> <span class="meta">' + pts + '</span>' +
        '<button type="button" class="treereset" data-edresettree="' + tr + '"' + (pts ? '' : ' disabled') + ' title="Remove every point in ' + WL.TREES[tr].name + '">Reset</button></div>' +
        '<div class="tgrid">' + talentArrows(tr, t) + cells + '</div></div>';
    }).join('');
    $('edPts').textContent = split(b) + ' · ' + total + ' / 51 points';
    $('edResetAll').disabled = !total;
    renderPts();                                          // round 148: the point values say when the build has changed
    // Round 44: drag an entry by its row (⠿ grip) to reorder; the ↑ ↓ buttons stay for keyboard / touch.
    $('edRot').innerHTML = b.rotation.map(function (a, i) {
      var A = WL.actionOf(a, b) || WL.ACTIONS[a], own = /^(rule|group):/.test(a), lbl = esc(own || (A && A.when) ? WL.actionLabel(b, a) : A ? A.label : a);   // round 166: an action's own condition shows
      if (/^rule:/.test(a)) lbl += ' <span class="ctag" title="No simple action matches this APL line">APL</span> <button type="button" class="resetbtn" data-edrule="' + esc(a.slice(5)) + '">Edit</button>';   // round 157; tag round 172
      if (A && A.params) {                                               // numbers you fill in yourself (round 104)
        var pv = WL.actionParams(b, a), pi = 0;
        lbl = esc(A.label).replace(/_/g, function () {
          var p = A.params[pi++]; if (!p) return '_';
          var bad = !(typeof pv[p.key] === 'number' && pv[p.key] >= p.min && pv[p.key] <= p.max);
          return '<input type="number" class="pnum' + (bad ? ' bad' : '') + '" data-edparam="' + a + ':' + p.key + '" value="' + esc(String(pv[p.key])) + '" min="' + p.min + '" max="' + p.max +
            '" step="1" inputmode="numeric" aria-label="' + esc(p.name) + '" title="' + esc(p.name + ' (' + p.min + '–' + p.max + ')') + '">';
        });
      }
      return '<li draggable="true" data-drag="' + i + '"><span class="grip" aria-hidden="true" title="Drag to reorder">⠿</span>' + icon(actIcon(a, b), A || own ? WL.actionLabel(b, a) : a) + '<span class="lbl">' + lbl + '</span>' +
        '<button type="button" data-edup="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" data-eddown="' + i + '" aria-label="Move down"' + (i < b.rotation.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button type="button" data-edrm="' + i + '" aria-label="Remove">✕</button></li>';
    }).join('') + ampLine(b, 'meta', ' (automatic)') + '<li class="meta">' + icon('lifeTap', 'Life Tap', '', spellTipByKey('lifeTap')) + ' Life Tap whenever mana is below the next spell\'s cost (automatic)</li>';   // ampLine: round 316
    var errs = WL.validateBuild(b).concat(timelineErrors().map(function (x) { return 'Timeline: ' + x.msg; }));
    renderTimeline(); renderRuleEd(); renderApl();                        // renderRuleEd: round 157; renderApl: round 172
    $('edRanks').innerHTML = ranksHtml(b, 'data-edrank') || '<p class="meta">No spell of this priority has another rank.</p>';   // round 317
    $('edErrs').innerHTML = errs.length ? errs.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') : '<li class="ok">Legal build — ready to add.</li>';
    $('edSave').disabled = !!errs.length;
    $('edSave').textContent = ed.editing ? 'Update on the sheet' : 'Add to the sheet';
    // Round 186 (user): a build of yours being edited can also go on the sheet as a second, separate build.
    $('edSaveNew').hidden = !ed.editing; $('edSaveNew').disabled = !!errs.length;
    if (!quickRunning) renderQuickOut();                                // marks an older quick sim as out of date
    $('edList').innerHTML = customBuilds().map(function (c) {
      return '<li><b>' + split(c) + ' ' + esc(c.short) + '</b><button type="button" data-edit="' + esc(c.key) + '">Edit</button><button type="button" data-edremove="' + esc(c.key) + '">Remove</button></li>';
    }).join('') + heldCustoms.map(function (h) {
      return '<li><b>' + esc(h.short) + '</b> <span class="meta" title="' + esc(h.why.join(' · ')) + '">needs fixing after a game patch: ' + esc(h.why[0]) + '</span>' +
        '<button type="button" data-edheld="' + esc(h.key) + '">Fix in the editor</button><button type="button" data-edheldremove="' + esc(h.key) + '">Remove</button></li>';
    }).join('') || '<li class="meta" style="list-style:none;margin-left:-20px">None yet.</li>';
  }
  // ----- rules, groups and variables (round 157, idea 1) -----
  // ruleEd = what is being written: { kind: 'rule' | 'group' | 'var', idx (a rule being edited) | name, spell, name, tree, items, num }.
  // A condition tree in the form: { t: 'all' | 'any', c: [...] } or a leaf { t: <kind>, spell / aura / what, op, v (as typed) },
  // each with neg ("not"). It becomes the engine's form (WL.ruleCond) when saved.
  var ruleEd = null, aplTab = 'list';                     // aplTab: round 177
  var COND_KINDS = [['dot', 'DoT time left (s)'], ['aura', 'Buff / debuff time left (s)'], ['cd', 'Cooldown left (s)'], ['remaining', 'Fight time left (s)'], ['elapsed', 'Fight time gone (s)'],
    ['bossHp', 'Boss health %'], ['mana', 'Mana %'], ['shards', 'Soul Shards'], ['brand', 'Demonic Brand charges'], ['petHp', 'Demon health %'], ['var', 'A condition of yours'],
    // round 172: the checks the built-in actions make
    ['refresh', 'DoT needs a recast'], ['paysOff', 'DoT still pays off'], ['minDot', 'Shortest DoT time left (s)'], ['fsr', 'Time since you last spent mana (s)'], ['known', 'You know the spell'], ['talent', 'Talent points'],
    ['pet', 'A demon is out'], ['setting', 'A setting is on'], ['manaNeed', 'The rest of the fight needs more mana'], ['freeMana', 'Free mana is ready'], ['check', 'A built-in check']];
  var COND_NOVAL = { refresh: 1, paysOff: 1, known: 1, pet: 1, setting: 1, manaNeed: 1, freeMana: 1, check: 1, var: 1 };   // kinds without a comparison
  function condFromEngine(n) {
    if (!n) return { t: 'all', c: [] };
    if (n.t === 'not') { var x = condFromEngine(n.c); x.neg = !x.neg; return x; }
    if (n.t === 'all' || n.t === 'any') return { t: n.t, c: (n.c || []).map(condFromEngine) };
    var v = n.v == null ? '' : typeof n.v === 'object' ? WL.valText(n.v) : String(n.v);   // round 172: a cast time, the execute %
    if (n.t === 'fight') return { t: n.what, op: n.op, v: v };
    var o = { t: n.t, op: n.op, v: v };
    ['spell', 'aura', 'name', 'talent', 'key', 'act'].forEach(function (k) { if (n[k] != null) o[k] = n[k]; });
    return o;
  }
  // A typed value: a number, "<spell> cast time", "the execute %", or the name of a number of yours (round 172).
  function condVal(raw) {
    raw = String(raw == null ? '' : raw).trim();
    if (raw !== '' && isFinite(+raw)) return +raw;
    if (/^(the )?execute ?%$/i.test(raw)) return { exec: 1 };
    var m = /^(.+?) cast time$/i.exec(raw);
    if (m) { var k = WL.RULE_SPELLS.filter(function (s) { return WL.SPELLS[s].name.toLowerCase() === m[1].toLowerCase(); })[0]; if (k) return { cast: k }; }
    return { var: raw };
  }
  function condToEngine(n) {                             // null = no condition (an empty "all of")
    var x;
    if (n.t === 'all' || n.t === 'any') { var c = n.c.map(condToEngine).filter(Boolean); if (!c.length) return n.neg ? { t: 'not', c: { t: 'all', c: [] } } : null; x = c.length === 1 && !n.neg && n.t === 'all' ? c[0] : { t: n.t, c: c }; }
    else {
      var v = condVal(n.v);
      if (n.t === 'remaining' || n.t === 'elapsed' || n.t === 'bossHp') x = { t: 'fight', what: n.t, op: n.op, v: v };
      else if (n.t === 'var') x = { t: 'var', name: n.name };
      else if (n.t === 'refresh' || n.t === 'paysOff' || n.t === 'known') x = { t: n.t, spell: n.spell };   // round 172
      else if (n.t === 'pet' || n.t === 'manaNeed' || n.t === 'freeMana') x = { t: n.t };
      else if (n.t === 'setting') x = { t: 'setting', key: n.key };
      else if (n.t === 'check') x = { t: 'check', act: n.act };
      else if (n.t === 'talent') x = { t: 'talent', talent: n.talent, op: n.op, v: v };
      else { x = { t: n.t, op: n.op, v: v }; if (n.t === 'dot' || n.t === 'cd') x.spell = n.spell; if (n.t === 'aura') x.aura = n.aura; }
    }
    return n.neg ? { t: 'not', c: x } : x;
  }
  function condAt(tree, path) { var n = tree; (path ? String(path).split('.') : []).forEach(function (i) { if (i !== '') n = n.c[+i]; }); return n; }
  function newLeaf() { return { t: 'dot', spell: 'corruption', op: '<=', v: '0' }; }
  function condHtml(n, path) {
    var b = ed.b, sel = function (f, opts, cur) { return '<select data-cpath="' + path + '" data-cf="' + f + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    var neg = '<label class="c cneg" title="The opposite"><input type="checkbox" data-cpath="' + path + '" data-cf="neg"' + (n.neg ? ' checked' : '') + '> not</label>';
    var rm = path !== '' ? '<button type="button" class="cbtn" data-crm="' + path + '" aria-label="Remove this condition">✕</button>' : '';
    if (n.t === 'all' || n.t === 'any') {
      return '<div class="cgrp">' + '<div class="chead">' + neg + sel('t', [['all', 'All of these'], ['any', 'Any of these']], n.t) +
        '<button type="button" class="cbtn" data-cadd="' + path + '">+ condition</button><button type="button" class="cbtn" data-cgrp="' + path + '">+ group</button>' + rm + '</div>' +
        (n.c.length ? n.c.map(function (x, i) { return condHtml(x, (path === '' ? '' : path + '.') + i); }).join('') : '<p class="meta">No condition: ' + (n.t === 'all' ? 'always true' : 'never true') + '.</p>') + '</div>';
    }
    var what = sel('t', COND_KINDS, n.t), mid = '';
    if (n.t === 'dot') mid = sel('spell', WL.RULE_DOTS.map(function (k) { return [k, WL.SPELLS[k].name]; }), n.spell);
    else if (n.t === 'cd') mid = sel('spell', WL.RULE_SPELLS.map(function (k) { return [k, WL.SPELLS[k].name]; }), n.spell);
    else if (n.t === 'aura') mid = sel('aura', WL.RULE_AURAS, n.aura);
    else if (n.t === 'refresh' || n.t === 'paysOff') mid = sel('spell', WL.RULE_DOTS.map(function (k) { return [k, WL.SPELLS[k].name]; }), n.spell);   // round 172
    else if (n.t === 'known') mid = sel('spell', WL.RULE_SPELLS.filter(function (k) { return WL.SPELLS[k].talent; }).map(function (k) { return [k, WL.SPELLS[k].name]; }), n.spell);
    else if (n.t === 'talent') mid = sel('talent', WL.TALENTS.map(function (x) { return [x.key, x.name]; }), n.talent);
    else if (n.t === 'setting') mid = sel('key', Object.keys(WL.APL_SETTINGS).map(function (k) { return [k, WL.APL_SETTINGS[k]]; }), n.key);
    else if (n.t === 'check') mid = sel('act', Object.keys(WL.APL_CHECKS).map(function (k) { return [k, WL.APL_CHECKS[k]]; }), n.act);
    if (COND_NOVAL[n.t] && n.t !== 'var') return '<div class="cleaf">' + neg + what + mid + rm + '</div>';
    if (n.t === 'var') {
      var cv = Object.keys(b.vars || {}).filter(function (k) { return b.vars[k].cond; });
      return '<div class="cleaf">' + neg + what + (cv.length ? sel('name', cv.map(function (k) { return [k, k]; }), n.name) : '<span class="meta">no conditions of yours yet (Variables below)</span>') + rm + '</div>';
    }
    return '<div class="cleaf">' + neg + what + mid + sel('op', WL.RULE_OPS.map(function (o) { return [o, o]; }), n.op) +
      '<input type="text" class="cval" list="aplVals" data-cpath="' + path + '" data-cf="v" value="' + esc(n.v == null ? '' : n.v) + '" placeholder="0" title="A number, a spell\'s cast time (e.g. Shadow Bolt cast time), the execute %, or the name of a number of yours" aria-label="Value">' + rm + '</div>';
  }
  function ruleSpellOpts(cur) {
    return WL.RULE_SPELLS.map(function (k) { var s = WL.SPELLS[k]; return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(s.name) + (s.talent ? ' (talent)' : '') + '</option>'; }).join('');
  }
  function renderRuleEd() {
    var box = $('edRules'); if (!box || !ed.b) return;
    var b = ed.b, R = ruleEd, h = '';
    var rules = (b.rules || []).map(function (r, i) {
      var used = b.rotation.indexOf('rule:' + i) >= 0 || Object.keys(b.groups || {}).some(function (g) { return b.groups[g].indexOf('rule:' + i) >= 0; });
      if (b.rotation.indexOf('rule:' + i) >= 0) return '';                // round 172: shown in the APL list
      return '<li>' + esc(WL.ruleText(r, b)) + (used ? '' : ' <span class="meta">(not in the priority)</span>') +
        ' <button type="button" class="resetbtn" data-edrule="' + i + '">Edit</button>' + (used ? '' : '<button type="button" class="resetbtn" data-ruleput="rule:' + i + '">Put in the priority</button>') +
        '<button type="button" class="resetbtn" data-ruledel="' + i + '">Delete</button></li>';
    }).join('');
    var groups = Object.keys(b.groups || {}).map(function (g) {
      return '<li><b>' + esc(g) + '</b>: ' + esc(b.groups[g].map(function (x) { return WL.actionLabel(b, x); }).join(' › ') || '(empty)') +
        ' <button type="button" class="resetbtn" data-grpedit="' + esc(g) + '">Edit</button>' + (b.rotation.indexOf('group:' + g) >= 0 ? '' : '<button type="button" class="resetbtn" data-ruleput="group:' + esc(g) + '">Put in the priority</button>') +
        '<button type="button" class="resetbtn" data-grpdel="' + esc(g) + '">Delete</button></li>';
    }).join('');
    var vars = Object.keys(b.vars || {}).map(function (k) {
      var v = b.vars[k];
      return '<li><b>' + esc(k) + '</b> = ' + esc(v.cond ? WL.condText(v.cond, b) : String(v.num)) + ' <button type="button" class="resetbtn" data-varedit="' + esc(k) + '">Edit</button><button type="button" class="resetbtn" data-vardel="' + esc(k) + '">Delete</button></li>';
    }).join('');
    h += '<datalist id="aplVals">' + ['Shadow Bolt cast time', 'Immolate cast time', 'Corruption cast time', 'Incinerate cast time', 'Soul Fire cast time', 'the execute %']
      .concat(Object.keys(b.vars || {}).filter(function (k) { return typeof b.vars[k].num === 'number'; })).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
    // Round 177 (user: rotation sub-tabs): Priority list · Action groups · Variables; a form opens in its own tab.
    if (R) aplTab = R.kind === 'group' ? 'groups' : R.kind === 'num' || R.kind === 'cond' ? 'vars' : 'list';
    if ($('edApl')) $('edApl').hidden = aplTab !== 'list';
    Array.prototype.forEach.call(document.querySelectorAll('[data-apltab]'), function (x) { x.setAttribute('aria-selected', x.getAttribute('data-apltab') === aplTab); });
    h += '<div class="btnrow">' + (aplTab === 'list' ? '<button type="button" data-rulenew="rule">New APL line</button><button type="button" data-rulenew="act" title="Give one of the built-in actions in this priority list an extra condition">Condition on an action</button>'
      : aplTab === 'groups' ? '<button type="button" data-rulenew="group">New group</button>'
      : '<button type="button" data-rulenew="num">New number</button><button type="button" data-rulenew="cond">New named condition</button>') + '</div>';
    if (R) {
      h += '<div class="ruleform">';
      if (R.kind === 'rule') h += '<h4>' + (R.at != null ? 'Line ' + (R.at + 1) + (R.lines > 1 ? String.fromCharCode(97 + R.line) : '') + ' of the priority' : R.idx != null ? 'Your APL line ' + (R.idx + 1) : 'New APL line') + '</h4><div class="btnrow">Cast <select id="ruleSpell">' + ruleSpellOpts(R.spell) + '</select>' +
        '<input id="ruleName" type="text" maxlength="40" placeholder="Name (optional)" value="' + esc(R.name || '') + '" aria-label="Name of the rule"></div><p class="meta">when:</p>' + condHtml(R.tree, '');
      if (R.kind === 'group') {
        var acts = WL.editorActions().map(function (k) { return [k, ACTION_SHORT[k] || WL.ACTIONS[k].label]; }).concat((b.rules || []).map(function (r, i) { return ['rule:' + i, 'Rule ' + (i + 1) + ': ' + WL.ruleText(r, b)]; }));
        h += '<h4>' + (R.old ? 'Group "' + esc(R.old) + '"' : 'New group') + '</h4><div class="btnrow"><input id="grpName" type="text" maxlength="30" placeholder="Name" value="' + esc(R.name || '') + '" aria-label="Name of the group"></div>' +
          '<ol class="edrot">' + R.items.map(function (x, i) { return '<li><span class="lbl">' + esc(WL.actionLabel(b, x)) + '</span><button type="button" data-grprm="' + i + '" aria-label="Remove">✕</button></li>'; }).join('') + '</ol>' +
          '<div class="btnrow"><select id="grpAct" aria-label="Action to add to the group">' + acts.map(function (a) { return '<option value="' + esc(a[0]) + '">' + esc(a[1]) + '</option>'; }).join('') + '</select><button type="button" data-grpadd="1">Add to the group</button></div>';
      }
      if (R.kind === 'act') {
        var bi = WL.expandGroups(b).filter(function (k, i, a) { return WL.ACTIONS[k] && a.indexOf(k) === i; });
        h += '<h4>Condition on a built-in action</h4><div class="btnrow"><select id="acwAct" aria-label="Action">' + bi.map(function (k) { return '<option value="' + k + '"' + (k === R.act ? ' selected' : '') + '>' + esc(ACTION_SHORT[k] || WL.ACTIONS[k].label) + '</option>'; }).join('') + '</select></div>' +
          '<p class="meta">fires (when its own check says so) only when:</p>' + condHtml(R.tree, '');
      }
      if (R.kind === 'num') h += '<h4>' + (R.old ? 'Number "' + esc(R.old) + '"' : 'New number') + '</h4><div class="btnrow"><input id="varName" type="text" maxlength="30" placeholder="Name, e.g. Doom tick" value="' + esc(R.name || '') + '" aria-label="Name"> = <input id="varNum" type="number" step="0.1" value="' + esc(R.num == null ? '' : String(R.num)) + '" aria-label="Number"></div>';
      if (R.kind === 'cond') h += '<h4>' + (R.old ? 'Condition "' + esc(R.old) + '"' : 'New named condition') + '</h4><div class="btnrow"><input id="varName" type="text" maxlength="30" placeholder="Name, e.g. Boost window" value="' + esc(R.name || '') + '" aria-label="Name"></div>' + condHtml(R.tree, '');
      h += '<div class="btnrow"><button type="button" class="primary" data-rulesave="1">' + (R.kind === 'rule' && R.idx == null && R.at == null ? 'Add to the priority' : 'Save') + '</button><button type="button" data-rulecancel="1">Cancel</button></div>' +
        (R.kind === 'rule' ? '<p class="meta">Reads as: ' + esc(WL.ruleText({ spell: R.spell, when: condToEngine(R.tree), name: R.name }, b)) + '. ' + aplMatchNote({ spell: R.spell, when: condToEngine(R.tree), name: R.name }, R) + ' The spell is cast only when it is talented and off cooldown; the line checks nothing else, so give a DoT line its "needs a recast" or "time left" condition.</p>' : '') + '</div>';
    }
    var acw = Object.keys(b.actWhen || {}).map(function (k) {        // round 166: conditions on built-in actions
      if (b.rotation.indexOf(k) >= 0) return '';                         // round 172: shown in the APL list
      return '<li>' + esc(WL.ACTIONS[k].label) + ' <b>only when</b> ' + esc(WL.condText(b.actWhen[k], b)) + (WL.expandGroups(b).indexOf(k) >= 0 ? '' : ' <span class="meta">(not in the priority)</span>') +
        ' <button type="button" class="resetbtn" data-acwedit="' + k + '">Edit</button><button type="button" class="resetbtn" data-acwdel="' + k + '">Delete</button></li>';
    }).join('');
    if (aplTab === 'list') h += (acw ? '<h4>Extra conditions on actions that are not in the priority</h4><ul class="rulelist">' + acw + '</ul>' : '');
    if (aplTab === 'list') h += rules ? '<h4>Your APL lines that are not in the priority</h4><ul class="rulelist">' + rules + '</ul>' : '';
    if (aplTab === 'groups') h += groups ? '<ul class="rulelist">' + groups + '</ul>' : '<p class="meta">No groups yet. A group is a list of actions you put in the priority as one entry — handy for a set you use in several places.</p>';
    if (aplTab === 'vars') h += vars ? '<ul class="rulelist">' + vars + '</ul>' : '<p class="meta">No variables yet. A variable is a number (e.g. "Doom tick = 60") or a condition with a name, used in your APL lines by its name.</p>';
    box.innerHTML = h;
  }
  function ruleClick(t) {
    if (!t.closest('#edRules') && !t.closest('#edApl') && !t.closest('[data-edrule]')) return false;   // #edApl: round 172
    var b = ed.b, x;
    if ((x = t.closest('[data-edrule]'))) { var i = +x.getAttribute('data-edrule'), r = b.rules[i]; ruleEd = { kind: 'rule', idx: i, spell: r.spell, name: r.name || '', tree: treeOf(r.when) }; $('edRulesBox').open = true; renderRuleEd(); showRuleForm(); return true; }
    if ((x = t.closest('[data-apledit]'))) {                // round 172: a line of a built-in action
      var pp = x.getAttribute('data-apledit').split(':'), ai = +pp[0], aj = +pp[1], AL = WL.aplLines(b.rotation[ai], b), al = AL && AL[aj];
      if (!al || al.special) return true;
      ruleEd = { kind: 'rule', idx: null, at: ai, line: aj, lines: AL.length, spell: al.spell, name: '', tree: treeOf(al.when) };
      $('edRulesBox').open = true; renderRuleEd(); showRuleForm(); return true;
    }
    if ((x = t.closest('[data-aplacw]'))) { var ak0 = x.getAttribute('data-aplacw'); ruleEd = { kind: 'act', act: ak0, tree: b.actWhen && b.actWhen[ak0] ? treeOf(b.actWhen[ak0]) : { t: 'all', c: [newLeaf()] } }; renderRuleEd(); showRuleForm(); return true; }
    if ((x = t.closest('[data-rulenew]'))) {
      var k = x.getAttribute('data-rulenew');
      if (k === 'act') { var bi0 = WL.expandGroups(b).filter(function (y) { return WL.ACTIONS[y]; })[0]; if (!bi0) { edMsg('There is no built-in action in this priority list.', true); return true; } ruleEd = { kind: 'act', act: bi0, tree: { t: 'all', c: [newLeaf()] } }; renderRuleEd(); showRuleForm(); return true; }
      ruleEd = k === 'rule' ? { kind: 'rule', idx: null, spell: 'shadowBolt', name: '', tree: { t: 'all', c: [newLeaf()] } } : k === 'group' ? { kind: 'group', name: '', items: [] } : k === 'num' ? { kind: 'num', name: '', num: '' } : { kind: 'cond', name: '', tree: { t: 'all', c: [newLeaf()] } };
      renderRuleEd(); return true;
    }
    if (t.closest('[data-rulecancel]')) { ruleEd = null; renderRuleEd(); return true; }
    var R = ruleEd;
    if (R && (x = t.closest('[data-cadd]'))) { condAt(R.tree, x.getAttribute('data-cadd')).c.push(newLeaf()); renderRuleEd(); return true; }
    if (R && (x = t.closest('[data-cgrp]'))) { condAt(R.tree, x.getAttribute('data-cgrp')).c.push({ t: 'any', c: [newLeaf()] }); renderRuleEd(); return true; }
    if (R && (x = t.closest('[data-crm]'))) { var p = x.getAttribute('data-crm').split('.'), last = +p.pop(); condAt(R.tree, p.join('.')).c.splice(last, 1); renderRuleEd(); return true; }
    if (R && t.closest('[data-grpadd]')) { R.items.push($('grpAct').value); renderRuleEd(); return true; }
    if (R && (x = t.closest('[data-grprm]'))) { R.items.splice(+x.getAttribute('data-grprm'), 1); renderRuleEd(); return true; }
    if (R && t.closest('[data-rulesave]')) { ruleSave(); return true; }
    if ((x = t.closest('[data-ruleput]'))) { var key = x.getAttribute('data-ruleput'), fi = firstFiller(b); var A2 = WL.actionOf(key, b); if ((A2 && A2.filler) || fi < 0) b.rotation.push(key); else b.rotation.splice(fi, 0, key); renderEditor(); return true; }
    if ((x = t.closest('[data-ruledel]'))) { dropRule(+x.getAttribute('data-ruledel')); ruleEd = null; renderEditor(); return true; }
    if ((x = t.closest('[data-grpedit]'))) { var gn = x.getAttribute('data-grpedit'); ruleEd = { kind: 'group', old: gn, name: gn, items: b.groups[gn].slice() }; renderRuleEd(); return true; }
    if ((x = t.closest('[data-grpdel]'))) { var gd = x.getAttribute('data-grpdel'); delete b.groups[gd]; b.rotation = b.rotation.filter(function (y) { return y !== 'group:' + gd; }); if (!Object.keys(b.groups).length) delete b.groups; ruleEd = null; renderEditor(); return true; }
    if ((x = t.closest('[data-varedit]'))) { var vn = x.getAttribute('data-varedit'), vv = b.vars[vn]; ruleEd = vv.cond ? { kind: 'cond', old: vn, name: vn, tree: (function (c) { return c.t === 'all' || c.t === 'any' ? c : { t: 'all', c: [c] }; })(condFromEngine(vv.cond)) } : { kind: 'num', old: vn, name: vn, num: vv.num }; renderRuleEd(); return true; }
    if ((x = t.closest('[data-acwedit]'))) { var ak = x.getAttribute('data-acwedit'); ruleEd = { kind: 'act', act: ak, tree: (function (c) { return c.t === 'all' || c.t === 'any' ? c : { t: 'all', c: [c] }; })(condFromEngine(b.actWhen[ak])) }; renderRuleEd(); return true; }
    if ((x = t.closest('[data-acwdel]'))) { delete b.actWhen[x.getAttribute('data-acwdel')]; if (!Object.keys(b.actWhen).length) delete b.actWhen; ruleEd = null; renderEditor(); return true; }
    if ((x = t.closest('[data-vardel]'))) { delete b.vars[x.getAttribute('data-vardel')]; if (!Object.keys(b.vars).length) delete b.vars; ruleEd = null; renderEditor(); return true; }
    return false;
  }
  // ----- round 172: the APL column (user: "Simple" and "Advanced (APL)" next to each other) -----
  // Every entry of the priority as APL lines: a built-in action as the lines that check exactly what it checks (WL.aplLines,
  // with the build's numbers and extra condition), an APL line of yours as itself, a group with its entries. Edit a line here
  // and it stays that simple action while it still matches one (WL.aplMatch), else it becomes an APL line of your own;
  // a new APL line that matches a simple action is added as that action.
  // Where a new entry goes: above the first filler, or above a filler with a condition (e.g. Wrack while the DoTs last), so it can fire.
  function firstFiller(b) { return b.rotation.map(function (y) { var A = WL.actionOf(y, b); return !!(A && (A.filler || A.preFiller)); }).indexOf(true); }
  function treeOf(c) { if (!c) return { t: 'all', c: [] }; var f = condFromEngine(c); return f.t === 'all' || f.t === 'any' ? f : { t: 'all', c: [f] }; }
  function showRuleForm() { var f = document.querySelector('#edRules .ruleform'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' }); }
  function simpleName(k) { return ACTION_SHORT[k] || (WL.ACTIONS[k] ? WL.ACTIONS[k].label : k); }
  function aplWhenText(w, b) { return w.t === 'all' ? (w.c || []).map(function (x) { return WL.condText(x, b); }).join(' and ') : WL.condText(w, b); }
  function aplLineHtml(l, b) {
    return '<span class="aplcast">' + icon(l.spell, spellName(l.spell)) + ' <b>' + esc(spellName(l.spell)) + '</b></span>' +
      (l.when ? ' <span class="aplif"><i>if</i> ' + esc(aplWhenText(l.when, b)) + '</span>' : ' <span class="meta">— the filler: whenever nothing above can be cast</span>') +
      (l.recastTick > 0 ? ' <span class="meta">' + esc(WL.recastText(l)) + '</span>' : '');   // round 288
  }
  function aplEntryLines(a, b, i) {                       // i = its place in the priority; null inside a group (edit the group)
    var L = WL.aplLines(a, b), m = /^rule:(\d+)$/.exec(a);
    if (m) { var r = (b.rules || [])[+m[1]]; return '<div class="aplline">' + (r ? aplLineHtml(r, b) : esc(a)) + (r && r.name ? ' <span class="meta">(' + esc(r.name) + ')</span>' : '') +
      (i != null ? ' <button type="button" class="resetbtn" data-edrule="' + m[1] + '">Edit</button>' : '') + '</div>'; }
    if (!L) return '<div class="aplline">' + esc(WL.actionLabel(b, a)) + '</div>';
    return L.map(function (l, j) {
      if (l.special) return '<div class="aplline">' + icon(actIcon(a, b), WL.ACTIONS[a].label) + ' <b>' + esc(WL.actionLabel(b, a)) + '</b> <span class="meta">(built in: it picks its spell and target itself)</span>' +
        (i != null ? ' <button type="button" class="resetbtn" data-aplacw="' + a + '">' + (b.actWhen && b.actWhen[a] ? 'Edit its condition' : 'Add a condition') + '</button>' : '') + '</div>';
      return '<div class="aplline">' + (L.length > 1 ? '<span class="meta">' + String.fromCharCode(97 + j) + '.</span> ' : '') + aplLineHtml(l, b) +
        (i != null ? ' <button type="button" class="resetbtn" data-apledit="' + i + ':' + j + '">Edit</button>' : '') + '</div>';
    }).join('');
  }
  function renderApl() {
    var box = $('edApl'); if (!box || !ed.b) return;
    var b = ed.b, n = b.rotation.length, h = '';
    b.rotation.forEach(function (a, i) {
      var g = /^group:(.+)$/.exec(a), body;
      if (g) body = '<div class="aplline"><b>Group "' + esc(g[1]) + '"</b> <button type="button" class="resetbtn" data-grpedit="' + esc(g[1]) + '">Edit</button></div>' +
        '<div class="aplgrp">' + WL.expandGroups(b, [a]).map(function (k) { return aplEntryLines(k, b, null); }).join('') + '</div>';
      else body = aplEntryLines(a, b, i);
      h += '<li><span class="aplnum">' + (i + 1) + '</span><div class="apllines">' + body + '</div><span class="aplbtns">' +
        '<button type="button" data-edup="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" data-eddown="' + i + '" aria-label="Move down"' + (i < n - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button type="button" data-edrm="' + i + '" aria-label="Remove">✕</button></span></li>';
    });
    box.innerHTML = h + '<li class="meta"><span class="aplnum"></span><div class="apllines"><div class="aplline">' + icon('lifeTap', 'Life Tap', '', spellTipByKey('lifeTap')) + ' <b>Life Tap</b> <i>if</i> mana is below the next spell\'s cost (automatic)</div></div></li>';
  }
  // An APL line → its priority entry: the simple action it matches (its numbers and extra condition set on the build), or a
  // new APL line of your own. A named line stays yours. others = the other entries of the priority.
  function aplEntry(r, others) { return WL.aplEntry(ed.b, r, others); }   // round 278: moved to engine/apl-io.js (the APL import uses it too)
  // A line of a built-in action edited: the action's lines again, with that one changed; each becomes its entry.
  function aplReplace(r, at, line) {
    var b = ed.b, key = b.rotation[at], L = WL.aplLines(key, b), others = b.rotation.slice(0, at).concat(b.rotation.slice(at + 1)), keys = [];
    if (b.actWhen && b.actWhen[key] && WL.expandGroups(b, others).indexOf(key) < 0) { delete b.actWhen[key]; if (!Object.keys(b.actWhen).length) delete b.actWhen; }   // made again from the lines
    var mine = 0;
    // round 288: a line's recast tick (the Wrack filler's number) stays as it was; the line editor does not change it
    L.forEach(function (l, j) { var o = { spell: l.spell }; if (l.when) o.when = l.when; if (l.recastTick != null) o.recastTick = l.recastTick;
      var rj = j === line ? (l.recastTick != null && r.recastTick == null && r.spell === l.spell ? Object.assign({}, r, { recastTick: l.recastTick }) : r) : o;
      var e = aplEntry(rj, others.concat(keys)); keys.push(e.key); if (!e.simple) mine++; });
    b.rotation.splice.apply(b.rotation, [at, 1].concat(keys));
    if (keys.length === 1 && keys[0] === key) return 'Saved: still the simple action "' + simpleName(key) + '"' + (b.actWhen && b.actWhen[key] ? ', with your extra condition' : '') + '.';
    return mine ? 'Saved as an APL line of your own: no simple action matches it' + (keys.length > 1 ? ' (the action\'s other line stays as it was)' : '') + '.' : 'Saved: now the simple action "' + keys.map(simpleName).join('" and "') + '".';
  }
  // An APL line of yours saved: when it now matches a simple action, it becomes that action.
  function aplResave(r, idx) {
    var b = ed.b, inGroup = Object.keys(b.groups || {}).some(function (g) { return b.groups[g].indexOf('rule:' + idx) >= 0; });
    var others = b.rotation.filter(function (y) { return y !== 'rule:' + idx; }), m = r.name || inGroup ? null : WL.aplMatch(r, b, WL.expandGroups(b, others));
    if (!m || b.rotation.indexOf('rule:' + idx) < 0) { b.rules[idx] = r; return 'APL line saved.'; }
    var e = aplEntry(r, others);
    b.rotation = b.rotation.map(function (y) { return y === 'rule:' + idx ? e.key : y; }); dropRule(idx);
    return 'It matches the simple action "' + simpleName(e.key) + '": saved as that.';
  }
  function aplMatchNote(r, R) {                          // under the form: what the line will be
    var b = ed.b, others = R.at != null ? b.rotation.slice(0, R.at).concat(b.rotation.slice(R.at + 1)) : R.idx != null ? b.rotation.filter(function (y) { return y !== 'rule:' + R.idx; }) : b.rotation;
    var m = r.name ? null : WL.aplMatch(r, b, WL.expandGroups(b, others));
    return m ? 'This is the simple action "' + simpleName(m.key) + '"' + (m.extra ? ' with an extra condition' : '') + '.' : r.name ? 'A named line stays an APL line of your own.' : 'No simple action matches it: it will be an APL line of your own.';
  }
  function dropRule(di) {                                // delete a rule: later rule numbers move down by one
    var b = ed.b, ren = function (y) { var m = /^rule:(\d+)$/.exec(y); return !m ? y : +m[1] === di ? null : +m[1] > di ? 'rule:' + (+m[1] - 1) : y; };
    b.rules.splice(di, 1); b.rotation = b.rotation.map(ren).filter(Boolean);
    Object.keys(b.groups || {}).forEach(function (g) { b.groups[g] = b.groups[g].map(ren).filter(Boolean); });
    if (!b.rules.length) delete b.rules;
  }
  function ruleSave() {
    var b = ed.b, R = ruleEd, msg = '';
    if (R.kind === 'act') {                                            // round 166
      var ak2 = $('acwAct').value, aw = condToEngine(R.tree);
      b.actWhen = b.actWhen || {};
      if (aw) { b.actWhen[ak2] = aw; msg = '"' + WL.ACTIONS[ak2].label + '" now fires only when ' + WL.condText(aw, b) + '.'; }
      else { delete b.actWhen[ak2]; msg = 'No condition: "' + WL.ACTIONS[ak2].label + '" as built in.'; }
      if (!Object.keys(b.actWhen).length) delete b.actWhen;
      ruleEd = null; renderEditor(); edMsg(msg); return;
    }
    if (R.kind === 'rule') {
      var r = { spell: $('ruleSpell').value }, w = condToEngine(R.tree), nm = $('ruleName').value.trim(); if (w) r.when = w; if (nm) r.name = nm.slice(0, 40);
      if (R.at != null) msg = aplReplace(r, R.at, R.line);              // round 172: a line of a built-in action
      else if (R.idx != null) msg = aplResave(r, R.idx);
      else {
        var e = aplEntry(r, b.rotation), key = e.key, fi = firstFiller(b), A2 = WL.actionOf(key, b);
        if ((A2 && A2.filler) || fi < 0) b.rotation.push(key); else b.rotation.splice(fi, 0, key);
        msg = (e.simple ? 'It matches the simple action "' + simpleName(key) + '": added as that' : 'Added as an APL line of your own (no simple action matches it)') + ' — above the filler; move it where it belongs.';
      }
    } else {
      var name = ($(R.kind === 'group' ? 'grpName' : 'varName').value || '').trim().slice(0, 30);
      if (!/^[A-Za-z][\w -]{0,29}$/.test(name)) { edMsg('Give it a name of letters, digits and spaces, starting with a letter.', true); return; }
      if (R.kind === 'group') {
        if (!R.items.length) { edMsg('Add at least one action to the group.', true); return; }
        b.groups = b.groups || {}; if (R.old && R.old !== name) { delete b.groups[R.old]; b.rotation = b.rotation.map(function (y) { return y === 'group:' + R.old ? 'group:' + name : y; }); }
        b.groups[name] = R.items.slice(); msg = 'Group "' + name + '" saved' + (b.rotation.indexOf('group:' + name) >= 0 ? '.' : ': put it in the priority with its button below.');
      } else {
        b.vars = b.vars || {}; if (R.old && R.old !== name) delete b.vars[R.old];
        if (R.kind === 'num') { var nv = parseFloat($('varNum').value); if (!isFinite(nv)) { edMsg('Type the number.', true); return; } b.vars[name] = { num: nv }; }
        else { var cw = condToEngine(R.tree); b.vars[name] = { cond: cw || { t: 'all', c: [] } }; }
        msg = (R.kind === 'num' ? 'Number' : 'Condition') + ' "' + name + '" saved: use it in a rule by its name.';
      }
    }
    ruleEd = null; renderEditor(); edMsg(msg);
  }
  document.addEventListener('change', function (e) {      // condition fields
    var p = e.target.getAttribute && e.target.getAttribute('data-cpath'); if (p == null || !ruleEd || !ruleEd.tree) return;
    var f = e.target.getAttribute('data-cf'), n = condAt(ruleEd.tree, p);
    if (f === 'neg') n.neg = e.target.checked;
    else if (f === 't' && (e.target.value === 'all' || e.target.value === 'any')) n.t = e.target.value;
    else if (f === 't') { var keepNeg = n.neg; Object.keys(n).forEach(function (k) { delete n[k]; }); var nl = newLeaf(); nl.t = e.target.value; nl.neg = keepNeg;
      if (nl.t === 'aura') { delete nl.spell; nl.aura = 'shadowTrance'; nl.op = '>'; } else if (nl.t === 'cd') { nl.spell = 'shadowburn'; nl.op = '<='; } else if (nl.t === 'var') { delete nl.spell; nl.name = Object.keys(ed.b.vars || {}).filter(function (k) { return ed.b.vars[k].cond; })[0] || ''; }
      else if (nl.t === 'refresh' || nl.t === 'paysOff') { nl.spell = 'corruption'; delete nl.op; delete nl.v; } else if (nl.t === 'known') { nl.spell = 'conflagrate'; delete nl.op; delete nl.v; }   // round 172
      else if (nl.t === 'talent') { delete nl.spell; nl.talent = 'shadowAndFlame'; nl.op = '>='; nl.v = '1'; } else if (nl.t === 'setting') { delete nl.spell; delete nl.op; delete nl.v; nl.key = 'coe'; }
      else if (nl.t === 'check') { delete nl.spell; delete nl.op; delete nl.v; nl.act = 'deathCoilFinisher'; } else if (nl.t === 'pet' || nl.t === 'manaNeed' || nl.t === 'freeMana') { delete nl.spell; delete nl.op; delete nl.v; }
      else if (nl.t === 'minDot') { delete nl.spell; nl.op = '>'; nl.v = '4'; }
      else if (nl.t === 'fsr') { delete nl.spell; nl.op = '>='; nl.v = '5'; }   // round 186
      else if (nl.t !== 'dot') { delete nl.spell; nl.op = nl.t === 'remaining' ? '>' : '<'; nl.v = nl.t === 'mana' || nl.t === 'bossHp' || nl.t === 'petHp' ? '35' : '10'; }   // petHp: round 330e
      Object.keys(nl).forEach(function (k) { n[k] = nl[k]; }); }
    else n[f] = e.target.value;
    if (ruleEd.kind === 'rule') { ruleEd.spell = $('ruleSpell').value; ruleEd.name = $('ruleName').value; }
    renderRuleEd();
  });
  document.addEventListener('change', function (e) { if (ruleEd && ruleEd.kind === 'act' && e.target.id === 'acwAct') ruleEd.act = e.target.value; });   // round 166
  document.addEventListener('change', function (e) { if (ruleEd && ruleEd.kind === 'rule' && (e.target.id === 'ruleSpell')) { ruleEd.spell = e.target.value; renderRuleEd(); } });
  function edTalent(key, delta) {
    var t = ed.b.talents, x = WL.TALENT_BY_KEY[key], n = (t[key] || 0) + delta;
    var total = Object.keys(t).reduce(function (s, k) { return s + t[k]; }, 0);
    if (n < 0 || n > x.ranks || (delta > 0 && total >= 51)) return;
    if (n) t[key] = n; else delete t[key];
    renderEditor();
  }
  function edMsg(s, bad) { $('edMsg').textContent = s; $('edMsg').style.color = bad ? 'var(--bad)' : ''; }
  // Round 372 (a player: builds added with "Add to the sheet" waited unsimmed until Sim!; Xn picked "one add button"): the new
  // layout's step 8 has one button that saves AND sims ("Add to the ranking", "Update in the ranking" for a build of yours, and
  // "Add as a new build"); #edSave / #edSaveNew stay, hidden, as what those buttons press. The classic page keeps its names.
  // k: 0 add, 1 update a build of yours, 2 a build of yours as a new build
  function addTxt(k) { return WL.NEWUI ? (k === 1 ? 'Update in the ranking' : k === 2 ? 'Add as a new build' : 'Add to the ranking') : (k === 1 ? 'Update on the sheet' : 'Add to the sheet'); }
  // Round 186 (user): asNew = "Add to the sheet" while editing a build of yours — the edited build becomes a new, separate
  // build (a name already on the sheet gets " (2)", " (3)", …) and the build you opened stays unchanged.
  function freeBuildName(name) {
    var used = WL.BUILDS.map(function (x) { return x.short; });
    if (used.indexOf(name) < 0) return name;
    var base = name.replace(/ \(\d+\)$/, ''), n = 2, s;
    var cut = function () {                               // names are at most 40 characters: a long one loses its last word(s)
      var lim = 40 - s.length; if (base.length <= lim) return base + s;
      return (base.slice(0, lim + 1).replace(/\s+\S*$/, '') || base.slice(0, lim)) + s;
    };
    do { s = ' (' + n++ + ')'; } while (used.indexOf(cut()) >= 0);
    return cut();
  }
  function edSave(asNew) {
    var b = ed.b; if (WL.validateBuild(b).length || timelineErrors().length) return;
    if (asNew && ed.editing) {
      var from = WL.BUILDS.filter(function (x) { return x.key === ed.editing; })[0];
      b.short = freeBuildName(b.short);
      var c2 = makeCustom(b), keys = WL.BUILDS.map(function (x) { return x.key; });
      while (keys.indexOf(c2.key) >= 0) c2.key += 'b';
      WL.BUILDS.push(c2); ed.editing = c2.key; ed.from = c2.key;
    } else if (ed.editing) {
      var i = WL.BUILDS.map(function (x) { return x.key; }).indexOf(ed.editing);
      WL.BUILDS[i] = makeCustom(b, ed.editing);
      results = results.filter(function (r) { return r.build.key !== ed.editing; });
      delete weights[ed.editing];                                        // re-measured with the edited talents (round 55)
    } else {
      var c = makeCustom(b, ed.held || undefined); WL.BUILDS.push(c); ed.editing = c.key;
      if (ed.held) { heldCustoms = heldCustoms.filter(function (h) { return h.key !== ed.held; }); ed.held = null; }   // fixed: it joins the sheet
    }
    saveCustoms(); edOptions(); renderEditor(); render(); showStale();   // a build change does not invalidate the other rows (round 55)
    edMsg((from ? 'Added "' + b.short + '" as a new build ("' + from.short + '" is unchanged)' : 'Saved "' + b.short + '"') +
      (WL.NEWUI ? ' — simming it now' : ' — press Sim! to simulate it') + (sameSettings() ? ' (settings unchanged: only this build is simulated)' : '') +
      '. Custom builds are always shown, whatever the cut-off.');
  }
  function edRemove(key) {
    var i = WL.BUILDS.map(function (x) { return x.key; }).indexOf(key); if (i < 0) return;
    var b = WL.BUILDS.splice(i, 1)[0];
    results = results.filter(function (r) { return r.build.key !== key; }); delete weights[key];
    if (ed.editing === key) ed.editing = null;
    saveCustoms(); edOptions(); renderEditor(); render(); showStale(); edMsg('Removed "' + b.short + '".');
  }
  // Drag and drop in the priority list (round 44).
  var dragFrom = null;
  $('edRot').addEventListener('pointerdown', function (e) {
    var li = e.target.closest && e.target.closest('li[data-drag]'); if (li) li.draggable = !e.target.closest('input');
  });
  $('edRot').addEventListener('dragstart', function (e) {
    var li = e.target.closest && e.target.closest('li[data-drag]'); if (!li) return;
    dragFrom = +li.getAttribute('data-drag'); li.classList.add('dragging');
    try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (x) { /* some browsers */ }
  });
  $('edRot').addEventListener('dragover', function (e) {
    var li = e.target.closest && e.target.closest('li[data-drag]'); if (!li || dragFrom == null) return;
    e.preventDefault();
    Array.prototype.forEach.call($('edRot').querySelectorAll('.dropabove,.dropbelow'), function (x) { x.classList.remove('dropabove', 'dropbelow'); });
    var r = li.getBoundingClientRect(); li.classList.add(e.clientY < r.top + r.height / 2 ? 'dropabove' : 'dropbelow');
  });
  $('edRot').addEventListener('drop', function (e) {
    var li = e.target.closest && e.target.closest('li[data-drag]'); if (!li || dragFrom == null) return;
    e.preventDefault();
    var to = +li.getAttribute('data-drag'), r = li.getBoundingClientRect();
    if (e.clientY >= r.top + r.height / 2) to++;                  // dropped on the lower half → after that entry
    var rot = ed.b.rotation, item = rot.splice(dragFrom, 1)[0];
    if (to > dragFrom) to--;
    rot.splice(to, 0, item); dragFrom = null; renderEditor();
  });
  $('edRot').addEventListener('dragend', function () { dragFrom = null; renderEditor(); });

  // Quick sim of the build in the editor (round 44; round 110, user: a panel right of the talent trees with a big DPS
  // number, one row per race and the damage breakdown). 300 fights per race with the current settings, next to the
  // sheet's best build simulated with exactly the same fights, so the difference is like for like. Runs on the worker
  // pool, so the page stays usable; nothing is added to the sheet.
  //   quick = { sig, n, name, changed, rows: [{ race, dps, err, bySpell, dur }] (best first), ref: { b, race, dps } | null }
  // While the editor holds an unchanged build of the sheet and the results are current, the panel shows that build's sheet
  // results right away (quickFromSheet) — no button press needed. quickSel = the race whose breakdown is shown.
  var quickRunning = false, quick = null, quickSel = null;
  function buildSig(b) {                                   // what decides a build's numbers (its name does not)
    var t = b.talents || {};
    return JSON.stringify([Object.keys(t).sort().map(function (k) { return k + t[k]; }), b.pet || null, b.sacrifice || null, b.oil, b.rotation,
      b.timeline && b.timeline.length ? b.timeline : null, WL.cleanParams(b.params, WL.actionsInUse(b)) || null, b.rules || null, b.groups || null, b.vars || null, b.actWhen || null, WL.cleanRanks(b.ranks) || null]);   // round 172: APL parts too; round 317: spell ranks
  }
  function quickFromSheet() {
    if (!ed.from || running || dirty) return null;
    var src = WL.BUILDS.filter(function (b) { return b.key === ed.from; })[0];
    if (!src || buildSig(src) !== buildSig(ed.b)) return null;
    var rows = results.filter(function (r) { return r.build.key === src.key && !isBase(r); });
    if (!rows.length) return null;
    var top = cmpBuilds()[0];
    return { sheet: true, b: src, sig: buildSig(ed.b), n: rows[0].iterations, name: ed.b.short,
      rows: rows.map(function (r) { return { race: r.race, dps: r.dps, err: r.dpsErr, bySpell: r.bySpell, dur: r.avgDuration }; }).sort(function (a, z) { return z.dps - a.dps; }),
      ref: top && top.build.key !== src.key ? { b: top.build, race: top.race, dps: top.dps } : null };
  }
  function quickSim() {
    if (quickRunning || running || batchRunning || chartRunning) { edMsg('Wait for the current run to finish.', true); return; }
    var errs = WL.validateBuild(ed.b).concat(timelineErrors().map(function (x) { return 'Timeline: ' + x.msg; }));
    if (errs.length) { edMsg('Fix the checks first: ' + errs[0], true); return; }
    readSettings();
    var c = JSON.parse(JSON.stringify(cfg)), n = 300, b = makeCustom(ed.b, 'quick_preview'), sig = buildSig(ed.b), name = ed.b.short, changed = dirty;
    c.fight.iterations = n;
    var top = cmpBuilds()[0], jobs = WL.RACE_KEYS.map(function (rk) { return { kind: 'combo', build: b, race: rk, cfg: c }; });
    if (top && top.build.key !== ed.editing) jobs.push({ kind: 'combo', build: top.build, race: top.race, cfg: c, ref: true });
    var out = [], done = 0; quickRunning = true; $('edQuick').disabled = true;
    renderQuickOut('Simulating… 0 / ' + jobs.length);
    WL.SimPool.run(jobs, function (j, res) {
      out.push({ job: j, r: res.r }); renderQuickOut('Simulating… ' + (++done) + ' / ' + jobs.length);
    }, function () {
      quickRunning = false; $('edQuick').disabled = false;
      var ref = out.filter(function (o) { return o.job.ref; })[0];
      quick = { sig: sig, n: n, name: name, changed: changed, b: b,
        rows: out.filter(function (o) { return !o.job.ref; }).map(function (o) { return { race: o.job.race, dps: o.r.dps, err: o.r.dpsErr, bySpell: o.r.bySpell, dur: o.r.avgDuration }; })
          .sort(function (a, z) { return z.dps - a.dps; }),
        ref: ref ? { b: ref.job.build, race: ref.job.race, dps: ref.r.dps } : null };
      quickSel = null; renderQuickOut();
    });
  }
  // Round 148 (user, idea 7): what each talent point of the editor's build is worth. The build is simulated as it is and
  // once per talent with one point fewer there (WL.buildWithoutPoint: a talent that is gone takes its priority actions,
  // timeline spells and sacrifice with it), all on the same fights, with one race: the best race of its quick sim or its
  // sheet row, else the race you rank for, else Undead.
  // Round 325b (user: "can we instead change the table to how much dps the talent adds vs not having it at all"): once per
  // talent WITHOUT IT AT ALL (WL.buildWithoutTalent), so a row is the whole talent's worth; "Needed for" counts the whole talent.
  var ptVals = null;
  function ptRace() {
    var q = quick && quick.sig === buildSig(ed.b) ? quick : quickFromSheet();
    return q && q.rows.length ? q.rows[0].race : (myRace || 'undead');
  }
  function talentPoints() {
    if (quickRunning || running || batchRunning || chartRunning) { edMsg('Wait for the current run to finish.', true); return; }
    var errs = WL.validateBuild(ed.b).concat(timelineErrors().map(function (x) { return 'Timeline: ' + x.msg; }));
    if (errs.length) { edMsg('Fix the checks first: ' + errs[0], true); return; }
    readSettings();
    var c = JSON.parse(JSON.stringify(cfg)), n = c.fight.weightIterations, race = ptRace(), sig = buildSig(ed.b), changed = dirty;
    var order = WL.TALENTS.map(function (t) { return t.key; });
    var rows = Object.keys(ed.b.talents).filter(function (k) { return ed.b.talents[k] > 0; })
      .sort(function (a, z) { return order.indexOf(a) - order.indexOf(z); }).map(function (k) {
        var w = WL.buildWithoutTalent(ed.b, k);
        return { key: k, pts: ed.b.talents[k], notes: w.notes, need: WL.pointNeededFor(ed.b, k, true), b: makeCustom(w.build, 'pt_' + k), dps: null };
      });
    var base = { dps: null }, jobs = [{ kind: 'weight', build: makeCustom(ed.b, 'pt_base'), race: race, cfg: c, n: n, stat: null, base: true }], done = 0, t0 = performance.now();
    rows.forEach(function (r, i) { jobs.push({ kind: 'weight', build: r.b, race: race, cfg: c, n: n, stat: null, i: i }); });
    quickRunning = true; $('edQuick').disabled = $('edPoints').disabled = true;
    renderPts('Simulating 0 / ' + jobs.length + '…');
    WL.SimPool.run(jobs, function (j, res) {
      if (j.base) base.dps = res.dps; else rows[j.i].dps = res.dps;
      renderPts('Simulating ' + (++done) + ' / ' + jobs.length + '…');
    }, function () {
      quickRunning = false; $('edQuick').disabled = $('edPoints').disabled = false;
      ptVals = { sig: sig, race: race, n: n, base: base.dps, rows: rows, name: ed.b.short, changed: changed, secs: ((performance.now() - t0) / 1000).toFixed(1) };
      renderPts();
    });
  }
  function renderPts(msg) {
    var box = $('edPtsOut'); if (!box) return;
    if (msg) { box.innerHTML = '<p class="meta">' + esc(msg) + '</p>'; return; }
    var P = ptVals;
    if (!P) { box.innerHTML = ''; return; }
    var old = P.sig !== buildSig(ed.b);
    // Round 325 (user: "some talents have value even though they dont contribute to dps … can we change that to a better
    // presentation"): two groups, the points that add damage and those with (almost) none of their own (under 0.05% of the
    // build's DPS either way), and a "Needed for" column: the deeper talents of the build that need the point (WL.pointNeededFor),
    // whose value is not in the point's own number. Round 325b: every row is the whole talent (all its points gone), with
    // a "Per point" column (the talent's worth / its points).
    var nil = 0.0005 * P.base, val = function (r) { return P.base - r.dps; };
    var rows = P.rows.slice().sort(function (a, z) { return val(z) - val(a); }), max = Math.max.apply(null, rows.map(function (r) { return Math.abs(val(r)); }).concat([1e-9]));
    var dmg = rows.filter(function (r) { return Math.abs(val(r)) >= nil; }), none = rows.filter(function (r) { return Math.abs(val(r)) < nil; });
    function needCell(r) {
      var need = r.need || [];
      if (!need.length) return '<td class="ptneed"></td>';
      var t = WL.TALENT_BY_KEY[need[0]], all = need.map(function (k) { return WL.TALENT_BY_KEY[k].name; });
      return '<td class="ptneed" title="' + esc('Without this talent the build could not have: ' + all.join(', ') + '. Their worth is in their own rows, not in this one.') + '">' +
        icon('talent_' + t.key, t.name, '', talentTip(t, ed.b.talents[t.key] || 1)) + ' ' + esc(t.name) + (need.length > 1 ? ' <span class="meta">+' + (need.length - 1) + '</span>' : '') + '</td>';
    }
    function row(r) {
      var t = WL.TALENT_BY_KEY[r.key], v = val(r), pct = P.base ? 100 * v / P.base : 0, z = Math.abs(v) < nil;
      var note = r.notes.length ? 'Without it: ' + r.notes.join('; ') + '.' : '';
      return '<tr class="' + (z ? 'ptnil' : '') + '"' + (note ? ' title="' + esc(note) + '"' : '') + '><td class="ptname">' + icon('talent_' + t.key, t.name, '', talentTip(t, r.pts)) + ' ' + esc(t.name) + simMark(t) + (note ? ' <span class="meta">*</span>' : '') + '</td>' +
        '<td class="n">' + r.pts + '/' + t.ranks + '</td><td><span class="ptbar"><i class="' + (v < 0 ? 'neg' : '') + '" style="width:' + (100 * Math.abs(v) / max).toFixed(1) + '%"></i></span></td>' +
        '<td class="n" style="color:var(' + (z ? '--muted' : v >= 0 ? '--good' : '--bad') + ')">' + (v >= 0 ? '+' : '') + fmt(v, 1) + '</td><td class="n"' + (z ? ' style="color:var(--muted)"' : '') + '>' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%</td>' +
        '<td class="n" style="color:var(--muted)">' + (r.pts > 1 && !z ? (v >= 0 ? '+' : '') + fmt(v / r.pts, 1) : '') + '</td>' + needCell(r) + '</tr>';
    }
    box.innerHTML = '<div class="ptbox' + (old ? ' old' : '') + '">' + (old ? '<p class="qold">The build changed since this was measured — measure again.</p>' : '') +
      '<h3>What each talent is worth <span class="meta">— ' + esc(P.name) + ', ' + esc(WL.RACES[P.race].name) + ', ' + fmt(P.base, 1) + ' DPS</span></h3>' +
      '<div class="scroll"><table class="pttab"><thead><tr><th>Talent</th><th class="n">Points</th><th>The whole talent</th><th class="n">DPS</th><th class="n">%</th>' +
      '<th class="n" title="The talent\'s DPS shared out over its points (an average: the points of a talent are not always worth the same)">Per point</th>' +
      '<th title="The deeper talents of this build that need this talent: it is there to reach them (the row rule, 5 points per row, or a talent that needs it first)">Needed for</th></tr></thead><tbody>' +
      dmg.map(row).join('') +
      (none.length ? '<tr class="ptgrp"><td colspan="7">No damage of their own' + (dmg.length ? '' : ' (every talent)') + ': there for the talents they lead to, or for survival and utility</td></tr>' + none.map(row).join('') : '') +
      '</tbody></table></div>' +
      '<p class="meta">The DPS the build gets from each talent: the build as it is against the same build without any point in that talent, ' + fmt(P.n) + ' fights each, the same fights for all' +
      (P.changed ? ', with settings changed since the last Sim!' : '') + ' (' + P.secs + ' s). Only the talent itself is measured: the deeper talents it leads to stay in, so ' +
      '<b>Needed for</b> shows them, and their worth is in their own rows. A talent marked * also takes out what only it allows (hover for what). ' +
      'Talents can add up to a bit more or less than the build\'s DPS together, as some of them help each other. ' +
      'Differences of a few tenths of a percent can be noise. A minus means the build does better without that talent.</p></div>';
  }
  function renderQuickOut(msg) {
    var box = $('edQuickOut');
    if (msg) { box.innerHTML = '<p class="meta qempty">' + esc(msg) + '</p>'; return; }
    var q = quick || quickFromSheet();
    if (!q) {
      box.innerHTML = '<p class="meta qempty">Press <b>Quick estimate (not added)</b> to see its DPS for every race and where the damage comes from: 300 fights per race ' +
        'with the current settings, without adding the build to the sheet.</p>';
      return;
    }
    var rows = q.rows, bestM = rows[0], sel = rows.filter(function (r) { return r.race === quickSel; })[0] || bestM, ref = q.ref;
    var old = q.sig !== buildSig(ed.b), hi = bestM.dps, lo = rows[rows.length - 1].dps, vs = ref ? (bestM.dps / ref.dps - 1) * 100 : null;
    var h = '<div class="quick' + (old ? ' old' : '') + '">';
    if (old) h += '<p class="qold">The build changed since this quick estimate: press Quick estimate again.</p>';
    h += '<div class="qhead"><div class="qdps"><b>' + fmt(bestM.dps, 1) + '</b><span>DPS</span></div><div class="qsub">' +
      '<span class="qname">' + esc(q.name) + '</span>' +
      '<span>' + icon('race_' + bestM.race, WL.RACES[bestM.race].name) + ' ' + esc(WL.RACES[bestM.race].name) + ' <span class="meta">best race · ±' + fmt(bestM.err, 1) + '</span></span>' +
      (ref ? '<span><b class="qvs" style="color:var(' + (vs >= 0 ? '--good' : '--bad') + ')">' + (vs >= 0 ? '+' : '') + vs.toFixed(2) + '%</b> <span class="meta">vs the sheet\'s best, ' +
        split(ref.b) + ' ' + esc(ref.b.short) + ' (' + esc(WL.RACES[ref.race].name) + '), on the same fights</span></span>'
        : q.sheet ? '<span class="meta">the best build on the sheet</span>' : '') +
      '</div></div>';
    // one row per race: bar = DPS against the best race (full), from 0 (round 166, user)
    h += '<div><h3>Races <span class="meta">— click one for its damage breakdown</span></h3><div class="qraces">' + rows.map(function (r) {
      var d = (r.dps / hi - 1) * 100, R = WL.RACES[r.race];
      return '<button type="button" class="qrace" data-qrace="' + r.race + '" aria-pressed="' + (r === sel) + '" title="' +
        esc(R.name + ': ' + R.racials.map(function (y) { return y.name; }).join(', ') + ' — ±' + fmt(r.err, 1) + ' DPS.') + '">' +
        (icon('race_' + r.race, R.name) || '<span></span>') + '<span>' + esc(R.name) + '</span>' +   // round 172 (user): a number, no bar
        '<span class="n"><b>' + fmt(r.dps, 1) + '</b></span><span class="d" style="color:var(' + (r === bestM ? '--good' : '--bad') + ')">' + (r === bestM ? 'best' : d.toFixed(2) + '%') + '</span></button>';
    }).join('') + '</div></div>';
    // damage breakdown of the picked race (damage on extra targets counts toward its spell)
    var by = {}, total = 0;
    Object.keys(sel.bySpell).forEach(function (k) { var dm = sel.bySpell[k].dmg; if (!(dm > 0)) return; var bk = baseKey(k); by[bk] = (by[bk] || 0) + dm; total += dm; });
    var keys = Object.keys(by).sort(function (a, z) { return by[z] - by[a]; }), max = keys.length ? by[keys[0]] : 1;
    h += '<div><h3>Damage breakdown · ' + esc(WL.RACES[sel.race].name) + ' <span class="meta">— share of the damage · DPS</span></h3><div class="qdmg">' + keys.map(function (k) {
      return (icon(iconKeyOf(k), spellName(k), '', spellTipByKey(k, q.b)) || '<span></span>') + '<span class="qn">' + esc(rankedName(k, q.b)) + '</span>' +
        '<span class="qbar"><i style="width:' + (100 * by[k] / max).toFixed(1) + '%;background:' + schoolColor(k, ed.b) + '"></i></span>' +   // round 177: by school
        '<span class="n">' + fmt(100 * by[k] / total, 1) + '%</span><span class="n meta">' + fmt(by[k] / sel.dur, 1) + '</span>';
    }).join('') + '</div></div>';
    h += '<p class="meta qfoot">' + (q.sheet
      ? 'These are this build\'s results on the sheet (' + fmt(q.n) + ' fights per race). Change a talent or the priority, then press Quick estimate to see what it does.'
      : fmt(q.n) + ' fights per race with the current settings' + (q.changed ? ' (changed since the last Sim!)' : '') + '. A quick look: the DPS is good to about ±' + fmt(bestM.err, 0) +
        '; "' + addTxt() + '"' + (WL.NEWUI ? '' : ' + Sim!') + ' for the full run.') + '</p>';
    box.innerHTML = h + '</div>';
  }

  // ---------- W7+ fight timeline, "super advanced" (round 70, user; A73) ----------
  // Drag spells from the palette onto a lane as long as the fight; each block is as wide as the time it blocks the caster
  // (cast or GCD; channels their duration) with the current stats. A drop never overlaps: it moves to the first free
  // moment at or after the drop point. Cooldowns, talents and the fight length are checked; the priority fills every gap.
  var tl = { px: 8, sel: -1 };
  function tlCfg() { readSettings(); return cfg; }
  function tlSorted() { (ed.b.timeline || []).sort(function (a, z) { return a.t - z.t; }); return ed.b.timeline || []; }
  function timelineErrors() {
    if (!ed.b || !ed.b.timeline || !ed.b.timeline.length) return [];
    tlSorted(); return WL.checkTimeline(ed.b, tlCfg()).filter(function (x) { return !/after the fight/.test(x.msg); });
  }
  function tlSpan(k) { return WL.timelineSpan(ed.b, tlCfg(), k).span; }
  // First moment ≥ t where a spell of `span` s fits between the entries (skipping index `skip`).
  function tlFreeAt(t, span, skip) {
    var L = tlSorted(), moved = true, guard = 0; t = Math.max(0, Math.round(t * 10) / 10);
    while (moved && guard++ <= L.length + 1) {
      moved = false;
      for (var i = 0; i < L.length; i++) {
        if (i === skip) continue;
        var s = L[i].t, e = s + tlSpan(L[i].k);
        if (t < e - 1e-6 && t + span > s + 1e-6) { t = Math.ceil(e * 100 - 1e-9) / 100; moved = true; }   // round UP (rounding down looped forever)
      }
    }
    return t;
  }
  function tlPlace(k, t, skip) {
    var L = ed.b.timeline, nt = tlFreeAt(t, tlSpan(k), skip);
    if (skip != null && skip >= 0) L[skip].t = nt; else L.push({ t: nt, k: k });
    tlSorted(); tl.sel = L.map(function (e) { return e.t === nt && e.k === k; }).indexOf(true);
  }
  function tlName(k) { return WL.SPELLS[k].name; }
  function renderTimeline() {
    var on = !!ed.b.timeline;
    $('edTl').hidden = !on;
    if (!on) return;
    var c = tlCfg(), dur = c.fight.duration, px = tl.px, L = tlSorted(), bad = {};
    WL.checkTimeline(ed.b, c).forEach(function (x) { bad[x.i] = x.msg; });
    $('edTlPal').innerHTML = WL.TIMELINE_SPELLS.filter(function (k) { var s = WL.SPELLS[k]; return !s.talent || ed.b.talents[s.talent]; }).map(function (k) {
      var sp = WL.timelineSpan(ed.b, c, k);
      return '<span class="tlpal" draggable="true" data-tlnew="' + k + '" title="' + esc(tlName(k)) + ' — drag onto the timeline (' +
        (sp.cast ? sp.cast.toFixed(2) + ' s cast' : 'instant') + (sp.cd ? ', ' + sp.cd + ' s cooldown' : '') + ')">' + icon(k === 'lifeTap' ? 'lifeTap' : (ACTION_ICON[k] || k), tlName(k)) + '</span>';
    }).join('');
    var ticks = '';
    for (var s = 0; s <= dur; s += 5) ticks += '<span class="tltick' + (s % 30 ? '' : ' major') + '" style="left:' + (s * px) + 'px">' + (s % 10 ? '' : s + 's') + '</span>';
    var blocks = L.map(function (e, i) {
      var w = Math.max(6, tlSpan(e.k) * px), late = e.t >= dur;
      return '<span class="tlblk' + (i === tl.sel ? ' sel' : '') + (bad[i] ? ' bad' : '') + (late ? ' late' : '') + '" draggable="true" data-tlmove="' + i + '" style="left:' + (e.t * px) + 'px;width:' + w + 'px;--c:' + colorOf(e.k) + '" title="' +
        esc(tlName(e.k) + ' at ' + e.t.toFixed(1) + ' s' + (bad[i] ? ' — ' + bad[i] : '')) + '">' + icon(e.k === 'lifeTap' ? 'lifeTap' : (ACTION_ICON[e.k] || e.k), tlName(e.k)) + '</span>';
    }).join('');
    $('edTlLane').style.width = (dur * px + 40) + 'px';
    $('edTlLane').innerHTML = '<div class="tlaxis">' + ticks + '</div><div class="tlrow">' + blocks + '</div>';
    var se = L[tl.sel];
    $('edTlSel').innerHTML = se ? '<b>' + esc(tlName(se.k)) + '</b> at <input id="edTlT" type="number" min="0" step="0.1" value="' + se.t.toFixed(1) + '"> s ' +
      '<button type="button" data-tlnudge="-1" title="One GCD earlier">◀</button><button type="button" data-tlnudge="1" title="One GCD later">▶</button> ' +
      '<button type="button" data-tldel="1">Remove</button>' : '<span class="meta">Click a spell on the timeline to move or remove it.</span>';
    var used = L.length ? L[L.length - 1].t + tlSpan(L[L.length - 1].k) : 0;
    $('edTlInfo').textContent = L.length + ' spell' + (L.length === 1 ? '' : 's') + ' · scripted until ' + used.toFixed(1) + ' s of ' + dur + ' s · the priority fills every gap and takes over after the end';
  }
  // drag & drop: palette → lane (new), block → lane (move)
  $('editor').addEventListener('dragstart', function (e) {
    var n = e.target.closest && e.target.closest('[data-tlnew]'), m = e.target.closest && e.target.closest('[data-tlmove]');
    if (!n && !m) return;
    e.dataTransfer.setData('text/plain', n ? 'new:' + n.getAttribute('data-tlnew') : 'move:' + m.getAttribute('data-tlmove'));
    e.dataTransfer.effectAllowed = 'move';
  });
  $('edTlLane').addEventListener('dragover', function (e) { e.preventDefault(); });
  $('edTlLane').addEventListener('drop', function (e) {
    e.preventDefault();
    var v = e.dataTransfer.getData('text/plain') || '', r = $('edTlLane').getBoundingClientRect(), t = (e.clientX - r.left) / tl.px;
    if (v.indexOf('new:') === 0) tlPlace(v.slice(4), t);
    else if (v.indexOf('move:') === 0) { var i = +v.slice(5), L = tlSorted(); if (L[i]) tlPlace(L[i].k, t, i); }
    renderEditor();
  });
  function timelineClick(t) {
    var x, L = ed.b && ed.b.timeline;
    if (t.closest('#edTlOn')) { return false; }
    if (!L) return false;
    if ((x = t.closest('[data-tlmove]'))) { tl.sel = +x.getAttribute('data-tlmove'); renderEditor(); return true; }
    if ((x = t.closest('[data-tlnew]'))) { var k = x.getAttribute('data-tlnew'), last = L.length ? L[L.length - 1] : null;   // click = add at the end
      tlPlace(k, last ? last.t + tlSpan(last.k) : 0); renderEditor(); return true; }
    if ((x = t.closest('[data-tlnudge]'))) { var se = L[tl.sel]; if (!se) return true;
      var g = WL.timelineSpan(ed.b, tlCfg(), 'lifeTap').gcd, nt = Math.max(0, se.t + g * +x.getAttribute('data-tlnudge'));
      if (+x.getAttribute('data-tlnudge') < 0) { se.t = nt; tlSorted(); tl.sel = L.indexOf(se); } else tlPlace(se.k, nt, tl.sel);
      renderEditor(); return true; }
    if (t.closest('[data-tldel]')) { if (L[tl.sel]) L.splice(tl.sel, 1); tl.sel = -1; renderEditor(); return true; }
    if (t.closest('#edTlClear')) { ed.b.timeline = []; tl.sel = -1; renderEditor(); edMsg('Timeline cleared.'); return true; }
    if ((x = t.closest('[data-tlzoom]'))) { tl.px = Math.max(2, Math.min(32, tl.px * +x.getAttribute('data-tlzoom'))); renderEditor(); return true; }
    if (t.closest('#edTlFill')) {                  // start from what the priority does in fight #1
      var c = tlCfg(), nb = JSON.parse(JSON.stringify(ed.b)); delete nb.timeline;
      var r = WL.simulateOnce(nb, 'human', c, { log: true, seed: (c.fight.seed * 7919) >>> 0, duration: c.fight.duration });
      ed.b.timeline = r.log.filter(function (ev) { return ev.type === 'cast' && ev.precast == null && !ev.harvest && WL.TIMELINE_SPELLS.indexOf(ev.spell) >= 0; })
        .map(function (ev) { return { t: Math.round(ev.t * 100) / 100, k: ev.spell }; });
      // re-flow: an instant proc cast (Shadow Trance bolt, Soul Fire under Decimation) is placed with its normal cast time
      var endT = 0; ed.b.timeline.forEach(function (e) { e.t = Math.max(e.t, Math.ceil(endT * 100 - 1e-9) / 100); endT = e.t + tlSpan(e.k); });
      tl.sel = -1; renderEditor(); edMsg('Timeline filled from fight #1 of the priority (' + ed.b.timeline.length + ' casts, Human) — change it as you like.'); return true;
    }
    return false;
  }
  document.addEventListener('change', function (e) {
    if (!ed.b) return;
    var ep = e.target.getAttribute && e.target.getAttribute('data-edparam');   // a number of a priority action (round 104)
    if (ep) {
      var ak = ep.split(':'), nv = parseFloat(e.target.value);
      ed.b.params = ed.b.params || {}; (ed.b.params[ak[0]] = ed.b.params[ak[0]] || {})[ak[1]] = isFinite(nv) ? nv : NaN;
      renderEditor(); return;
    }
    if (e.target.id === 'edTlOn') {
      if (e.target.checked) { ed.b.timeline = ed.tlStash || ed.b.timeline || []; } else { ed.tlStash = ed.b.timeline; delete ed.b.timeline; }
      tl.sel = -1; renderEditor();
    }
    if (e.target.id === 'edTlT') { var se = ed.b.timeline && ed.b.timeline[tl.sel]; var v = parseFloat(e.target.value);
      if (se && isFinite(v)) tlPlace(se.k, v, tl.sel); renderEditor(); }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Delete' || e.key === 'Backspace') && ed.b && ed.b.timeline && tl.sel >= 0 && document.activeElement && document.activeElement.closest &&
        document.activeElement.closest('#edTl') && document.activeElement.tagName !== 'INPUT') { ed.b.timeline.splice(tl.sel, 1); tl.sel = -1; renderEditor(); e.preventDefault(); }
  });

  $('edTrees').addEventListener('contextmenu', function (e) {
    var c = e.target.closest('[data-ed]'); if (!c) return; e.preventDefault(); edTalent(c.getAttribute('data-ed'), -1);
  });
  document.addEventListener('change', function (e) {                   // round 317: spell ranks (build details / editor)
    var t = e.target, rk = t.getAttribute && t.getAttribute('data-rk'); if (!rk) return;
    if (t.hasAttribute('data-rankof')) rankFromResults(t.getAttribute('data-rankof'), rk, t.value);
    else if (t.hasAttribute('data-edrank') && ed.b) edSetRank(rk, t.value);
  });
  document.addEventListener('change', function (e) {
    if (!ed.b) return;
    if (e.target.id === 'edPet') { ed.b.pet = e.target.value || null; renderEditor(); }
    if (e.target.id === 'edSac') { ed.b.sacrifice = e.target.value || null; renderEditor(); }
    if (e.target.id === 'edOil') { ed.b.oil = e.target.value; renderEditor(); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'edName' && ed.b) ed.b.short = e.target.value.slice(0, 40); });
  function editorClick(t, ev) {
    if (timelineClick(t)) return true;
    var qr = t.closest('[data-qrace]'); if (qr) { quickSel = qr.getAttribute('data-qrace'); renderQuickOut(); return true; }   // quick sim: breakdown of that race
    var c = t.closest('#edTrees [data-ed]'); if (c) { edTalent(c.getAttribute('data-ed'), ev.shiftKey ? -1 : 1); return true; }
    var b = ed.b, x;
    if ((x = t.closest('[data-edresettree]'))) {       // clear one tree
      var tr = x.getAttribute('data-edresettree');
      Object.keys(b.talents).forEach(function (k) { if (WL.TALENT_BY_KEY[k].tree === tr) delete b.talents[k]; });
      renderEditor(); edMsg(WL.TREES[tr].name + ' talents reset.'); return true;
    }
    if (t.closest('#edResetAll')) { b.talents = {}; renderEditor(); edMsg('All talents reset.'); return true; }
    if ((x = t.closest('[data-edup]'))) { var i = +x.getAttribute('data-edup'); b.rotation.splice(i - 1, 0, b.rotation.splice(i, 1)[0]); renderEditor(); return true; }
    if ((x = t.closest('[data-eddown]'))) { var j = +x.getAttribute('data-eddown'); b.rotation.splice(j + 1, 0, b.rotation.splice(j, 1)[0]); renderEditor(); return true; }
    if ((x = t.closest('[data-edrm]'))) { b.rotation.splice(+x.getAttribute('data-edrm'), 1); WL.dropUnusedActWhen(b); renderEditor(); return true; }   // round 186: its condition goes with it
    if (ruleClick(t)) return true;                     // round 157: rules, groups, variables
    if (t.closest('#edAdd')) {   // new actions go in front of the filler so they can fire
      var a = $('edAddAct').value, added = WL.addAction(b, a);         // round 186 (user): always the plain action
      renderEditor();
      if (added.rule) edMsg('"' + simpleName(a) + '" is already in the list with a condition of its own, so the new one was added as a plain line in the advanced list.');
      return true;
    }
    if (t.closest('#edLoadFrom')) { var src = WL.BUILDS.filter(function (y) { return y.key === $('edFrom').value; })[0]; edStart(src || null); edMsg(src ? 'Loaded "' + src.short + '".' : 'Empty build.'); return true; }
    if (t.closest('#edNew')) { edStart(null); edMsg('Empty build.'); return true; }
    if (t.closest('#edSave')) { edSave(); return true; }
    if (t.closest('#edSaveNew')) { edSave(true); return true; }          // round 186: a second version of the build
    if (t.closest('#edPoints')) { talentPoints(); return true; }
    if (t.closest('#edQuick')) { quickSim(); return true; }
    if ((x = t.closest('[data-edit]'))) { edStart(WL.BUILDS.filter(function (y) { return y.key === x.getAttribute('data-edit'); })[0]); edMsg('Editing — press "' + addTxt(1) + '" when done, or "' + addTxt(2) + '" to keep it as a second build.'); return true; }
    if ((x = t.closest('[data-edremove]'))) { edRemove(x.getAttribute('data-edremove')); return true; }
    if ((x = t.closest('[data-edheld]'))) {
      var hk = x.getAttribute('data-edheld'), hb = heldCustoms.filter(function (h) { return h.key === hk; })[0]; if (!hb) return true;
      edLoadBuild(WL.decodeBuild(hb.code)); ed.held = hk;
      edMsg(hb.why[0] + '. Spend the points, then press "' + addTxt() + '".'); return true;
    }
    if ((x = t.closest('[data-edheldremove]'))) {
      var rk = x.getAttribute('data-edheldremove'); heldCustoms = heldCustoms.filter(function (h) { return h.key !== rk; });
      if (ed.held === rk) ed.held = null;
      saveCustoms(); renderEditor(); edMsg('Removed.'); return true;
    }
    if (t.closest('#edCopy')) {
      $('edCode').value = WL.encodeBuild(b);
      try { navigator.clipboard.writeText($('edCode').value).then(function () { edMsg('Build code copied.'); }, function () { $('edCode').select(); edMsg('Selected — press Ctrl+C.'); }); }
      catch (e2) { $('edCode').select(); edMsg('Selected — press Ctrl+C.'); }
      return true;
    }
    if (t.closest('#edWowhead')) {                                     // round 166: Wowhead Forever talent link
      $('edCode').value = WL.wowheadTalentLink(b);
      try { navigator.clipboard.writeText($('edCode').value).then(function () { edMsg('Wowhead talent link copied.'); }, function () { $('edCode').select(); edMsg('Selected — press Ctrl+C.'); }); }
      catch (e4) { $('edCode').select(); edMsg('Selected — press Ctrl+C.'); }
      return true;
    }
    if (t.closest('#edAplOut')) { aplExportOpen(b, cfg, b.short || 'the build in the editor'); return true; }   // round 278
    if (t.closest('#edAplIn')) { aplImportOpen(null); return true; }
    if (t.closest('#edLoadCode')) {
      var wt = null;
      try { wt = WL.parseWowheadTalents($('edCode').value); } catch (e5) { edMsg(e5.message, true); return true; }
      if (wt) {                                                          // round 166: a Wowhead talent link sets the talents
        ed.b.talents = wt; renderEditor();
        var sp = WL.WOWHEAD_TREES.map(function (tr) { return WL.TALENTS.filter(function (x) { return x.tree === tr; }).reduce(function (a, x) { return a + (wt[x.key] || 0); }, 0); });
        edMsg('Talents from the Wowhead link: ' + sp.join('/') + (WL.validateBuild(ed.b).length ? ' — see the checks.' : '.'));
        return true;
      }
      if (!codeKind($('edCode').value) && armTakes($('edCode').value)) { edMsg(''); return true; }   // round 299: an armory link
      if (!codeKind($('edCode').value)) { edMsg($('edCode').value.trim() ? NOT_A_CODE : 'Paste a code first.', true); return true; }
      try {
        if (codeKind($('edCode').value) === 'gear') edMsg('That is a gear code (WFG1), not a build code — ' + gbLoadCode($('edCode').value));
        else if (codeKind($('edCode').value) === 'settings') {        // a settings code in the build box (round 102)
          edMsg('That is a settings code (WFS1), not a build code — settings loaded: ' + applySettingsCode($('edCode').value));
        } else { var d = edLoadBuild(WL.decodeBuild($('edCode').value)); edMsg('Build code loaded' + (d.migrated ? ' (' + d.migrated.join('; ') + ')' : '') + (WL.validateBuild(d).length ? ' — see the checks.' : '.')); }
      } catch (e3) { edMsg(e3.message, true); }
      return true;
    }
    return false;
  }

  // ---------- W9: saved presets (built-in + yours, stored as settings codes) ----------
  // Round 115 (user): the preset controls live in the quick-setup bar at the top. Built-in: the defaults and "self-buffed"
  // (hit-capped gear / max buffs & consumables are the two switches next to it). A preset is a whole setup; an old gear set
  // (value 'g…') only carries the sheet values.
  var userPresets = [];
  try { userPresets = JSON.parse(localStorage.getItem('wfs.presets') || '[]') || []; } catch (e) { userPresets = []; }
  function builtinPresets() {
    var d = WL.pageDefaultConfig(), self = WL.pageDefaultConfig();   // round 211: with the page's gear (Pre-BiS)
    Object.keys(self.buffs).forEach(function (k) { self.buffs[k].on = false; });
    Object.keys(self.debuffs).forEach(function (k) { self.debuffs[k].on = k === 'sunderArmor' || k === 'faerieFire'; });
    var onNames = function (o) { return Object.keys(o).filter(function (k) { return o[k].on; }).map(function (k) { return o[k].name.replace(/ [×(].*$/, ''); }); };
    // Round 186 (user): "Full buffs" is back as a preset — the default gear and fight with the quick setup's "max" buffs,
    // debuffs and consumables (every raid buff, the boss debuffs that stack, the best consumable of each group).
    var full = WL.pageDefaultConfig(); applySidePreset(full, 'max');
    return [{ name: 'Default (' + onNames(d.buffs).length + ' raid buffs; ' + onNames(d.debuffs).join(', ') + ')', code: WL.encodeSettings(d), builtin: true },
            { name: 'Self-buffed (no raid buffs; Sunder Armor + Faerie Fire only)', code: WL.encodeSettings(self), builtin: true },
            { name: 'Full buffs (every raid buff, the boss debuffs that stack and the best consumable of each kind)', code: WL.encodeSettings(full), builtin: true }];
  }
  function savePresets() { try { localStorage.setItem('wfs.presets', JSON.stringify(userPresets)); } catch (e) { /* page only */ } }
  function renderPresets(sel) {
    var opts = function (list, tag) { return list.map(function (p, i) { return '<option value="' + tag + i + '">' + esc(p.name) + '</option>'; }).join(''); };
    $('presetSel').innerHTML = '<optgroup label="Built-in">' + opts(builtinPresets(), 'b') + '</optgroup>' +
      (userPresets.length ? '<optgroup label="Yours">' + opts(userPresets, 'u') + '</optgroup>' : '') +
      (userGear.length ? '<optgroup label="Your gear sets (gear only)">' + opts(userGear, 'g') + '</optgroup>' : '');
    if (sel) $('presetSel').value = sel;
    // Round 181 (user: "just have all presets be a dropdown"): the list behind "Presets ▾" — load with a click, ✕ deletes one of
    // yours; saving is at the bottom of the same list.
    var row = function (p, v, kind) {
      var label = kind === 'b' ? p.name.replace(/ \(.*$/, '') : p.name;
      return '<div class="pmrow"><button type="button" role="menuitem" data-pload="' + v + '" title="' + esc('Load: ' + p.name) + '">' + esc(label) + '</button>' +
        (kind === 'b' ? '' : '<button type="button" class="pdel" data-pdel="' + v + '" aria-label="' + esc('Delete ' + p.name) + '" title="' + esc('Delete ' + p.name) + '">✕</button>') + '</div>';
    };
    $('presetList').innerHTML = '<div class="pmhead">Built-in</div>' + builtinPresets().map(function (p, i) { return row(p, 'b' + i, 'b'); }).join('') +
      '<div class="pmhead">Yours</div>' + (userPresets.length ? userPresets.map(function (p, i) { return row(p, 'u' + i, 'u'); }).join('') : '<p class="meta pmnone">None yet — save your current settings below.</p>') +
      (userGear.length ? '<div class="pmhead">Your gear sets (gear only)</div>' + userGear.map(function (p, i) { return row(p, 'g' + i, 'g'); }).join('') : '');
  }
  function closePresetMenu() { if ($('presetMenu')) $('presetMenu').hidden = true; if ($('presetMore')) $('presetMore').setAttribute('aria-expanded', 'false'); }
  document.addEventListener('click', function (e) {
    var t = e.target, m = $('presetMenu'); if (!m) return;
    if (t.closest && t.closest('#presetMore')) {
      if (!m.hidden) { closePresetMenu(); return; }
      var r = t.closest('#presetMore').getBoundingClientRect(); m.hidden = false; t.closest('#presetMore').setAttribute('aria-expanded', 'true');
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
      m.style.top = (r.bottom + m.offsetHeight + 8 > window.innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + 'px';
      return;
    }
    if (t.closest && t.closest('#presetMenu [data-pload]')) { setTimeout(closePresetMenu, 0); return; }   // the load itself: the preset click handler (a save closes it when it worked)
    if (!(t.closest && t.closest('#presetMenu'))) closePresetMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePresetMenu();
    if (e.key === 'Enter' && e.target && e.target.id === 'presetName') { e.preventDefault(); savePreset(); }   // Enter saves
  });
  window.addEventListener('scroll', closePresetMenu, true);
  function presetMsg(s, bad, full) { $('presetMsg').textContent = s; $('presetMsg').title = full || s; $('presetMsg').style.color = bad ? 'var(--bad)' : ''; }   // round 179: trimmed in its slot, whole on hover   // round 169: the presets sit by the settings
  function selectedPreset() { var v = $('presetSel').value, i = +v.slice(1); return v[0] === 'b' ? builtinPresets()[i] : v[0] === 'g' ? userGear[i] : userPresets[i]; }
  function loadPreset() {
    var p = selectedPreset(); if (!p) return;
    var race = $('t_race').value;
    try {
      if (p.gear) {                                        // an old gear set: sheet values only
        readSettings();
        Object.keys(p.gear).forEach(function (k) { if (k in cfg.gear) cfg.gear[k] = p.gear[k]; });   // round 152: an old set's Agility is ignored
        cfg.gearMode = null; preBisShown = null; gb().on = false;   // round 211: these numbers are your own gear (Custom)
        initSettings(); $('t_race').value = race; renderTotals(); markDirty();
        presetMsg('Loaded the gear of "' + p.name + '" — press Sim!', false, 'Loaded the gear of "' + p.name + '" (' + gearText(cfg.gear) + '); buffs, consumables and fight settings are unchanged. Press Sim!');
        return;
      }
      var o = WL.decodeSettings(p.code); WL.applySettings(cfg, o); initSettings(); $('t_race').value = race; renderTotals(); markDirty();
      presetMsg('Loaded "' + p.name.replace(/ \(.*$/, '') + '" — press Sim!', false, 'Loaded "' + p.name + '": ' + WL.describeSettings(o) + '. Press Sim!');
    } catch (e) { presetMsg(e.message, true); }
  }
  function savePreset() {
    readSettings();
    var name = ($('presetName').value || '').trim();
    if (!name) { presetMsg('Type a name first', true, 'Type a name for the preset first (the box at the bottom of the Presets list).'); return; }
    var i = userPresets.map(function (p) { return p.name; }).indexOf(name), p = { name: name, code: WL.encodeSettings(cfg) };
    if (i >= 0) userPresets[i] = p; else userPresets.push(p);
    savePresets(); renderPresets('u' + (i >= 0 ? i : userPresets.length - 1)); $('presetName').value = ''; closePresetMenu();   // round 181
    presetMsg((i >= 0 ? 'Updated' : 'Saved') + ' "' + name + '"', false, (i >= 0 ? 'Updated' : 'Saved') + ' "' + name + '" with all current settings: it is in the Presets list now, kept in this browser.');
  }
  function deletePreset() {
    var v = $('presetSel').value, i = +v.slice(1);
    if (v[0] === 'b') { presetMsg('Built-in: cannot be deleted', true); return; }
    var p;
    if (v[0] === 'g') { p = userGear.splice(i, 1)[0]; try { localStorage.setItem('wfs.gearSets', JSON.stringify(userGear)); } catch (e) { /* page only */ } }
    else { p = userPresets.splice(i, 1)[0]; savePresets(); }
    renderPresets(); presetMsg('Deleted "' + p.name + '".');
  }

  // ---------- W13: batch compare (+ round 44: "Add this run to compare" replaces "Pin as reference") ----------
  // A setup is { name, code } (simulated by "Sim batch") or, added from a finished run, { name, code, when, res } where
  // res = { buildKey: { dps, err, race } } is that run's best race per build — a frozen snapshot that is never re-simulated.
  var setups = [], batchRunning = false, lastBatch = null;
  try { setups = JSON.parse(localStorage.getItem('wfs.batchSetups') || '[]') || []; } catch (e) { setups = []; }
  try { localStorage.removeItem('wfs.pinned'); } catch (e) { /* the old pinned run (no settings code) cannot become a setup */ }
  function saveSetups() { try { localStorage.setItem('wfs.batchSetups', JSON.stringify(setups)); } catch (e) { /* storage unavailable: list lives in this page only */ } }
  function renderSetups() {
    $('batchList').innerHTML = setups.length ? setups.map(function (s, i) {
      var d = ''; try { d = WL.describeSettings(WL.decodeSettings(s.code)); } catch (e) { d = 'damaged code'; }
      return '<li><b>' + esc(s.name) + '</b>' + (s.res ? ' <span class="ctag snap" title="Results saved from a run — not simulated again">run · ' + esc(s.when || '') + '</span>' : '') +
        '<button type="button" data-bload="' + i + '" title="Load into the settings">Load</button>' +
        '<button type="button" data-brm="' + i + '" aria-label="Remove ' + esc(s.name) + '">Remove</button><span class="meta">' + esc(d) + '</span></li>';
    }).join('') : '<li class="meta" style="list-style:none;margin-left:-20px">No setups yet — "Add current settings", or "Add this run" to keep the results in the table. Add at least two.</li>';
  }
  function addSetup() {
    readSettings();
    var name = ($('batchName').value || '').trim() || 'Setup ' + (setups.length + 1);
    setups.push({ name: name, code: WL.encodeSettings(cfg) }); saveSetups(); renderSetups();
    $('batchName').value = ''; $('batchStatus').textContent = 'Added "' + name + '".';
  }
  function bestOfRun() {
    var res = {};
    results.forEach(function (r) { if (!isBase(r) && (!res[r.build.key] || r.dps > res[r.build.key].dps)) res[r.build.key] = { dps: r.dps, err: r.dpsErr, race: r.race }; });
    return res;
  }
  function addRunToCompare() {
    if (running || !results.length) return;
    var d = new Date(), when = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    var name = ($('batchName').value || '').trim() || 'Run ' + when;
    setups.push({ name: name, code: WL.encodeSettings(runCfg), when: when, res: bestOfRun() });
    saveSetups(); renderSetups(); $('batchName').value = '';
    $('tools').open = true;
    var needSim = setups.some(function (s) { return !s.res; });
    $('batchStatus').textContent = 'Added "' + name + '" (this run\'s results, frozen).' + (needSim ? ' Press "Sim batch" to simulate the other setups.' : '');
    if (!needSim) renderBatch(setups.map(function (s) { return s.res; }), setups.slice(), WL.BUILDS.slice());
    $('runMeta').textContent = 'Run saved to Batch compare as "' + name + '".';
  }
  function runBatch() {
    if (batchRunning || running || chartRunning) { $('batchStatus').textContent = 'Wait for the current run to finish.'; return; }
    if (!setups.length) { $('batchStatus').textContent = 'Add at least one setup first.'; return; }
    var bSetups = setups.slice(), builds = WL.BUILDS.slice();   // snapshots: edits during the batch count from the next one
    var cfgs = bSetups.map(function (s) { var c = WL.pageDefaultConfig(); WL.applySettings(c, WL.decodeSettings(s.code)); return c; });
    var best = bSetups.map(function (s) { return s.res ? JSON.parse(JSON.stringify(s.res)) : {}; });
    var jobs = [];
    cfgs.forEach(function (c, si) {
      if (bSetups[si].res) return;                                 // saved runs keep their results
      builds.forEach(function (b) { WL.RACE_KEYS.forEach(function (r) { jobs.push({ si: si, b: b, r: r }); }); });
    });
    var i = 0, t0 = performance.now();
    batchRunning = true; $('batchRun').disabled = true;
    (function step() {
      var until = performance.now() + 60;
      while (i < jobs.length && performance.now() < until) {
        var j = jobs[i++], r = WL.simulate(j.b, j.r, cfgs[j.si], { log: false });
        var cur = best[j.si][j.b.key];
        if (!cur || r.dps > cur.dps) best[j.si][j.b.key] = { dps: r.dps, err: r.dpsErr, race: j.r };
      }
      $('batchStatus').textContent = 'Batch: ' + i + ' / ' + jobs.length + ' combos…';
      if (i < jobs.length) { setTimeout(step, 0); return; }
      batchRunning = false; $('batchRun').disabled = false;
      $('batchStatus').textContent = 'Batch done: ' + jobs.length + ' combos simulated in ' + ((performance.now() - t0) / 1000).toFixed(1) +
        ' s' + (bSetups.some(function (s) { return s.res; }) ? ' (saved runs shown as they were)' : '') + '. Best race per build; Δ vs the first setup.';
      renderBatch(best, bSetups, builds);
    })();
  }
  function renderBatch(best, bSetups, builds) {
    lastBatch = { best: best, setups: bSetups, builds: builds };
    var ref = function (b) { var x = best[0][b.key]; return x ? x.dps : -1; };
    var order = builds.slice().sort(function (a, b) { return ref(b) - ref(a); });
    $('batchOut').innerHTML = '<thead><tr><th>Build</th>' + bSetups.map(function (s) { return '<th class="n">' + esc(s.name) + (s.res ? '<span class="sub">saved run</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      order.map(function (b) {
        return '<tr><td class="bname"><span class="split">' + split(b) + '</span>' + esc(b.short) + (b.custom ? '<span class="ctag">yours</span>' : '') + '</td>' + bSetups.map(function (s, si) {
          var x = best[si][b.key], x0 = best[0][b.key];
          if (!x) return '<td class="n meta" title="Not in this saved run (the build was added later)">–</td>';
          var d = si && x0 ? (x.dps / x0.dps - 1) * 100 : null;
          return '<td class="n"><b>' + fmt(x.dps, 1) + '</b> <span class="meta">±' + fmt(x.err, 1) + ' ' + esc(WL.RACES[x.race].name) + '</span>' +
            (d != null ? '<br><span style="color:var(' + (d >= 0 ? '--good' : '--bad') + ')">' + (d >= 0 ? '+' : '') + d.toFixed(2) + '%</span>' : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
  }

  // ---------- share link, copy results (round 140, user) ----------
  // A share link opens the page with the settings loaded and, if it names one, a build opened: a sheet build's row, or
  // your own build in the editor with a quick sim. Links always point at the public site (or at this page when it is the
  // site or a local copy), never at an address that only works for you.
  var SITE_URL = 'https://xnwlk.github.io/WarlockSIM/';
  function shareBase() {
    var h = location.hostname;
    return /^https?:$/.test(location.protocol) && (h === 'xnwlk.github.io' || h === 'localhost' || h === '127.0.0.1') ? location.origin + location.pathname : SITE_URL;
  }
  function shareNote(s, bad, text) {            // the box above the table: a message, and the text that was made
    $('shareOut').hidden = false; $('shareMsg').textContent = s; $('shareMsg').style.color = bad ? 'var(--bad)' : '';
    var box = $('shareText'); box.hidden = text == null;
    if (text != null) { box.value = text; box.rows = Math.max(2, Math.min(14, text.split('\n').length)); }
  }
  function copyText(text, okMsg) {
    shareNote('Copying…', false, text);
    var box = $('shareText'), fallback = function () { box.focus(); box.select(); shareNote('This page may not copy by itself here — the text is selected: press Ctrl+C.', false, text); box.select(); };
    try { navigator.clipboard.writeText(text).then(function () { shareNote(okMsg, false, text); }, fallback); } catch (e) { fallback(); }
  }
  function buildRaw(b) { return JSON.parse(decodeURIComponent(escape(atob(WL.encodeBuild(b).slice(WL.BUILD_CODE_PREFIX.length))))); }   // a build code's content
  function buildFromRaw(o) { return WL.decodeBuild(WL.BUILD_CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(o))))); }
  function shareUrl(r, ofRun) {                 // r: a result row to open, or null; ofRun: the settings the table was made with
    if (!r && !ofRun) readSettings();
    var c = r || ofRun || !dirty ? (results.length ? runCfg : cfg) : cfg, p = WL.sharePayload(WL.settingsSnapshot(c));   // round 334: + g, the default gear mode of this page
    if (r) { p.r = r.race; p.b = r.build.custom ? buildRaw(r.build) : r.build.key; }
    return WL.encodeShare(p).then(function (code) { return shareBase() + '#share=' + code; });
  }
  function shareLink(r) {
    shareUrl(r).then(function (url) {
      copyText(url, 'Link copied (' + fmt(url.length) + ' characters). It opens the sim with ' + (r ? 'the settings of this run and "' + r.build.short + '" opened.' : (dirty ? 'the settings as you have them now.' : 'these settings.')));
    }, function (e) { shareNote('Could not make the link: ' + e.message, true); });
  }
  // The results table as text for a chat: a title line, a fixed-width table in a code block, and a share link.
  function resultsText() {
    var rows = rowsForView(), top = best(), c = runCfg;
    var pad = function (s, n, left) { s = String(s); var sp = new Array(Math.max(0, n - s.length) + 1).join(' '); return left ? sp + s : s + sp; };
    var names = rows.map(function (r) { return r.build.short + ' (' + split(r.build) + ')'; }), nw = Math.max.apply(null, names.map(function (x) { return x.length; }).concat([5]));
    var rw = Math.max.apply(null, rows.map(function (r) { return WL.RACES[r.race].name.length; }).concat([4]));
    var nb = WL.activeBuffs(c).length, nc = WL.activeConsumables(c).filter(function (x) { return x.group !== 'stone'; }).length;
    var head = '**Xn\'s Forever Warlock Sim** · ' + gearLabel(c) + ' · ' + c.fight.duration + ' s fight' + ((c.fight.targets || 1) > 1 ? ', ' + c.fight.targets + ' targets' : '') + ' · ' + fmt(c.fight.iterations) + ' fights · ' +
      nb + ' raid buff' + (nb === 1 ? '' : 's') + ', ' + nc + ' consumable' + (nc === 1 ? '' : 's') + (myRace ? ' · ranked for ' + WL.RACES[myRace].name : '');
    var lines = [pad('#', 2, true) + '  ' + pad('Build', nw) + '  ' + pad('Race', rw) + '  ' + pad('DPS', 7, true) + '  vs best'];
    rows.forEach(function (r, i) {
      var d = (r.dps / top - 1) * 100;
      lines.push(pad(i + 1, 2, true) + '  ' + pad(names[i], nw) + '  ' + pad(WL.RACES[r.race].name, rw) + '  ' + pad(fmt(r.dps, 1), 7, true) + '  ' + (Math.abs(d) < 1e-9 ? 'best' : d.toFixed(2) + '%'));
    });
    return head + '\n```\n' + lines.join('\n') + '\n```';
  }
  function copyResults() {
    if (!results.length || running) { shareNote('Wait for the run to finish.', true); return; }
    var text = resultsText(), note = dirty ? ' These are the results of the last run, not of the settings you have changed since.' : '';
    shareUrl(null, true).then(function (url) { copyText(text + '\n' + url, 'Results copied as text for a chat, with a link that opens these settings.' + note); },
      function () { copyText(text, 'Results copied as text for a chat.' + note); });
  }
  var shared = null;                             // what a share link asked to open, until the results are there
  function openShared() {
    var sh = shared; if (!sh) return; shared = null;
    if (sh.custom) { $('editor').open = true; quickSim(); return; }
    var main = mainRow(sh.key); if (!main) return;
    var race = sh.race && sh.race !== main.race && results.some(function (x) { return x.build.key === sh.key && x.race === sh.race && !isBase(x); }) ? sh.race : main.race;
    if (race !== main.race) raceOpen[sh.key] = true;
    open[sh.key + '|' + race] = true; render();
    var rows = document.querySelectorAll('#results tr.row');
    for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-id') === sh.key + '|' + race) { rows[i].scrollIntoView({ block: 'start' }); break; }
  }
  function applyShare(p) {                       // a decoded share link: settings first, then what to open
    var snap = WL.shareSnapshot(p), unknown = WL.applySettings(cfg, snap);   // round 334: a link from before round 334 keeps its Realistic Pre-BiS; round 336: one from before round 336 its level resistance (on)
    initSettings();
    var what = '', older = p.d && p.f !== WL.defaultsMark();           // made with other default settings than this page has
    p.s = snap;
    if (typeof p.b === 'string' && WL.BUILDS.some(function (b) { return b.key === p.b; })) { shared = { key: p.b, race: WL.RACES.hasOwnProperty(p.r) ? p.r : undefined }; what = ' The build it names opens below.'; }
    else if (p.b && typeof p.b === 'object') {
      try {
        var d = buildFromRaw(p.b), dc = WL.encodeBuild(d); edLoadBuild(d);   // round 382: everything that can fail before the editor holds it
        $('edCode').value = dc; shared = { custom: true };
        edMsg('This build came with a shared link' + (d.migrated ? ' (' + d.migrated.join('; ') + ')' : '') + '. It is not on your sheet: press "' + addTxt() + '" to keep it.');
        what = ' Its build "' + d.short + '" is open in the build editor, with a quick sim.';
      } catch (e) { what = ' Its build could not be read.'; }
    } else if (p.b) what = ' The build it names is not on this page\'s sheet.';
    shareNote('Opened from a shared link: ' + WL.describeSettings(p.s) + '.' + what + (unknown.length ? ' Ignored (not in this version): ' + unknown.join(', ') + '.' : '') +
      (older ? ' The link was made with another version of the sim: settings that were at their default then are at the current defaults (its gear preset and level resistance excepted: they stay as the link was made).' : ''));
  }

  // ---------- charts (round 139, user): DPS by a stat, DPS by fight length ----------
  // Every point is a real simulation of the build with one value changed — a stat on the gear sheet or the fight length —
  // and everything else as it is set now. The same fights (seeds) are used at every point, so a line is smooth and the
  // steps between points are real. At most eight builds: one fixed colour slot per build (never reused for another).
  function chRange(a, z, step) { var o = []; for (var v = a; v <= z + 1e-9; v += step) o.push(+v.toFixed(4)); return o; }
  var CH_STATS = [
    { k: 'sp', name: 'spell power', axis: 'Spell power on your gear', pts: chRange(0, 1500, 150), unit: '' },
    { k: 'hitPct', name: 'hit', axis: 'Hit % on your gear', pts: chRange(0, 17, 1), unit: '%' },
    { k: 'critPct', name: 'crit', axis: 'Crit % on your sheet', pts: chRange(0, 40, 4), unit: '%' },
    { k: 'hastePct', name: 'haste', axis: 'Haste % on your gear', pts: chRange(0, 30, 3), unit: '%' },
    { k: 'int', name: 'Intellect', axis: 'Intellect on your gear', pts: chRange(0, 500, 50), unit: '' },
    { k: 'spi', name: 'Spirit', axis: 'Spirit on your gear', pts: chRange(0, 400, 40), unit: '' },
    { k: 'pierce', name: 'Spell Pierce', axis: 'Spell Pierce on your gear', pts: chRange(0, 100, 10), unit: '' },
  ];
  var CH_LEN = [30, 45, 60, 90, 120, 150, 180, 240, 300], CH_MAX = 8, CH_FIGHTS = 400;
  // Build Scaling (round 187, user): DPS by gear level. Level 0 = no spell power, hit, crit, haste or Spell Pierce on the
  // sheet; the last level = the user's top end (17% hit = the cap); the levels between step every stat up evenly. Intellect,
  // Spirit, Stamina and everything else stay as set.
  // Round 188 (user: "good idea for all 5"): the top level can be typed in (kept in this browser, wfs.scale); Intellect and
  // Spirit grow too (default: the default gear's Int and Spirit per spell power, at 2000 SP: 148 / 54 per 500 → about 600 /
  // 200); each build with its listed race or its best race at each level; a dashed line at your gear's level; DPS or % of
  // the best build at each level.
  // Round 191 (user: "make the chart scale with stamina too … important for undead"): Stamina grows with Intellect and Spirit
  // (the default gear's 160 per 500 SP → 640 at 2000 SP); the switch now covers all three.
  // Round 224 (user: "also set the default level 7 pierce to 100, and adjust the levels in between accordingly"): pierce 0 → 100
  // (the levels between step up evenly, about 14 per level). A top level saved before (no v) with pierce 0 = the old default:
  // it takes the new one.
  // Round 329 (user: "make it so we can edit the min and max for this chart. some people want to set haste for example to 2%
  // as a fixed value without it increasing so they can see the scaling of other stats while haste stays the same"): every
  // stat has a "from" (level 0) and a "to" (the top level); level lv = from + (to − from) × lv / levels. From = to keeps the
  // stat fixed at that value at every level ("haste fixed at 2%"); from above to is allowed (that stat goes down). Kept as
  // wfs.scale v: 3 { min, max }; a v2 / v1 setting loads with from 0. CH_SCALE_DEF has no min (= from 0 for every stat): it is
  // also the shipped chart's def (data/default-scaling.js), which is used only while these settings are the defaults.
  var CH_SCALE_DEF = { levels: 7, max: { sp: 2000, hitPct: 17, critPct: 30, hastePct: 20, pierce: 100, int: 600, spi: 200, sta: 640 }, intSpi: true, race: 'listed' };
  var SC_KEYS = Object.keys(CH_SCALE_DEF.max);
  function scaleDefault() { var s = JSON.parse(JSON.stringify(CH_SCALE_DEF)); s.min = {}; SC_KEYS.forEach(function (k) { s.min[k] = 0; }); return s; }
  function scaleLoad(saved) {                     // a saved wfs.scale (v3; v2 / v1: from 0) → the chart's settings
    var s = scaleDefault();
    if (saved && saved.max) {
      SC_KEYS.forEach(function (k) {
        var w = saved.v >= 3 && saved.min ? +saved.min[k] : 0; if (isFinite(w) && w >= 0) s.min[k] = w;
        var v = +saved.max[k]; if (k === 'pierce' && !saved.v && v === 0) return; if (isFinite(v) && v >= 0) s.max[k] = v;
      });
      s.intSpi = saved.intSpi !== false; s.race = saved.race === 'best' ? 'best' : 'listed';
    }
    return s;
  }
  var CH_SCALE = scaleDefault();
  try { CH_SCALE = scaleLoad(JSON.parse(localStorage.getItem('wfs.scale') || 'null')); } catch (e) { /* no storage */ }
  var SC_INPUTS = { sp: 'scSp', hitPct: 'scHit', critPct: 'scCrit', hastePct: 'scHaste', pierce: 'scPierce', int: 'scInt', spi: 'scSpi', sta: 'scSta' };
  var SC_FROM = { sp: 'scSpFrom', hitPct: 'scHitFrom', critPct: 'scCritFrom', hastePct: 'scHasteFrom', pierce: 'scPierceFrom', int: 'scIntFrom', spi: 'scSpiFrom', sta: 'scStaFrom' };
  var SC_BASE = { int: 1, spi: 1, sta: 1 };                // the stats under the "Intellect, Spirit and Stamina grow too" switch
  function scaleBaseOn(on) { ['scInt', 'scSpi', 'scSta', 'scIntFrom', 'scSpiFrom', 'scStaFrom'].forEach(function (id) { if ($(id)) $(id).disabled = !on; }); }
  function scaleFill() {
    SC_KEYS.forEach(function (k) { $(SC_INPUTS[k]).value = CH_SCALE.max[k]; $(SC_FROM[k]).value = scMin(CH_SCALE, k); });
    $('scIntSpi').checked = CH_SCALE.intSpi; scaleBaseOn(CH_SCALE.intSpi); $('scRace').value = CH_SCALE.race;
  }
  function scaleSave() { try { localStorage.setItem('wfs.scale', JSON.stringify({ v: 3, min: CH_SCALE.min, max: CH_SCALE.max, intSpi: CH_SCALE.intSpi, race: CH_SCALE.race })); } catch (e) { /* no storage */ } }
  function scaleRead() {                         // a box left empty or not a number keeps the value it had
    SC_KEYS.forEach(function (k) {
      var v = parseFloat($(SC_INPUTS[k]).value); if (isFinite(v) && v >= 0) CH_SCALE.max[k] = v;
      var w = parseFloat($(SC_FROM[k]).value); if (isFinite(w) && w >= 0) CH_SCALE.min[k] = w;
    });
    CH_SCALE.intSpi = $('scIntSpi').checked; CH_SCALE.race = $('scRace').value === 'best' ? 'best' : 'listed';
    scaleSave(); scaleFill();
  }
  function scMin(def, k) { var v = def.min ? +def.min[k] : 0; return isFinite(v) ? v : 0; }   // a stat's level-0 value (none saved: 0)
  function scFixed(def, k) { return scMin(def, k) === def.max[k]; }
  function scaleIsDef(a, b) {                    // the same gear levels (the shipped chart is used only with its own)
    return !!a && !!b && a.levels === b.levels && !!a.intSpi === !!b.intSpi && a.race === b.race &&
      SC_KEYS.every(function (k) { return a.max[k] === b.max[k] && scMin(a, k) === scMin(b, k); });
  }
  // The sheet values of gear level lv (def: the settings a drawn chart was made with). Int / Spirit only when they grow too.
  function scaleGear(lv, def) {
    def = def || CH_SCALE; var f = lv / def.levels, o = {};
    Object.keys(def.max).forEach(function (k) { if (SC_BASE[k] && !def.intSpi) return; var lo = scMin(def, k); o[k] = +(lo + (def.max[k] - lo) * f).toFixed(k === 'hitPct' || k === 'critPct' || k === 'hastePct' ? 2 : 0); });
    return o;
  }
  // The stats a level's text names: spell power, hit, crit and haste always; Spell Pierce when a level has some; Intellect,
  // Spirit and Stamina when they grow too and a level has some. [key, after the number, its name]
  var SC_SHOW = [['sp', ' SP', 'spell power'], ['hitPct', '% hit', 'hit'], ['critPct', '% crit', 'crit'], ['hastePct', '% haste', 'haste'], ['pierce', ' Spell Pierce', 'Spell Pierce'],
    ['int', ' Int', 'Intellect'], ['spi', ' Spirit', 'Spirit'], ['sta', ' Stamina', 'Stamina']];
  function scaleKeys(def) {
    var has = function (k) { return !!(def.max[k] || scMin(def, k)); };
    return SC_SHOW.filter(function (s) { var k = s[0]; return k === 'pierce' ? has(k) : SC_BASE[k] ? def.intSpi && (has('int') || has('spi') || has('sta')) : true; });
  }
  function scaleAmt(s, v, bare) {                 // 286 SP · 2.4% hit; bare: 286 · 2.4%
    var pct = s[1].charAt(0) === '%', n = pct ? fmt(v, v % 1 ? 1 : 0) : fmt(v);
    return bare ? n + (pct ? '%' : '') : n + s[1];
  }
  function scaleFixedText(def) {                 // "haste fixed at 2%" (the stats that stay the same at every level)
    return scaleKeys(def).filter(function (s) { return scFixed(def, s[0]); }).map(function (s) { return s[2] + ' fixed at ' + scaleAmt(s, scaleGear(0, def)[s[0]] || 0, true); }).join(', ');
  }
  function scaleText(lv, short, def, noFixed) {   // noFixed: without the fixed stats (said once elsewhere)
    def = def || CH_SCALE; var g = scaleGear(lv, def), parts = [];
    scaleKeys(def).forEach(function (s) { if (!scFixed(def, s[0])) parts.push(scaleAmt(s, g[s[0]] || 0)); });
    if (short) return parts[0] || scaleFixedText(def);
    var fx = noFixed ? '' : scaleFixedText(def);
    return parts.join(' · ') + (fx ? (parts.length ? ' · ' : '') + fx : '');
  }
  function scaleStepText(def) {                  // what each level adds (or takes away), the fixed stats last
    var parts = [], down = false;
    scaleKeys(def).forEach(function (s) {
      var k = s[0], lo = scMin(def, k); if (scFixed(def, k)) return;
      var d = +(Math.abs(def.max[k] - lo) / def.levels).toFixed(k === 'hitPct' || k === 'critPct' || k === 'hastePct' ? 2 : 0);
      if (def.max[k] < lo) down = true;
      parts.push({ t: scaleAmt(s, d), up: def.max[k] > lo });
    });
    var fx = scaleFixedText(def), txt = parts.map(function (p) { return (down ? p.up ? '+' : '−' : '') + p.t; }).join(' · ');
    return (down ? 'Each level changes every stat by the same amount: ' : 'Each level adds the same amount of every stat: ') + txt + (fx ? (txt ? '; ' : '') + fx : '') + '.';
  }
  function scaleFromText(def) {                  // level 0: "no spell power, hit, …" when every growing stat starts at 0
    var mv = scaleKeys(def).filter(function (s) { return !scFixed(def, s[0]); });
    if (mv.every(function (s) { return !scMin(def, s[0]); })) {
      var nm = mv.filter(function (s) { return !SC_BASE[s[0]]; }).map(function (s) { return s[2]; });
      if (!nm.length) return 'none of the growing stats';
      return 'no ' + (nm.length > 1 ? nm.slice(0, -1).join(', ') + ' or ' + nm[nm.length - 1] : nm[0]);
    }
    return scaleText(0, false, def, true);
  }
  function scaleAxis(def, W) {                   // the x axis's name (a long one is shortened: each level's stats are under its number)
    var fx = scaleFixedText(def), full = 'Gear level (0 = ' + scaleFromText(def) + '; ' + def.levels + ' = ' + scaleText(def.levels, false, def, true) + (fx ? '; ' + fx : '') + ')';
    var zero = scaleKeys(def).every(function (s) { return scFixed(def, s[0]) || !scMin(def, s[0]); });
    if (zero || full.length * 5.8 <= W - 16) return full;
    return 'Gear level 0 → ' + def.levels + (fx ? ' (' + fx + ')' : '') + ': each level\'s stats under its number';
  }
  // Round 223 (user: "the x axis is marked only with spellpower. instead it should be spellpower, hit, crit, haste, pierce"):
  // the lines under each gear level's number on the Build Scaling chart.
  function scaleTick(lv, def) {
    var g = scaleGear(lv, def), p = function (v) { return fmt(v, v % 1 ? 1 : 0); };
    return [fmt(g.sp) + ' SP', p(g.hitPct) + '% hit', p(g.critPct) + '% crit', p(g.hastePct) + '% haste', fmt(g.pierce || 0) + ' pierce'];
  }
  // Your gear's level: the mean of how far each stat of the top level your sheet has (spell power, hit, crit, haste, and Spell
  // Pierce when the top level has some), × the number of levels. Round 329: how far from its level-0 value toward its top-level
  // value; a fixed stat is left out.
  function scaleYouKeys(def) { return ['sp', 'hitPct', 'critPct', 'hastePct', 'pierce'].filter(function (k) { return !scFixed(def, k) && (def.max[k] > 0 || scMin(def, k) > 0); }); }
  function scaleYou(gear, def) {
    var ks = scaleYouKeys(def);
    if (!ks.length) return null;
    return def.levels * ks.reduce(function (a, k) { var lo = scMin(def, k); return a + ((gear[k] || 0) - lo) / (def.max[k] - lo); }, 0) / ks.length;
  }
  function scaleYouText(def) {                   // how the dashed line's level is found, for the caption
    var ks = scaleYouKeys(def), nm = ks.map(function (k) { return SC_SHOW.filter(function (s) { return s[0] === k; })[0][2]; });
    var list = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length - 1] : nm[0], fx = scaleFixedText(def);
    var zero = ks.every(function (k) { return !scMin(def, k); });
    return (zero ? 'the mean of how much of the top level\'s ' + list + ' your sheet has' : 'the mean of how far your sheet\'s ' + list + ' go from level 0 toward the top level') +
      (fx ? '; ' + fx + ', so left out' : '');
  }
  function raceName(s, i) { var r = s.raceAt ? (i == null ? 'best' : s.raceAt[i]) : s.race; return r === 'best' ? 'best race' : WL.RACES[r] ? WL.RACES[r].name : r; }
  var chart = null, chartRunning = false;
  function chMsg(s, bad) { $('chMsg').textContent = s; $('chMsg').style.color = bad ? 'var(--bad)' : ''; }
  function chOptions() {
    var st = $('chStat'), bl = $('chBuild'), sv = st.value, bv = bl.value;
    st.innerHTML = CH_STATS.map(function (s) { return '<option value="' + s.k + '">' + esc(s.axis) + '</option>'; }).join('');
    if (sv) st.value = sv; else st.value = 'hitPct';
    bl.innerHTML = '<option value="">every build on the sheet' + (WL.BUILDS.length > CH_MAX ? ' (the best ' + CH_MAX + ')' : '') + '</option>' +
      WL.BUILDS.map(function (b) { return '<option value="' + esc(b.key) + '">' + esc(b.short) + '</option>'; }).join('');
    if (bv && WL.BUILDS.some(function (b) { return b.key === bv; })) bl.value = bv;
    $('chStatLbl').hidden = $('chKind').value !== 'stat';
    $('chScaleBar').hidden = $('chKind').value !== 'scale'; scaleFill();   // round 188
  }
  // Round 148 (user, idea 9): what each raid buff and boss debuff is worth to one build. One run with the settings as they
  // are, then one per buff / debuff with it switched: one that is on is switched off (what you would lose), one that is
  // off is switched on (what you would gain) — together with what it needs (Restorative Totems: Mana Spring Totem), and
  // instead of what cannot be up with it (Sunder / Expose Armor, …). Same fights everywhere.
  function buffVariants() {
    var out = [];
    ['buffs', 'debuffs'].forEach(function (grp) {
      Object.keys(cfg[grp]).forEach(function (k) {
        var o = cfg[grp][k], c = JSON.parse(JSON.stringify(cfg)), x = c[grp][k], notes = [];
        if (o.on) {
          x.on = false;
          Object.keys(c[grp]).forEach(function (k2) { var y = c[grp][k2]; if (y.on && y.requires === k) notes.push('and ' + y.name + ' with it'); });
        } else {
          x.on = true;
          Object.keys(c[grp]).forEach(function (k2) {
            var y = c[grp][k2]; if (k2 === k || !y.on) return;
            if ((x.group && y.group === x.group) || (grp === 'buffs' && WL.buffsClash(x, y))) { y.on = false; notes.push('instead of ' + y.name); }
          });
          if (x.requires && !c[grp][x.requires].on) { c[grp][x.requires].on = true; notes.push('with ' + c[grp][x.requires].name); }
        }
        out.push({ grp: grp, key: k, name: o.name, cls: o.cls || '', on: !!o.on, c: c, notes: notes, dps: null });
      });
    });
    return out;
  }
  function runBuffChart() {
    var by = runByRace(), order = WL.BUILDS.slice().sort(function (a, z) { return (listedDps(by[z.key] || {}) || 0) - (listedDps(by[a.key] || {}) || 0); });
    var pick = $('chBuild').value, b = pick ? WL.BUILDS.filter(function (x) { return x.key === pick; })[0] : order[0];
    if (!b) { chMsg('No build to measure.', true); return; }
    var mr = mainRow(b.key), race = mr ? mr.race : (myRace || 'undead'), n = cfg.fight.weightIterations, rows = buffVariants(), base = { dps: null }, sig = chSig(b.key);
    var jobs = [{ kind: 'weight', build: b, race: race, cfg: JSON.parse(JSON.stringify(cfg)), n: n, stat: null, base: true }], done = 0, t0 = performance.now();
    rows.forEach(function (r, i) { jobs.push({ kind: 'weight', build: b, race: race, cfg: r.c, n: n, stat: null, i: i }); });
    chartRunning = true; $('chRun').disabled = true; chMsg('Simulating 0 / ' + jobs.length + ' runs…');
    WL.SimPool.run(jobs, function (j, res) {
      if (j.base) base.dps = res.dps; else rows[j.i].dps = res.dps;
      chMsg('Simulating ' + (++done) + ' / ' + jobs.length + ' runs…');
    }, function () {
      chartRunning = false; $('chRun').disabled = false;
      rows.forEach(function (r) { r.val = r.on ? base.dps - r.dps : r.dps - base.dps; delete r.c; });
      chart = { kind: 'buffs', b: b, race: race, n: n, base: base.dps, rows: rows, picked: !!pick, sig: sig };
      chMsg(jobs.length + ' runs × ' + fmt(n) + ' fights in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s.');
      renderChart();
    });
  }
  function renderBuffChart(C) {
    C.w = $('chOut').clientWidth || 960;
    var max = Math.max.apply(null, C.rows.map(function (r) { return Math.abs(r.val); }).concat([1e-9]));
    var part = function (on) {
      var rows = C.rows.filter(function (r) { return r.on === on; }).sort(function (a, z) { return z.val - a.val; });
      if (!rows.length) return '';
      return '<h3>' + (on ? 'On now — what you would lose without it' : 'Off now — what you would gain with it') + '</h3><div class="bvlist">' + rows.map(function (r) {
        var pct = C.base ? 100 * r.val / C.base : 0, ik = (r.grp === 'buffs' ? 'buff_' : 'debuff_') + r.key, tiny = Math.abs(pct) < 0.05;
        return (icon(ik, r.name) || '<span></span>') + '<span class="bvname">' + esc(r.name) + ' <span class="meta">' + esc(r.cls) + (r.notes.length ? ' · ' + esc(r.notes.join(', ')) : '') + '</span></span>' +
          '<span class="bvbar"><i class="' + (r.val < 0 ? 'neg' : '') + '" style="width:' + (100 * Math.abs(r.val) / max).toFixed(1) + '%"></i></span>' +
          '<span class="n bvv" style="color:var(' + (tiny ? '--muted' : r.val >= 0 ? '--good' : '--bad') + ')">' + (r.val >= 0 ? '+' : '') + fmt(r.val, 1) + ' DPS</span>' +
          '<span class="n meta">' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%</span>';
      }).join('') + '</div>';
    };
    $('chOut').innerHTML = '<h2>What each raid buff and debuff is worth · ' + esc(C.b.short) + ' (' + esc(WL.RACES[C.race].name) + ')</h2>' +
      '<p class="meta chcap">' + fmt(C.base, 1) + ' DPS with your settings as they are. Each line: the same ' + fmt(C.n) + ' fights with only that buff or debuff switched' +
      (C.picked ? '' : '; the build is the best one on the sheet (pick another under Builds)') + '. About 0: no effect with these settings (for example Concentration Aura without "Take a hit every"). ' +
      'Small values (under about 0.2%) can be noise.</p>' + part(true) + part(false);
  }
  // Round 383: what a chart was drawn with — the settings and its builds (one picked, or all) — to say when it is out of date.
  // '' = up to date, 'set' = the settings changed, 'default' = drawn with the default settings, not yours, 'builds' = its builds changed.
  // One stat of the sheet set to x. Round 390: the sheet's crit holds Intellect / 60, so it moves with Intellect (as the stat weight and an
  // item with Intellect do); before, the Intellect chart left the crit out and drew too flat a line.
  function chStatSet(c, k, x) {
    if (k === 'int') c.gear.critPct = (+c.gear.critPct || 0) + (x - (+c.gear.int || 0)) * c.combat.critPerInt;
    c.gear[k] = x;
  }
  function chSig(pick) { return { set: JSON.stringify(snapNoCut(cfg)), pick: pick || '', builds: chSigBuilds(pick) }; }
  function chSigBuilds(pick) { return WL.BUILDS.filter(function (b) { return !pick || b.key === pick; }).map(function (b) { return JSON.stringify(b); }).sort().join(); }
  function chartOld(C) {
    if (!C || !C.sig) return '';
    if (JSON.stringify(snapNoCut(cfg)) !== C.sig.set) return C.shipped ? 'default' : 'set';
    return chSigBuilds(C.sig.pick) !== C.sig.builds ? 'builds' : '';
  }
  function chSlot(b) { var i = WL.BUILDS.indexOf(b); return (i >= 0 ? i : 0) % CH_MAX + 1; }
  function runChart() {
    if (chartRunning || running || batchRunning || quickRunning) { chMsg('Wait for the current run to finish.', true); return; }
    readSettings();
    if ($('chKind').value === 'buffs') { runBuffChart(); return; }
    var kind = $('chKind').value, st = CH_STATS.filter(function (s) { return s.k === $('chStat').value; })[0] || CH_STATS[1], scale = kind === 'scale';
    if (scale) scaleRead();
    var SC = scale ? JSON.parse(JSON.stringify(CH_SCALE)) : null, races = scale && SC.race === 'best' ? WL.RACE_KEYS : null;   // round 188
    var cur = kind === 'len' ? cfg.fight.duration : scale ? CH_SCALE.levels : (cfg.gear[st.k] || 0);
    var xs = (kind === 'len' ? CH_LEN : scale ? chRange(0, CH_SCALE.levels, 1) : st.pts).slice();
    if (!scale && xs.indexOf(cur) < 0) xs.push(cur);
    xs.sort(function (a, z) { return a - z; });
    var pick = $('chBuild').value, by = runByRace(), order = WL.BUILDS.slice().sort(function (a, z) { return (listedDps(by[z.key] || {}) || 0) - (listedDps(by[a.key] || {}) || 0); });
    var builds = pick ? WL.BUILDS.filter(function (b) { return b.key === pick; }) : order.slice(0, CH_MAX);
    if (!builds.length) { chMsg('No build to draw.', true); return; }
    var sig = chSig(pick), used = {}, series = builds.map(function (b) {
      var mr = mainRow(b.key), slot = chSlot(b);
      while (used[slot]) slot = slot % CH_MAX + 1;                       // more than eight builds on the sheet: the next free slot
      used[slot] = 1;
      return { b: b, race: races ? 'best' : mr ? mr.race : (myRace || 'human'), slot: slot, y: [], all: races ? [] : null };
    });
    var n = scale ? cfg.fight.iterations : Math.min(cfg.fight.iterations, CH_FIGHTS), jobs = [], done = 0, t0 = performance.now();   // Build Scaling: lines lie close together, so the full number of fights
    xs.forEach(function (x, xi) {
      var c = JSON.parse(JSON.stringify(cfg));
      if (kind === 'len') c.fight.duration = x; else if (scale) { Object.assign(c.gear, scaleGear(x, SC)); c.gearMode = null; } else chStatSet(c, st.k, x);   // round 211: Build Scaling = its own gear levels, not the Pre-BiS lists
      series.forEach(function (s, si) {
        var cs = c;                                         // round 211: Pre-BiS — the stat set in this build's own list
        if (!scale && kind !== 'len' && listMode(c)) { cs = JSON.parse(JSON.stringify(WL.cfgFor(s.b, cfg))); s.cur = +cs.gear[st.k] || 0; chStatSet(cs, st.k, x); }   // round 248: + Max Pre-BiS
        if (races) races.forEach(function (rk) { jobs.push({ kind: 'weight', build: s.b, race: rk, cfg: cs, n: n, stat: null, si: si, xi: xi }); });   // round 188: every race
        else jobs.push({ kind: 'weight', build: s.b, race: s.race, cfg: cs, n: n, stat: null, si: si, xi: xi });
      });
    });
    chartRunning = true; $('chRun').disabled = true; chMsg('Simulating 0 / ' + jobs.length + ' points…');
    WL.SimPool.run(jobs, function (j, res) {
      var s = series[j.si];
      if (s.all) { (s.all[j.xi] = s.all[j.xi] || {})[j.race] = res.dps; } else s.y[j.xi] = res.dps;
      chMsg('Simulating ' + (++done) + ' / ' + jobs.length + ' points…');
    }, function () {
      chartRunning = false; $('chRun').disabled = false;
      series.forEach(function (s) {                                  // best race at each level: the highest of the five
        if (!s.all) return;
        s.raceAt = []; s.all.forEach(function (o, xi) { var bk = null; Object.keys(o).forEach(function (rk) { if (bk == null || o[rk] > o[bk]) bk = rk; }); s.y[xi] = o[bk]; s.raceAt[xi] = bk; });
        delete s.all;
      });
      chart = { kind: kind, st: st, xs: xs, cur: cur, noCur: scale, series: series, n: n, dur: cfg.fight.duration, gear: scale ? gearText(cfg.gear) : gearLabel(cfg),
        sc: SC, you: scale ? scaleYou(cfg.gear, SC) : null, rel: !!(chart && chart.kind === 'scale' && chart.rel), sig: sig };
      chMsg(jobs.length + ' points × ' + fmt(n) + ' fights in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s.');
      renderChart();
    });
  }
  function chNice(span, target) {             // a round step for about `target` grid lines
    var raw = span / target, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
  }
  function renderChart() {
    var C = chart; if (!C) return;
    if (C.kind === 'buffs') { renderBuffChart(C); return; }
    // drawn at the width it has on the page (340 … 1100 px), so the text keeps its size on a phone; redrawn when the window changes
    var cw = $('chOut').clientWidth || 960, W = Math.max(340, Math.min(1100, cw)), H = (W < 620 ? 300 : 400) + (C.kind === 'scale' ? 46 : 0);   // round 223: room for the five stat lines under each level
    if (WL.LAYOUT === 'new') W = Math.max(340, Math.min(1500, cw));   // round 322: new.html's full-width Charts section draws up to 1500 px (H stays: W < 620 alike)
    C.w = cw;
    var len = C.kind === 'len', sc = C.kind === 'scale', unit = len ? ' s' : sc ? '' : C.st.unit, S = C.series, direct = S.length <= 4 && W >= 620;
    if (WL.LAYOUT === 'new' && W >= 620) direct = true;               // round 322: new.html names every line at its right end, however many there are
    var rel = sc && C.rel && S.length > 1, pc = rel ? '%' : '';            // round 188: % of the best build at each level
    if (rel) { var topAt = C.xs.map(function (x, i) { return Math.max.apply(null, C.series.map(function (s) { return s.y[i]; })); });
      S = C.series.map(function (s) { return Object.assign({}, s, { abs: s.y, y: s.y.map(function (v, i) { return 100 * v / topAt[i]; }) }); }); }
    var L = 56, R = direct ? 190 : sc ? 36 : 18, T = 22, B = sc ? 104 : 44, pw = W - L - R, ph = H - T - B;
    var all = []; S.forEach(function (s) { s.y.forEach(function (v) { all.push(v); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
    if (lo < 0.4 * hi) lo = 0;
    var step = chNice((hi - lo) || 1, 5); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
    var x0 = C.xs[0], x1 = C.xs[C.xs.length - 1];
    var X = function (v) { return L + (x1 === x0 ? 0.5 : (v - x0) / (x1 - x0)) * pw; }, Y = function (v) { return T + (1 - (v - lo) / (hi - lo)) * ph; };
    var g = '';
    for (var v = lo; v <= hi + 1e-9; v += step) g += '<line class="grid" x1="' + L + '" x2="' + (L + pw) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text x="' + (L - 8) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + fmt(v) + pc + '</text>';
    var every = Math.ceil(C.xs.length / (W < 620 ? 6 : 12)), lastTick = -1e9, gap = sc ? 72 : 30;   // round 223: Build Scaling's labels are wider ("2.9% haste")
    C.xs.forEach(function (x, i) {
      if (i % every && x !== C.cur) return;
      if (x !== C.cur && (X(x) - lastTick < gap || Math.abs(X(x) - X(C.cur)) < gap)) return;   // your value always gets its label; neighbours make room
      lastTick = X(x);
      g += '<line class="axis" x1="' + X(x).toFixed(1) + '" x2="' + X(x).toFixed(1) + '" y1="' + (T + ph) + '" y2="' + (T + ph + 4) + '"/><text x="' + X(x).toFixed(1) + '" y="' + (T + ph + 17) + '" text-anchor="middle">' + fmt(x, x % 1 ? 1 : 0) + '</text>' +
        (sc ? scaleTick(x, C.sc).map(function (t, k) { return '<text x="' + X(x).toFixed(1) + '" y="' + (T + ph + 30 + 13 * k) + '" text-anchor="middle">' + esc(t) + '</text>'; }).join('') : '');   // round 187 / 223: spell power, hit, crit, haste and pierce of each gear level under its number
    });
    g += '<line class="axis" x1="' + L + '" x2="' + (L + pw) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '"/>' +
      '<text class="axl" x="' + (L + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(len ? 'Fight length (s)' : sc ? W < 620 ? 'Gear level' : scaleAxis(C.sc, W) : C.st.axis) + '</text>' +
      '<text class="axl" x="' + L + '" y="12" text-anchor="start">' + (rel ? '% of the best build at that level' : 'DPS') + '</text>' +
      (sc && C.you != null ? (function () {                            // round 188: your gear's level
        var yx = X(Math.min(C.sc.levels, Math.max(0, C.you))), lb = C.you > C.sc.levels ? 'your gear: above level ' + C.sc.levels : C.you < 0 ? 'your gear: below level 0' : 'your gear ≈ level ' + fmt(C.you, 1);
        return '<line class="cur" x1="' + yx.toFixed(1) + '" x2="' + yx.toFixed(1) + '" y1="' + T + '" y2="' + (T + ph) + '"/>' +
          '<text class="axl" x="' + yx.toFixed(1) + '" y="' + (T + 12) + '" text-anchor="' + (yx > L + pw - 90 ? 'end' : 'start') + '" dx="' + (yx > L + pw - 90 ? -4 : 4) + '">' + esc(lb) + '</text>';
      })() : '') +
      (C.noCur ? '' : '<line class="cur" x1="' + X(C.cur).toFixed(1) + '" x2="' + X(C.cur).toFixed(1) + '" y1="' + T + '" y2="' + (T + ph) + '"/>' +
      '<text class="axl" x="' + X(C.cur).toFixed(1) + '" y="12" text-anchor="' + (X(C.cur) > L + pw - 60 ? 'end' : X(C.cur) < L + 60 ? 'start' : 'middle') + '">' + (len ? 'your setting' : 'your gear') + ': ' + fmt(C.cur, C.cur % 1 ? 1 : 0) + unit + '</text>');
    S.forEach(function (s) {
      var col = 'var(--s' + s.slot + ')';
      g += '<polyline class="ln" style="stroke:' + col + '" points="' + C.xs.map(function (x, i) { return X(x).toFixed(1) + ',' + Y(s.y[i]).toFixed(1); }).join(' ') + '"/>' +
        C.xs.map(function (x, i) { return '<circle class="pt" style="fill:' + col + '" cx="' + X(x).toFixed(1) + '" cy="' + Y(s.y[i]).toFixed(1) + '" r="4"/>'; }).join('');
    });
    if (direct) {                               // up to four lines: their names at the right end, kept apart
      var ends = S.map(function (s) { return { s: s, y: Y(s.y[s.y.length - 1]) }; }).sort(function (a, z) { return a.y - z.y; });
      ends.forEach(function (e, i) { if (i && e.y - ends[i - 1].y < 14) e.y = ends[i - 1].y + 14; });
      ends.forEach(function (e) { var nm = e.s.b.short.length > 26 ? e.s.b.short.slice(0, 25) + '…' : e.s.b.short; g += '<text class="dl" x="' + (L + pw + 10) + '" y="' + (e.y + 4).toFixed(1) + '">' + esc(nm) + '</text>'; });
    }
    g += '<line class="xh" id="chXh" y1="' + T + '" y2="' + (T + ph) + '" x1="0" x2="0" visibility="hidden"/><rect id="chHit" x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="transparent"/>';
    var ci = C.xs.indexOf(C.cur), near = ci < C.xs.length - 1 ? ci : ci - 1;       // slope at your value: the step after it (the last point: the step before)
    var title = len ? 'DPS by fight length' : sc ? 'Build Scaling' : 'DPS by ' + C.st.name;
    var cross = [];                              // Build Scaling: where one build's line passes another's
    if (sc) S.forEach(function (a, ai) { S.forEach(function (z, zi) {
      if (zi <= ai) return;
      for (var i = 0; i + 1 < C.xs.length; i++) { var d0 = a.y[i] - z.y[i], d1 = a.y[i + 1] - z.y[i + 1], m0 = 0.004 * a.y[i], m1 = 0.004 * a.y[i + 1]; if (d0 * d1 < 0 && Math.abs(d0) > m0 && Math.abs(d1) > m1) cross.push((d1 > 0 ? a : z).b.short + ' passes ' + (d1 > 0 ? z : a).b.short + ' between levels ' + C.xs[i] + ' and ' + C.xs[i + 1]); }
    }); });
    var raceSeg = [];                            // best race per level: where a build's best race changes
    if (sc) S.forEach(function (s) {
      if (!s.raceAt) return; var seg = [], st0 = 0;
      for (var i = 1; i <= C.xs.length; i++) if (i === C.xs.length || s.raceAt[i] !== s.raceAt[st0]) { seg.push(WL.RACES[s.raceAt[st0]].name + ' (' + (i - 1 > st0 ? 'levels ' + C.xs[st0] + '–' + C.xs[i - 1] : 'level ' + C.xs[st0]) + ')'); st0 = i; }
      raceSeg.push(s.b.short + ': ' + seg.join(', '));
    });
    var cap = (C.shipped === 'default' ? 'Shipped with the page for the default settings (the same numbers as Draw chart with them). ' : C.shipped === 'other' ? 'Made with the default settings, not yours: press Draw chart to redo it with your settings. ' : '') +
      'Each point is ' + fmt(C.n) + ' simulated fights with ' + (len ? 'that fight length (± your length variation)' : sc ? 'that gear level instead of your sheet\'s spell power, hit, crit (character sheet), haste, Spell Pierce' + (C.sc.intSpi ? ', Intellect, Spirit and Stamina' : '') : 'that much ' + C.st.name + ' on your gear') + ' and everything else as you have set it; the same fights are used at every point. ' +
      (sc && C.sc.race === 'best' ? 'Every build is drawn with its best race at each level (all five simulated): ' + raceSeg.join('; ') + '. ' : 'Every build is drawn with the race it is listed with. ') +
      (sc && C.you != null ? 'The dashed line is your gear: about level ' + fmt(C.you, 1) + ' (' + scaleYouText(C.sc) + '). ' : '') +
      (rel ? 'Each line is a build\'s DPS as a % of the best build at that level. ' : '') +
      (C.noCur ? scaleStepText(C.sc) + ' ' + (cross.length ? cross.join('; ') + '. ' : S.length > 1 ? 'No line clearly crosses another. ' : '') + (S.length > 1 ? 'Lines closer than about 0.4% can swap places by chance. ' : '') : 'The dashed line is your current ' + (len ? 'fight length' : 'value') + (!len && S.some(function (s) { return s.cur != null; }) ? ' (the list shown; each build\'s own can differ, "at your value" uses its own)' : '') + '. ') + (rel ? '' : 'The DPS axis ' + (lo > 0 ? 'does not start at 0.' : 'starts at 0.')) +
      (!$('chBuild').value && WL.BUILDS.length > CH_MAX ? ' Only the best ' + CH_MAX + ' builds are drawn.' : '');
    var legend = S.length > 1 ? '<div class="chlegend">' + S.slice().sort(function (a, z) { return z.y[ci] - a.y[ci]; }).map(function (s) {
      return '<span class="it"><i style="background:var(--s' + s.slot + ')"></i>' + esc(s.b.short) + ' <span class="meta">' + esc(raceName(s)) + '</span></span>'; }).join('') + '</div>' : '';
    if (sc && C.series.length > 1) legend = '<div class="chrel" role="group" aria-label="Show">Show <button type="button" data-chrel="0" aria-pressed="' + !rel + '">DPS</button><button type="button" data-chrel="1" aria-pressed="' + rel + '">% of the best build</button></div>' + legend;
    var table = '<details class="chtable"' + (S.length <= 2 ? ' open' : '') + '><summary>Table of values</summary><div class="scroll"><table><thead><tr><th>Build</th>' +
      C.xs.map(function (x) { return '<th class="n' + (x === C.cur && !C.noCur ? ' curcol' : '') + '"' + (sc ? ' title="' + esc(scaleText(x, false, C.sc)) + '"' : '') + '>' + (sc ? 'Level ' : '') + fmt(x, x % 1 ? 1 : 0) + unit + '</th>'; }).join('') +
      (len ? '' : sc ? '<th class="n" title="DPS at the top level compared with level 1">Level 1 → ' + C.xs[C.xs.length - 1] + '</th>' : '<th class="n" title="The DPS gained per point between your value (each build\'s own when it wears its own list) and the next point of the chart">DPS per 1' + (unit || '') + ' at your value</th>') + '</tr></thead><tbody>' +
      S.slice().sort(function (a, z) { return z.y[ci] - a.y[ci]; }).map(function (s) {
        var nb = near; if (s.cur != null && !C.noCur) for (nb = 0; nb < C.xs.length - 2 && C.xs[nb + 1] <= s.cur + 1e-9;) nb++;   // round 390: at this build's own value (its list's), not the shown list's
        var slope = nb >= 0 && C.xs.length > 1 ? (s.y[nb + 1] - s.y[nb]) / (C.xs[nb + 1] - C.xs[nb]) : null;
        var ab = s.abs || s.y;
        return '<tr><td class="bname"><span class="sw" style="background:var(--s' + s.slot + ')"></span>' + esc(s.b.short) + ' <span class="meta">' + esc(raceName(s)) + '</span></td>' +
          C.xs.map(function (x, i) { return '<td class="n' + (x === C.cur && !C.noCur ? ' curcol' : '') + '"' + (s.raceAt ? ' title="' + esc(raceName(s, i)) + '"' : '') + '>' + fmt(s.y[i], 1) + pc + '</td>'; }).join('') +
          (len ? '' : sc ? '<td class="n">×' + fmt(ab[ab.length - 1] / (ab[1] || 1), 2) + '</td>' : '<td class="n"' + (s.cur != null && !C.noCur ? ' title="At its own list\'s ' + fmt(s.cur, s.cur % 1 ? 1 : 0) + unit + '"' : '') + '>' + (slope == null ? '–' : fmt(slope, slope < 1 ? 3 : 2)) + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div></details>';
    $('chOut').innerHTML = '<h2>' + esc(title) + (S.length === 1 ? ' · ' + esc(S[0].b.short) + ' (' + esc(raceName(S[0])) + ')' : '') + '</h2>' + legend +
      '<div class="chwrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + ': line chart, values in the table below">' + g + '</svg><div class="chtip" id="chTip" hidden></div></div>' +
      '<p class="meta chcap">' + esc(cap) + '</p>' + table;
    var svg = $('chOut').querySelector('svg'), hit = $('chHit'), xh = $('chXh'), tip = $('chTip'), wrap = $('chOut').querySelector('.chwrap');
    function move(ev) {
      var r = svg.getBoundingClientRect(), mx = (ev.clientX - r.left) / r.width * W, bi = 0, bd = 1e9;
      C.xs.forEach(function (x, i) { var d = Math.abs(X(x) - mx); if (d < bd) { bd = d; bi = i; } });
      var px = X(C.xs[bi]); xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
      tip.innerHTML = '<b class="h">' + esc(sc ? 'Gear level ' + C.xs[bi] : (len ? 'Fight length ' : cap1(C.st.name) + ' ') + fmt(C.xs[bi], C.xs[bi] % 1 ? 1 : 0) + unit) + (C.xs[bi] === C.cur && !C.noCur ? ' <span class="meta">(yours)</span>' : '') + '</b>' +
        (sc ? '<div class="meta">' + esc(scaleText(C.xs[bi], false, C.sc)) + '</div>' : '') +
        S.slice().sort(function (a, z) { return z.y[bi] - a.y[bi]; }).map(function (s) { return '<div><i style="background:var(--s' + s.slot + ')"></i><span>' + esc(s.b.short) + (s.raceAt ? ' <span class="meta">' + esc(raceName(s, bi)) + '</span>' : '') + '</span><em>' + fmt(s.y[bi], 1) + pc + (rel ? ' · ' + fmt(s.abs[bi], 1) : '') + '</em></div>'; }).join('');
      tip.hidden = false;
      var wr = wrap.getBoundingClientRect(), tx = px / W * r.width + 14, tw = tip.offsetWidth;
      if (tx + tw > wr.width) tx = px / W * r.width - tw - 14;
      tip.style.left = Math.max(0, tx) + 'px'; tip.style.top = Math.max(0, Math.min(ev.clientY - wr.top - 20, wr.height - tip.offsetHeight)) + 'px';
    }
    hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);          // a tap on a touch screen shows the point too
    hit.addEventListener('pointerleave', function () { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); });
  }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- gear builder (round 147, user): a character window — click a slot, put an item in ----------
  // Under construction: the item list (data/items.js) is empty until the Wowhead Forever database has enough items, so
  // every slot takes an item you type in. Switched on, it sets the Stats panel's Sheet (gear) values to a naked character
  // (all 0 except the sheet's crit, see app/gear-builder.js) + your items and enchants; what you then type in the Stats
  // panel is kept as your own addition on top. Switched off, the numbers stay as they are and are ordinary sheet values.
  // Its place: at the very bottom for now, with the construction tape. The final place is the anchor #gearTop above the
  // Stats panel — set GEAR_PLACE to 'top' (and drop the tape: GEAR_BUILDING = false) when it is finished.
  // Round 148 (user): each item's worth in spell power for a build (from its stat weights), "compare with what I wear"
  // (real fights for the best builds), an enchant per enchantable slot, and gear codes (WFG1:) from the in-game addon.
  // Round 166 (user: "remove the under construction in the gear planner, since it should work now"): at the top, no tape.
  var GEAR_PLACE = 'top', GEAR_BUILDING = false;
  var gbSel = null, gbFind = '', gbEnFind = '', gbMsgText = '', gbValKey = '', gbCmp = null, gbCmpRunning = false;
  var GB_STORE = 'wfs.gearBuilder';                       // your items and enchants, kept in this browser (not on / off: the builder starts off)
  var GB_WEAPONS = [['dagger', 'Dagger (one hand)', 'oneHand'], ['sword', 'Sword (one hand)', 'oneHand'], ['staff', 'Staff (two hands)', 'twoHand'],
    ['mace', 'Mace (one hand)', 'oneHand'], ['other1', 'Other one-hand weapon', 'oneHand'], ['other2', 'Other two-hand weapon', 'twoHand']];
  var GB_QUALITY = { poor: '#9d9d9d', common: 'var(--ink)', uncommon: '#1eff00', rare: '#0070dd', epic: '#a335ee', legendary: '#ff8000' };
  var GB_HITS = 60;                                       // round 154: list rows shown at once (the rest: type to narrow)
  // Round 157: the item list's filters (item level range, side, source / raid, favourites only), your favourite items and
  // your named gear sets — all kept in this browser.
  function gbLoadJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function gbKeep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* page only */ } }
  var gbFilt = gbLoadJson('wfs.gbFilter', { min: '', max: '', side: '', src: '', fav: false });
  if (gbFilt.phase == null) gbFilt.phase = WL.PHASE_NOW || 0;   // round 210: Phase 1 (now) / All items
  var gbFav = gbLoadJson('wfs.gbFav', {});
  var gbSets = gbLoadJson('wfs.gbSets', []);
  gbSets = (Array.isArray(gbSets) ? gbSets : []).filter(function (s) { return s && typeof s === 'object'; }).map(function (s) { var c = WL.cleanGearBuilder(s), o = {}; Object.keys(s).forEach(function (k) { var v = WL.plainData(s[k]); if (v !== undefined) o[k] = v; }); o.name = WL.plainText(s.name, 80); o.slots = c.slots; o.enchants = c.enchants; return o; });   // round 381
  var GB_SRC = [['crafted', 'Crafted'], ['quest', 'Quest'], ['vendor', 'Vendor'], ['drop', 'Drop'], ['pvp', 'PvP']];
  var GB_RAIDS = ['Molten Core', "Onyxia's Lair", 'Barrow Deeps', 'Hyjal Summit', 'Pending', 'Blackwing Lair', "Zul'Gurub", "Ruins of Ahn'Qiraj", "Temple of Ahn'Qiraj", 'Naxxramas'];   // round 333: + the Forever raids; 'Pending' = their loot whose raid is not known yet
  function gbPasses(id, it) {                            // the filters, for the item list only
    var f = gbFilt, lv = it.ilvl || 0;
    if (f.min !== '' && lv < +f.min) return false;
    if (f.max !== '' && lv > +f.max) return false;
    if (f.side && (WL.nextGearSide(it) || f.side) !== f.side) return false;   // round 390: WL.nextGearSide knows the honor gear whose item data names no side
    if (f.src && (f.src.indexOf('raid:') === 0 ? it.raid !== f.src.slice(5) : it.src !== f.src)) return false;
    if (f.fav && !gbFav[id]) return false;
    if (+f.phase && (it.phase || 1) > +f.phase) return false;   // round 210: only what is in the game in that phase
    return true;
  }
  function gbFiltHtml() {
    var f = gbFilt, opt = function (v, t) { return '<option value="' + esc(v) + '"' + (f.src === v ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var phs = (WL.PHASE_CHOICES || []).map(function (p) { return '<option value="' + p.v + '"' + (+f.phase === p.v ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
    return '<div class="gbfilt">' +
      (phs ? '<select id="gbfPhase" aria-label="Phase" title="Only the items in the game in this phase, or every item">' + phs + '</select>' : '') +
      '<label class="c" title="Only items of this item level">iLvl <input id="gbfMin" type="number" min="0" placeholder="min" value="' + esc(f.min) + '" aria-label="Lowest item level"> – ' +
      '<input id="gbfMax" type="number" min="0" placeholder="max" value="' + esc(f.max) + '" aria-label="Highest item level"></label>' +
      '<select id="gbfSide" aria-label="Side"><option value="">Both sides</option><option' + (f.side === 'Alliance' ? ' selected' : '') + '>Alliance</option><option' + (f.side === 'Horde' ? ' selected' : '') + '>Horde</option></select>' +
      '<select id="gbfSrc" aria-label="Source">' + opt('', 'Any source') + GB_SRC.map(function (s) { return opt(s[0], s[1]); }).join('') +
      '<optgroup label="Raid">' + GB_RAIDS.map(function (r) { return opt('raid:' + r, r); }).join('') + '</optgroup></select>' +
      '<label class="c" title="Only the items you marked with a star"><input id="gbfFav" type="checkbox"' + (f.fav ? ' checked' : '') + '> ★ only</label></div>';
  }
  function gbWarn(id, it) {                              // what to know before putting it on (round 157)
    var g = gb(), w = WL.gearUniqueWarnings(g, gbSel, id, it);   // "Unique" and (round 241) a unique-equipped category, not both
    var race = myRace || ($('t_race') ? $('t_race').value : '');
    var side = WL.nextGearSide(it);   // round 390 (it.side before)
    if (side && race && WL.RACES[race] && WL.RACES[race].faction && WL.RACES[race].faction !== side) w.push(side + ' only: not for a ' + WL.RACES[race].name);
    if (it.req > 60) w.push('Requires level ' + it.req);
    if (it.slot === 'twoHand' && WL.gearItem(g.slots.offHand)) w.push('Two-handed: your off-hand item comes off');   // round 252: it comes off (was: stops counting)
    return w;
  }
  // Round 154: an item's icon from the icon sheet (art/items/icons.jpg, WL.ITEM_ICONS), drawn `px` pixels wide.
  function gbIconStyle(it, px) {
    var I = WL.ITEM_ICONS; if (!I || !it || it.icon == null || it.icon >= I.names.length) return '';
    var rows = Math.ceil(I.names.length / I.cols);
    return 'background-image:url(' + I.file + ');background-size:' + (I.cols * px) + 'px ' + (rows * px) + 'px;background-position:-' + (it.icon % I.cols) * px + 'px -' + Math.floor(it.icon / I.cols) * px + 'px';
  }
  function gbIconHtml(it, px, letter) {
    var st = gbIconStyle(it, px);
    return st ? '<span class="gbico img" aria-hidden="true" style="' + st + '"></span>' : '<span class="gbico" aria-hidden="true">' + (letter ? esc(letter) : '') + '</span>';
  }
  // Round 210 (user: "build a tooltip popup when you hover over an item that is as close to an ingame one as you can make
  // it"): the item's own tooltip from Wowhead Forever (data/item-tips.js, loaded the first time one is needed; tags and
  // classes made safe by tools/gen-tooltips.js), drawn like the game's; under it this page's notes (where it comes from, its
  // phase, its worth, warnings). An item without one (typed in, or not fetched) gets one made from its stats.
  var gbTipEl = null, gbTipFor = null, gbTipsWanted = false;
  function gbTipsLoad() {
    if (WL.ITEM_TIPS || gbTipsWanted) return;
    gbTipsWanted = true;
    var s = document.createElement('script'); s.src = 'data/item-tips.js';
    s.onload = function () { if (gbTipFor) gbTipShow(gbTipFor.el, gbTipFor.x, gbTipFor.y); };
    s.onerror = function () { WL.ITEM_TIPS = WL.ITEM_TIPS || {}; };
    document.head.appendChild(s);
  }
  var GB_TIP_STAT = { int: 'Intellect', spi: 'Spirit', sta: 'Stamina' };
  var GB_TIP_SLOT = { head: 'Head', neck: 'Neck', shoulder: 'Shoulder', back: 'Back', chest: 'Chest', wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet',
    finger: 'Finger', trinket: 'Trinket', mainHand: 'Main Hand', oneHand: 'One-Hand', twoHand: 'Two-Hand', offHand: 'Held In Off-hand', ranged: 'Ranged' };
  function gbTipMade(it, id) {                             // a tooltip from the item's own data
    var q = { poor: 0, common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 }[it.quality], s = it.stats || {}, l = [], eq = [], sl = GB_TIP_SLOT[it.slot] || '';
    l.push('<b class="q' + (q == null ? 1 : q) + '">' + esc(it.name) + '</b>');
    if (it.uniqueCat) l.push('Unique-Equipped: ' + esc(it.uniqueCat) + ' (' + esc(it.uniqueMax || 1) + ')'); else if (it.unique) l.push('Unique');   // round 241, item sync
    if (sl) l.push('<table class="w"><tr><td>' + sl + '</td><th>' + esc(it.weapon ? it.weapon.charAt(0).toUpperCase() + it.weapon.slice(1) : '') + '</th></tr></table>');
    Object.keys(GB_TIP_STAT).forEach(function (k) { if (s[k]) l.push('+' + esc(s[k]) + ' ' + GB_TIP_STAT[k]); });
    if (it.req) l.push('Requires Level ' + esc(it.req));
    if (s.sp) eq.push('Increases damage and healing done by magical spells and effects by up to ' + s.sp + '.');
    if (s.shadowSp) eq.push('Increases damage done by Shadow spells and effects by up to ' + s.shadowSp + '.');
    if (s.fireSp) eq.push('Increases damage done by Fire spells and effects by up to ' + s.fireSp + '.');
    if (s.hitPct) eq.push('Improves your chance to hit with spells by ' + s.hitPct + '%.');
    if (s.critPct) eq.push('Improves your chance to get a critical strike with spells by ' + s.critPct + '%.');
    if (s.hastePct) eq.push('Increases your casting speed by ' + s.hastePct + '%.');
    if (s.spellPen) eq.push('Decreases the magical resistances of your spell targets by ' + s.spellPen + '.');
    if (s.mp5) eq.push('Restores ' + s.mp5 + ' mana per 5 sec.');
    // Round 374 (a player: Footpads of Final Judgment's tooltip lacked its extra damage to Humanoids): an equip effect against a
    // kind of enemy (WL.ITEM_FX / WL.TRINKET_FX equip.vs), worded as the game words it.
    var fx = id != null && ((WL.ITEM_FX && WL.ITEM_FX[id]) || (WL.TRINKET_FX && WL.TRINKET_FX[id])), q2 = fx && fx.equip;
    if (q2 && q2.sp && q2.vs) Object.keys(q2.vs).forEach(function (k) {
      var b = WL.BOSS_TYPES.filter(function (x) { return x.key === k; })[0], n = b ? b.name : k;
      eq.push('Increases damage done to ' + ({ Demon: 'Demons', Elemental: 'Elementals', Humanoid: 'Humanoids', Beast: 'Beasts', Giant: 'Giants' }[n] || n) + ' by magical spells and effects by up to ' + q2.sp + '.');
    });
    eq.forEach(function (e) { l.push('<span class="q2">Equip: ' + esc(e) + '</span>'); });
    return '<table><tr><td>' + l.join('<br>') + '</td></tr></table>';
  }
  function gbTipShow(el, x, y) {
    var it = null, id = null, ent = null, gx = el.getAttribute('data-gx') || '';
    if (el.hasAttribute('data-gpick')) { id = el.getAttribute('data-gpick'); it = WL.ITEMS[id]; }
    else if (el.hasAttribute('data-gitem')) { id = el.getAttribute('data-gitem'); it = WL.ITEMS[id]; }   // round 221: the details' Gear tab
    else if (el.hasAttribute('data-gslot')) { ent = gb().slots[el.getAttribute('data-gslot')]; it = WL.gearItem(ent); id = ent && !ent.custom ? ent.id : null; }
    if (!it) return gbTipHide();
    gbTipFor = { el: el, x: x, y: y };
    gbTipsLoad();
    if (!gbTipEl) { gbTipEl = document.createElement('div'); gbTipEl.id = 'gbTip'; gbTipEl.className = 'gbtip'; gbTipEl.setAttribute('role', 'tooltip'); document.body.appendChild(gbTipEl); }
    var game = id != null && WL.ITEM_TIPS && WL.ITEM_TIPS[id] ? WL.ITEM_TIPS[id] : gbTipMade(it, id);   // data/item-tips.js: made safe by tools/gen-tooltips.js
    gbTipEl.innerHTML = '<div class="gbtipg">' + game + '</div>' + (gx ? '<div class="gbtipx">' + esc(gx).replace(/\n/g, '<br>') + '</div>' : '');
    // As in the game: the set line counts the pieces you wear (gear builder), which show in white.
    var worn = {}, box = el.hasAttribute('data-gitem') && el.closest('.dgear');   // round 221: on the Gear tab, the pieces that build wears
    if (box) Array.prototype.forEach.call(box.querySelectorAll('[data-gitem]'), function (q) { var w = WL.ITEMS[q.getAttribute('data-gitem')]; if (w) worn[w.name] = 1; });
    else Object.keys(gb().slots).forEach(function (k) { var w = WL.gearItem(gb().slots[k]); if (w) worn[w.name] = 1; });
    Array.prototype.forEach.call(gbTipEl.querySelectorAll('.gbtipg span.q'), function (sp) {
      var m = /^(.*) \((\d+)\/(\d+)\)$/.exec(sp.textContent), list = sp.nextElementSibling; if (!m || !list || !list.classList.contains('indent')) return;
      var n = 0; Array.prototype.forEach.call(list.querySelectorAll('span'), function (p) { if (worn[p.textContent.trim()]) { p.className = 'q1'; n++; } });
      sp.textContent = m[1] + ' (' + n + '/' + m[3] + ')';
      Array.prototype.forEach.call(gbTipEl.querySelectorAll('.gbtipg span'), function (b) { var bm = /^\((\d)\) Set ?:/.exec(b.textContent); if (bm) b.className = +bm[1] <= n ? 'q2' : 'q0'; });   // round 210
    });
    gbTipEl.style.display = 'block';
    gbTipPlace(x, y, el);
  }
  function gbTipPlace(x, y, el) {
    if (!gbTipEl) return;
    var w = gbTipEl.offsetWidth, h = gbTipEl.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    if (x == null) { var r = el.getBoundingClientRect(); x = r.right; y = r.top; }
    var left = x + 18, top = y + 14;
    if (left + w > vw - 8) left = Math.max(8, x - w - 18);
    if (top + h > vh - 8) top = Math.max(8, vh - h - 8);
    gbTipEl.style.left = left + 'px'; gbTipEl.style.top = top + 'px';
  }
  function gbTipHide() { gbTipFor = null; if (gbTipEl) gbTipEl.style.display = 'none'; }
  function gb() {
    var g = cfg.gearBuilder || (cfg.gearBuilder = { on: false, slots: {}, manual: {} });
    if (!g.enchants) g.enchants = {};
    return g;
  }
  // Your own items and enchants as kept in this browser (cleaned: round 381), or null. gbKept: the same, for a page without storage.
  var gbKept = null;
  function gbOwn() {
    var o = gbKept;
    try { o = JSON.parse(localStorage.getItem(GB_STORE) || 'null'); } catch (e) { /* page only */ }
    if (!o || typeof o !== 'object') return null;
    o = WL.cleanGearBuilder(o);
    return Object.keys(o.slots).length || Object.keys(o.enchants).length ? { slots: o.slots, enchants: o.enchants } : null;
  }
  // The quick setup's Custom (round 382: it emptied the kept gear, e.g. after a reload): your own gear back on; naked only when
  // there is none (Take everything off empties it). Worn already: nothing changes, what you typed on top stays. True: own gear.
  function gbCustom() {
    var own = gbOwn(), g = gb(), key = function (x) { x = WL.cleanGearBuilder(x); return JSON.stringify([x.slots, x.enchants]); };
    if (own && !listMode(cfg) && g.on && key(g) === key(own)) return true;
    cfg.gearMode = null; preBisShown = null; preBisShownMode = null; gbSel = null; gbCmp = null; gbFromList = false;
    cfg.gearBuilder = { on: true, slots: own ? own.slots : {}, enchants: own ? own.enchants : {}, manual: {} };
    gbSync(); return !!own;
  }
  var gb0 = gbOwn(); if (gb0) cfg.gearBuilder = { on: false, slots: gb0.slots, enchants: gb0.enchants, manual: {} };
  // Round 382 (Xn: "do everything"): gear that started from a BiS list takes the place of your own gear; the own gear of before is
  // kept as a gear set (unless a set holds it already). Says so under the gear builder (gbKeptText).
  var gbFromList = false, gbKeptText = '';
  function gbKeepOwn(g) {
    var own = gbOwn(), key = function (x) { x = WL.cleanGearBuilder(x); var o = {}; ['slots', 'enchants'].forEach(function (p) { o[p] = Object.keys(x[p]).sort().map(function (k) { return [k, x[p][k]]; }); }); return JSON.stringify(o); };
    if (!own || key(own) === key(g) || gbSets.some(function (s) { return key(s) === key(own); })) return;
    var name = 'My own gear', n = 1; while (gbSets.some(function (s) { return s.name === name; })) name = 'My own gear ' + (++n);
    gbSets.push({ name: name, slots: own.slots, enchants: own.enchants }); gbKeep('wfs.gbSets', gbSets);
    gbKeptText = ' The own gear you had before is kept as the gear set "' + name + '".';
  }
  function gbSave() {
    preBisCheck();                      // round 211: a change to the Pre-BiS list makes it your own gear
    if (listMode(cfg)) return;   // the lists are not your items: what you kept in this browser stays
    var g = gb(); gbKeptText = ''; if (gbFromList) { gbFromList = false; gbKeepOwn(g); }
    gbKept = JSON.parse(JSON.stringify({ slots: g.slots, enchants: g.enchants }));
    try {
      if (Object.keys(g.slots).length || Object.keys(g.enchants).length) localStorage.setItem(GB_STORE, JSON.stringify({ slots: g.slots, enchants: g.enchants }));
      else localStorage.removeItem(GB_STORE);
    } catch (e) { /* page only */ }
  }
  function statLabel(k) { return (TOTAL_ROWS.filter(function (r) { return r.k === k; })[0] || { label: k }).label; }
  function isPctStat(k) { return /Pct$/.test(k); }
  function gbNum(x, k) { return isPctStat(k) ? fmt(x, 2) : fmt(x, Math.abs(x % 1) > 1e-9 ? 1 : 0); }
  function gbStatText(stats) {                            // "+20 Spell power, +1% Hit"
    return WL.GEAR_STAT_KEYS.filter(function (k) { return +(stats || {})[k]; }).map(function (k) {
      var v = +stats[k]; return (v > 0 ? '+' : '') + gbNum(v, k) + (isPctStat(k) ? '% ' : ' ') + statLabel(k).replace(/ %$/, '');
    }).join(', ');
  }
  // Read what you typed in the Stats panel (call before its fields are read into cfg.gear): a sheet value you changed
  // becomes your own addition on top of naked + items + enchants.
  function gbTakeTyped() {
    var g = gb(); if (!g.on) return;
    WL.GEAR_STAT_KEYS.forEach(function (k) {
      var v = parseFloat($('g_' + k).value);
      if (isFinite(v) && Math.abs(v - (cfg.gear[k] || 0)) > 1e-9) g.manual[k] = WL.gearManualFor(g, cfg, k, v);
    });
    preBisCheck();                      // round 211: a number typed over a Pre-BiS list makes it your own gear
  }
  // Builder on: the sheet values = naked + items + enchants + yours, written into cfg.gear and the Stats panel (not into
  // the field you are typing in). The crit option is off (the sum is the sheet before talents).
  // Round 327 (user: "i cant click the check mark for sheet crit % already includes talents"; "it doesnt look greyed out
  // though"): while the gear builder fills the sheet the box is locked (the sheet is then your gear before talents) — say so
  // next to it (#critAllWhy, made here for both layouts) and in the label's title. The dimmed look: CSS for a label.c whose
  // checkbox is disabled (index.html, app/new/base.css).
  var CRIT_ALL_WHY = 'Off: the gear builder\'s sheet is before talents, so your talents are added for you';
  function critAllWhy(on) {
    var ca = $('o_critAll'), lab = ca && ca.closest('label'), w = $('critAllWhy'); if (!lab) return;
    if (!w && on) {
      w = document.createElement('span'); w.id = 'critAllWhy'; w.className = 'critwhy'; w.textContent = CRIT_ALL_WHY;
      lab.parentNode.appendChild(w);                             // the row's last item: a line of its own under the boxes (CSS)
    }
    if (w) w.hidden = !on;
    if (on) lab.title = 'Locked while the gear builder fills your sheet: its numbers are your gear before talents, racials and weapon oil, ' +
      'so the sim adds those for each build (Malevolence to Shadow crit, Suppression to hit, Ruthless, the oil). Switch the gear builder off to type your own sheet totals.';
    else lab.removeAttribute('title');
  }
  function gbSync() {                                      // round 211: null-safe (Pre-BiS fills cfg.gear before the Stats table is built)
    var g = gb(), ca = $('o_critAll'), note = $('gbNote'); if (ca) ca.disabled = !!g.on;
    if (note) note.hidden = !g.on;                                    // round 178: a badge in the header line (no extra line)
    critAllWhy(!!g.on);
    if (!g.on) return;
    var r = WL.gearSheet(g, cfg);
    WL.GEAR_STAT_KEYS.forEach(function (k) {
      cfg.gear[k] = r.sheet[k];
      var el = $('g_' + k); if (el && document.activeElement !== el) el.value = r.sheet[k];
    });
    cfg.gear.critIncludesAll = false; if (ca) ca.checked = false;
  }
  // Round 252 (user, 2026-11-25: "make the gear builder load the +65 enchant with the staff. 65 spellpower isn't expensive
  // anymore so it's the default enchant for all 2handers"): after a weapon went into the main hand (picked, typed in, a saved
  // set, a Pre-raid BiS / Max Pre-BiS list, "Wear this" of Best combination) its enchant follows WL.gearFixWeapon
  // (app/gear-builder.js): a two-hander gets +65 Spell Power unless it already wears an enchant made for two-handers only (or
  // one you typed in), and the off hand comes off; a one-hander loses a two-hand-only enchant. Returns what changed, in words.
  // Gear codes (what the character wears) and settings codes (a snapshot to repeat) come in as they are.
  function gbWield(g) {
    var e0 = gbEntryKey(g.enchants.mainHand || null), was = WL.gearEnchant(g.enchants.mainHand), oh = !!(g.slots.offHand || g.enchants.offHand);
    WL.gearFixWeapon(g);
    var en = WL.gearEnchant(g.enchants.mainHand), t = [];
    if (gbEntryKey(g.enchants.mainHand || null) !== e0) t.push(en ? en.name + ' is on the main hand.' : (was ? was.name : 'The enchant') + ' is for two-handed weapons only: taken off.');
    if (oh && !g.slots.offHand && !g.enchants.offHand) t.push('The off hand is empty (a two-handed weapon).');
    return t.length ? ' ' + t.join(' ') : '';
  }
  function gbChanged(msg) {                                // items / enchants changed
    gbSave(); gbMsgText = msg || ''; gbCmp = null;
    if (gb().on) { gbSync(); renderTotals(); markDirty(); }
    renderGear(); renderGearEdit();
  }
  function gbSwitch(on) {
    var g = gb();
    readSettings();
    g.on = on;
    if (on) { g.manual = {}; gbMsgText = 'Your stats now come from this gear: a naked character plus your items and enchants. What you type in the Stats panel is added on top. Press Sim! to simulate.'; }
    else gbMsgText = 'The gear builder is off. Your stats keep these numbers; you can change them in the Stats panel as before.';
    gbSync(); preBisCheck(); renderTotals(); markDirty(); renderGear();   // round 382: no gbSave — the items did not change, and a list's would replace your own
  }

  // ----- item value (round 148, idea 1): stat weights of a build on the sheet → DPS and spell power -----
  // The builds with stat weights (the shown ones, after a run), best first. The share of a build's damage done by your own
  // Shadow / Fire spells values Shadow / Fire spell power (an estimate: school spell power only raises those spells).
  function gbValBuilds() {
    var by = runByRace();
    return WL.BUILDS.filter(function (b) { return weights[b.key] && mainRow(b.key); })
      .sort(function (a, z) { return (listedDps(by[z.key] || {}) || 0) - (listedDps(by[a.key] || {}) || 0); });
  }
  function gbShareOf(key) { return WL.schoolShares(mainRow(key)) || { shadow: 0, fire: 0 }; }   // round 390: of its own Shadow and Fire damage (of ALL its damage before: too little for demon builds)
  function gbValCtx() {
    var list = gbValBuilds(); if (!list.length) return null;
    var b = list.filter(function (x) { return x.key === gbValKey; })[0] || list[0];
    return { b: b, w: weights[b.key].w, race: weights[b.key].race, share: gbShareOf(b.key) };
  }
  function gbValText(stats, ctx, long, fxSp) {           // fxSp (round 349): an item effect's rough worth in spell power (WL.itemFxWorth)
    if (!ctx) return '';
    var v = WL.gearValue(stats, ctx.w, ctx.share); if (v.sp == null) return '';
    if (fxSp && ctx.w.sp > 0) { v.dps += fxSp * ctx.w.sp; v.sp += fxSp; }
    var t = '≈ ' + fmt(v.sp, Math.abs(v.sp) < 10 ? 1 : 0) + ' spell power';
    if (long) t += ' (' + (v.dps >= 0 ? '+' : '') + fmt(v.dps, 1) + ' DPS) for ' + ctx.b.short +
      (v.unvalued.length ? '; not counted: ' + v.unvalued.map(statLabel).join(', ') + ' (no stat weight)' : '');
    return t;
  }

  // Round 385 (a user: why is Prism of Duality in the list when its number is lower?): '+ proc' / '+ use' beside the ≈ SP
  // of an item whose effect that number leaves out, and the line under its tooltip.
  function gbUncHtml(unc) { return unc ? '<span class="gbunc">+ ' + unc + '</span>' : ''; }
  // Round 390: the same marks in Compare: + the new item's effect, − the worn one's (e: its slot entry), when "Weights say" leaves it out.
  function gbCmpUnc(id, e) {
    var wid = e && (e.id != null ? e.id : e.custom && e.custom.id), a = id != null ? WL.itemFxUncounted(id, cfg) : '', b = wid != null ? WL.itemFxUncounted(wid, cfg) : '';
    return (a ? ' ' + gbUncHtml(a) : '') + (b ? ' <span class="gbunc">− ' + b + '</span>' : '');
  }
  function gbUncText(unc) {
    return unc ? '+ ' + unc + ': its ' + (unc === 'proc' ? 'proc' : 'on-use effect') + ' is not counted in the ≈ SP number. The fights do count it, so it can beat an item with a higher number.' : '';
  }
  function gbItemFxText(e) {                               // round 300: the effect in the sim of a slot's item (Blade of Eternal Darkness, Headmaster's Charge …)
    var id = e && (e.id != null ? e.id : e.custom && e.custom.id), fx = id != null && WL.ITEM_FX[id];
    return fx ? WL.itemFxText(fx, cfg) : '';
  }
  // Round 397 (Xn): an enchanted slot shows both values, the item's in green and the enchant's in blue (as the enchant list counts it).
  function gbEnchSp(e, en, ctx) {
    if (!ctx || !en) return null;
    var v = WL.gearValue(en.stats, ctx.w, ctx.share), fx = e && !e.custom && e.id != null && ctx.w.sp > 0 ? WL.enchantAbout(e.id, ctx.b) : 0;
    var sp = (v.sp || 0) + (fx || 0); return sp ? { sp: sp, text: fmt(sp, Math.abs(sp) < 10 ? 1 : 0).replace(/\.0$/, ''), long: gbValText(en.stats, ctx, true, fx) } : null;
  }
  function gbSlotHtml(s, ctx) {
    var g = gb(), e = g.slots[s.key], it = WL.gearItem(e), off = s.key === 'offHand' && WL.gearOffHandBlocked(g);
    var sel = gbSel === s.key, shown = it && !off, en = shown && s.enchant ? WL.gearEnchant(g.enchants[s.key]) : null;
    var name = off ? 'Blocked by a two-handed weapon' : it ? esc(it.name) : e ? 'Unknown item ' + esc(e.id) : 'Empty';
    var vst = shown ? WL.itemValueStats(e, it.stats, cfg) : null, fxT = shown ? gbItemFxText(e) : '';   // round 300: with its pre-pull Use (round 350: none with a party member's Headmaster's Charge on)
    var fxw = shown ? WL.itemFxWorth(e.id != null && !e.custom ? e.id : e.custom && e.custom.id, cfg) : 0;   // round 349: its effect's rough worth, as the item list counts it
    var unc = shown && ctx ? WL.itemFxUncounted(e.id != null && !e.custom ? e.id : e.custom && e.custom.id, cfg) : '';   // round 385
    var stats = shown ? gbStatText(it.stats) : '', val = shown ? gbValText(vst, ctx, false, fxw) : '';
    var ev = gbEnchSp(g.enchants[s.key], en, val ? ctx : null);
    // Round 376 (Xn liked mockup 4): the slot carries its item's quality (data-q: the icon frame's colour in gear.css) and level (.gbil)
    return '<button type="button" class="gbslot' + (shown ? ' full' : '') + (off ? ' blocked' : '') + (sel ? ' sel' : '') + '" data-gslot="' + s.key + '"' + (shown && it.quality ? ' data-q="' + esc(it.quality) + '"' : '') + ' aria-expanded="' + sel + '" aria-controls="gbEdit"' +
      (shown ? ' data-gx="' + esc([en ? 'Enchant: ' + en.name + (gbStatText(en.stats) ? ' (' + gbStatText(en.stats) + ')' : '') : '', fxT ? 'In the sim: ' + fxT : '', val ? gbValText(vst, ctx, true, fxw) : '', ev && ev.long ? 'Its enchant: ' + ev.long : '', gbUncText(unc)].filter(Boolean).join('\n')) + '"' : '') + '>' +   // round 210: in-game tooltip on hover (gbTip)
      gbIconHtml(shown ? it : null, 34, shown ? it.name.charAt(0).toUpperCase() : '') +
      '<span class="gbtxt"><span class="gbsn">' + esc(s.name) + (val ? ' <span class="gbval">' + esc(val.replace(' spell power', '')) + (ev ? '<span class="gbve">' + (ev.sp < 0 ? '−' + esc(ev.text.replace(/^[-−]/, '')) : '+' + esc(ev.text)) + '</span>' : '') + ' SP</span>' : '') + gbUncHtml(unc) + '</span>' +
      '<span class="gbin"' + (shown ? ' style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '"' : '') + '>' + name + '</span>' +
      (en ? '<span class="gben">' + esc(en.name) + '</span>' : '') + '</span>' +
      (shown && it.ilvl ? '<span class="gbil" title="Item level ' + esc(it.ilvl) + '">' + esc(it.ilvl) + '</span>' : '') + '</button>';
  }
  function gbSummaryHtml(ctx) {
    var g = gb(), r = WL.gearSheet(g, cfg), c = cfg.combat.critPerInt;
    var rows = WL.GEAR_STAT_KEYS.map(function (k) {
      var items = r.items[k] + (k === 'critPct' ? r.items.int * c : 0), ench = r.enchants[k] + (k === 'critPct' ? r.enchants.int * c : 0),
          sets = r.sets[k] + (k === 'critPct' ? r.sets.int * c : 0), mine = r.manual[k] + (k === 'critPct' ? r.manual.int * c : 0);
      return '<tr><td>' + esc(statLabel(k)) + '</td><td class="n">' + gbNum(r.naked[k], k) + '</td><td class="n">' + gbNum(items, k) + '</td>' +
        '<td class="n">' + gbNum(ench, k) + '</td><td class="n">' + gbNum(sets, k) + '</td><td class="n">' + gbNum(mine, k) + '</td><td class="n gbsum">' + gbNum(r.sheet[k], k) + '</td></tr>';
    }).join('');
    var all = {}; WL.GEAR_STAT_KEYS.forEach(function (k) { all[k] = r.items[k] + r.enchants[k] + r.sets[k]; });
    var pl = WL.gearPlaceStats(g, cfg); Object.keys(pl).forEach(function (k) { all[k] += pl[k]; });   // round 390: an area's Spell Pierce / MP5
    var pp = WL.gearPrepull(g, cfg); Object.keys(pp).forEach(function (k) { all[k] += pp[k]; });   // round 300: Headmaster's Charge's Use (round 350: cfg's buffs)
    var ppT = WL.prepullFx({ gearBuilder: Object.assign({}, g, { on: true }), buffs: cfg.buffs }).map(function (p) { return 'the Use of ' + p.name; }).join(', ');
    var tot = r.used.length && ctx ? gbValText(all, ctx, true, WL.gearFxWorth(g, cfg, ctx.b)) : '';   // round 390: + the effects' rough worth, as the slots show it
    return '<table class="gbtab"><thead><tr><th>Stat</th><th class="n">Naked</th><th class="n">Items</th><th class="n">Enchants</th><th class="n" title="Set bonuses of the sets you wear (round 210)">Sets</th><th class="n" title="What you typed in the Stats panel on top of your items">Yours</th>' +
      '<th class="n">' + (g.on ? 'Sheet' : 'Would be') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      (tot ? '<p class="meta gbtot">Your items, enchants and set bonuses together' + (ppT ? ' (with ' + esc(ppT) + ')' : '') + ': <b>' + esc(tot) + '</b>.</p>' : '') + gbSetsHtml(r.setList) +
      '<p class="meta">' + r.used.length + ' of ' + WL.GEAR_SLOTS.length + ' slots filled, ' + r.enchUsed.length + ' enchanted. Crit includes Intellect / 60, as on the character sheet. ' +
      'Your base Intellect, Spirit and Stamina (class and race) are not in these numbers: the sim adds them, see Total in the Stats panel.</p>';
  }
  // Round 210: the sets you wear and their bonuses (green: counts; the sim's note where a bonus is an effect).
  function gbSetsHtml(list) {
    if (!list || !list.length) return '';
    return '<div class="gbisets">' + list.map(function (s) {
      return '<div class="gbiset"><b>' + esc(s.name) + '</b> <span class="meta">' + s.worn + ' of ' + (s.size || '?') + ' pieces</span><ul>' + (s.bonuses.length ? s.bonuses.map(function (b) {
        var fx = WL.setBonusNote ? WL.setBonusNote(s.id, b) : '';
        return '<li class="' + (b.on ? 'on' : 'off') + '">(' + b.n + ') ' + esc(b.text) + (fx ? ' <span class="gbsetfx">' + esc(fx) + '</span>' : '') + '</li>';
      }).join('') : '<li class="off">No bonuses known for this set.</li>') + '</ul></div>';
    }).join('') + '</div>';
  }
  function gbList(src, fits) {                            // entries of WL.ITEMS / WL.ENCHANTS for the open slot
    return Object.keys(src).map(function (id) { return { id: id, it: src[id] }; }).filter(function (x) { return fits(x.it, x.id); });
  }
  // Round 154: the list for the open slot, best first for the build under "Value for" (its stat weights), then by item
  // level; a name filter; the first GB_HITS rows.
  function gbHitsHtml(list, q, what, attr) {
    q = q.trim().toLowerCase();
    if (!list.length) return '<p class="meta">' + (what === 'item' ? 'No listed item fits this slot yet. Type it in on the right.' : 'The enchant list is still empty: type the enchant in on the right.') + '</p>';
    var ctx = gbValCtx(), isItem = what === 'item', we = ((isItem ? gb().slots : gb().enchants) || {})[gbSel], wornId = we && !we.custom && we.id != null ? String(we.id) : null;   // round 383: the worn one is marked
    var hits = list.filter(function (x) { return (!q || x.it.name.toLowerCase().indexOf(q) >= 0) && (!isItem || gbPasses(x.id, x.it)); }).map(function (x) {
      var v = ctx ? WL.gearValue(isItem ? WL.itemValueStats(x.id, x.it.stats, cfg) : x.it.stats, ctx.w, ctx.share) : null;   // round 300: with its pre-pull Use
      // Round 166: a trinket's effect, roughly; round 235: a weapon's proc; round 349: one function (WL.itemFxWorth), shared with the slots' values
      if (v && isItem && ctx.w.sp > 0) { var tw = WL.itemFxWorth(x.id, cfg); if (tw) { v.dps += tw * ctx.w.sp; v.sp = (v.sp || 0) + tw; } }
      if (v && !isItem && WL.ENCHANT_FX && WL.ENCHANT_FX[x.id] && ctx.w.sp > 0) { var ew = WL.enchantAbout(x.id, ctx.b); v.dps += ew * ctx.w.sp; v.sp = (v.sp || 0) + ew; }   // round 167: a weapon enchant's effect, roughly
      return { x: x, v: v };
    }).sort(function (a, b) {
      return ((b.v ? b.v.dps : 0) - (a.v ? a.v.dps : 0)) || ((b.x.it.ilvl || 0) - (a.x.it.ilvl || 0)) || (a.x.it.name < b.x.it.name ? -1 : a.x.it.name > b.x.it.name ? 1 : 0);
    });
    var filtered = isItem && (gbFilt.min !== '' || gbFilt.max !== '' || gbFilt.side || gbFilt.src || gbFilt.fav), phN = isItem && +gbFilt.phase ? (WL.PHASE_NAMES || {})[gbFilt.phase] : '';
    var head = '<p class="meta gbhitsum">' + fmt(hits.length) + ' ' + what + (hits.length === 1 ? '' : 's') + (q ? ' with that name' : ' for this slot') + (phN ? ' in ' + phN : '') + (filtered ? ' (filtered)' : '') +
      (ctx && hits.length > 1 ? ', best first for ' + esc(ctx.b.short) : '') + (hits.length > GB_HITS ? '. The first ' + GB_HITS + ' are shown: type a name to narrow it down.' : '.') + '</p>';
    return head + '<ul class="gblist">' + (hits.length ? hits.slice(0, GB_HITS).map(function (h) {
      var it = h.x.it, st = gbStatText(it.stats), fxT = isItem && WL.TRINKET_FX && WL.TRINKET_FX[h.x.id] ? trkText(WL.TRINKET_FX[h.x.id]) : isItem && WL.ITEM_FX && WL.ITEM_FX[h.x.id] ? WL.itemFxText(WL.ITEM_FX[h.x.id], cfg) : '';   // round 209: a trinket's effect; round 235: a weapon's
      var vst = isItem ? WL.itemValueStats(h.x.id, it.stats, cfg) : it.stats;   // round 300 (round 350: cfg's buffs)
      var meta = [it.ilvl ? 'iLvl ' + it.ilvl : '', it.req ? 'Req ' + it.req : '', st || it.text || '', fxT].filter(Boolean).join(' · ');
      var tip = it.name + (st ? '\n' + st : '') + (it.text ? '\n' + it.text : '') + (fxT ? '\n' + fxT : '') + (it.twoHand ? '\nTwo-handed weapons only' : '') + (it.from ? '\n' + it.from : '') + (WL.nextGearSide(it) ? '\n' + WL.nextGearSide(it) + ' only' : '') + (it.uniqueCat ? '\nUnique-Equipped: ' + it.uniqueCat + ' (' + (it.uniqueMax || 1) + ')' : it.unique ? '\nUnique' : '') +   // round 241: a unique-equipped category
        (h.v && h.v.sp != null ? '\n' + gbValText(vst, ctx, true, isItem ? WL.itemFxWorth(h.x.id, cfg) : WL.enchantAbout(h.x.id, ctx.b)) : '');
      var warn = isItem ? gbWarn(h.x.id, it) : [], unc = isItem && h.v ? WL.itemFxUncounted(h.x.id, cfg) : '';   // round 385
      var side = isItem ? '<button type="button" class="gbstar' + (gbFav[h.x.id] ? ' on' : '') + '" data-gfav="' + esc(h.x.id) + '" aria-pressed="' + !!gbFav[h.x.id] + '" title="' + (gbFav[h.x.id] ? 'Remove from your favourites' : 'Add to your favourites') + '" aria-label="Favourite ' + esc(it.name) + '">★</button>' +
        '<button type="button" class="gbcmpb" data-gcmp="' + esc(h.x.id) + '" title="Compare it with what you wear in this slot (real fights for the best builds)" aria-label="Compare ' + esc(it.name) + '">⇄</button>' : '';
      // Round 210: an item shows its in-game tooltip on hover (gbTip), with this page's notes under it; an enchant keeps its title.
      var gx = isItem ? [it.from || '', it.phase ? (WL.PHASE_NAMES || {})[it.phase] || '' : '', fxT ? 'In the sim: ' + fxT : '', h.v && h.v.sp != null ? gbValText(vst, ctx, true, WL.itemFxWorth(h.x.id, cfg)) : '', gbUncText(unc)].concat(warn.map(function (w) { return '⚠ ' + w; })).filter(Boolean).join('\n') : '';
      var worn = String(h.x.id) === wornId;
      return '<li class="gbhitli' + (worn ? ' worn' : '') + '"><button type="button" class="gbhit" ' + attr + '="' + esc(h.x.id) + '"' + (worn ? ' aria-current="true"' : '') + (isItem ? ' data-gx="' + esc(gx) + '" aria-label="' + esc(it.name + (st ? ': ' + st : '')) + '"' : ' aria-label="' + esc(it.name) + '" data-tip="' + esc('<div class="tt-name">' + esc(it.name) + '</div>' + (it.text ? '<div class="tt-body">' + esc(it.text) + '</div>' : '') +   // round 210: an enchant in the game's layout
        '<div class="tt-rule">' + esc([st, it.twoHand ? 'Two-handed weapons only' : '', it.from ? 'From: ' + it.from : '', h.v && h.v.sp != null ? gbValText(it.stats, ctx, true) : ''].filter(Boolean).join(' · ')) + '</div>') + '"') + '>' + gbIconHtml(it, 28, it.name.charAt(0).toUpperCase()) +
        '<span class="gbhn" style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '">' + (warn.length ? '<span class="gbwarn" aria-label="Warning">⚠</span> ' : '') + esc(it.name) + (worn ? ' <span class="gbworn">on</span>' : '') + '</span>' +
        '<span class="gbhm">' + esc(meta) + '</span><span class="gbhv' + (isItem ? '' : ' en') + '">' + (h.v && h.v.sp != null && h.v.dps ? '≈ ' + fmt(h.v.sp, Math.abs(h.v.sp) < 10 ? 1 : 0) + ' SP' : '') + gbUncHtml(unc) + '</span></button>' + side + '</li>';
    }).join('') : '<li class="meta">Nothing for this slot has that name.</li>') + '</ul>';
  }
  function gbHitsDraw() {                                 // round 383: the item list again, at the place it was scrolled to (a star clicked)
    var u = $('gbHits').querySelector('.gblist'), y = u ? u.scrollTop : 0;
    $('gbHits').innerHTML = gbHitsHtml(gbItemList(), gbFind, 'item', 'data-gpick');
    if (y && (u = $('gbHits').querySelector('.gblist'))) u.scrollTop = y;
  }
  function gbItemList() { return gbList(WL.ITEMS, function (it) { return WL.gearFits(gbSel, it); }); }
  // Round 155: an enchant made for two-handed weapons only shows for the main hand while it holds one.
  function gbEnchList() {
    var mh = WL.gearItem((gb().slots || {}).mainHand), two = !!(mh && mh.slot === 'twoHand');
    return gbList(WL.ENCHANTS, function (en, id) { return (en.slots || []).indexOf(gbSel) >= 0 && !(en.twoHand && gbSel === 'mainHand' && !two) &&
      !(+gbFilt.phase && WL.enchantPhase && WL.enchantPhase(id) > +gbFilt.phase); });   // round 213: the Phase choice filters enchants too (data/enchant-phases.js)
  }

  function gbFields(prefix, stats) {
    return WL.GEAR_STAT_KEYS.map(function (k) {
      var v = stats && stats[k] ? stats[k] : '';
      return '<label class="f gbf" for="' + prefix + k + '">' + esc(statLabel(k)) + '<input id="' + prefix + k + '" type="number" step="' + (isPctStat(k) ? '0.1' : '1') + '" value="' + v + '" placeholder="0"></label>';
    }).join('');
  }
  function gbReadFields(prefix) {
    var stats = {};
    WL.GEAR_STAT_KEYS.forEach(function (k) { var v = parseFloat($(prefix + k).value); if (isFinite(v) && v) stats[k] = v; });
    return stats;
  }
  function gbFormItem() {                                 // the item typed into the open slot's form
    var s = WL.gearSlot(gbSel); if (!s || !$('gbName')) return null;
    var item = { name: $('gbName').value.trim() || 'My ' + s.name.toLowerCase(), slot: s.fits[0], stats: gbReadFields('gbs_') };
    if (s.key === 'mainHand' && $('gbWeapon')) {           // round 156: the open form may still be another slot's (no weapon box) while switching
      var w = GB_WEAPONS.filter(function (x) { return x[0] === $('gbWeapon').value; })[0] || GB_WEAPONS[0];
      item.slot = w[2]; item.weapon = /^other/.test(w[0]) ? 'other' : w[0];
    }
    return item;
  }
  function gbFormEnchant() {
    var s = WL.gearSlot(gbSel); if (!s || !$('gbEName')) return null;
    return { name: $('gbEName').value.trim() || s.name + ' enchant', stats: gbReadFields('gbe_') };
  }
  // Round 393: an item with a random part ("… of Shadow Wrath"): pick the item and its roll, and the fields below are filled in.
  var gbRollId = 0;
  function gbRollHtml(s) {
    var l = WL.rollItems ? WL.rollItems(s.key) : []; if (!l.length) return '';
    if (!l.some(function (x) { return x.id === gbRollId; })) gbRollId = 0;
    return '<div class="btnrow"><label class="c" for="gbRoll">Random “of …” item <select id="gbRoll"><option value="0">choose</option>' + l.map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === gbRollId ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.ilvl + ')</option>'; }).join('') + '</select></label>' +
      '<select id="gbRollOf" aria-label="Its random part"' + (gbRollId ? '' : ' hidden') + '>' + gbRollOpts() + '</select></div>';
  }
  function gbRollOpts() {
    return '<option value="0">of …</option>' + (gbRollId ? WL.rollChoices(gbRollId) : []).map(function (c) { return '<option value="' + c.bonus + '">' + esc(c.name) + ': ' + esc(gbStatText(c.item.stats)) + '</option>'; }).join('');
  }
  function gbRollPick(el) {
    if (el.id === 'gbRoll') { gbRollId = +el.value; $('gbRollOf').innerHTML = gbRollOpts(); $('gbRollOf').hidden = !gbRollId; return; }
    var it = +el.value ? WL.gearItem(WL.rolledItem(gbRollId, [+el.value])) : null; if (!it) return;
    $('gbName').value = it.name; WL.GEAR_STAT_KEYS.forEach(function (k) { $('gbs_' + k).value = it.stats[k] || ''; });
    if (it.weapon && $('gbWeapon')) $('gbWeapon').value = it.weapon;
    gbFormValues();
  }
  function gbFormValues() {                               // live worth of what is typed in the form
    var ctx = gbValCtx(), it = gbFormItem(), en = gbFormEnchant();
    if ($('gbItemVal')) $('gbItemVal').textContent = !ctx ? 'Its worth in spell power shows after a Sim! with stat weights.' : it && gbStatText(it.stats) ? 'This item: ' + gbValText(it.stats, ctx, true) + '.' : '';
    if ($('gbEnchVal')) $('gbEnchVal').textContent = ctx && en && gbStatText(en.stats) ? 'This enchant: ' + gbValText(en.stats, ctx, true) + '.' : '';
  }
  function renderGearEdit() {
    var s = WL.gearSlot(gbSel);
    $('gbEdit').hidden = !s;
    if (!s) { $('gbEdit').innerHTML = ''; return; }
    var g = gb(), e = g.slots[s.key], it = WL.gearItem(e), own = e && e.custom ? e.custom : null;
    var ee = g.enchants[s.key], en = WL.gearEnchant(ee), ownE = ee && ee.custom ? ee.custom : null;
    var kind = own && own.weapon ? GB_WEAPONS.filter(function (w) { return own.weapon === 'other' ? /^other/.test(w[0]) && w[2] === own.slot : w[0] === own.weapon; })[0] : null;
    var weap = s.key === 'mainHand' ? '<label class="c" for="gbWeapon">Weapon <select id="gbWeapon">' + GB_WEAPONS.map(function (w) {
      return '<option value="' + w[0] + '"' + (kind && kind[0] === w[0] ? ' selected' : '') + '>' + w[1] + '</option>'; }).join('') + '</select></label>' : '';
    var ench = !s.enchant ? '<p class="meta">This slot takes no enchant.</p>'
      : '<details class="gbench" open><summary>Enchant' + (en ? ': ' + esc(en.name) : '') + '</summary>' +   // round 155: always open, under the items
        '<div class="gbedcols"><div class="gbfind"><h4>Find an enchant</h4>' +
        '<input id="gbEnFind" type="text" placeholder="Enchant name" aria-label="Find an enchant by name" value="' + esc(gbEnFind) + '"' + (gbEnchList().length ? '' : ' disabled') + '>' +
        '<div id="gbEnHits">' + gbHitsHtml(gbEnchList(), gbEnFind, 'enchant', 'data-gepick') + '</div></div>' +
        '<div class="gbown"><h4>' + (ownE ? 'Your enchant' : 'Type in the enchant') + '</h4>' +
        '<div class="btnrow"><input id="gbEName" type="text" maxlength="60" placeholder="Enchant name" aria-label="Enchant name" value="' + esc(ownE ? ownE.name : '') + '"></div>' +
        '<div class="gbfields">' + gbFields('gbe_', ownE && ownE.stats) + '</div>' +
        '<p class="meta" id="gbEnchVal"></p>' +
        '<div class="btnrow"><button type="button" class="primary" data-gact="enchant">' + (ownE ? 'Save the enchant' : 'Put the enchant on') + '</button>' +
        (ee ? '<button type="button" data-gact="unenchant">Remove the enchant</button>' : '') + '</div>' +
        (it ? '' : '<p class="meta">An enchant only counts while an item is in this slot.</p>') + '</div></div></details>';
    var ys = $('gbEdit').getAttribute('data-slot') !== s.key ? [] : ['gbHits', 'gbEnHits'].map(function (k) { var u = $(k) && $(k).querySelector('.gblist'); return u ? u.scrollTop : 0; });   // round 383: the same slot again (an item picked): its lists stay where they are
    $('gbEdit').setAttribute('data-slot', s.key);
    $('gbEdit').innerHTML = '<div class="cardhead"><h3>' + esc(s.name) + (it ? ': ' + esc(it.name) : '') + '</h3>' +
      '<button type="button" class="resetbtn" data-gact="close">Close</button></div>' +
      (s.key === 'offHand' && WL.gearOffHandBlocked(g) ? '<p class="meta">A two-handed weapon is in your main hand, so this slot does not count.</p>' : '') +
      '<div class="gbedcols"><div class="gbfind"><h4>Find an item</h4>' +
      '<input id="gbFind" type="text" placeholder="Item name" aria-label="Find an item by name" value="' + esc(gbFind) + '"' + (gbItemList().length ? '' : ' disabled') + '>' +
      gbFiltHtml() + '<div id="gbHits">' + gbHitsHtml(gbItemList(), gbFind, 'item', 'data-gpick') + '</div></div>' +
      '<div class="gbown"><h4>' + (own ? 'Your item' : 'Type in your own item') + '</h4>' +
      '<div class="btnrow"><input id="gbName" type="text" maxlength="60" placeholder="Item name" aria-label="Item name" value="' + esc(own ? own.name : '') + '">' + weap + '</div>' +
      gbRollHtml(s) +
      '<div class="gbfields">' + gbFields('gbs_', own && own.stats) + '</div>' +
      '<p class="meta">Hit, crit and haste in %, as the item\'s tooltip shows them. Only the stats count: "Use:" and "Chance on hit:" effects (trinkets, some weapons) are not simulated yet.</p>' +
      '<p class="meta gbvalline" id="gbItemVal"></p>' +
      '<div class="btnrow"><button type="button" class="primary" data-gact="equip">' + (own ? 'Save' : 'Put it on') + '</button>' +
      (e ? '<button type="button" data-gact="off">Take it off</button>' : '') +
      '<button type="button" data-gact="compare" title="Simulates the best builds on the sheet with what you wear in this slot now and with the item typed here instead, on the same fights">Compare with what I wear</button></div>' +
      '<div id="gbCmp"></div></div></div>' + ench;
    ['gbHits', 'gbEnHits'].forEach(function (k, i) { var u = ys[i] && $(k) && $(k).querySelector('.gblist'); if (u) u.scrollTop = ys[i]; });
    gbFormValues(); renderGbCmp();
  }
  // ---------- trinkets (round 166, user): what each worn trinket does in the fight, and when it is used ----------
  var TRK_WHEN = [['cds', 'with your other cooldowns'], ['ready', 'whenever it is ready'], ['execute', 'in the execute phase'], ['never', 'never']];
  function trkText(fx) {
    // Round 209: conditions — "×2 against Undead", "doubled in Snowy areas"; what holds in this fight is marked (now).
    function bt(k) { var b = WL.BOSS_TYPES.filter(function (x) { return x.key === k; })[0]; return b ? b.name : k; }
    function zn(k) { var z = WL.ZONE_TYPES.filter(function (x) { return x.key === k; })[0]; return z ? z.name : k; }
    function cond(o, equip) {
      var out = [];
      if (o.vs) { var ks = Object.keys(o.vs), now = ks.some(function (k) { return WL.bossIs(cfg, k); }); out.push((equip ? 'against ' : o.onlyVs ? 'only against ' : '×' + o.vs[ks[0]] + ' against ') + ks.map(bt).join(' / ') + (now ? ' (now)' : o.onlyVs ? ' (not in this fight: set Boss type in Fight & pets)' : '')); }   // round 241: onlyVs (Scented Runewood Brooch)
      if (o.zones) Object.keys(o.zones).forEach(function (k) { out.push((equip ? 'in ' : (o.zones[k] < 1 ? '×' + o.zones[k] + ' in ' : '×' + o.zones[k] + ' in ')) + zn(k) + ' areas' + (WL.inZone(cfg, k) ? ' (now)' : '')); });
      if (o.castsZones) Object.keys(o.castsZones).forEach(function (k) { out.push('half as many spells in ' + zn(k) + ' areas' + (WL.inZone(cfg, k) ? ' (now)' : '')); });
      return out.length ? ' — ' + out.join(', ') : '';
    }
    var u = fx.use, p = fx.proc, q = fx.equip;
    if (q) return (q.sp ? '+' + q.sp + ' spell power' : q.spellPen ? '+' + q.spellPen + ' Spell Penetration' : q.mp5 ? '+' + q.mp5 + ' MP5' : '')
      + (q.petMp5 ? '+' + q.petMp5 + ' MP5 for your ' + cap1(q.pet || 'demon') : '') + cond(q, true) + (WL.fxHolds(cfg, q) ? '' : ' (not in this fight: set Boss type / Zone in Fight & pets)');
    if (p) {
      var on = (p.onDamage ? '% chance per damage you deal' : '% chance per damaging cast') + (p.perTarget ? ' on each enemy it lands on' : '') + (p.icd ? ' (' + p.icd + ' s cooldown)' : '');   // round 314: perTarget (Draconic Infused Emblem)
      // Round 318: a rate on cast time (Scented Runewood Brooch: 1.6 a minute, at least 1.5 s; curses roll too)
      if (p.ppm) on = ' a minute on your cast time (at least ' + p.minCast + ' s), per landed spell' + (p.onCurse ? ' (curses too)' : '') + (p.perTarget ? ' on each enemy it lands on' : '');
      return (p.ppm || p.chancePct) + on + ': ' + (p.kind === 'spi' ? '+' + p.spi + ' Spirit for ' + p.duration + ' s'
        : p.kind === 'sp' ? '+' + p.sp + ' spell power for ' + p.duration + ' s'
        : (p.min === p.max ? p.min : p.min + '–' + p.max) + ' ' + WL.schoolName(p.school) + ' damage' + (p.selfPct ? ' (' + p.selfPct + '% of the time to you)' : '')) + cond(p);
    }
    var d = ' for ' + u.duration + ' s', c = ' (' + (u.cd >= 60 && u.cd % 60 === 0 ? u.cd / 60 + ' min' : u.cd + ' s') + ' cooldown)';
    return (u.kind === 'sp' ? '+' + u.sp + (u.school ? ' ' + u.school : '') + ' spell power' + (u.pierce ? ' and −' + u.pierce + ' boss resistances' : '') + d
      : u.kind === 'spDecay' ? '+' + u.sp + ' spell power, ' + u.per + ' less after each of your casts' + d
      : u.kind === 'spStack' ? '+' + u.per + ' spell power per cast, up to ' + u.max + ' times, for ' + u.casts + ' casts or ' + u.duration + ' s'
      : u.kind === 'crit' ? '+' + u.pct + '% crit' + (u.tree ? ' for ' + cap1(u.tree) + ' spells' : '') + (u.target ? ' for your spells on your target' : '') + d + (u.endsOnCrit ? ' or until a crit' : '')   // round 241: Blackhand's Breadth
      : u.kind === 'hit' ? '+' + u.pct + '% spell hit' + d
      : u.kind === 'petDmg' ? 'your demon deals ' + u.pct + '% more' + d
      : u.kind === 'spi' ? '+' + u.spi + ' Spirit' + d
      : u.kind === 'stats' ? '+' + u.stat + ' to all attributes' + d
      : u.kind === 'costRed' ? 'your spells cost ' + u.amount + ' less mana' + d
      : u.kind === 'mana' ? '+' + u.amount + ' mana, used when that much is missing' + (u.int ? '; −' + u.int + ' Intellect for ' + u.intDuration / 60 + ' min' : '')
      : u.kind === 'dmgAfter' ? u.min + ' Fire damage after ' + u.casts + ' of your spells'
      : u.kind === 'melee' ? 'a fighter for ' + u.duration + ' s: a swing every ' + u.every + ' s from ' + u.first + ' s after the use, ' + u.min + '–' + u.max + ' ' + cap1(u.school) + ' damage less the boss\'s armor, on its own attack table (' + u.missPct + '% miss, ' + u.dodgePct + '% dodge, ' + u.glancePct + '% glancing, no crit); not your demon'   // round 265: Book of the Dead
      : u.kind === 'dmgOver' ? u.shots + ' shots of ' + (u.min === u.max ? u.min : u.min + '–' + u.max) + ' ' + cap1(u.school) + ' damage, one every ' + u.every + ' s' + (u.first != null && u.first !== u.every ? ' (the first after ' + u.first + ' s)' : '')   // round 241: one number when min = max; round 258: the first shot's time (Zarla's Snack Pouch: 3.2 s)
      : (u.min === u.max ? u.min : u.min + '–' + u.max) + ' ' + cap1(u.school || '') + ' damage' + (u.school === 'physical' ? ', less the boss\'s armor' : '')) + c + cond(u) +
      (u.summon ? ' — ' + WL.itemSummonNote(fx, cfg) : '');   // round 342: a summon counts only with Count item summons on   // round 241: Everlook Pathcarver
  }
  function renderTrinketUse() {
    var box = $('gbTrinkets'); if (!box) return;
    var G = gb(), use = (cfg.options.trinketUse = cfg.options.trinketUse || {});
    var rows = ['trinket1', 'trinket2'].map(function (slot) {
      var e = G.slots && G.slots[slot], it = WL.gearItem(e); if (!it) return '';
      var id = e.id != null ? e.id : e.custom && e.custom.id, fx = id != null && WL.TRINKET_FX[id];
      if (!fx) return '<div class="trk"><b>' + esc(it.name) + '</b><span class="meta">its stats count; nothing to use</span></div>';
      var sel = fx.use && fx.use.kind !== 'mana' ? '<label class="c">Use <select data-trkuse="' + slot + '" aria-label="When to use ' + esc(it.name) + '">' + TRK_WHEN.map(function (w) { return '<option value="' + w[0] + '"' + ((use[slot] || 'cds') === w[0] ? ' selected' : '') + '>' + w[1] + '</option>'; }).join('') + '</select></label>'
        : fx.use ? '<label class="c"><input type="checkbox" data-trkuse="' + slot + '"' + ((use[slot] || 'cds') !== 'never' ? ' checked' : '') + '> use it</label>' : '';
      return '<div class="trk"><b>' + esc(it.name) + '</b><span>' + esc(trkText(fx)) + '</span>' + sel + '</div>';
    }).join('') + WL.equippedItemFx({ gearBuilder: Object.assign({}, G, { on: true }) }).map(function (x) {   // round 235: gear with a proc (Blade of Eternal Darkness)
      var sel = x.fx.use ? '<label class="c">Use <select data-trkuse="' + x.slot + '" aria-label="When to use ' + esc(x.fx.name) + '">' + TRK_WHEN.map(function (w) { return '<option value="' + w[0] + '"' + ((use[x.slot] || 'cds') === w[0] ? ' selected' : '') + '>' + w[1] + '</option>'; }).join('') + '</select></label>' : '';   // round 265: an on-use off hand (Book of the Dead), as a trinket
      return '<div class="trk"><b>' + esc(x.fx.name) + '</b><span>' + esc(WL.itemFxText(x.fx, cfg)) + '</span>' + sel + '</div>';
    }).join('') + ['mainHand'].map(function (slot) {                // round 167: the weapon enchant's effect
      var en = G.enchants && G.enchants[slot], fx = en && en.id != null && WL.ENCHANT_FX[en.id]; if (!fx || !(G.slots && G.slots[slot])) return '';
      var p = fx.proc, t = p.kind === 'sp' ? p.chancePct + '% chance per landed spell: +' + p.sp + ' spell power and ' + p.mana + ' mana for ' + p.duration + ' s'
        : p.kind === 'spiPct' ? p.chancePct + '% chance per landed spell' + (p.cd ? ' (once a cast, then ' + p.cd + ' s cooldown)' : '') + ': Spirit +' + p.pct + '% for ' + p.duration + ' s'   // round 314: Insight's cooldown
        : p.kind === 'dmg' ? (cfg.combat.dismantleChancePct != null ? cfg.combat.dismantleChancePct : p.chancePct) + '% chance (a guess) per landed damaging spell: ' + (p.min === p.max ? p.min : p.min + '–' + p.max) + ' ' + cap1(p.school) + ' damage'
          + (p.vs ? ', only against ' + Object.keys(p.vs).map(function (k) { var b = WL.BOSS_TYPES.filter(function (y) { return y.key === k; })[0]; return b ? b.name : k; }).join(' / ') + (WL.fxOn(cfg, p) ? ' (now)' : ' (not in this fight: set Boss type in Fight & pets)') : '')   // round 241: Dismantle
        // Round 243 (the user's choices: 11% × (1 − 2C); Hellfire / Rain of Fire ticks roll it; spent at the cast); round 250
        // (a live hotfix): one roll per Hellfire / Rain of Fire tick, and a channel tick takes it and spends it
        : 'a direct hit that does not crit, or a Hellfire / Rain of Fire tick with a hit that does not crit (one roll per tick): ' + (cfg.combat.revelationChancePct || 0) + '% × (1 − ' + (cfg.combat.revelationCritFactor != null ? cfg.combat.revelationCritFactor : 1) + ' × your crit) chance (0 from ' + Math.round(100 / (cfg.combat.revelationCritFactor || 1)) + '% crit; less on a low rank, never on Rank 2 Shadow Bolt) of +' + p.pct + '% crit for ' + p.duration + ' s: the next direct spell takes it when cast and crits when it lands; a channel tick that comes while it is up takes it (that one tick crits, on every target) and spends it';
      return '<div class="trk"><b>' + esc(fx.name) + '</b> <span class="meta">(weapon enchant)</span><span>' + esc(t) + '</span></div>';
    }).join('');
    box.innerHTML = rows ? '<h3 class="meta">Trinkets and enchants in the fight' + (G.on ? '' : ' (switch the gear builder on to use them)') + '</h3>' + rows + '<p class="meta">"With your other cooldowns" follows Pop cooldowns (Fight &amp; pets), and its custom timeline has a row for each trinket. A build with "Activate trinket" in its priority uses the on-use trinkets from there instead ("never" still holds).</p>' : '';
  }
  document.addEventListener('change', function (e) {
    var s = e.target.getAttribute && e.target.getAttribute('data-trkuse'); if (!s) return;
    cfg.options.trinketUse = cfg.options.trinketUse || {};
    cfg.options.trinketUse[s] = e.target.type === 'checkbox' ? (e.target.checked ? 'cds' : 'never') : e.target.value;
    markDirty(); renderCdTl();
  });
  function renderGear() {                                 // the slots and the sums (not the open slot's form: what you type there stays)
    if (listMode(cfg) && (preBisKey() !== preBisShown || preBisShownMode !== cfg.gearMode)) { preBisShow(); renderTotals(); }   // round 211: "Value for" moved (e.g. after a run)
    renderTrinketUse();                                   // round 166
    var g = gb(), ctx = gbValCtx(), col = function (c) { return WL.GEAR_SLOTS.filter(function (s) { return s.col === c; }).map(function (s) { return gbSlotHtml(s, ctx); }).join(''); };
    $('gear').classList.toggle('building', GEAR_BUILDING);
    $('gbOn').checked = !!g.on;
    $('gbLeft').innerHTML = col('left'); $('gbRight').innerHTML = col('right'); $('gbWeap').innerHTML = col('weapons');
    $('gbMid').innerHTML = gbSummaryHtml(ctx);
    $('gbMsg').textContent = gbMsgText + gbKeptText;
    if (WL.ITEM_DB && $('gbDbInfo')) $('gbDbInfo').textContent = 'The ' + fmt(WL.ITEM_DB.count) + ' items come from the Wowhead Forever database (' + WL.ITEM_DB.collected + ': everything a Warlock can wear with at least one stat the sim uses)';   // round 154
    $('gbClear').disabled = !Object.keys(g.slots).length && !Object.keys(g.enchants).length;
    renderGbSets(); renderGbOpt(); renderNext(); renderVsGear();   // round 157; round 297; round 374
    var list = gbValBuilds(), vs = $('gbValFor');
    vs.innerHTML = list.length ? list.map(function (b) { return '<option value="' + esc(b.key) + '">' + esc(b.short) + '</option>'; }).join('') : '<option value="">— after Sim! —</option>';
    vs.disabled = !list.length; if (ctx) vs.value = ctx.b.key;
    if (gbSel) gbFormValues();
  }
  // ----- best combination (round 157, idea 4) -----
  // Candidates per slot: what you wear there, your favourite items (★) that fit and the bag items of your last gear code.
  // Rings and trinkets are one pool for both slots (two different items); a two-handed weapon leaves the off hand empty.
  // A locked slot keeps what you wear. Each combination = your settings with the Sheet (gear) values changed by what the
  // swap changes (as in "compare"), simulated for the "Value for" build on the same fights. Up to GB_OPT_ALL combinations
  // are all simulated; more: one slot at a time (every candidate of that slot with the others as they are), repeated
  // until a whole pass finds nothing better. Round 399: then whole item sets at once (WL.gearSetMoves), and the slots again after
  // each set that wins.
  var gbBag = (function (b) { return (Array.isArray(b) ? b : []).map(WL.cleanGearEntry).filter(Boolean); })(gbLoadJson('wfs.gbBag', [])), gbOpt = { lock: {}, off: {} }, gbOptRes = null, gbOptRunning = false, GB_OPT_ALL = 240;
  var GB_GROUPS = [['head'], ['neck'], ['shoulder'], ['back'], ['chest'], ['wrist'], ['hands'], ['waist'], ['legs'], ['feet'], ['finger1', 'finger2'], ['trinket1', 'trinket2'], ['mainHand', 'offHand'], ['ranged']];
  function gbEntryKey(e) { return e ? (e.id != null && !e.custom ? 'i' + e.id : 'c' + JSON.stringify(e.custom)) : 'none'; }
  function gbCands(slotKey) {                              // the entries that can go in a slot (no duplicates)
    var g = gb(), out = [], seen = {}, add = function (e) { var it = WL.gearItem(e); if (!it || !WL.gearFits(slotKey, it)) return; var k = gbEntryKey(e); if (seen[k]) return; seen[k] = 1; out.push(e); };
    var pair = slotKey === 'finger1' || slotKey === 'finger2' ? ['finger1', 'finger2'] : slotKey === 'trinket1' || slotKey === 'trinket2' ? ['trinket1', 'trinket2'] : [slotKey];
    pair.forEach(function (k) { if (g.slots[k]) add(g.slots[k]); });
    Object.keys(gbFav).forEach(function (id) { if (WL.ITEMS[id]) add({ id: +id }); });
    gbBag.forEach(add);
    return out.filter(function (e) { return !gbOpt.off[slotKey + '|' + gbEntryKey(e)]; });
  }
  function gbOptChoices() {                                // per group: the options (each = { slotKey: entry|null })
    var g = gb();
    return GB_GROUPS.map(function (grp) {
      var cur = {}; grp.forEach(function (k) { cur[k] = g.slots[k] || null; });
      if (grp.every(function (k) { return gbOpt.lock[k]; })) return [cur];
      if (grp.length === 2 && grp[0] !== 'mainHand') {      // rings / trinkets: two different items from one pool
        var pool = gbCands(grp[0]), opts = [cur];
        if (gbOpt.lock[grp[0]] || gbOpt.lock[grp[1]]) {       // one locked: the other from the pool
          var fixed = gbOpt.lock[grp[0]] ? grp[0] : grp[1], free = fixed === grp[0] ? grp[1] : grp[0];
          pool.forEach(function (e) { if (gbEntryKey(e) === gbEntryKey(cur[fixed])) return; var o = {}; o[fixed] = cur[fixed]; o[free] = e; opts.push(o); });
        } else for (var i = 0; i < pool.length; i++) for (var j = i + 1; j < pool.length; j++) { var o2 = {}; o2[grp[0]] = pool[i]; o2[grp[1]] = pool[j]; opts.push(o2); }
        return gbUniq(opts, grp);
      }
      if (grp[0] === 'mainHand') {                          // weapons: a two-hander, or a one-hander + an off-hand item
        var mh = gbOpt.lock.mainHand ? [cur.mainHand] : gbCands('mainHand'), oh = gbOpt.lock.offHand ? [cur.offHand] : gbCands('offHand').concat([null]), w = [cur];
        mh.forEach(function (m) { var it = WL.gearItem(m); if (it && it.slot === 'twoHand') { if (!gbOpt.lock.offHand) w.push({ mainHand: m, offHand: null }); } else oh.forEach(function (x) { w.push({ mainHand: m, offHand: x }); }); });
        return gbUniq(w, grp);
      }
      return gbUniq([cur].concat(gbCands(grp[0]).map(function (e) { var o = {}; o[grp[0]] = e; return o; })), grp);
    });
  }
  function gbUniq(opts, grp) { var seen = {}; return opts.filter(function (o) { var k = grp.map(function (s) { return gbEntryKey(o[s]); }).sort().join('&'); if (seen[k]) return false; seen[k] = 1; return true; }); }
  // Round 252: another weapon in the main hand gets its enchant as "Wear this" puts it on. Round 300: Headmaster's Charge's Use.
  // Round 349: WL.gearSwapCfg (app/gear-builder.js) — the fight also wears the pick for its effects (cfg.gearBuilder = the gear
  // after the swap; rounds 157–348 kept the worn items there, so a picked trinket's effect never counted and the worn one's did).
  function gbOptCfg(pick) {                                // settings with the gear of this pick
    var c = WL.gearSwapCfg(cfg, gb(), pick).cfg;
    c.gearMode = null;                                   // round 211: these numbers (Pre-BiS: the list shown = this build's own)
    return c;
  }
  function gbOptRun() {
    if (gbOptRunning || running || batchRunning || chartRunning || quickRunning || gbCmpRunning) { gbOptRes = { msg: 'Wait for the current run to finish.' }; renderGbOpt(); return; }
    var ctx = gbValCtx(); if (!ctx) { gbOptRes = { msg: 'Press Sim! first: the search uses the build chosen under "Value for".' }; renderGbOpt(); return; }
    readSettings();
    var groups = gbOptChoices(), total = groups.reduce(function (a, o) { return a * o.length; }, 1), n = cfg.fight.weightIterations, t0 = performance.now();
    if (total <= 1) { gbOptRes = { msg: 'Nothing to try: add candidates (★ favourites, or a gear code with "Bags too"), or unlock slots.' }; renderGbOpt(); return; }
    var b = ctx.b, race = ctx.race, merge = function (picks) { var p = {}; picks.forEach(function (x) { Object.keys(x).forEach(function (k) { p[k] = x[k]; }); }); return p; };
    var seen = {}, tried = [], sims = 0;
    // Round 241 (item sync): no combination wears more items of a unique-equipped category than allowed (more than you wear now).
    // Round 241 review: per category (WL.gearUniqueAllowed), not the number of categories over their limit.
    var uniqOk = function (p) { var now = gb(), after = JSON.parse(JSON.stringify(now)); Object.keys(p).forEach(function (k) { if (p[k]) after.slots[k] = p[k]; else delete after.slots[k]; }); return WL.gearUniqueAllowed(now, after); };
    function evalAll(picks, done) {                        // picks: merged picks to simulate (cached)
      var jobs = [];
      picks.forEach(function (p) { var k = JSON.stringify(Object.keys(p).sort().map(function (s) { return s + ':' + gbEntryKey(p[s]); })); if (seen[k] == null) { seen[k] = -1; jobs.push({ kind: 'weight', build: b, race: race, cfg: gbOptCfg(p), n: n, stat: null, key: k, pick: p }); } });
      if (!jobs.length) return done();
      WL.SimPool.run(jobs, function (j, res) { seen[j.key] = res.dps; tried.push({ pick: j.pick, dps: res.dps }); sims++; gbOptRes = { busy: 'Simulating ' + sims + (total <= GB_OPT_ALL ? ' / ' + total : '') + ' combinations…' }; renderGbOpt(); }, done);
    }
    function finish(mode) {
      gbOptRunning = chartRunning = false;
      var base = tried.filter(function (x) { return Object.keys(x.pick).every(function (k) { return gbEntryKey(x.pick[k]) === gbEntryKey(gb().slots[k] || null); }); })[0];
      tried.sort(function (x, y) { return y.dps - x.dps; });
      gbOptRes = { top: tried.slice(0, 5), base: base ? base.dps : null, b: b, race: race, n: n, sims: sims, total: total, mode: mode, secs: ((performance.now() - t0) / 1000).toFixed(1) };
      renderGbOpt();
    }
    gbOptRunning = chartRunning = true; gbOptRes = { busy: 'Simulating…' }; renderGbOpt();
    if (total <= GB_OPT_ALL) {                            // every combination
      var all = [[]]; groups.forEach(function (opts) { var nx = []; all.forEach(function (a) { opts.forEach(function (o) { nx.push(a.concat([o])); }); }); all = nx; });
      var allOk = all.map(merge).filter(uniqOk); total = allOk.length;   // round 241: unique-equipped categories
      evalAll(allOk, function () { finish('all'); });
    } else {                                              // one slot group at a time, from what you wear
      var best = groups.map(function (o) { return o[0]; }), gi = 0, pass = 0, changed = false, setRounds = 0;
      var keyOf = function (p) { return JSON.stringify(Object.keys(p).sort().map(function (s) { return s + ':' + gbEntryKey(p[s]); })); };
      var setStep = function () {                         // round 399: several pieces of a set at once
        if (setRounds++ >= 4) return finish('greedy');
        var at = function (i, o) { var x = best.slice(); x[i] = o; var v = seen[keyOf(merge(x))]; return v == null || v < 0 ? null : v; };
        var start = function () {
          var mv = WL.gearSetMoves(groups, best, at).filter(function (m) { return uniqOk(merge(m.best)); });
          evalAll(mv.map(function (m) { return merge(m.best); }), function () {
            var bv = seen[keyOf(merge(best))], win = null;
            mv.forEach(function (m) { var v = seen[keyOf(merge(m.best))]; if (v > bv + 1e-9) { bv = v; win = m; } });
            if (!win) return finish('greedy');
            best = win.best.slice(); gi = 0; pass = 0; changed = false; step();
          });
        };
        // the single changes against `best` (all known when the last pass changed nothing)
        var one = []; groups.forEach(function (opts, i) { opts.forEach(function (o) { var x = best.slice(); x[i] = o; x = merge(x); if (o === best[i] || uniqOk(x)) one.push(x); }); });
        evalAll(one, start);
      };
      var step = function () {
        if (gi >= groups.length) { pass++; if (!changed || pass >= 4) return setStep(); gi = 0; changed = false; }
        var g0 = gi++, opts = groups[g0]; if (opts.length < 2) return step();
        var picks = opts.map(function (o) { var x = best.slice(); x[g0] = o; return merge(x); });
        var okAt = picks.map(function (p, i) { return opts[i] === best[g0] || uniqOk(p); });   // round 241: unique-equipped categories
        evalAll(picks.filter(function (p, i) { return okAt[i]; }), function () {
          var bi = opts.indexOf(best[g0]), bv = -Infinity;
          picks.forEach(function (p, i) { if (!okAt[i]) return; var k = JSON.stringify(Object.keys(p).sort().map(function (s) { return s + ':' + gbEntryKey(p[s]); })), v = seen[k]; if (v > bv + 1e-9) { bv = v; bi = i; } });
          if (opts[bi] !== best[g0]) { best[g0] = opts[bi]; changed = true; }
          step();
        });
      };
      step();
    }
  }
  function gbOptWear(i) {
    var x = gbOptRes && gbOptRes.top && gbOptRes.top[i]; if (!x) return;
    var g = gb(), nw = gbOptNewWeapon(g, x.pick); Object.keys(x.pick).forEach(function (k) { if (x.pick[k]) g.slots[k] = x.pick[k]; else delete g.slots[k]; });
    gbOptRes = null; gbChanged('You now wear the chosen combination.' + (nw ? gbWield(g) : ''));   // round 252: a weapon's enchant
  }
  function gbOptNewWeapon(g, pick) {                       // round 252: does this pick put another weapon in the main hand?
    return !!(pick && pick.mainHand && gbEntryKey(pick.mainHand) !== gbEntryKey(g.slots.mainHand || null));
  }
  function renderGbOpt() {
    var box = $('gbOptBody'); if (!box || !$('gbOpt').open) return;
    var g = gb(), R = gbOptRes, ctx = gbValCtx();
    var rows = GB_GROUPS.map(function (grp) {
      return grp.map(function (k) {
        var s = WL.gearSlot(k);
        var g0 = gbOpt.off; gbOpt.off = {}; var list = gbCands(k); gbOpt.off = g0;   // every candidate, also the unticked ones
        var chips = list.map(function (e) {
          var it = WL.gearItem(e), key = k + '|' + gbEntryKey(e), on = !gbOpt.off[key], worn = gbEntryKey(g.slots[k] || null) === gbEntryKey(e);
          return '<label class="c gboc" title="' + esc(it.name + (gbStatText(it.stats) ? ': ' + gbStatText(it.stats) : '') + (it.unlisted ? '\nFrom your bags, not in the item list: make sure a Warlock can wear it' : '')) + '"><input type="checkbox" data-gooff="' + esc(key) + '"' + (on ? ' checked' : '') + '> ' +
            '<span style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '">' + esc(it.name) + '</span>' + (worn ? ' <span class="meta">(worn)</span>' : '') + (it.unlisted ? ' <span class="gbwarn">⚠</span>' : '') + '</label>';
        }).join('');
        return '<tr><td>' + esc(s.name) + '</td><td><label class="c" title="Keep what you wear in this slot"><input type="checkbox" data-golock="' + k + '"' + (gbOpt.lock[k] ? ' checked' : '') + '> lock</label></td><td>' + (chips || '<span class="meta">' + (g.slots[k] ? 'only what you wear' : 'empty') + '</span>') + '</td></tr>';
      }).join('');
    }).join('');
    var groups = gbOptChoices(), total = groups.reduce(function (a, o) { return a * o.length; }, 1);
    var h = '<p class="meta">Candidates: what you wear, your ★ favourites and the bag items of your last gear code (' + gbBag.length + ' item' + (gbBag.length === 1 ? '' : 's') + '; the in-game addon\'s "Bags too" box). ' +
      'Untick a candidate to leave it out; lock a slot to keep what you wear. Simulated for ' + (ctx ? esc(ctx.b.short) + ' (' + esc(WL.RACES[ctx.race].name) + ')' : 'the "Value for" build') + ', ' + fmt(cfg.fight.weightIterations) + ' fights each, the same fights for every combination.</p>' +
      '<div class="scroll"><table class="gbotab"><tbody>' + rows + '</tbody></table></div>' +
      '<div class="btnrow"><button type="button" class="primary" id="gbOptGo"' + (total > 1 ? '' : ' disabled') + '>Find the best combination</button><span class="meta">' + fmt(total) + ' combination' + (total === 1 ? '' : 's') +
      (total > GB_OPT_ALL ? ' — too many to try all: it improves one slot at a time, then tries whole item sets' : '') + '</span></div>';
    if (R && R.msg) h += '<p class="meta">' + esc(R.msg) + '</p>';
    else if (R && R.busy) h += '<p class="meta">' + esc(R.busy) + '</p>';
    else if (R && R.top) {
      h += '<div class="scroll"><table class="gbcmpt"><thead><tr><th>#</th><th>Changes against what you wear</th><th class="n">DPS</th><th class="n">Change</th><th></th></tr></thead><tbody>' + R.top.map(function (x, i) {
        var ch = Object.keys(x.pick).filter(function (k) { return gbEntryKey(x.pick[k]) !== gbEntryKey(g.slots[k] || null); }).map(function (k) { var it = WL.gearItem(x.pick[k]); return WL.gearSlot(k).name + ': ' + (it ? it.name : 'empty'); });
        var d = R.base ? x.dps - R.base : null;
        return '<tr><td>' + (i + 1) + '</td><td>' + (ch.length ? esc(ch.join(' · ')) : '<span class="meta">what you wear now</span>') + '</td><td class="n">' + fmt(x.dps, 1) + '</td>' +
          '<td class="n" style="color:var(' + (d > 0 ? '--good' : d < 0 ? '--bad' : '--muted') + ')">' + (d == null ? '–' : (d >= 0 ? '+' : '') + fmt(d, 1) + ' (' + (d >= 0 ? '+' : '') + (100 * d / R.base).toFixed(2) + '%)') + '</td>' +
          '<td>' + (ch.length ? '<button type="button" class="resetbtn" data-gowear="' + i + '">Wear this</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="meta">' + fmt(R.sims) + ' combination' + (R.sims === 1 ? '' : 's') + ' simulated' + (R.mode === 'greedy' ? ' (one slot at a time and whole item sets, out of ' + fmt(R.total) + ')' : '') + ' for ' + esc(R.b.short) + ' in ' + R.secs + ' s. ' +
        'Enchants stay where they are, except that another weapon in the main hand gets its enchant as when you put it on: a two-hander +65 Spell Power (unless yours is a two-hand enchant). Differences below the ± of the run are noise.</p>';   // round 252
    }
    box.innerHTML = h;
  }
  // ----- against one kind of enemy (round 374; a player: "it would be nice to see what items are technically bis against one
  // type of enemy, and i would like to not have to go through every enemy type for each item type"; the user's picks: a gear
  // builder card, stat weights, instant). The logic: app/vs-gear.js. Items of the phase the game is in, raid drops included. -----
  function vsWearAttr(picks) { return Object.keys(picks).map(function (s) { return s + ':' + picks[s]; }).join(','); }
  function vsRowHtml(r) {
    var first = Object.keys(r.picks)[0], it = WL.ITEMS[r.picks[first]], two = r.ids.length > 1;
    var names = r.ids.map(function (id) { return WL.ITEMS[id].name; }).join(' + ');
    var fxT = r.ids.map(function (id) { return WL.TRINKET_FX[id] ? trkText(WL.TRINKET_FX[id]) : WL.ITEM_FX[id] ? WL.itemFxText(WL.ITEM_FX[id], cfg) : ''; }).filter(Boolean);
    var meta = [two ? 'both ' + WL.nextGearGroupName(r.group).toLowerCase() : WL.gearSlot(first).name, r.was.length ? 'instead of ' + r.was.join(' and ') : 'empty slot', WL.nextGearSource(it)].join(' · ');
    var gx = [WL.nextGearSource(it), gbStatText(it.stats), fxT.length ? 'In the sim: ' + fxT.join('; ') : ''].concat(r.unc.length ? ['The stat weights do not count ' + r.unc.join(' and ') + ' (a damage effect or a set bonus that comes off): the real gain is smaller. Check it with Compare.'] : []).filter(Boolean).join('\n');
    var sp = r.sp != null ? fmt(r.sp, Math.abs(r.sp) < 10 ? 1 : 0) : null;
    return '<li><div class="ngitem" tabindex="0" data-gitem="' + r.ids[0] + '" data-gx="' + esc(gx) + '">' + gbIconHtml(it, 28, it.name.charAt(0).toUpperCase()) +
      '<span class="gbhn" style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '">' + esc(names) + '</span><span class="gbhm">' + esc(meta) + '</span>' +
      '<span class="ngv ' + (r.sp != null && r.sp >= 1 && !r.unc.length ? 'up' : 'same') + '">' + (sp != null ? (r.unc.length ? 'up to ' : '') + '+' + sp + ' SP' : '') + '<small>' + (r.unc.length ? esc(r.unc.join(', ')) + ' comes off: not counted' : '+' + fmt(r.d, 1) + ' DPS') + '</small></span></div>' +
      '<button type="button" class="resetbtn" data-vswear="' + esc(vsWearAttr(r.picks)) + '" aria-label="Put on ' + esc(names) + '">Put ' + (two ? 'them' : 'it') + ' on</button></li>';
  }
  function renderVsGear() {
    var box = $('gbVsBody'); if (!box || !$('gbVs').open) return;
    var g = gb(), ctx = gbValCtx(), any = Object.keys(g.slots).some(function (k) { return WL.gearItem(g.slots[k]); });
    var why = !g.on ? 'Switch on "Use this gear for my stats" first: the swaps are measured against the gear you put in above.'
      : !any ? 'No gear is on. Put in what you wear (click the slots, or load a gear code or a set) first.'
      : !ctx ? 'Press Sim! first: the swaps are valued by the stat weights of the build chosen under "Value for".' : '';
    var h = '<p class="meta">Some items are better only against one kind of enemy or in one kind of area. For every one that an item names: the swaps, one per slot, that beat what you wear only there' +
      (ctx ? ', valued by the stat weights of ' + esc(ctx.b.short) + ' (as the item list values them)' : '') + '. Items of Phase ' + (WL.PHASE_NOW || 1) + ', raid drops included. To fight it, set Boss type, Zone or Time of day in Fight &amp; pets.</p>';
    if (why) { box.innerHTML = h + '<p class="meta">' + esc(why) + '</p>'; return; }
    var rc = WL.RACES[ctx.race] || {}, list = WL.vsGear({ build: ctx.b, race: ctx.race, cfg: cfg, gb: g, w: ctx.w, share: ctx.share, o: WL.nextGearOpts('phase', rc.faction) });
    var shown = list.filter(function (R) { return R.rows.length; }), rest = list.filter(function (R) { return !R.rows.length; });
    h += shown.map(function (R) {
      var all = R.all && R.all.rows > 1 ? '<span class="vsall">all ' + R.all.rows + ' ≈ ' + (R.rows.some(function (r) { return r.unc.length; }) ? 'up to ' : '') + '+' + fmt(R.all.sp, Math.abs(R.all.sp) < 10 ? 1 : 0) + ' SP <button type="button" class="resetbtn" data-vswear="' + esc(vsWearAttr(R.all.picks)) + '">Put them all on</button></span>' : '';
      return '<div class="vsg"><h4>' + esc(R.sit.name) + (R.sit.is ? ' <span class="meta">(' + esc(WL.BOSS_TYPES.filter(function (b) { return b.key === R.sit.is; })[0].name) + ' items count too)</span>' : '') + all + '</h4>' +
        '<ul class="nglist">' + R.rows.map(vsRowHtml).join('') + '</ul>' +
        (R.worn.length ? '<p class="meta">You wear ' + esc(R.worn.join(', ')) + ' already.</p>' : '') +
        (R.other.length ? '<p class="meta">Also there, not counted by the stat weights (a damage effect; the BiS page\'s Trinkets tab measures the trinkets): ' + esc(R.other.map(function (o) { return o.it.name; }).join(', ')) + '.</p>' : '') + '</div>';
    }).join('');
    if (!shown.length) h += '<p class="meta">Nothing beats what you wear against any one kind of enemy.</p>';
    var none = rest.filter(function (R) { return R.worn.length || R.other.length; });
    if (none.length) h += '<p class="meta">No swap wins by the weights: ' + none.map(function (R) { return esc(R.sit.name) + (R.worn.length ? ' (you wear ' + esc(R.worn.join(', ')) + ')' : '') + (R.other.length ? ' (not counted: ' + esc(R.other.map(function (o) { return o.it.name; }).join(', ')) + ')' : ''); }).join('; ') + '.</p>';
    h += '<p class="meta">Gains are by the stat weights; "up to" = it replaces an item whose damage effect they do not count, or breaks a set bonus they cannot see. Swaps of different slots add up only roughly.</p>';
    box.innerHTML = h;
  }
  function vsWear(attr) {
    var g = gb(), names = [];
    attr.split(',').forEach(function (p) { var q = p.split(':'); g.slots[q[0]] = { id: +q[1] }; names.push(WL.ITEMS[q[1]].name); });
    gbChanged(names.join(', ') + (names.length > 1 ? ' are' : ' is') + ' on.' + (/mainHand:/.test(attr) ? gbWield(g) : ''));
  }
  // ----- what should I get next? (round 297, user) -----
  // The single items that raise the DPS of the "Value for" build the most over what the gear builder wears: the logic and the
  // runner are in app/next-gear.js (pool, stat weights, then paired fights on the worker pool). "Put it on" = the item list's.
  var ngRes = null, ngRunning = false, ngHandle = null, ngMsg = '';
  // round 371: the Items choice of "What should I get next?" (WL.nextGearChoices: 'prebis' / 'phase'), kept in this browser
  var ngPick = gbLoadJson('wfs.ngItems', 'phase') === 'prebis' ? 'prebis' : 'phase';
  function ngSig() {                                       // what a result belongs to: gear, build, race, phase, settings
    var g = gb(), ctx = gbValCtx();
    var c = snapNoCut(cfg); delete c.gb; delete c.gear; delete c.gm;
    return JSON.stringify([g.slots, g.enchants, g.manual, ctx && ctx.b.key, ctx && ctx.race, c]);
  }
  function nextRun() {
    if (ngRunning || running || batchRunning || chartRunning || quickRunning || gbCmpRunning || gbOptRunning || lenRunning) { ngMsg = 'Wait for the current run to finish.'; renderNext(); return; }
    var ctx = gbValCtx(), g = gb(); if (!ctx || !g.on || !Object.keys(g.slots).length) return renderNext();
    readSettings();
    var t0 = performance.now(), rc = WL.RACES[ctx.race] || {}, R = { sig: ngSig(), b: ctx.b, race: ctx.race, gb: JSON.parse(JSON.stringify(g)), S: null, secs: null, stopped: false };
    ngRes = R; ngMsg = ''; ngRunning = chartRunning = true;
    var end = function () { ngRunning = chartRunning = false; ngHandle = null; R.secs = ((performance.now() - t0) / 1000).toFixed(0); renderNext(); };
    R.end = function () { R.stopped = true; end(); };
    var h = WL.nextGearRun({ gb: R.gb, cfg: JSON.parse(JSON.stringify(cfg)), build: ctx.b, race: ctx.race, w: ctx.w, share: ctx.share, pool: WL.SimPool,
      o: WL.nextGearOpts(ngPick, rc.faction) },
      function (S) { R.S = S; if (S.done && S.done < S.total && ngProgress(S)) return; renderNext(); }, function (S) { R.S = S; end(); });
    R.S = h.state; ngHandle = h;
    renderNext();
  }
  function nextStop() { if (!ngRunning || !ngHandle) return; ngHandle.stop(); ngRes.end(); }
  function ngProgText(S) {
    return 'Step ' + S.step + ' of ' + S.steps + (S.rows.length ? (S.step === 1 ? ': a short look at ' + S.rows.length + ' items' : S.step === 2 ? ': more fights for what can win' : ': checking the best ones') : ': your gear now') + ', ' + fmt(S.done) + ' / ' + fmt(S.total) + ' runs…';
  }
  function ngProgress(S) {                                 // only the bar moves; false when it is not on the page
    var bar = $('ngBar'), t = $('ngTxt'); if (!bar || !t) return false;
    bar.style.width = (S.total ? 100 * S.done / S.total : 0).toFixed(1) + '%'; t.textContent = ngProgText(S);
    return true;
  }
  function ngRowHtml(r, R, slotName) {
    var it = r.it, st = gbStatText(it.stats), fxT = WL.TRINKET_FX[r.id] ? trkText(WL.TRINKET_FX[r.id]) : WL.ITEM_FX[r.id] ? WL.itemFxText(WL.ITEM_FX[r.id], cfg) : '';
    var src = WL.nextGearSource(it), en = r.slot === 'mainHand' ? WL.gearEnchant(r.gb.enchants.mainHand) : null, notes = [];
    if (r.slot === 'mainHand' && gbEntryKey(r.gb.enchants.mainHand || null) !== gbEntryKey((R.gb.enchants || {}).mainHand || null)) notes.push(en ? 'with ' + en.name : 'without the enchant on your weapon (two-handed only)');
    if (it.slot === 'twoHand' && WL.gearItem(R.gb.slots.offHand)) notes.push('your off-hand item comes off');
    var meta = [slotName ? WL.gearSlot(r.slot).name : '', r.was ? 'instead of ' + r.was : 'empty slot', src].concat(notes).filter(Boolean).join(' · ');
    var gx = [src, it.phase ? (WL.PHASE_NAMES || {})[it.phase] || '' : '', st, fxT ? 'In the sim: ' + fxT : '', fmt(r.n) + ' fights'].filter(Boolean).join('\n');
    var e = gb().slots[r.slot], worn = !!(e && !e.custom && +e.id === r.id), num = (r.d >= 0 ? '+' : '−') + fmt(Math.abs(r.d), 1), pm = '± ' + fmt(2 * r.se, 1);
    return '<li><div class="ngitem" tabindex="0" data-gitem="' + r.id + '" data-gx="' + esc(gx) + '">' + gbIconHtml(it, 28, it.name.charAt(0).toUpperCase()) +
      '<span class="gbhn" style="color:' + (GB_QUALITY[it.quality] || 'var(--ink)') + '">' + esc(it.name) + '</span><span class="gbhm">' + esc(meta) + '</span>' +
      '<span class="ngv ' + r.verdict + '">' + (r.verdict === 'up' ? num + ' DPS<small>' + pm + '</small>' : 'about the same<small>' + num + ' ' + pm + '</small>') + '</span></div>' +
      (worn ? '<span class="meta">on</span>' : '<button type="button" class="resetbtn" data-ngwear="' + r.slot + ':' + r.id + '" aria-label="Put on ' + esc(it.name) + '">Put it on</button>') + '</li>';
  }
  function renderNext() {
    var box = $('gbNextBody'); if (!box || !$('gbNext').open) return;
    var g = gb(), ctx = gbValCtx(), R = ngRes, S = R && R.S, any = Object.keys(g.slots).some(function (k) { return WL.gearItem(g.slots[k]); });
    var why = !g.on ? 'Switch on "Use this gear for my stats" first: the search starts from the gear you put in above.'
      : !any ? 'No gear is on. Put in what you wear (click the slots, or load a gear code), then look for upgrades.'
      : !ctx ? 'Press Sim! first: the search uses the build chosen under "Value for".' : '';
    var h = '<p class="meta">Finds the one item that would raise your DPS the most, over every slot. It looks at every item for your side that is in the chosen set (' +
      (ngPick === 'prebis' ? 'Pre-BiS: what is in the game now, without raid drops' : 'Phase ' + (WL.PHASE_NOW || 1) + ': everything up to this phase, raid drops included') + '), ranks them by your stat weights and then fights the best ones against what you wear, on the same fights' +
      (ctx ? ': for ' + esc(ctx.b.short) + ' (' + esc(WL.RACES[ctx.race].name) + ')' + (listMode(cfg) ? ', from its ' + esc(listName(cfg.gearMode)) + ' list' : '') : '') + '. Enchants stay on the slot.</p>';
    var phs = (WL.nextGearChoices ? WL.nextGearChoices() : []).map(function (p) { return '<option value="' + p.v + '"' + (ngPick === p.v ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
    h += '<div class="btnrow">' + (ngRunning ? '<button type="button" id="ngStop">Stop</button>' : '<button type="button" class="primary" id="ngGo"' + (why ? ' disabled' : '') + '>Find my upgrades</button>') +
      (phs ? '<label class="c" for="ngPhase">Items <select id="ngPhase"' + (ngRunning ? ' disabled' : '') + ' title="Pre-BiS: everything in the game now except raid drops. Phase ' + (WL.PHASE_NOW || 1) + ': everything up to this phase, raid drops included">' + phs + '</select></label>' : '') + '</div>';
    if (ngRunning && S) h += '<div class="ngprog"><i id="ngBar" style="width:' + (S.total ? 100 * S.done / S.total : 0).toFixed(1) + '%"></i></div><p class="meta" id="ngTxt" role="status">' + esc(ngProgText(S)) + '</p>';
    if (why) h += '<p class="meta">' + esc(why) + '</p>';
    if (ngMsg) h += '<p class="meta" role="status">' + esc(ngMsg) + '</p>';
    if (R && S && (ngRunning || (g.on && any))) {
      var rows = S.rows.filter(function (r) { return r.n > 0; }), best = WL.nextGearBest(rows);
      if (!ngRunning && R.sig !== ngSig()) h += '<p class="ngold">Your gear or settings changed since this list was made. Press Find my upgrades again for new numbers.</p>';
      if (R.stopped) h += '<p class="meta">Stopped. ' + (rows.length ? 'The list below is what was measured so far.' : 'Nothing was measured yet.') + '</p>';
      if (rows.length) {
        h += '<h4>Best upgrades' + (ngRunning ? ' so far' : '') + ' (the best of each slot)</h4>' + (best.length ? '<ul class="nglist">' + best.map(function (r) { return ngRowHtml(r, R, true); }).join('') + '</ul>'
          : '<p class="meta">' + (ngRunning ? 'None yet.' : 'Nothing listed beats what you wear.') + '</p>');
        h += '<h4>By slot</h4><div class="ngslots">' + WL.nextGearBySlot(rows, R.gb).map(function (x) {
          return '<div><h4>' + esc(WL.nextGearGroupName(x.group)) + '</h4>' + (x.rows.length ? '<ul class="nglist">' + x.rows.map(function (r) { return ngRowHtml(r, R, x.group.slots.length > 1); }).join('') + '</ul>'
            : '<p class="meta">Nothing better.</p>') + '</div>';
        }).join('') + '</div>';
        h += '<p class="meta">' + (S.base != null ? 'Your gear: ' + fmt(S.base, 1) + ' DPS. ' : '') + 'An upgrade wins by more than 0.5 DPS and by more than its ±. Gains do not simply add up: after you put one on, look again.' +
          (R.secs != null ? ' ' + fmt(S.fights) + ' fights in ' + R.secs + ' s.' : '') + '</p>';
      } else if (!ngRunning && S.finished) h += '<p class="meta">No item in this list fits better than what you wear.</p>';
    }
    box.innerHTML = h;
  }
  // Round 157 (idea 5): named gear sets — what you wear here (items and enchants), saved under a name in this browser.
  function renderGbSets() {
    var sel = $('gbSetSel'); if (!sel) return;
    var cur = sel.value;
    // Round 211 (user: the pre-raid BiS lists): the lists of data/pre-raid-bis.js come first, as fixed sets ("bis:<build key>").
    var B = WL.PRE_RAID_BIS || {}, bk = WL.BUILDS.filter(function (b) { return B[b.key]; });
    var M = WL.MAX_BIS_GEAR || {}, mk = WL.BUILDS.filter(function (b) { return M[b.key]; });   // round 248: the Max Pre-BiS lists (items and enchants)
    var P1 = WL.P1_BIS_GEAR || {}, pk = WL.BUILDS.filter(function (b) { return P1[b.key]; });   // round 334: the Phase 1 BiS lists (items and enchants), first
    var own = gbSets.length ? gbSets.map(function (s, i) { return '<option value="' + i + '">' + esc(s.name) + ' (' + Object.keys(s.slots || {}).length + (Object.keys(s.slots || {}).length === 1 ? ' item' : ' items') + ')</option>'; }).join('') : '<option value="">No saved sets yet</option>';
    sel.innerHTML = bk.length || pk.length ? (pk.length ? '<optgroup label="Phase 1 BiS (raid loot included)">' + pk.map(function (b) { return '<option value="p1:' + b.key + '">Phase 1 BiS · ' + esc(b.short) + '</option>'; }).join('') + '</optgroup>' : '') +
      '<optgroup label="Pre-raid BiS (Phase ' + (WL.PRE_RAID_BIS_PHASE || 1) + ')">' + bk.map(function (b) { return '<option value="bis:' + b.key + '">Pre-raid BiS · ' + esc(b.short) + '</option>'; }).join('') + '</optgroup>' +
      (mk.length ? '<optgroup label="Max Pre-BiS (Phase ' + (WL.PRE_RAID_BIS_PHASE || 1) + ')">' + mk.map(function (b) { return '<option value="max:' + b.key + '">Max Pre-BiS · ' + esc(b.short) + '</option>'; }).join('') + '</optgroup>' : '') +
      '<optgroup label="Your saved sets">' + own + '</optgroup>' : own;
    if (cur !== '' && (gbSets[+cur] || (/^bis:/.test(cur) && B[cur.slice(4)]) || (/^max:/.test(cur) && M[cur.slice(4)]) || (/^p1:/.test(cur) && P1[cur.slice(3)]))) sel.value = cur;
    else if (gbSets.length) sel.value = '0';
    var isBis = /^(bis|max|p1):/.test(sel.value);
    sel.disabled = !gbSets.length && !bk.length && !pk.length; $('gbSetLoad').disabled = !gbSets.length && !isBis; $('gbSetDel').disabled = isBis || !gbSets.length;
  }
  function gbSetSave() {
    var g = gb(), name = $('gbSetName').value.trim();
    if (!Object.keys(g.slots).length) { gbMsgText = 'Put some items on first: an empty set is not saved.'; renderGear(); return; }
    if (!name) name = 'Set ' + (gbSets.length + 1);
    var set = { name: name, slots: JSON.parse(JSON.stringify(g.slots)), enchants: JSON.parse(JSON.stringify(g.enchants || {})) };
    var at = gbSets.findIndex(function (s) { return s.name === name; });
    if (at >= 0) gbSets[at] = set; else gbSets.push(set);
    gbKeep('wfs.gbSets', gbSets); $('gbSetName').value = '';
    gbMsgText = (at >= 0 ? 'Gear set "' + name + '" replaced' : 'Saved as gear set "' + name + '"') + ' (' + Object.keys(set.slots).length + (Object.keys(set.slots).length === 1 ? ' item' : ' items') + ').';
    renderGear(); $('gbSetSel').value = String(at >= 0 ? at : gbSets.length - 1);
  }
  function gbSetLoad() {
    var v = $('gbSetSel').value, bis = /^bis:/.test(v) && (WL.PRE_RAID_BIS || {})[v.slice(4)], s;
    if (bis) {                                                // round 211: a pre-raid BiS list — its items; your enchants stay
      var bb = WL.BUILDS.filter(function (b) { return b.key === v.slice(4); })[0], sl = {};
      Object.keys(bis).forEach(function (k) { sl[k] = { id: bis[k] }; });
      // Round 252 (user: "make the gear builder load the +65 enchant with the staff"): except the weapons' — the list's own.
      // 2026-12-10 (user: "since 30sp can be enchanted on everyone it now becomes an option for pre raid bis as well as P1" →
      // "Best 1H setup"): the lists wield a one-hander + off hand, so the main hand's AND the off hand's enchant come from
      // WL.preRaidBisEnchants (Spell Power +30 or Revelation, +6 Intellect +5 Spirit); no off-hand enchant when a list has no off hand.
      var be = JSON.parse(JSON.stringify(gb().enchants || {})), le = WL.preRaidBisEnchants ? WL.preRaidBisEnchants(v.slice(4)) : {};
      ['mainHand', 'offHand'].forEach(function (k) {
        if (bis[k] && le[k] != null) be[k] = typeof le[k] === 'object' ? JSON.parse(JSON.stringify(le[k])) : { id: le[k] };
        else delete be[k];
      });
      s = { name: 'Pre-raid BiS · ' + (bb ? bb.short : v.slice(4)), slots: sl, enchants: be };
    } else if (/^max:/.test(v) && (WL.MAX_BIS_GEAR || {})[v.slice(4)]) {   // round 248: a Max Pre-BiS list — its items and its enchants
      var mb = WL.BUILDS.filter(function (b) { return b.key === v.slice(4); })[0], mg = WL.MAX_BIS_GEAR[v.slice(4)], ms = {};
      Object.keys(mg.slots).forEach(function (k) { ms[k] = { id: mg.slots[k] }; });
      s = { name: 'Max Pre-BiS · ' + (mb ? mb.short : v.slice(4)), slots: ms, enchants: JSON.parse(JSON.stringify(mg.enchants || {})) };
    } else if (/^p1:/.test(v) && (WL.P1_BIS_GEAR || {})[v.slice(3)]) {   // round 334: a Phase 1 BiS list — its items and its enchants
      var pb = WL.BUILDS.filter(function (b) { return b.key === v.slice(3); })[0], pg = WL.P1_BIS_GEAR[v.slice(3)], ps = {};
      Object.keys(pg.slots).forEach(function (k) { ps[k] = { id: pg.slots[k] }; });
      s = { name: 'Phase 1 BiS · ' + (pb ? pb.short : v.slice(3)), slots: ps, enchants: JSON.parse(JSON.stringify(pg.enchants || {})) };
    } else s = gbSets[+v];
    if (!s) return;
    readSettings();
    var g = gb(); g.slots = JSON.parse(JSON.stringify(s.slots || {})); g.enchants = JSON.parse(JSON.stringify(s.enchants || {})); g.manual = {}; g.on = true; gbSel = null; gbCmp = null;
    var wm = gbWield(g);                                     // round 252: a two-hander with +65 Spell Power (a saved set too)
    gbSave(); gbSync(); renderTotals(); markDirty(); renderGear(); renderGearEdit();
    gbMsgText = 'Gear set "' + s.name + '" is on, and the gear builder now gives your stats.' + wm + ' Press Sim! to simulate.'; renderGear();
  }
  function gbPutOn(slot, id) {                            // a listed item into a slot
    var g = gb(); g.slots[slot] = { id: +id };
    gbChanged(WL.ITEMS[id].name + ' is in the ' + WL.gearSlot(slot).name + ' slot.' + (slot === 'mainHand' ? gbWield(g) : ''));   // round 252: a weapon's enchant
  }
  function gbEquip() {
    var s = WL.gearSlot(gbSel), item = gbFormItem(); if (!s || !item) return;
    gb().slots[s.key] = { custom: item };
    gbChanged(item.name + ' is in the ' + s.name + ' slot.' + (s.key === 'mainHand' ? gbWield(gb()) : ''));   // round 252: a weapon's enchant
  }
  function gbEnchant() {
    var s = WL.gearSlot(gbSel), en = gbFormEnchant(); if (!s || !en) return;
    gb().enchants[s.key] = { custom: en };
    gbChanged(en.name + ' is on the ' + s.name + ' slot.');
  }

  // ----- compare with what I wear (round 148, idea 2): real fights, the best builds on the sheet -----
  // Two runs per build on the same fights: the settings as they are now, and with the Sheet (gear) values changed by
  // what swapping the typed item into the slot changes (WL.gearSwapDelta: the slot's enchant stays, a two-hander empties
  // the off hand; round 252: a weapon gets its enchant as the gear builder puts it on, a two-hander +65 Spell Power). Works with the builder off too: the change is added to the Stats panel's numbers.
  function gbCompare(listId) {                            // round 157: listId = an item of the list (⇄), else the typed item
    if (gbCmpRunning || running || batchRunning || chartRunning || quickRunning) { gbMsgText = 'Wait for the current run to finish.'; renderGear(); return; }
    var s = WL.gearSlot(gbSel), item = listId != null ? WL.ITEMS[listId] : gbFormItem(); if (!s || !item) return;
    readSettings();
    var g = gb(), entry = listId != null ? { id: +listId } : { custom: item }, after = WL.gearSwapAfter(g, s.key, entry), sw = WL.gearSwapDiff(g, after, cfg), d = sw.delta, pp = sw.prepull;   // pp: round 300
    // Round 349: an item that changes no stat can still change an effect (another trinket with the same stats): compared too
    var fxSame = !g.on || WL.gearFxKey(g) === WL.gearFxKey(after);
    if (fxSame && !WL.GEAR_STAT_KEYS.some(function (k) { return d[k] || pp[k]; })) { gbCmp = { slot: s.key, same: true, item: item.name }; renderGbCmp(); return; }
    var by = runByRace(), order = WL.BUILDS.slice().sort(function (a, z) { return (listedDps(by[z.key] || {}) || 0) - (listedDps(by[a.key] || {}) || 0); }).slice(0, CH_MAX);
    var n = cfg.fight.weightIterations;
    // round 211: with Pre-BiS each build starts from its own list (the swap's change added to it). Round 349: the "with" side
    // wears the item for its effects too (WL.gearSwapCfg: cfg.gearBuilder = the gear after the swap — in a list mode the swap is
    // made in that build's own list, and its sheet change is that list's); rounds 148–348 only added the stat change, so the new
    // item's effects never counted (Jewel of the Guard Captain's +16 spell power in Forest areas) and the worn one's still did.
    var cfgs = function (b) { var c0 = JSON.parse(JSON.stringify(WL.cfgFor(b, cfg))); var g0 = c0.gearBuilder || g, x = WL.gearSwapCfg(c0, g0, s.key, entry);
      // round 389: this build's own change for "Weights say" (in a list mode its own list wears something else in the slot than the one shown)
      return [c0, x.cfg, { delta: x.delta, prepull: x.prepull, place: x.place, fxSp: g0.on ? WL.gearFxWorth(x.after, c0, b) - WL.gearFxWorth(g0, c0, b) : 0 }]; };
    var rows = order.map(function (b) { var mr = mainRow(b.key); return { b: b, race: mr ? mr.race : (myRace || 'undead'), now: null, with: null, c: cfgs(b) }; });
    var jobs = [], done = 0, t0 = performance.now();
    rows.forEach(function (r, i) { jobs.push({ kind: 'weight', build: r.b, race: r.race, cfg: r.c[0], n: n, stat: null, i: i, side: 'now' }); jobs.push({ kind: 'weight', build: r.b, race: r.race, cfg: r.c[1], n: n, stat: null, i: i, side: 'with' }); });
    var cur = WL.gearItem(g.slots[s.key]);
    gbCmp = { slot: s.key, item: item.name, cur: cur ? cur.name : null, unc: g.on ? gbCmpUnc(listId, g.slots[s.key]) : '', delta: d, prepull: pp, fxOn: !!g.on, rows: rows, n: n, busy: 'Simulating 0 / ' + jobs.length + '…' };
    gbCmpRunning = chartRunning = true; renderGbCmp();
    WL.SimPool.run(jobs, function (j, res) { rows[j.i][j.side] = res.dps; gbCmp.busy = 'Simulating ' + (++done) + ' / ' + jobs.length + '…'; renderGbCmp(); },
      function () { gbCmpRunning = chartRunning = false; gbCmp.busy = null; gbCmp.secs = ((performance.now() - t0) / 1000).toFixed(1); renderGbCmp(); });
  }
  function renderGbCmp() {
    var box = $('gbCmp'); if (!box) return;
    var C = gbCmp; if (!C || C.slot !== gbSel) { box.innerHTML = ''; return; }
    if (C.same) { box.innerHTML = '<p class="meta">' + esc(C.item) + ' changes none of your stats here: nothing to compare.</p>'; return; }
    var dtext = WL.GEAR_STAT_KEYS.filter(function (k) { return C.delta[k]; }).map(function (k) { return (C.delta[k] > 0 ? '+' : '') + gbNum(C.delta[k], k) + (isPctStat(k) ? '% ' : ' ') + statLabel(k).replace(/ %$/, ''); }).join(', ');
    var pp = C.prepull || {}, ppText = Object.keys(pp).filter(function (k) { return pp[k]; }).map(function (k) { return (pp[k] > 0 ? '+' : '') + pp[k] + ' ' + statLabel(k); }).join(', ');   // round 300
    var h = '<h4>' + esc(C.item) + ' instead of ' + (C.cur ? esc(C.cur) : 'nothing') + '</h4><p class="meta">' + (listMode(cfg) ? 'The sheet of the list shown changes by: ' : 'Your sheet changes by: ') + esc(dtext || 'nothing') + '.' + (listMode(cfg) ? ' Each build below swaps it into its own list.' : '') + (ppText ? ' Use before the pull: ' + esc(ppText) + '.' : '') + '</p>';
    if (C.busy) { box.innerHTML = h + '<p class="meta">' + esc(C.busy) + '</p>'; return; }
    var rows = C.rows.slice().sort(function (a, z) { return (z.with - z.now) - (a.with - a.now); });
    h += '<div class="scroll"><table class="gbcmpt"><thead><tr><th>Build</th><th>Race</th><th class="n">Now</th><th class="n">With it</th><th class="n">Change</th>' +
      '<th class="n" title="What the stat weights of the last run predict for this change (no new fights)">Weights say</th></tr></thead><tbody>' + rows.map(function (r) {
        var ch = r.with - r.now, pct = r.now ? 100 * ch / r.now : 0, w = weights[r.b.key];
        var vs = w ? WL.gearSwapValueStats(r.c[2], w.w, r.c[0], { build: r.b, race: r.race }) : null;   // round 390: + the hit cap, Spell Pierce's curve
        var est = w && !vs.hitUnknown ? WL.gearValue(vs, w.w, gbShareOf(r.b.key)).dps + (r.c[2].fxSp && w.w.sp > 0 ? r.c[2].fxSp * w.w.sp : 0) : null;   // round 349: + the effects' rough worth
        return '<tr><td>' + esc(r.b.short) + '</td><td>' + esc(WL.RACES[r.race].name) + '</td><td class="n">' + fmt(r.now, 1) + '</td><td class="n">' + fmt(r.with, 1) + '</td>' +
          '<td class="n" style="color:var(' + (ch >= 0 ? '--good' : '--bad') + ')">' + (ch >= 0 ? '+' : '') + fmt(ch, 1) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)</td>' +
          '<td class="n meta">' + (est == null ? '–' : (est >= 0 ? '+' : '') + fmt(est, 1) + (C.unc || '')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="meta">' + fmt(C.n) + ' fights per build and side, the same fights on both sides, with your current settings (' + C.secs + ' s). Each build with the race it is listed with. ' +
      (C.fxOn ? 'Both sides wear their items, so trinket, weapon and set effects count in the fights. ' : 'The gear builder is off: neither side has item effects, only the stat change. ') +   // round 349
      'The weights column is a quick estimate from the last run\'s stat weights (item effects at a rough spell-power worth): stats without a weight are not in it, and a – means it cannot tell (hit lost from over the cap). Close to the hit cap, losing hit costs more than the weight says.' + (C.unc ? ' + / − proc or use: an effect of the new / the worn item that it leaves out; the fights count it.' : '') + '</p>';
    box.innerHTML = h;
  }

  // ----- gear code (round 148, idea 4): WFG1:… from the in-game addon, or made here -----
  function gbLoadCode(v) {                                 // returns the message
    var o = WL.decodeGear(v), g = gb();
    readSettings();
    g.slots = o.slots; g.enchants = o.enchants; g.manual = {}; g.on = true; gbSel = null; gbCmp = null;
    if (o.bag && o.bag.length) { gbBag = o.bag; gbKeep('wfs.gbBag', gbBag); }   // round 157: for the optimizer
    gbSave(); gbSync(); renderTotals(); markDirty(); renderGear(); renderGearEdit();
    var ni = Object.keys(o.slots).length, ne = Object.keys(o.enchants).length;
    return 'Gear code loaded: ' + ni + ' item' + (ni === 1 ? '' : 's') + ' and ' + ne + ' enchant' + (ne === 1 ? '' : 's') + '. The gear builder is on: your stats now come from this gear. Press Sim! to simulate.' +
      (o.ignored.length ? ' Not used: ' + o.ignored.join(', ') + '.' : '') + (o.bag && o.bag.length ? ' It also brought ' + o.bag.length + ' bag item' + (o.bag.length === 1 ? '' : 's') + ' for "Best combination".' : '');
  }

  $('gear').addEventListener('click', function (e) {
    var t = e.target, g = gb();
    var sb = t.closest('[data-gslot]');
    if (sb) {
      var k = sb.getAttribute('data-gslot'); gbSel = gbSel === k ? null : k; gbFind = ''; gbEnFind = ''; gbMsgText = '';
      renderGear(); renderGearEdit();
      if (gbSel) { var f = $('gbFind'); if (!f || f.disabled) f = $('gbName'); if (f) f.focus({ preventScroll: true }); $('gbEdit').scrollIntoView({ block: 'nearest' }); }
      return;
    }
    var fv = t.closest('[data-gfav]');                     // round 157: favourite, compare from the list
    if (fv) { var fid = fv.getAttribute('data-gfav'); if (gbFav[fid]) delete gbFav[fid]; else gbFav[fid] = 1; gbKeep('wfs.gbFav', gbFav); gbHitsDraw(); return; }
    var cp = t.closest('[data-gcmp]');
    if (cp && gbSel) { gbCompare(cp.getAttribute('data-gcmp')); var cb = $('gbCmp'); if (cb) cb.scrollIntoView({ block: 'nearest' }); return; }
    var pk = t.closest('[data-gpick]');
    if (pk && gbSel) { gbPutOn(gbSel, pk.getAttribute('data-gpick')); return; }
    var ep = t.closest('[data-gepick]');
    if (ep && gbSel) { var eid = ep.getAttribute('data-gepick'); g.enchants[gbSel] = { id: +eid }; gbChanged(WL.ENCHANTS[eid].name + ' is on the ' + WL.gearSlot(gbSel).name + ' slot.'); return; }
    if (t.closest('#gbCodeLoad')) {
      if (armTakes($('gbCode').value)) { $('gbCode').value = ''; return; }   // round 299: an armory link
      try { gbMsgText = gbLoadCode($('gbCode').value); } catch (x) { gbMsgText = $('gbCode').value.trim() ? x.message : 'Paste a gear code first.'; }
      renderGear(); return;
    }
    if (t.closest('#gbCodeMake')) {
      $('gbCode').value = WL.encodeGear(g);
      gbMsgText = 'Gear code of what you wear here (' + $('gbCode').value.length + ' characters).';
      try { navigator.clipboard.writeText($('gbCode').value).then(function () { gbMsgText += ' Copied.'; renderGear(); }, function () { $('gbCode').select(); }); } catch (x2) { $('gbCode').select(); }
      renderGear(); return;
    }
    var act = t.closest('[data-gact]');
    if (!act) return;
    var a = act.getAttribute('data-gact');
    if (a === 'close') { var was = gbSel; gbSel = null; renderGear(); renderGearEdit(); var sl = document.querySelector('[data-gslot="' + was + '"]'); if (sl) sl.focus(); }
    else if (a === 'equip') gbEquip();
    else if (a === 'enchant') gbEnchant();
    else if (a === 'compare') gbCompare();
    else if (a === 'off') { var nm = WL.gearSlot(gbSel).name; delete g.slots[gbSel]; gbChanged('The ' + nm + ' slot is empty.'); }
    else if (a === 'unenchant') { var nm2 = WL.gearSlot(gbSel).name; delete g.enchants[gbSel]; gbChanged('The ' + nm2 + ' slot has no enchant.'); }
  });
  $('gear').addEventListener('input', function (e) {
    var id = e.target.id;
    if (id === 'gbFind') { gbFind = e.target.value; $('gbHits').innerHTML = gbHitsHtml(gbItemList(), gbFind, 'item', 'data-gpick'); }
    else if (id === 'gbEnFind') { gbEnFind = e.target.value; $('gbEnHits').innerHTML = gbHitsHtml(gbEnchList(), gbEnFind, 'enchant', 'data-gepick'); }
    else if (e.target.closest('.gbown')) gbFormValues();
  });
  $('gear').addEventListener('mouseover', function (e) {     // round 210: the item tooltip
    var el = e.target.closest && e.target.closest('[data-gpick],[data-gslot],[data-gitem]');   // gitem: round 297
    if (!el) return gbTipHide();
    if (!gbTipFor || gbTipFor.el !== el) gbTipShow(el, e.clientX, e.clientY);
  });
  $('gear').addEventListener('mousemove', function (e) { if (gbTipFor) { gbTipFor.x = e.clientX; gbTipFor.y = e.clientY; gbTipPlace(e.clientX, e.clientY, gbTipFor.el); } });
  $('gear').addEventListener('mouseleave', gbTipHide);
  $('gear').addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-gpick],[data-gslot],[data-gitem]'); if (el && el.matches(':focus-visible')) gbTipShow(el, null, null); else gbTipHide(); });
  $('gear').addEventListener('focusout', gbTipHide);
  $('gear').addEventListener('click', gbTipHide);
  window.addEventListener('scroll', gbTipHide, { passive: true });
  $('gear').addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'gbValFor') { gbValKey = e.target.value; if (listMode(cfg)) preBisShow(); renderTotals(); renderGear(); return; }   // round 327: the Stats note names that build's talents   // round 211: and the Pre-BiS list shown
    if (/^gbf/.test(id)) {                                  // round 157: the item list's filters
      gbFilt = { min: $('gbfMin').value, max: $('gbfMax').value, side: $('gbfSide').value, src: $('gbfSrc').value, fav: $('gbfFav').checked, phase: $('gbfPhase') ? +$('gbfPhase').value : 0 };
      gbKeep('wfs.gbFilter', gbFilt); $('gbHits').innerHTML = gbHitsHtml(gbItemList(), gbFind, 'item', 'data-gpick');
    }
    if (id === 'gbSetSel') renderGbSets();
    if (id === 'gbRoll' || id === 'gbRollOf') gbRollPick(e.target);   // round 393
  });
  $('gear').addEventListener('keydown', function (e) {    // Enter in a form puts the item / the enchant on
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || !e.target.closest('.gbown')) return;
    e.preventDefault();
    if (e.target.closest('.gbench')) gbEnchant(); else gbEquip();
  });
  $('gbOn').addEventListener('change', function () { gbSwitch(this.checked); if (this.checked) gbFoldSet(false); });
  // Round 169 (user: less clutter): the gear builder folds to its head. Folded at first while it is off; your choice is kept in
  // this browser (a convenience only: without storage it simply starts folded while off).
  function gbFoldSet(f, keep) {
    $('gear').classList.toggle('folded', f); $('gbFold').textContent = f ? 'Show' : 'Hide'; $('gbFold').setAttribute('aria-expanded', String(!f));
    if (keep) try { localStorage.setItem('wfs.gbFold', f ? '1' : '0'); } catch (e) { /* page only */ }
  }
  $('gbFold').addEventListener('click', function () { gbFoldSet(!$('gear').classList.contains('folded'), true); });
  (function () { var v = null; try { v = localStorage.getItem('wfs.gbFold'); } catch (e) { /* page only */ } gbFoldSet(v != null ? v === '1' : !gb().on); })();
  $('gbNext').addEventListener('toggle', renderNext);      // round 297: what should I get next?
  $('gbNext').addEventListener('click', function (e) {
    if (e.target.closest('#ngGo')) return nextRun();
    if (e.target.closest('#ngStop')) return nextStop();
    var w = e.target.closest('[data-ngwear]'); if (!w) return;
    var p = w.getAttribute('data-ngwear').split(':'); gbPutOn(p[0], p[1]);
  });
  $('gbNext').addEventListener('change', function (e) {
    if (e.target.id === 'ngPhase') { ngPick = e.target.value === 'prebis' ? 'prebis' : 'phase'; gbKeep('wfs.ngItems', ngPick); renderNext(); }   // round 371: its own choice
  });
  if ($('gbVs')) {                                          // round 374: against one kind of enemy (not on classic.html)
    $('gbVs').addEventListener('toggle', renderVsGear);
    $('gbVs').addEventListener('click', function (e) { var w = e.target.closest('[data-vswear]'); if (w) vsWear(w.getAttribute('data-vswear')); });
  }
  $('gbOpt').addEventListener('toggle', renderGbOpt);      // round 157: best combination
  $('gbOpt').addEventListener('click', function (e) {
    if (e.target.closest('#gbOptGo')) return gbOptRun();
    var w = e.target.closest('[data-gowear]'); if (w) return gbOptWear(+w.getAttribute('data-gowear'));
  });
  $('gbOpt').addEventListener('change', function (e) {
    var l = e.target.getAttribute('data-golock'), o = e.target.getAttribute('data-gooff');
    if (l) { if (e.target.checked) gbOpt.lock[l] = 1; else delete gbOpt.lock[l]; }
    if (o) { if (e.target.checked) delete gbOpt.off[o]; else gbOpt.off[o] = 1; }
    if (l || o) { gbOptRes = null; renderGbOpt(); }
  });
  $('gbSetSave').addEventListener('click', gbSetSave);
  $('gbSetLoad').addEventListener('click', gbSetLoad);
  $('gbSetDel').addEventListener('click', function () {
    var v = $('gbSetSel').value, i = +v, s = /^bis:/.test(v) ? null : gbSets[i]; if (!s || !armed('gbSetDel')) return;   // round 211: the BiS lists are not deleted
    gbSets.splice(i, 1); gbKeep('wfs.gbSets', gbSets); gbMsgText = 'Gear set "' + s.name + '" deleted.'; renderGear();
  });
  $('gbSetName').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); gbSetSave(); } });
  $('gbClear').addEventListener('click', function () {
    if (!armed('gbClear')) return;
    var g = gb(); g.slots = {}; g.enchants = {}; gbSel = null; gbChanged('Every slot is empty.');
  });
  if (GEAR_PLACE === 'top') $('gearTop').appendChild($('gear'));

  // ---------- your own page layout (round 176, user: "a layout editor so people can drag the different windows how they want them") ----------
  // Two arrangements: wide screens (two columns, 2350 px and more) and narrower windows (one list, top to bottom). The editor's
  // tiles stand in for the boxes; every change is put on the page at once and kept in this browser ('wfs.layout').
  var LY_BLOCKS = { builds: ['Builds', 'buildPanel'], compare: ['Compare two builds', 'compare'], charts: ['Charts', 'charts'], len: ['Racials by fight length', 'lenSheet'],
    char: ['Your character and the fight', null], gear: ['Gear builder', 'gearTop'], editor: ['Build editor', 'editor'], tools: ['Import / output', 'tools'] };
  var LY_DEFAULT = { left: ['builds', 'compare', 'charts', 'len'], right: ['char', 'gear', 'editor', 'tools'], stack: ['builds', 'compare', 'charts', 'char', 'gear', 'editor', 'tools', 'len'] };
  var layout = null, lyDrag = null;
  function lyEl(id) { return id === 'char' ? document.querySelector('.charpanel') : $(LY_BLOCKS[id][1]); }
  function lyClean(o) {                                   // every box once; unknown names dropped; a missing one where the default has it
    var ok = function (x) { return typeof x === 'string' && LY_BLOCKS.hasOwnProperty(x); }, seen = {}, seen2 = {}, out = { left: [], right: [], stack: [] };
    ['left', 'right'].forEach(function (c) { ((o && o[c]) || []).forEach(function (x) { if (ok(x) && !seen[x]) { seen[x] = 1; out[c].push(x); } }); });
    Object.keys(LY_BLOCKS).forEach(function (x) { if (!seen[x]) out[LY_DEFAULT.left.indexOf(x) >= 0 ? 'left' : 'right'].push(x); });
    ((o && o.stack) || []).forEach(function (x) { if (ok(x) && !seen2[x]) { seen2[x] = 1; out.stack.push(x); } });
    LY_DEFAULT.stack.forEach(function (x) { if (!seen2[x]) out.stack.push(x); });
    return out;
  }
  function lyApply() {
    var m = document.querySelector('.colmain'), s = document.querySelector('.colside');
    layout.left.forEach(function (id) { m.appendChild(lyEl(id)); });
    layout.right.forEach(function (id) { s.appendChild(lyEl(id)); });
    layout.stack.forEach(function (id, i) { lyEl(id).style.setProperty('--stack', i); });
  }
  function lyIsDefault() { return JSON.stringify(layout) === JSON.stringify(LY_DEFAULT); }
  function lySave() { try { if (lyIsDefault()) localStorage.removeItem('wfs.layout'); else localStorage.setItem('wfs.layout', JSON.stringify(layout)); } catch (e) { /* page only */ } }
  (function () { var v = null; try { v = JSON.parse(localStorage.getItem('wfs.layout') || 'null'); } catch (e) { v = null; } layout = lyClean(v); lyApply(); })();
  function lyRender() {
    ['left', 'right', 'stack'].forEach(function (c) {
      var n = layout[c].length;
      $('ly_' + c).innerHTML = layout[c].map(function (id, i) {
        return '<li data-lyid="' + id + '" data-lyc="' + c + '"><span class="grip" aria-hidden="true">⠿</span><span class="lyn">' + esc(LY_BLOCKS[id][0]) + '</span>' +
          '<button type="button" data-lymove="' + c + ':' + i + ':-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
          '<button type="button" data-lymove="' + c + ':' + i + ':1" aria-label="Move down"' + (i < n - 1 ? '' : ' disabled') + '>↓</button>' +
          (c === 'stack' ? '' : '<button type="button" data-lyswap="' + c + ':' + i + '" aria-label="To the ' + (c === 'left' ? 'right' : 'left') + ' column" title="To the ' + (c === 'left' ? 'right' : 'left') + ' column">' + (c === 'left' ? '→' : '←') + '</button>') + '</li>';
      }).join('');
    });
    $('layoutNow').textContent = window.matchMedia && window.matchMedia('(min-width: 2350px)').matches ? 'This window is wide: it shows the two columns.' : 'This window is narrower: it shows the list (the two columns need 2350 px).';
    $('layoutReset').disabled = lyIsDefault();
  }
  function lyMove(c, from, toC, to) {                    // to = the place in toC before which it goes (counted before it is taken out)
    var id = layout[c].splice(from, 1)[0]; if (id == null) return;
    if (toC === c && to > from) to--;
    layout[toC].splice(Math.max(0, Math.min(to, layout[toC].length)), 0, id);
    lyApply(); lySave(); lyRender();
  }
  function lyTarget(ol, y) { var lis = ol.querySelectorAll('li[data-lyid]'); for (var i = 0; i < lis.length; i++) { var r = lis[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return i; } return lis.length; }
  function lyUnmark() { Array.prototype.forEach.call(document.querySelectorAll('.lylist .dropabove, .lylist .dropbelow, .lylist.dropin'), function (x) { x.classList.remove('dropabove', 'dropbelow', 'dropin'); }); }
  // Dragging a tile (pointer events: mouse, touch and pen alike). The columns swap among themselves; the list stays the list.
  function lyListAt(x, y) {
    var el = document.elementFromPoint(x, y), ol = el && el.closest && el.closest('#layoutDlg .lylist'), c = ol && ol.getAttribute('data-ly');
    return ol && lyDrag && (c === 'stack') === (lyDrag.c === 'stack') ? ol : null;
  }
  $('layoutDlg').addEventListener('pointerdown', function (e) {
    var li = e.target.closest && e.target.closest('li[data-lyid]'); if (!li || e.target.closest('button') || e.button > 0) return;
    var c = li.getAttribute('data-lyc');
    lyDrag = { c: c, i: layout[c].indexOf(li.getAttribute('data-lyid')), li: li, x: e.clientX, y: e.clientY, moved: false };
    try { li.setPointerCapture(e.pointerId); } catch (x) { /* old browsers */ }
    e.preventDefault();
  });
  $('layoutDlg').addEventListener('pointermove', function (e) {
    if (!lyDrag) return;
    if (!lyDrag.moved && Math.abs(e.clientX - lyDrag.x) + Math.abs(e.clientY - lyDrag.y) < 5) return;   // a click, not a drag yet
    lyDrag.moved = true; lyDrag.li.classList.add('dragging'); lyUnmark();
    var ol = lyListAt(e.clientX, e.clientY); if (!ol) return;
    var t = lyTarget(ol, e.clientY), lis = ol.querySelectorAll('li[data-lyid]');
    if (t < lis.length) lis[t].classList.add('dropabove'); else if (lis.length) lis[lis.length - 1].classList.add('dropbelow'); else ol.classList.add('dropin');
  });
  $('layoutDlg').addEventListener('pointerup', function (e) {
    if (!lyDrag) return;
    var d = lyDrag, ol = d.moved ? lyListAt(e.clientX, e.clientY) : null; lyDrag = null; lyUnmark(); d.li.classList.remove('dragging');
    if (ol) lyMove(d.c, d.i, ol.getAttribute('data-ly'), lyTarget(ol, e.clientY));
  });
  $('layoutDlg').addEventListener('pointercancel', function () { if (lyDrag) lyDrag.li.classList.remove('dragging'); lyDrag = null; lyUnmark(); });
  $('layoutDlg').addEventListener('click', function (e) {
    var t = e.target, x;
    if (t === $('layoutDlg') || t.closest('#layoutClose')) { $('layoutDlg').close(); return; }   // the dark area around it closes it too
    if ((x = t.closest('[data-lymove]'))) { var p = x.getAttribute('data-lymove').split(':'), d = +p[2]; lyMove(p[0], +p[1], p[0], +p[1] + (d > 0 ? 2 : -1)); return; }
    if ((x = t.closest('[data-lyswap]'))) { var q = x.getAttribute('data-lyswap').split(':'), o = q[0] === 'left' ? 'right' : 'left'; lyMove(q[0], +q[1], o, layout[o].length); return; }
    if (t.closest('#layoutReset')) { layout = lyClean(LY_DEFAULT); lyApply(); lySave(); lyRender(); }
  });
  $('layoutBtn').addEventListener('click', function () { lyRender(); if ($('layoutDlg').showModal) $('layoutDlg').showModal(); else $('layoutDlg').setAttribute('open', ''); });

  // ---------- round 278 (user): APL export / import — a build's rotation as another Forever sim's APL text (engine/apl-io.js) ----------
  // One dialog for both. Export: the APL text (rows of raw JSON, for that sim's rotation import) or the JSON form (its JSON
  // import; only the rotation is replaced there), what is not exact listed under it. Import: paste their APL text or JSON →
  // the rotation of the build in the editor (from a build's details: a copy of that build) is replaced; nothing is saved
  // until you save the build. Copy / paste only (no files), with the select + Ctrl+C fallback.
  var aplDlg = { mode: null, fmt: 'text', exp: null, key: null };
  function aplShow() { var d = $('aplDlg'); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function aplHide() { var d = $('aplDlg'); if (d.close && d.open) d.close(); else d.removeAttribute('open'); }
  function aplMsg(s, bad) { $('aplMsg').textContent = s || ''; $('aplMsg').style.color = bad ? 'var(--bad)' : ''; }
  function aplWarnHtml(warn, notes, errs) {
    var li = function (cls) { return function (x) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(x) + '</li>'; }; }, h = '';
    if (errs && errs.length) h += '<p class="meta"><b>Checks of the build (' + errs.length + ')</b></p><ul>' + errs.map(li('bad')).join('') + '</ul>';
    if (warn && warn.length) h += '<p class="meta"><b>Not exact (' + warn.length + ')</b></p><ul>' + warn.map(li('')).join('') + '</ul>';
    if (notes && notes.length) h += '<p class="meta"><b>Notes</b></p><ul>' + notes.map(li('')).join('') + '</ul>';
    return h || '<p class="meta">Everything has an exact equivalent.</p>';
  }
  function aplFill() {
    var e = aplDlg.exp; if (!e) return;
    $('aplText').value = aplDlg.fmt === 'json' ? e.json : e.text;
    $('aplText').rows = 12;
    Array.prototype.forEach.call(document.querySelectorAll('[data-aplfmt]'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-aplfmt') === aplDlg.fmt)); });
    $('aplHelp').textContent = aplDlg.fmt === 'json' ? 'The same rotation as JSON: paste it into the other sim\'s Import → JSON (only its rotation is replaced). Rows made from this sim\'s actions keep a marker in their notes, so an unchanged export comes back here exactly.'
      : 'Paste this into the other Forever sim\'s rotation tab → Import (its APL text: "siml 1", one row per line). Only the rotation is replaced there: give it the same talents, or rows of spells it does not know are skipped. Cooldowns, racials, potions and on-use trinkets are settings here: the export adds its "autocast other cooldowns" row for them, and a Life Tap under the filler (this sim taps by itself).';
  }
  function aplExportOpen(b, c, name) {
    var e;
    try { e = WL.aplExport(b, c); } catch (x) { edMsg('Could not make the APL text: ' + x.message, true); return; }
    aplDlg = { mode: 'out', fmt: aplDlg.fmt === 'json' ? 'json' : 'text', exp: e, key: null };
    $('aplTitle').textContent = 'Export APL: ' + name;
    $('aplFmtRow').hidden = false; $('aplCopy').hidden = false; $('aplDo').hidden = true;
    $('aplText').readOnly = true; $('aplText').placeholder = '';
    aplFill(); aplMsg('');
    $('aplWarn').innerHTML = aplWarnHtml(e.warnings, e.notes);
    aplShow(); $('aplCopy').focus();
  }
  function aplImportOpen(key) {
    var src = key && WL.BUILDS.filter(function (y) { return y.key === key; })[0];
    aplDlg = { mode: 'in', fmt: aplDlg.fmt, exp: null, key: src ? src.key : null };
    $('aplTitle').textContent = 'Import APL' + (src ? ' into ' + (src.custom ? '"' + src.short + '"' : 'a copy of "' + src.short + '"') : ' into the build in the editor');
    $('aplFmtRow').hidden = true; $('aplCopy').hidden = true; $('aplDo').hidden = false;
    $('aplText').readOnly = false; $('aplText').value = ''; $('aplText').rows = 12;
    $('aplText').placeholder = 'siml 1\nspec warlock\n\npriority:\n  cast corruption if not dot(corruption).is_active\n  …\n\n(or the JSON of the other sim\'s Export → JSON)';
    $('aplHelp').textContent = 'Paste the other Forever sim\'s rotation export (Export of its APL text, or its JSON). Its rows become this build\'s priority: rows that match an action here become that action, the others APL lines of your own. ' +
      'Cooldowns, racials, potions and items are settings here and are left out. The rest of the build (talents, pet) stays; nothing is saved until you save the build.';
    aplMsg(''); $('aplWarn').innerHTML = '';
    aplShow(); $('aplText').focus();
  }
  function aplImportDo() {
    var r = WL.aplImport($('aplText').value, runCfg);
    if (r.error) { aplMsg(r.error, true); $('aplWarn').innerHTML = r.warnings.length || r.notes.length ? aplWarnHtml(r.warnings, r.notes) : ''; return; }
    var src = aplDlg.key && WL.BUILDS.filter(function (y) { return y.key === aplDlg.key; })[0];
    if (src) { edStart(src); $('editor').open = true; aplDlg.key = null; }
    else if (!ed.b) edStart(null);
    var tb = WL.aplToBuild(r.lines, ed.b), nb = tb.build;
    ['rotation', 'params', 'actWhen', 'rules', 'groups', 'vars', 'ranks'].forEach(function (k) { if (nb[k] !== undefined) ed.b[k] = nb[k]; else delete ed.b[k]; });   // round 317: + ranks (the ranks its rows cast)
    ruleEd = null; renderEditor();
    var w = r.warnings.concat(tb.warnings), save = addTxt(ed.editing ? 1 : 0);
    aplMsg('Imported: ' + nb.rotation.length + ' priority entries' + (tb.errors.length ? ' — see the checks' : '') + '. Press "' + save + '" in the build editor to keep it.', !!tb.errors.length);
    $('aplWarn').innerHTML = aplWarnHtml(w, r.notes, tb.errors);
    edMsg('Rotation imported from APL text (' + nb.rotation.length + ' entries' + (w.length ? ', ' + w.length + ' not exact: listed in the import box' : '') + ') — nothing is saved until you press "' + save + '".', !!tb.errors.length);
    if ($('editor').scrollIntoView) $('editor').scrollIntoView({ block: 'start' });
  }
  function aplCopy() {
    var box = $('aplText'), fb = function () { box.focus(); box.select(); aplMsg('This page may not copy by itself here — the text is selected: press Ctrl+C.'); };
    try { navigator.clipboard.writeText(box.value).then(function () { aplMsg(aplDlg.fmt === 'json' ? 'JSON copied.' : 'APL text copied.'); }, fb); } catch (e) { fb(); }
  }
  $('aplDlg').addEventListener('click', function (e) {
    var t = e.target;
    if (t === $('aplDlg') || t.closest('#aplClose')) { aplHide(); return; }   // the dark area around it closes it too
    var f = t.closest('[data-aplfmt]'); if (f) { aplDlg.fmt = f.getAttribute('data-aplfmt'); aplFill(); aplMsg(''); return; }
    if (t.closest('#aplCopy')) { aplCopy(); return; }
    if (t.closest('#aplDo')) { aplImportDo(); return; }
  });
  $('aplDlg').addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('aplDlg').showModal) { aplHide(); } });   // a browser without showModal: Esc closes it too

  // ---------- round 299 (user): import a character from its official armory page (app/armory.js) ----------
  // One dialog. Three ways in: the relay (only when WL.ARMORY_RELAY is set), the page source pasted here, the bookmark
  // (#armory=… in the address, read at the start). An import puts the gear and enchants on (the gear builder, Custom), picks
  // the race and the stone, and finds or makes the build; the dialog then shows what came in and the armory's numbers next to
  // the sim's. Everything from the page goes through esc().
  var arm = null, armBusy = false;                         // the last import: { r, b, race }
  function armShow() { var d = $('armDlg'); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function armHide() { var d = $('armDlg'); if (d.close && d.open) d.close(); else d.removeAttribute('open'); }
  function armMsg(s, bad) { $('armMsg').textContent = s || ''; $('armMsg').style.color = bad ? 'var(--bad)' : ''; }
  function armLinkState() {
    var l = WL.armoryParseLink($('armLink').value), a = $('armOpen');
    if (l) { a.href = l.url; a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
    return l;
  }
  function armOpen(link) {
    $('armGo').hidden = !WL.ARMORY_RELAY;
    if (!$('armMark').hasAttribute('href')) $('armMark').setAttribute('href', WL.armoryBookmarklet(shareBase()));
    if (link) $('armLink').value = link;
    armLinkState(); armMsg(link && !WL.ARMORY_RELAY ? 'Link taken. Open the armory page, then follow the three steps.' : ''); armShow();
    if (link && WL.ARMORY_RELAY) armFetch(); else $(link ? 'armText' : 'armLink').focus();
  }
  // A code box got an armory link or a pasted armory page: import it here. False: it is something else.
  function armTakes(v) {
    if (WL.armoryParseLink(v)) { armOpen(String(v).trim()); return true; }
    if (WL.armoryLooksLike(v)) { armOpen(); armImport(v); return true; }
    return false;
  }
  function armFetch() {
    if (!armLinkState()) { armMsg(WL.ARMORY_ERRORS.link, true); return; }
    if (!WL.ARMORY_RELAY || armBusy) return;
    armBusy = true; $('armGo').disabled = true; armMsg('Reading the armory page…');
    var end = function () { armBusy = false; $('armGo').disabled = false; };
    WL.armoryFetch($('armLink').value).then(function (o) { end(); armImport(o); }, function (e) { end(); armMsg(e.message, true); });
  }
  function armImport(x) {                                  // page source, JSON or a reduced state
    var r;
    try { r = WL.armoryToSim(x); } catch (e) { armMsg(e.code ? e.message : 'That page could not be read.', true); return false; }
    readSettings();
    if (r.items) {                                         // no gear on the armory: yours stays
      cfg.gearMode = null; preBisShown = null; preBisShownMode = null;
      var rg = WL.cleanGearBuilder(r); cfg.gearBuilder = { on: true, slots: rg.slots, enchants: rg.enchants, manual: {} }; gbSel = null; gbCmp = null;   // cleaned: round 381
    }
    if (r.stone) Object.keys(cfg.consumables).forEach(function (k) { var c = cfg.consumables[k]; if (c.group === 'stone') c.on = c.stone === r.stone; });
    var race = r.race || $('t_race').value;
    if (r.race) { myRace = r.race; raceOpen = {}; $('myRace').value = myRace; try { localStorage.setItem('wfs.myRace', myRace); } catch (e2) { /* page only */ } }
    var b = WL.armoryBuild(r.talents, r.name);
    shared = null;
    if (b && b.key) { gbValKey = b.key; shared = { key: b.key, race: r.race || undefined }; }
    else if (b) {
      var code = WL.encodeBuild(b.build), d = edLoadBuild(WL.decodeBuild(code)), errs = WL.validateBuild(d);
      $('edCode').value = code; $('editor').open = true; gbValKey = b.closest;
      edMsg('"' + d.short + '" from the armory: your talents with the priority and demon of ' + b.closestShort + '.' + (errs.length ? ' See the checks.' : ' Press "' + addTxt() + '" to simulate it with the other builds.'), !!errs.length);
      shared = { custom: true };
    }
    gbSync(); gbSave();
    initSettings(); $('t_race').value = race; renderTotals(); markDirty(); render(); showStale();
    if (r.items) gbMsgText = r.name + ' imported from the armory: ' + r.items + ' item' + (r.items === 1 ? '' : 's') + ' and ' + r.enchantCount + ' enchant' + (r.enchantCount === 1 ? '' : 's') + '. The gear builder is on. Press Sim! to simulate.';
    renderGear(); renderGearEdit(); if (r.items) gbFoldSet(false);
    arm = { r: r, b: b, race: race }; armMsg(''); $('armText').value = ''; armRender();
    $('armDlg').scrollTop = 0;
    return true;
  }
  function armWhen(iso) { var d = iso ? new Date(iso) : null; return d && isFinite(d) ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''; }
  function armTalents() { return arm.b && arm.b.build ? arm.b.build.talents : arm.r.talents; }
  function armRows() { return WL.armoryCompare(arm.r.stats, WL.armorySheet(cfg, arm.race, armTalents()), arm.r); }
  function armRender() {
    var box = $('armOut'); box.hidden = !arm; if (!arm) return;
    var r = arm.r, b = arm.b, pts = r.points.join('/'), when = armWhen(r.updated), n = r.notes;
    var h = '<h3>' + esc(r.name) + '</h3><p>' + esc([r.region, r.ruleset, (r.raceName ? r.raceName + ' ' : '') + 'Warlock', 'level ' + (r.level || '?')].filter(Boolean).join(' · ')) + (when ? ' <span class="meta">· armory updated ' + esc(when) + '</span>' : '') + '</p>';
    h += '<p><b>Build:</b> ' + (!b ? 'no talents on the armory. The builds stay as they are.' : b.key ? esc(b.short) + ' (' + esc(pts) + '). Your talents are exactly this build; its row opens with the results.'
      : esc(pts) + '. No build on the sheet has these talents. The closest is ' + esc(b.closestShort) + ' (' + b.shared + ' points the same), so its priority was copied' + (b.notes.length ? ' (' + esc(b.notes.join('; ')) + ')' : '') + '. It is open in the build editor. <button type="button" id="armEd" class="resetbtn">Show it</button>') + '</p>';
    h += '<p><b>Gear:</b> ' + (!r.items ? 'none on the armory; your gear stays as it was. ' : r.itemsKnown + ' of ' + r.items + ' items and ' + r.enchantsKnown + ' of ' + r.enchantCount + ' enchants are in the sim\'s lists. ') +
      (r.stone ? 'Weapon stone: Major ' + (r.stone === 'spellstone' ? 'Spellstone' : 'Firestone') + '.' : 'No Spellstone or Firestone on the weapon: your stone choice stays.') + ' Raid buffs and other consumables stay as you set them.</p>';
    var all = n.items.concat(n.enchants, n.talents, n.other);
    if (all.length) h += '<details open><summary>Notes (' + all.length + ')</summary><ul>' + all.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
    var rows = r.items ? armRows() : [], bad = rows.filter(function (x) { return x.flag; });
    if (rows.length) {
      var sign = function (x) { var v = +x.diff.toFixed(x.d); return Math.abs(v) < 1e-9 ? '=' : (v > 0 ? '+' : '−') + fmt(Math.abs(v), x.d); };
      h += '<h3>Armory sheet and the sim\'s</h3><p class="meta">The sim\'s numbers: this gear with your race and talents, no raid buffs, consumables, stone or demon. The armory shows the character as it logged out. ' +
        (bad.length ? bad.length + (bad.length === 1 ? ' number differs.' : ' numbers differ.') : 'Everything that can be compared agrees.') + '</p>' +
        '<div class="scroll"><table class="armcmp"><thead><tr><th>Stat</th><th class="n">Armory</th><th class="n">Sim</th><th class="n">Diff.</th><th>Why</th></tr></thead><tbody>' + rows.map(function (x) {
          return '<tr' + (x.flag ? ' class="off"' : '') + '><td>' + esc(x.name) + '</td><td class="n">' + fmt(x.armory, x.d) + '</td><td class="n">' + fmt(x.sim, x.d) + '</td><td class="n">' + sign(x) + '</td><td class="why">' + esc(x.note) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      var man = WL.armoryManual(rows, arm.race, armTalents()), mk = Object.keys(man);
      if (mk.length) h += '<p><button type="button" id="armUse" title="Adds the differences to your gear by hand (the Yours column of the gear builder)">Use the armory\'s numbers</button> <span class="meta">adds ' + esc(mk.map(function (k) { return (man[k] > 0 ? '+' : '') + man[k] + ' ' + WL.ARMORY_STAT_NAMES[k]; }).join(', ')) + '</span></p>';
    }
    box.innerHTML = h;
  }
  function armUse() {                                      // the flagged differences become your own additions
    if (!arm) return;
    var man = WL.armoryManual(armRows(), arm.race, armTalents()), g = gb();
    if (!g.on) { armMsg('Switch the gear builder on first.', true); return; }
    Object.keys(man).forEach(function (k) { g.manual[k] = (+g.manual[k] || 0) + man[k]; });
    gbSync(); renderTotals(); markDirty(); renderGear(); armRender();
    armMsg('Added to your gear by hand.');
  }
  $('armDlg').addEventListener('click', function (e) {
    var t = e.target;
    if (t === $('armDlg') || t.closest('#armClose')) { armHide(); return; }
    if (t.closest('#armGo')) { armFetch(); return; }
    if (t.closest('#armOpen') && !$('armOpen').hasAttribute('href')) { armMsg('Put your armory link in first.', true); $('armLink').focus(); return; }
    if (t.closest('#armMark')) { e.preventDefault(); armMsg('Drag it to your bookmarks bar: it works on the armory page, not here.'); return; }
    if (t.closest('#armUse')) { armUse(); return; }
    if (t.closest('#armEd')) { armHide(); $('editor').open = true; $('editor').scrollIntoView({ block: 'start' }); }
  });
  $('armDlg').addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('armDlg').showModal) armHide();
    if (e.key === 'Enter' && e.target.id === 'armLink') { e.preventDefault(); if (WL.ARMORY_RELAY) armFetch(); else if (!armLinkState()) armMsg(WL.ARMORY_ERRORS.link, true); }
  });
  $('armLink').addEventListener('input', function () {
    if (WL.armoryLooksLike(this.value)) { var v = this.value; this.value = ''; armLinkState(); armImport(v); return; }
    armMsg(armLinkState() || !this.value.trim() ? '' : WL.ARMORY_ERRORS.link, true);
  });
  $('armText').addEventListener('input', function () {
    var v = this.value; if (!v.trim()) { armMsg(''); return; }
    if (WL.armoryParseLink(v)) { this.value = ''; armOpen(v.trim()); return; }
    armImport(v);
  });

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-armopen]')) { armOpen(); return; }   // round 299
    if (t.closest('#chRun')) { runChart(); return; }   // (a drawn chart replaces the shipped one: chart.shipped is not set by runChart)
    if (t.closest('#scDef')) { CH_SCALE = scaleDefault(); scaleSave(); scaleFill(); chMsg('Gear levels back to their defaults: every stat from 0 at level 0 to ' + scaleText(CH_SCALE.levels) + ' at the top level.'); return; }   // round 188 / 329
    var chr = t.closest('[data-chrel]'); if (chr && chart && chart.kind === 'scale') { chart.rel = chr.getAttribute('data-chrel') === '1'; renderChart(); return; }
    if (t.closest('#shareBtn')) { shareLink(null); return; }
    if (t.closest('#copyResBtn')) { copyResults(); return; }
    if (t.closest('#shareClose')) { $('shareOut').hidden = true; return; }
    var shb = t.closest('button[data-share]');
    if (shb) { var shr = results.filter(function (x) { return id(x) === shb.getAttribute('data-share'); })[0]; if (shr) shareLink(shr); return; }
    if (t.closest('#runBtn')) { if (running) { if (stopCur) stopCur(); return; } if (batchRunning) return; stepsDone(); run(); return; }   // round 177: Stop while running
    if (t.closest('#simToTop')) { $('buildPanel').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (t.closest('#resetSide')) { resetSide(); return; }
    if (t.closest('#resetStats')) { resetStats(); return; }
    if (t.closest('#editor') && editorClick(t, e)) return;
    var pv = t.closest('[data-pload]');                       // round 177: preset buttons
    if (pv) { $('presetSel').value = pv.getAttribute('data-pload'); loadPreset(); return; }
    if ((pv = t.closest('[data-pdel]'))) { $('presetSel').value = pv.getAttribute('data-pdel'); deletePreset(); return; }
    if (t.closest('#presetSave')) { savePreset(); return; }
    if (t.closest('#resetAll')) { resetAll(); return; }
    if (t.closest('#addRunBtn')) { addRunToCompare(); return; }
    if (t.closest('#staleRun')) { if (!batchRunning) { stepsDone(); run(); } return; }
    if (t.closest('#cmpSwap')) {                                         // swap the builds and their races
      var a0 = $('cmpA').value, ar0 = $('cmpAR').value, br0 = $('cmpBR').value;
      $('cmpA').value = $('cmpB').value; $('cmpB').value = a0; cmpRaceOptions('A'); cmpRaceOptions('B');
      $('cmpAR').value = br0; $('cmpBR').value = ar0; renderCompare(); return;
    }
    var qb = t.closest('#quickbar button[data-qgear], #quickbar button[data-qside]');   // quick setup (round 110)
    if (qb) { if (qb.hasAttribute('data-qgear')) quickSetup('gear', qb.getAttribute('data-qgear')); else quickSetup('side', qb.getAttribute('data-qside')); return; }
    var ec = t.closest('button[data-editcopy]');
    if (ec) { editFromResults(ec.getAttribute('data-editcopy')); return; }
    var ao = t.closest('button[data-aplout]');                           // round 278: APL export / import of a build's rotation
    if (ao) { var ab = WL.BUILDS.filter(function (y) { return y.key === ao.getAttribute('data-aplout'); })[0]; if (ab) aplExportOpen(ab, runCfg, ab.short); return; }
    var ai = t.closest('button[data-aplin]');
    if (ai) { aplImportOpen(ai.getAttribute('data-aplin')); return; }
    var cb = t.closest('button[data-cmp]');
    if (cb) { compareFrom(cb.getAttribute('data-cmp')); return; }
    if (t.closest('#codeMake')) { makeCode(); return; }
    if (t.closest('#codeMakeBuild')) { makeBuildCode(); return; }
    if (t.closest('#codeCopy')) { copyCode(); return; }
    if (t.closest('#codeLoad')) { loadCode(); return; }
    if (t.closest('#batchAdd')) { addSetup(); return; }
    if (t.closest('#batchRun')) { runBatch(); return; }
    var brm = t.closest('button[data-brm]');
    if (brm) { setups.splice(+brm.getAttribute('data-brm'), 1); saveSetups(); renderSetups(); return; }
    var bld = t.closest('button[data-bload]');
    if (bld) { $('codeBox').value = setups[+bld.getAttribute('data-bload')].code; loadCode(); return; }
    var pn = t.closest('button[data-pin]');                             // pin / unpin a build (round 66)
    if (pn) { var pk = pn.getAttribute('data-pin'); if (pins[pk]) delete pins[pk]; else pins[pk] = 1; savePins(); render(); showStale(); return; }
    var rt = t.closest('button[data-races]');
    if (rt) { var rk = rt.getAttribute('data-races'); raceOpen[rk] = !racesShown(rk); render(); return; }
    var lb = t.closest('button[data-log]');
    if (lb) { logMode[lb.getAttribute('data-id')] = lb.getAttribute('data-log'); render(); return; }
    if (t.closest('.mathbox a')) return;                                // the link inside a calculation
    var mr = t.closest('tr[data-math]');                                // show / hide a spell's calculation (round 138)
    if (mr) { var mk = mr.getAttribute('data-math'); mathOpen[mk] = !mathOpen[mk]; render(); return; }
    if (t.closest('tr.mathrow')) return;
    if (t.closest('tr.row [data-rk]')) return;                          // round 372: the ✕ / Remove? Yes / No of a row of yours (ranking.js)
    var tr = t.closest('tr.row');
    if (tr) { var k = tr.getAttribute('data-id'); open[k] = !open[k]; render(); }
  });
  document.addEventListener('keydown', function (e) {
    var tr = e.target.closest && e.target.closest('tr.row, tr[data-math]');
    if (tr && e.target.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tr.click(); }
  });

  loadCustoms();                        // your saved builds join the sheet before the first run (W7)
  initSettings();
  renderSetups();
  renderPresets();
  ['A', 'B'].forEach(function (s) {
    $('cmp' + s).addEventListener('change', function () { cmpRaceOptions(s); renderCompare(); });
    $('cmp' + s + 'R').addEventListener('change', renderCompare);
  });
  // Rank for (round 116): each build's best race, or the race you play.
  $('myRace').innerHTML = '<option value="">each build\'s best race</option>' + WL.RACE_KEYS.map(function (r) { return '<option value="' + r + '">' + esc(WL.RACES[r].name) + '</option>'; }).join('');
  $('myRace').value = myRace;
  $('refBar').addEventListener('click', function (e) {                // round 157: reference run
    if (e.target.closest('#refSet') && results.length) refRun = { at: new Date().toISOString(), label: WL.describeSettings(WL.settingsSnapshot(runCfg)), by: runByRace() };
    else if (e.target.closest('#refClear')) refRun = null;
    else return;
    saveRef(); render();
  });
  $('myRace').addEventListener('change', function () {
    myRace = this.value; raceOpen = {};
    try { if (myRace) localStorage.setItem('wfs.myRace', myRace); else localStorage.removeItem('wfs.myRace'); } catch (e) { /* page only */ }
    if (myRace) { $('t_race').value = myRace; renderTotals(); }      // the Stats panel shows the same race's totals
    render(); showStale();
  });
  if (myRace) { $('t_race').value = myRace; renderTotals(); }
  // Three steps under the title (round 116): shown until you press Sim! yourself for the first time.
  var simmed = false;
  try { simmed = localStorage.getItem('wfs.simmed') === '1'; } catch (e) { simmed = false; }
  if ($('steps')) $('steps').hidden = simmed;
  // Advanced fold of Fight & pets (round 116): open / closed is remembered.
  try { $('advFight').open = localStorage.getItem('wfs.adv') === '1'; } catch (e) { /* closed */ }
  $('advFight').addEventListener('toggle', function () { try { localStorage.setItem('wfs.adv', this.open ? '1' : '0'); } catch (e) { /* page only */ } });
  $('allRaces').checked = allRaces;
  $('allRaces').addEventListener('change', function () {
    allRaces = this.checked; raceOpen = {};
    try { localStorage.setItem('wfs.allRaces', allRaces ? '1' : '0'); } catch (e) { /* page only */ }
    render();
  });
  $('compare').addEventListener('toggle', function () { if ($('compare').open) renderCompare(); });
  $('charts').addEventListener('toggle', function () { if ($('charts').open) chOptions(); });   // the build list follows the sheet
  $('chKind').addEventListener('change', chOptions);
  $('scIntSpi').addEventListener('change', function () { scaleBaseOn($('scIntSpi').checked); });   // round 188 / 329: the from boxes too
  var chResize = null, chRedraw = function () {                         // the chart is drawn at the page's width: redraw it when that changes
    clearTimeout(chResize);
    chResize = setTimeout(function () { var w = $('chOut').clientWidth; if (chart && w && Math.abs(w - chart.w) > 4) renderChart(); }, 150);
  };
  if (window.ResizeObserver) new ResizeObserver(chRedraw).observe($('chOut'));
  window.addEventListener('resize', chRedraw);
  chOptions();
  edOptions(); edStart(WL.BUILDS[0]);
  render();
  // Open in a working state: the shipped default results when they match (round 76), else a live run. Your own builds
  // (loaded above) have no shipped results — the run then simulates only those.
  // Round 140: a share link ("#share=…") is read first — its settings are loaded, then the page starts as usual and opens
  // the build the link names. The link is taken out of the address afterwards, so a reload keeps what you change.
  // Round 189 (user: "make this setup the default so people see this when they go to the sim"): the Charts box (closed until you open it, round 295) has Build
  // Scaling in the % view with the chart shipped for the default settings (data/default-scaling.js, tools/gen-scaling.js).
  // With other settings it is still shown, marked as the default settings' chart; Draw chart redoes it with yours.
  function shippedScaling() {
    var D = WL.DEFAULT_SCALING; if (!D || chart) return false;
    if (!scaleIsDef(CH_SCALE, D.def)) return false;                    // round 329: other gear levels (a "from" above 0, …): Draw chart only, live
    var builtins = WL.BUILDS.filter(function (b) { return !b.custom; });
    if (JSON.stringify(builtins) !== D.builds) return false;            // the built-in builds changed since it was made
    var same = JSON.stringify(snapNoCut(cfg)) === D.settings, used = {};
    var series = D.series.map(function (x) {
      var b = builtins.filter(function (y) { return y.key === x.key; })[0], slot = chSlot(b);
      while (used[slot]) slot = slot % CH_MAX + 1; used[slot] = 1;
      return { b: b, race: x.race, slot: slot, y: x.y.slice() };
    });
    chart = { kind: 'scale', st: CH_STATS[1], xs: D.xs.slice(), cur: D.def.levels, noCur: true, series: series, n: D.n, dur: cfg.fight.duration, gear: gearText(cfg.gear),
      sc: JSON.parse(JSON.stringify(D.def)), you: scaleYou(cfg.gear, D.def), rel: true, shipped: same ? 'default' : 'other',
      sig: { set: D.settings, pick: '', builds: chSigBuilds('') } };
    renderChart(); return true;
  }
  function startUp() { var sh = useShipped(); shippedScaling(); if (!sh || pendingBuilds().length) run(); else openShared(); }
  var shareCode = WL.shareFromHash(location.hash);
  if (shareCode) {
    WL.decodeShare(shareCode).then(applyShare).catch(function (e) { shareNote(e.message + ' The page opened with its usual settings.', true); }).then(function () {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* the address stays as it is */ }
      startUp();
    });
  } else if (WL.armoryFromHash(location.hash)) {           // round 299: the armory bookmark
    WL.armoryDecode(WL.armoryFromHash(location.hash)).then(function (o) { armOpen(); armImport(o); }).catch(function (e) { armOpen(); armMsg(e.message, true); }).then(function () {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* the address stays as it is */ }
      startUp();
    });
  } else startUp();
  window.addEventListener('hashchange', function () { if (WL.shareFromHash(location.hash) || WL.armoryFromHash(location.hash)) location.reload(); });

  // ---------- the welcome tour (round 177, user) ----------
  // The first visit shows a welcome card (Show me around / Skip); "Tour" at the top starts it again. Each step lights up one
  // part of the page and says what it is for. ← → move, Esc closes. Done once: 'wfs.tour' in this browser.
  var TOUR = [
    [null, 'Welcome to Xn\'s Forever Warlock Sim', 'A short look around the page, from the build list to your own builds. Move with the buttons or the arrow keys, and skip it any time — "Tour" at the top starts it again.'],
    ['#simBar', 'Sim!', 'Press Sim! to simulate every build with your settings. While it runs you see the progress and the best DPS so far, and Sim! becomes Stop. Afterwards: the last run, and whether it is still up to date with your settings. This bar stays at the top while you scroll.'],
    ['#buildPanel', 'The builds', 'Every build with its best race, best first. Click a row for its details: headline numbers, the damage of each spell, DoTs and timeline, mana, stats, talents and the full log. Quick setup switches gear and buffs in one click; Rank for shows the builds for your race.'],
    ['.charpanel', 'Your character and the fight', 'Your stats on the left; raid buffs, consumables and the fight on the right (hover anything for what it does). Presets load a whole setup in one click, "Save as preset" keeps yours, and "Restore all defaults" puts everything back.'],
    ['#gearTop', 'Gear builder', 'Put on items and enchants instead of typing stats: switch it on and the sheet takes its sums.'],
    ['#editor', 'Build editor', 'Make your own builds: talents, the priority as a simple list or as APL lines (they stay in step), and a quick sim of the build right next to it.'],
    ['#compare', 'Compare and charts', 'Two builds side by side, charts of DPS by a stat or by fight length, what each buff is worth — and, further down, every build and race by fight length.'],
    ['#layoutBtn', 'Your layout', 'Drag the boxes of the page where you want them — one arrangement for wide screens, one for narrower windows.'],
  ];
  var tourAt = -1;
  function tourDone() { try { localStorage.setItem('wfs.tour', '1'); } catch (e) { /* page only */ } }
  function tourEnd() { tourAt = -1; $('tourCard').hidden = true; $('tourSpot').hidden = true; tourDone(); }
  function tourPlace() {
    var st = TOUR[tourAt], card = $('tourCard'), spot = $('tourSpot'), el = st[0] && document.querySelector(st[0]);
    if (el && !el.getClientRects().length) el = null;                 // hidden (e.g. an empty gear builder place): card in the middle
    card.classList.toggle('center', !el);
    if (!el) { spot.hidden = true; card.style.left = card.style.top = ''; return; }
    var r = el.getBoundingClientRect(), pad = 6, top = Math.max(4, r.top - pad), h = Math.min(r.height + 2 * pad, window.innerHeight - top - 4);
    spot.hidden = false; spot.style.left = (r.left - pad) + 'px'; spot.style.top = top + 'px'; spot.style.width = (r.width + 2 * pad) + 'px'; spot.style.height = h + 'px';
    var cw = card.offsetWidth, ch = card.offsetHeight, below = top + h + 10, x = Math.max(8, Math.min(r.left, window.innerWidth - cw - 8));
    var y = below + ch < window.innerHeight - 8 ? below : top - ch - 10 >= 8 ? top - ch - 10 : Math.max(8, window.innerHeight - ch - 8);
    card.style.left = x + 'px'; card.style.top = y + 'px';
  }
  function tourShow(i) {
    if (i < 0 || i >= TOUR.length) { tourEnd(); return; }
    tourAt = i; var st = TOUR[i], el = st[0] && document.querySelector(st[0]);
    $('tourTitle').textContent = st[1]; $('tourText').textContent = st[2];
    $('tourStep').textContent = i ? i + ' / ' + (TOUR.length - 1) : '';
    $('tourBack').hidden = i < 2; $('tourNext').textContent = !i ? 'Show me around' : i === TOUR.length - 1 ? 'Done' : 'Next';
    $('tourSkip').textContent = i ? 'End tour' : 'Skip tour';
    $('tourCard').hidden = false;
    if (el && el.getClientRects().length && el.id !== 'simBar' && el.id !== 'layoutBtn') el.scrollIntoView({ block: el.offsetHeight > window.innerHeight * 0.6 ? 'start' : 'center' });
    tourPlace(); $('tourNext').focus();
  }
  $('tourNext').addEventListener('click', function () { tourShow(tourAt + 1); });
  $('tourBack').addEventListener('click', function () { tourShow(tourAt - 1); });
  $('tourSkip').addEventListener('click', tourEnd);
  $('tourLink').addEventListener('click', function (e) { e.preventDefault(); tourShow(1); });
  document.addEventListener('keydown', function (e) {
    if (tourAt < 0) return;
    if (e.key === 'Escape') tourEnd(); else if (e.key === 'ArrowRight') tourShow(tourAt + 1); else if (e.key === 'ArrowLeft' && tourAt > 1) tourShow(tourAt - 1); else return;
    e.preventDefault();
  });
  window.addEventListener('resize', function () { if (tourAt >= 0) tourPlace(); });
  window.addEventListener('scroll', function () { if (tourAt >= 0) tourPlace(); }, true);
  (function () { var seen = null; try { seen = localStorage.getItem('wfs.tour'); } catch (e) { seen = '1'; } if (!seen) setTimeout(function () { if (tourAt < 0) tourShow(0); }, 900); })();   // a share link pasted into this tab
})();
