// app/new/boot.js: the last script of new.html (round 322, plan 1.2). app/app.js has run: its bridge called
// WL.NEWUI._init(WL.APP) at its top (modules' init), its first render is done and start-up has begun. This runs every
// module's ready(api) and emits 'ready'. When the bridge did not run, core notes an error (NEWUI.errors) and does nothing.
(function () {
  'use strict';
  var N = window.WL && WL.NEWUI;
  if (!N) { if (window.console) console.error('[new layout] app/new/core.js did not load'); return; }
  N._ready();
})();
