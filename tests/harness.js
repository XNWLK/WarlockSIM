// Minimal in-browser test harness. Results render as a list; summary is in #summary and document.title.
window.T = (function () {
  var results = [], group = '', pending = 0, turn = null, wantRender = false, self;
  function record(ok, name, detail) { results.push({ ok: ok, group: group, name: name, detail: detail || '' }); }
  return self = {
    group: function (g) { group = g; },
    ok: function (cond, name, detail) { record(!!cond, name, cond ? '' : detail); },
    eq: function (actual, expected, name) {
      var ok = actual === expected;
      record(ok, name, ok ? '' : 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
    },
    near: function (actual, expected, tol, name) {
      var ok = Math.abs(actual - expected) <= tol;
      record(ok, name, ok ? '' : 'expected ' + expected + ' ±' + tol + ', got ' + actual);
    },
    warn: function (name, detail) { results.push({ ok: null, group: group, name: name, detail: detail }); },
    run: function (label, fn) {
      try { fn(); } catch (e) { record(false, label + ' threw', String(e && e.stack || e)); }
    },
    // Round 76: asynchronous tests (Web Workers). fn(done) records its checks and calls done(); the summary waits for all
    // of them (at most 120 s, then the unfinished ones fail).
    async: function (label, fn) {
      pending++;
      var finished = false, done = function () { if (finished) return; finished = true; if (--pending === 0 && wantRender) self.render(); };
      setTimeout(function () { if (!finished) { record(false, label + ' timed out (120 s)', ''); done(); } }, 120000);
      try { fn(done); } catch (e) { record(false, label + ' threw', String(e && e.stack || e)); done(); }
    },
    // Round 382: async tests that open the page in a frame share this browser's storage, so they run one after the other. The
    // 120 s of each start with its own turn; a browser without promises runs them at once, as T.async.
    page: function (label, fn) {
      if (typeof Promise === 'undefined') { self.async(label, fn); return; }
      pending++;
      turn = (turn || Promise.resolve()).then(function () {
        return new Promise(function (next) {
          setTimeout(next, 121000);
          self.async(label, function (done) { fn(function () { done(); next(); }); });
          if (--pending === 0 && wantRender) self.render();
        });
      });
    },
    render: function () {
      if (pending > 0) { wantRender = true; return; }
      var pass = results.filter(function (r) { return r.ok === true; }).length;
      var fail = results.filter(function (r) { return r.ok === false; }).length;
      var warn = results.filter(function (r) { return r.ok === null; }).length;
      var sum = 'PASS ' + pass + ' / FAIL ' + fail + ' / WARN ' + warn;
      document.title = sum;
      var html = '<h2 id="summary">' + sum + '</h2>';
      var failures = results.filter(function (r) { return r.ok !== true; });
      if (failures.length) {
        html += '<h3>Failures & warnings</h3><ul>' + failures.map(function (r) {
          return '<li>' + (r.ok === null ? 'WARN' : 'FAIL') + ' [' + r.group + '] ' + r.name + ' — ' + r.detail + '</li>';
        }).join('') + '</ul>';
      }
      html += '<details><summary>All ' + results.length + ' checks</summary><ul>' + results.map(function (r) {
        return '<li>' + (r.ok ? 'ok' : r.ok === null ? 'WARN' : 'FAIL') + ' [' + r.group + '] ' + r.name + '</li>';
      }).join('') + '</ul></details>';
      document.getElementById('out').innerHTML = html;
      window.__TEST_RESULTS = { pass: pass, fail: fail, warn: warn, failures: failures };
    },
  };
})();
