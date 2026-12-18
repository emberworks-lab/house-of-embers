/* House of Embers — main.js
   Boots the table and conducts the flow between screens: menu, the
   eight rounds, resolve stamps, the draft, and the final rating.
   Also stages deterministic states for screenshots (?shot=title|play|
   hero|win|lose) and hands ?test=1 to the self-test. Neither affects
   a normal game. */
(function () {
  'use strict';
  var R = window.HOE.rules;
  var S = window.HOE.state;
  var V = window.HOE.render;
  var A = window.HOE.audio;

  function roundBanner() {
    var G = S.ensure();
    V.banner('ROUND ' + G.round + ' OF 8', R.ROUNDS[G.round - 1].twist +
      ' · target ' + R.ROUNDS[G.round - 1].target);
  }

  var flow = {
    startRun: function () {
      var G = S.newRun();
      G.dealtAt = true;
      A.play('deal', 0); A.play('deal', 2); A.play('deal', 4);
      V.all();
      roundBanner();
    },
    toMenu: function () {
      var G = S.newRun(S.mulberry32(20261218));
      G.screen = 'menu';
      G.paused = false; G.howOpen = false;
      V.all();
    },
    openHow: function () { S.ensure().howOpen = true; A.play('click'); V.all(); },
    closeHow: function () { S.ensure().howOpen = false; A.play('click'); V.all(); },
    togglePause: function () {
      var G = S.ensure();
      if (G.screen !== 'playing') return;
      G.paused = !G.paused;
      A.play('click');
      V.all();
    },
    toggleMute: function () {
      var muted = A.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '\u2014' : '\u266a';
      V.toast(muted ? 'Sound off' : 'Sound on');
    },
    select: function (index) {
      if (S.select(index)) { A.play('select'); V.all(); }
    },
    place: function (laneIndex) {
      var G = S.ensure();
      var before = R.emberSuit(G.lanes[laneIndex].cards);
      var done = S.place(laneIndex);
      if (!done) return;
      var after = R.emberSuit(G.lanes[laneIndex].cards);
      if (done.swappedBack) {
        A.play('swap');
        V.toast('Jack swaps the ' + done.swappedBack.rank +
          V.suitGlyph[done.swappedBack.suit] + ' back to your hand');
      } else if (after && !before) {
        A.play('ember');
        V.toast('Ember ignites in the ' + G.lanes[laneIndex].name + ' lane \u2014 scores \u00d72');
      } else {
        A.play('place');
      }
      V.all();
    },
    burn: function () {
      var card = S.burn();
      if (!card) return;
      A.play('burn');
      V.toast('Burned the ' + card.rank + V.suitGlyph[card.suit] + ' \u2014 one burn a round');
      V.all();
    },
    undo: function () {
      if (S.undo()) { A.play('undo'); V.all(); }
    },
    resolve: function () {
      var G = S.ensure();
      var results = S.resolve();
      if (!results) return;
      V.all(0);
      results.forEach(function (result, i) {
        setTimeout(function () {
          if (result.bust) A.play('bust');
          else if (result.shielded) A.play('shield');
          else if (result.outcome === 'win') A.play(result.ember ? 'ember' : 'winLane', i);
          else if (result.outcome === 'push') A.play('push');
          else A.play('loseLane');
          V.all(i + 1);
        }, 420 * (i + 1));
      });
      setTimeout(function () {
        if (G.summary.swept) { A.play('chime'); V.toast('Clean sweep \u2014 a flame returns'); }
        else if (G.summary.missedTarget && G.lives > 0) V.toast('Target missed \u2014 a flame dies');
        V.all(99);
      }, 420 * 3 + 650);
      setTimeout(function () {
        var next = S.advance();
        if (next === 'end') {
          A.play(G.over.win ? 'fanfare' : 'dirge');
          V.all();
        } else {
          A.play('draft');
          V.all();
        }
      }, 420 * 3 + 1750);
    },
    pickDraft: function (index) {
      var offer = S.pickDraft(index);
      if (!offer) return;
      var G = S.ensure();
      G.dealtAt = true;
      A.play('draft');
      V.toast(offer.name + ' joins your deck');
      V.all();
      roundBanner();
    }
  };

  /* Deterministic staged states for screenshots. Each is a real state of
     the real game, dealt from fixed cards — never a mock-up. */
  function stage(name) {
    document.body.classList.add('shot');
    var G;
    if (name === 'title') {
      G = S.newRun(S.mulberry32(7));
      G.screen = 'menu';
    } else if (name === 'play') {
      G = S.newRun(S.mulberry32(7));
      G.selected = 0; S.place(0);           // 7H into Ember lane: 5H+7H
      G.selected = 0;                        // 9H lifted, ghosts showing
    } else if (name === 'hero') {
      G = S.newRun(S.mulberry32(7));
      G.round = 5; G.score = 214; G.lives = 2;
      G.deckExtra = [R.makeCard('0', 'W'), R.makeCard('K', 'S')];
      S.dealRound();                          // round 5 caps/dealer/hidden
      G.lanes[0].cards = [R.makeCard('5', 'H'), R.makeCard('7', 'H'), R.makeCard('9', 'H')]; // 21, Ember
      G.lanes[1].cards = [R.makeCard('8', 'S'), R.makeCard('Q', 'S'), R.makeCard('10', 'S')]; // 18/19 shield
      G.lanes[2].cards = [R.makeCard('6', 'D'), R.makeCard('10', 'D')];                        // 16 vs 13+?
      G.hand = [R.makeCard('2', 'S'), R.makeCard('J', 'D'), R.makeCard('4', 'H')];
      G.selected = 0;
    } else if (name === 'draft') {
      G = S.newRun(S.mulberry32(7));
      G.round = 3; G.score = 238; G.lives = 3;
      S.dealRound();
      G.lanes[0].cards = [R.makeCard('9', 'H'), R.makeCard('7', 'H'), R.makeCard('4', 'H')];
      G.lanes[1].cards = [R.makeCard('8', 'S'), R.makeCard('10', 'S')];
      G.lanes[2].cards = [R.makeCard('6', 'D'), R.makeCard('9', 'D'), R.makeCard('5', 'D')];
      G.hand = [];
      G.screen = 'draft';
      G.draftOffers = [R.DRAFT_POOL[0], R.DRAFT_POOL[3], R.DRAFT_POOL[2]];
    } else if (name === 'resolve') {
      G = S.newRun(S.mulberry32(7));
      G.lanes[0].cards = [R.makeCard('5', 'H'), R.makeCard('7', 'H'), R.makeCard('9', 'H')];
      G.lanes[1].cards = [R.makeCard('6', 'S'), R.makeCard('8', 'S')];
      G.lanes[2].cards = [R.makeCard('7', 'D'), R.makeCard('4', 'D'), R.makeCard('K', 'D')];
      G.hand = [];
      S.resolve();
    } else if (name === 'how') {
      G = S.newRun(S.mulberry32(7));
      G.screen = 'menu';
      G.howOpen = true;
    } else if (name === 'win' || name === 'lose') {
      G = S.newRun(S.mulberry32(7));
      if (name === 'win') {
        G.round = 8; G.score = 886; G.lives = 2;
        S.dealRound();
        G.lanes[0].cards = [R.makeCard('9', 'H'), R.makeCard('7', 'H'), R.makeCard('4', 'H')];
        G.lanes[1].cards = [R.makeCard('10', 'S'), R.makeCard('8', 'S'), R.makeCard('K', 'S')];
        G.lanes[2].cards = [R.makeCard('6', 'D'), R.makeCard('9', 'D'), R.makeCard('5', 'D')];
        G.hand = [];
        G.screen = 'end';
        G.over = { win: true, rating: 'S' };
      } else {
        G.round = 6; G.score = 341; G.lives = 0;
        S.dealRound();
        G.lanes[0].cards = [R.makeCard('10', 'H'), R.makeCard('9', 'H'), R.makeCard('5', 'S')];
        G.lanes[1].cards = [R.makeCard('8', 'S'), R.makeCard('7', 'D')];
        G.lanes[2].cards = [R.makeCard('9', 'D'), R.makeCard('8', 'D'), R.makeCard('6', 'H')];
        G.hand = [];
        G.screen = 'end';
        G.over = { win: false, rating: 'C' };
      }
    }
    V.all();
  }

  function boot() {
    var params = new URLSearchParams(window.location.search);
    window.HOE.input.bind(flow);
    if (params.has('test') && window.HOE.selftest) {
      window.HOE.selftest.run();
      return;
    }
    var shot = params.get('shot');
    if (shot) { stage(shot); return; }
    flow.toMenu();
  }

  window.HOE.flow = flow;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
