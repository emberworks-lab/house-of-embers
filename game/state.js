/* House of Embers — state.js
   The run itself: eight rounds against the house, three flames, a deck
   that grows by drafting. Actions mutate one state object; render.js
   paints it, input.js pokes it. Round 1 is curated so the first minute
   teaches Ember streaks and the king by doing, not by reading. */
(function () {
  'use strict';
  var R = window.HOE.rules;

  // Small seedable RNG so staged screenshots and bot sims are deterministic.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var G = null;

  function freshState(rng) {
    return {
      screen: 'menu', paused: false, rng: rng || Math.random,
      round: 1, score: 0, lives: 3, deckExtra: [],
      lanes: [], hand: [], selected: -1, burnUsed: false,
      history: [], resolving: false, results: null, roundScore: 0,
      draftOffers: [], over: null, justPlaced: -1, message: ''
    };
  }

  function laneShell(index, cap, dealer, hiddenRange, rng) {
    return {
      name: R.LANE_NAMES[index], cap: cap, cards: [],
      dealer: dealer, dealerCards: R.dealerFaceCards(dealer, rng),
      hiddenRange: hiddenRange,
      hiddenValue: hiddenRange
        ? hiddenRange[0] + Math.floor(rng() * (hiddenRange[1] - hiddenRange[0] + 1))
        : 0,
      revealed: false
    };
  }

  function dealRound() {
    var cfg = R.ROUNDS[G.round - 1];
    G.lanes = cfg.caps.map(function (cap, i) {
      return laneShell(i, cap, cfg.dealer[i], cfg.hidden[i], G.rng);
    });
    if (G.round === 1) {
      // Curated opener: 5H 6S 7D starters, hand 7H 9H 8S 4D KD.
      // The hearts lane begs for both heart cards (21, Ember x2);
      // the king doubles Hearth. First lesson, no tutorial modal.
      G.lanes[0].cards = [R.makeCard('5', 'H')];
      G.lanes[1].cards = [R.makeCard('6', 'S')];
      G.lanes[2].cards = [R.makeCard('7', 'D')];
      G.hand = [R.makeCard('7', 'H'), R.makeCard('9', 'H'), R.makeCard('8', 'S'),
                R.makeCard('4', 'D'), R.makeCard('K', 'D')];
    } else {
      var deck = R.shuffled(R.buildDeck().concat(G.deckExtra.map(function (c) {
        return R.makeCard(c.rank, c.suit);
      })), G.rng);
      G.lanes.forEach(function (lane) { lane.cards = [deck.pop()]; });
      G.hand = deck.splice(0, 5);
    }
    G.selected = -1;
    G.burnUsed = false;
    G.history = [];
    G.resolving = false;
    G.results = null;
    G.roundScore = 0;
    G.justPlaced = -1;
    G.message = '';
  }

  function newRun(rng) {
    G = freshState(rng);
    G.screen = 'playing';
    dealRound();
    return G;
  }

  function snapshot() {
    G.history.push(JSON.stringify({
      lanes: G.lanes.map(function (l) { return l.cards; }),
      hand: G.hand, burnUsed: G.burnUsed
    }));
    if (G.history.length > 24) G.history.shift();
  }

  function select(index) {
    if (G.screen !== 'playing' || G.resolving) return false;
    G.selected = (G.selected === index) ? -1 : index;
    return true;
  }

  // Place the selected hand card into a lane. A jack swaps the lane's last
  // placed card back into the hand instead of simply landing.
  function place(laneIndex) {
    if (G.screen !== 'playing' || G.resolving || G.selected < 0) return null;
    var card = G.hand[G.selected];
    var lane = G.lanes[laneIndex];
    snapshot();
    G.hand.splice(G.selected, 1);
    var swappedBack = null;
    if (card.rank === 'J' && lane.cards.length > 1 &&
        lane.cards[lane.cards.length - 1].rank !== 'J') {
      swappedBack = lane.cards.pop();
      G.hand.push(swappedBack);
    }
    lane.cards.push(card);
    G.selected = -1;
    G.justPlaced = card.id;
    return { card: card, swappedBack: swappedBack };
  }

  function burn() {
    if (G.screen !== 'playing' || G.resolving || G.selected < 0 || G.burnUsed) return null;
    snapshot();
    var card = G.hand.splice(G.selected, 1)[0];
    G.burnUsed = true;
    G.selected = -1;
    return card;
  }

  function undo() {
    if (G.screen !== 'playing' || G.resolving || !G.history.length) return false;
    var prev = JSON.parse(G.history.pop());
    prev.lanes.forEach(function (cards, i) { G.lanes[i].cards = cards; });
    G.hand = prev.hand;
    G.burnUsed = prev.burnUsed;
    G.selected = -1;
    return true;
  }

  function canResolve() {
    return G.screen === 'playing' && !G.resolving && G.hand.length === 0;
  }

  // Settle the round: lane verdicts, flames, score. Returns the verdicts so
  // render can slam stamps lane by lane before advance() moves on.
  function resolve() {
    if (!canResolve()) return null;
    G.resolving = true;
    var cfg = R.ROUNDS[G.round - 1];
    G.results = G.lanes.map(function (lane) {
      lane.revealed = true;
      return R.scoreLane(lane.cards, lane.cap, lane.dealer + lane.hiddenValue);
    });
    G.roundScore = G.results.reduce(function (sum, r) { return sum + r.points; }, 0);
    var busts = G.results.filter(function (r) { return r.bust; }).length;
    var wins = G.results.filter(function (r) { return r.outcome === 'win'; }).length;
    var missedTarget = G.roundScore < cfg.target;
    G.lives -= busts;
    if (missedTarget) G.lives -= 1;
    var swept = wins === 3;
    if (swept && G.lives > 0) G.lives = Math.min(3, G.lives + 1);
    G.score += G.roundScore;
    G.summary = { busts: busts, wins: wins, missedTarget: missedTarget, swept: swept };
    return G.results;
  }

  function draftOffers() {
    var pool = R.shuffled(R.DRAFT_POOL, G.rng);
    G.draftOffers = pool.slice(0, 3);
    return G.draftOffers;
  }

  // After the stamps: game over, the draft, or straight to the next round.
  function advance() {
    if (G.lives <= 0) {
      G.screen = 'end';
      G.over = { win: false, rating: R.ratingFor(G.score, 0, G.round - 1) };
    } else if (G.round >= 8) {
      G.screen = 'end';
      G.over = { win: true, rating: R.ratingFor(G.score, G.lives, 8) };
    } else {
      G.screen = 'draft';
      draftOffers();
    }
    return G.screen;
  }

  function pickDraft(index) {
    var offer = G.draftOffers[index];
    if (!offer) return null;
    G.deckExtra.push(R.makeCard(offer.rank, offer.suit));
    G.round += 1;
    G.screen = 'playing';
    dealRound();
    return offer;
  }

  window.HOE.state = {
    get: function () { return G; },
    ensure: function () { if (!G) { G = freshState(); dealRound(); } return G; },
    newRun: newRun, dealRound: dealRound, select: select, place: place,
    burn: burn, undo: undo, canResolve: canResolve, resolve: resolve,
    advance: advance, pickDraft: pickDraft, mulberry32: mulberry32
  };
})();
