/* House of Embers — selftest.js
   ?test=1 runs the rules through their paces in the page itself: ace
   against a lowered cap, shield clamp, Ember and king multipliers,
   burn/undo, the draft, and a greedy bot playing full eight-round
   runs. Harmless in normal play; nothing here runs unless asked. */
(function () {
  'use strict';
  var R = window.HOE.rules;
  var S = window.HOE.state;

  function cards() {
    return Array.prototype.map.call(arguments, function (code) {
      return R.makeCard(code.slice(0, -1), code.slice(-1));
    });
  }

  function run() {
    var lines = [], passed = 0, failed = 0;
    function check(name, cond, detail) {
      if (cond) { passed++; lines.push('PASS  ' + name); }
      else { failed++; lines.push('FAIL  ' + name + (detail ? '  (' + detail + ')' : '')); }
    }

    check('ace stretches to 11 under cap 21',
      R.laneTotal(cards('AH', '9S'), 21).total === 20);
    check('ace stays 1 against cap 19 when 11 would bust',
      R.laneTotal(cards('AH', '9S'), 19).total === 10);
    check('two aces: one stretches, one does not',
      R.laneTotal(cards('AH', 'AS', '8D'), 21).total === 20);
    check('ash cools a hot lane',
      R.laneTotal(cards('10H', '9S', '-3N'), 21).total === 16);

    var shielded = R.scoreLane(cards('10H', '9H', '5H', 'QH'), 21, 18);
    check('shield clamps a bust to the cap and wins',
      shielded.shielded && shielded.total === 21 && shielded.outcome === 'win');
    var bust = R.scoreLane(cards('10H', '9S', '5D'), 21, 18);
    check('unshielded bust scores nothing', bust.bust && bust.points === 0);

    var ember = R.scoreLane(cards('5H', '7H', '9H'), 21, 15);
    check('three hearts ignite Ember x2, exact cap adds 5, dealer chips taken',
      ember.ember === 'H' && ember.points === 21 * 2 + 5 + 15, 'points=' + ember.points);
    var wild = R.scoreLane(cards('5H', '7H', '0W'), 21, 11);
    check('wild ember completes the streak', wild.ember === 'H' && wild.multiplier === 2);
    var stacked = R.scoreLane(cards('5D', '6D', '9D', 'KD', 'KS'), 21, 16);
    check('ember and two kings stack to x8',
      stacked.multiplier === 8 && stacked.points === 20 * 8 + 16, 'points=' + stacked.points);
    var kingLane = R.scoreLane(cards('7D', '4D', 'KS'), 21, 10);
    check('king doubles his lane', kingLane.points === 22 + 10);
    var push = R.scoreLane(cards('8S', '7D'), 21, 15);
    check('a push pays half', push.outcome === 'push' && push.points === 7);

    // Burn and undo through the real state machine.
    var G = S.newRun(S.mulberry32(42));
    G.selected = 4; // the king
    var burned = S.burn();
    check('burn discards once', burned && burned.rank === 'K' && G.hand.length === 4);
    G.selected = 0;
    check('second burn refused', S.burn() === null);
    check('undo restores the burned card', S.undo() && G.hand.length === 5 && !G.burnUsed);

    // Jack swap-back.
    G = S.newRun(S.mulberry32(42));
    G.hand = cards('9H', 'JD', '2S', '3D', '4H');
    G.selected = 0; S.place(0);
    G.selected = 0; var swapped = S.place(0);
    check('jack swaps the last card back to hand',
      swapped && swapped.swappedBack && swapped.swappedBack.rank === '9' &&
      G.hand.some(function (c) { return c.rank === '9'; }));

    // Draft grows the deck and advances the round.
    G = S.newRun(S.mulberry32(9));
    G.hand = [];
    S.resolve();
    var next = S.advance();
    check('after round 1 the house offers a draft', next === 'draft' && G.draftOffers.length === 3);
    S.pickDraft(0);
    check('draft pick joins deck, round 2 dealt',
      G.round === 2 && G.deckExtra.length === 1 && G.hand.length === 5);

    // Greedy bot: full runs must be survivable sometimes, fatal sometimes.
    var sim = simulate(300, 1234);
    lines.push('BOT   300 near-optimal runs: survived ' + sim.survived +
      ', median score ' + sim.median + ', mean score ' + sim.mean.toFixed(0));
    check('bot sometimes survives eight rounds', sim.survived > 15, 'survived=' + sim.survived);
    check('bot sometimes dies', sim.survived < 285, 'survived=' + sim.survived);

    // No external resources: every script/style the page loaded is local.
    var external = [];
    document.querySelectorAll('script[src],link[href],img[src]').forEach(function (el) {
      var url = el.src || el.href;
      if (/^https?:/.test(url) && url.indexOf(window.location.origin) !== 0) external.push(url);
    });
    check('zero external resources', external.length === 0, external.join(','));

    lines.push('');
    lines.push(passed + ' passed, ' + failed + ' failed');
    var report = document.getElementById('test-report');
    report.style.display = 'block';
    report.textContent = 'HOUSE OF EMBERS SELF-TEST\n\n' + lines.join('\n');
    document.title = 'selftest ' + passed + '/' + (passed + failed);
  }

  /* A near-optimal placement bot for balance: it brute-forces every
     assignment of the hand to the three lanes (plus burning each card)
     and plays the best-scoring line, valuing a bust at a heavy penalty
     because it costs a flame. Hidden dealer cards are priced at their
     midpoint — the bot cannot see them either. */
  function botPlayRound(G) {
    var hand = G.hand.slice();
    var best = null;
    function evaluate(assign, burnIndex) {
      var lanes = G.lanes.map(function (lane) { return lane.cards.slice(); });
      hand.forEach(function (card, i) {
        if (i !== burnIndex) lanes[assign[i]].push(card);
      });
      var value = 0;
      lanes.forEach(function (laneCards, li) {
        var lane = G.lanes[li];
        var dealerGuess = lane.dealer + (lane.hiddenRange
          ? (lane.hiddenRange[0] + lane.hiddenRange[1]) / 2 : 0);
        var verdict = R.scoreLane(laneCards, lane.cap, dealerGuess);
        value += verdict.bust ? -50 : verdict.points;
      });
      return value;
    }
    function search(i, assign) {
      if (i === hand.length) {
        for (var burn = -1; burn < hand.length; burn++) {
          var value = evaluate(assign, burn);
          if (!best || value > best.value) {
            best = { value: value, assign: assign.slice(), burn: burn };
          }
        }
        return;
      }
      for (var lane = 0; lane < 3; lane++) { assign[i] = lane; search(i + 1, assign); }
    }
    search(0, []);
    // Play the winning line through the real state machine, jacks last so
    // their swap-back never fires mid-line (the model priced them at 0).
    var order = hand.map(function (card, i) { return i; })
      .sort(function (a, b) {
        return (hand[a].rank === 'J' ? 1 : 0) - (hand[b].rank === 'J' ? 1 : 0);
      });
    if (best.burn >= 0) { G.selected = best.burn; S.burn(); }
    order.forEach(function (originalIndex) {
      if (originalIndex === best.burn) return;
      var card = hand[originalIndex];
      var at = G.hand.indexOf(card);
      if (at < 0) return;
      G.selected = at;
      var placed = S.place(best.assign[originalIndex]);
      if (placed && placed.swappedBack) { // jack found a swap anyway: re-place
        G.selected = G.hand.length - 1;
        S.place(best.assign[originalIndex]);
      }
    });
    var guard = 0;
    while (G.hand.length && guard++ < 12) {
      G.selected = 0;
      if (!S.place(guard % 3)) break;
    }
    S.resolve();
  }

  function simulate(runs, seed) {
    var scores = [], survived = 0;
    for (var i = 0; i < runs; i++) {
      var G = S.newRun(S.mulberry32(seed + i * 7919));
      var guard = 0;
      while (G.screen !== 'end' && guard++ < 30) {
        botPlayRound(G);
        var next = S.advance();
        if (next === 'draft') {
          // Draft like a person: kings and queens first, ash last.
          var taste = { K: 5, Q: 4, '0': 3, '2': 2, J: 1, '-3': 0 };
          var pick = 0;
          G.draftOffers.forEach(function (offer, i) {
            if (taste[offer.rank] > taste[G.draftOffers[pick].rank]) pick = i;
          });
          S.pickDraft(pick);
        }
      }
      scores.push(G.score);
      if (G.over && G.over.win) survived++;
    }
    scores.sort(function (a, b) { return a - b; });
    return {
      survived: survived,
      median: scores[Math.floor(scores.length / 2)],
      mean: scores.reduce(function (a, b) { return a + b; }, 0) / scores.length
    };
  }

  window.HOE.selftest = { run: run, simulate: simulate };
})();
