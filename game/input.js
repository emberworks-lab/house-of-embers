/* House of Embers — input.js
   Tap-tap and keyboard, never drag: pick a card (click or 1-5), then a
   lane (click or Q/W/E). B burns, U undoes, Enter resolves, P pauses,
   M mutes. Lane keys only bite while a card is selected, so a stray
   keystroke can never throw a card away. */
(function () {
  'use strict';
  var S = window.HOE.state;
  var A = window.HOE.audio;

  function bind(flow) {
    document.addEventListener('click', function (ev) {
      A.unlock();
      var G = S.ensure();
      var handCard = ev.target.closest('[data-hand]');
      var lane = ev.target.closest('[data-lane]');
      var draft = ev.target.closest('[data-draft]');
      if (draft && G.screen === 'draft') { flow.pickDraft(+draft.dataset.draft); return; }
      if (G.screen !== 'playing' || G.paused || G.howOpen) return;
      if (handCard) { flow.select(+handCard.dataset.hand); return; }
      if (lane && G.selected >= 0) flow.place(+lane.dataset.lane);
    });

    document.addEventListener('keydown', function (ev) {
      var G = S.ensure();
      var key = ev.key.toLowerCase();
      if (key === 'm') { flow.toggleMute(); return; }
      if (key === 'escape' || key === 'p') {
        if (G.howOpen) { flow.closeHow(); return; }
        if (G.screen === 'playing') flow.togglePause();
        return;
      }
      if (G.screen === 'menu' && (key === 'enter' || key === ' ')) { ev.preventDefault(); flow.startRun(); return; }
      if (G.screen === 'end' && key === 'enter') { flow.startRun(); return; }
      if (G.screen === 'draft' && ['1', '2', '3'].indexOf(key) >= 0) { flow.pickDraft(+key - 1); return; }
      if (G.screen !== 'playing' || G.paused || G.howOpen || G.resolving) return;
      if (key >= '1' && key <= '5') {
        var idx = +key - 1;
        if (idx < G.hand.length) flow.select(idx);
      } else if (key === 'q' || key === 'w' || key === 'e') {
        if (G.selected >= 0) flow.place('qwe'.indexOf(key));
      } else if (key === 'b') flow.burn();
      else if (key === 'u') flow.undo();
      else if (key === 'enter') { ev.preventDefault(); flow.resolve(); }
    });

    var buttons = {
      'btn-deal': function () { flow.startRun(); },
      'btn-again': function () { flow.startRun(); },
      'btn-how': function () { flow.openHow(); },
      'btn-help': function () { flow.openHow(); },
      'btn-how-close': function () { flow.closeHow(); },
      'btn-pause': function () { flow.togglePause(); },
      'btn-resume': function () { flow.togglePause(); },
      'btn-restart': function () { flow.startRun(); },
      'btn-pause-how': function () { flow.openHow(); },
      'btn-quit': function () { flow.toMenu(); },
      'btn-end-menu': function () { flow.toMenu(); },
      'btn-burn': function () { flow.burn(); },
      'btn-undo': function () { flow.undo(); },
      'btn-resolve': function () { flow.resolve(); },
      'btn-mute': function () { flow.toggleMute(); }
    };
    Object.keys(buttons).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', function () { A.unlock(); buttons[id](); });
    });
  }

  window.HOE.input = { bind: bind };
})();
