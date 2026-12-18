/* House of Embers — rules.js
   The pure card mathematics: deck, lane totals, Ember streaks,
   face-card tools, round twists and scoring. No DOM in here, so the
   self-test and the balance bot can drive the exact same rules. */
(function () {
  'use strict';

  var SUITS = ['H', 'D', 'S']; // hearts, diamonds, spades — three suits, so streaks ignite often
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var LANE_NAMES = ['Ember', 'Ash', 'Hearth'];

  // Eight rounds: score target, the dealer's three totals, and the house twist.
  // caps[i] is lane i's ceiling; hidden[i] is [lo, hi] for a face-down dealer card.
  var ROUNDS = [
    { target: 30,  dealer: [11, 13, 12], caps: [21, 21, 21], hidden: [null, null, null], twist: 'Beat the dealer in every lane' },
    { target: 40,  dealer: [12, 13, 12], caps: [21, 21, 21], hidden: [null, null, null], twist: 'The house leans in' },
    { target: 52,  dealer: [13, 14, 13], caps: [21, 19, 21], hidden: [null, null, null], twist: 'Ash lane cap drops to 19' },
    { target: 64,  dealer: [14, 14, 11], caps: [21, 21, 21], hidden: [null, null, [2, 6]], twist: 'Hearth dealer hides a card (+2 to +6)' },
    { target: 76,  dealer: [14, 15, 11], caps: [21, 19, 21], hidden: [null, null, [2, 6]], twist: 'Ash cap 19 · Hearth hides a card' },
    { target: 90,  dealer: [15, 15, 15], caps: [19, 21, 19], hidden: [null, null, null], twist: 'Outer lanes capped at 19' },
    { target: 105, dealer: [16, 14, 16], caps: [21, 18, 21], hidden: [null, null, null], twist: 'Ash lane cap drops to 18' },
    { target: 125, dealer: [15, 12, 15], caps: [20, 20, 20], hidden: [null, [2, 7], null], twist: 'Every cap 20 · Ash hides a card (+2 to +7)' }
  ];

  // Cards the house offers between rounds; the pick joins the deck for good.
  var DRAFT_POOL = [
    { rank: '0',  suit: 'W', name: 'Wild Ember', blurb: 'Worth 0, counts as every suit. Completes an Ember streak anywhere.' },
    { rank: '-3', suit: 'N', name: 'Ash',        blurb: 'Worth −3. Cools a lane that is about to bust.' },
    { rank: 'Q',  suit: 'H', name: 'Shield Queen', blurb: 'If her lane busts, the total clamps to the cap instead.' },
    { rank: 'K',  suit: 'S', name: 'Ember King', blurb: 'His lane scores double. Two kings, four times.' },
    { rank: '2',  suit: 'W', name: 'Spark',      blurb: 'Worth 2, counts as every suit. A small push that still feeds the streak.' },
    { rank: 'J',  suit: 'D', name: 'Swap Jack',  blurb: 'Worth 0. Sends the lane\u2019s last card back to your hand.' }
  ];

  var uid = 1;
  function makeCard(rank, suit) {
    return { id: uid++, rank: rank, suit: suit };
  }
  function cardLabel(card) {
    var suitName = { H: 'hearts', D: 'diamonds', S: 'spades', W: 'wild', N: 'ash' }[card.suit];
    return card.rank + ' of ' + suitName;
  }
  function isRed(card) { return card.suit === 'H' || card.suit === 'D'; }

  // Face cards are tools worth 0; the ace is handled in laneTotal.
  function baseValue(card) {
    if (card.rank === 'A') return 1;
    if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 0;
    return parseInt(card.rank, 10); // '0', '-3', '2'..'10'
  }

  function buildDeck() {
    var deck = [];
    SUITS.forEach(function (suit) {
      RANKS.forEach(function (rank) { deck.push(makeCard(rank, suit)); });
    });
    return deck;
  }

  function shuffled(cards, rng) {
    var out = cards.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  // Total of a lane against its cap. Aces stretch to 11 while that still fits.
  function laneTotal(cards, cap) {
    var total = 0, aces = 0;
    cards.forEach(function (c) {
      total += baseValue(c);
      if (c.rank === 'A') aces++;
    });
    var soft = false;
    while (aces > 0 && total + 10 <= cap) { total += 10; aces--; soft = true; }
    return { total: total, soft: soft, bust: total > cap };
  }

  // Three or more of one suit ignite the Ember. Wild cards join the best suit.
  function emberSuit(cards) {
    var counts = { H: 0, D: 0, S: 0 }, wilds = 0;
    cards.forEach(function (c) {
      if (c.suit === 'W') wilds++;
      else if (counts[c.suit] !== undefined) counts[c.suit]++;
    });
    var best = null;
    SUITS.forEach(function (s) {
      if (counts[s] + wilds >= 3 && (best === null || counts[s] > counts[best])) best = s;
    });
    return best; // null when no streak
  }

  function countRank(cards, rank) {
    return cards.filter(function (c) { return c.rank === rank; }).length;
  }

  // Full verdict for one lane at resolve time (dealerTotal already includes
  // any hidden card). A shield queen clamps a bust down to the cap, once.
  function scoreLane(cards, cap, dealerTotal) {
    var read = laneTotal(cards, cap);
    var shielded = false, total = read.total;
    if (read.bust && countRank(cards, 'Q') > 0) {
      total = cap; shielded = true;
    }
    var bust = total > cap;
    var ember = emberSuit(cards);
    var kings = countRank(cards, 'K');
    var multiplier = (ember ? 2 : 1) * Math.pow(2, kings);
    var exact = !bust && total === cap;
    var outcome, points = 0;
    if (bust) outcome = 'bust';
    else if (total > dealerTotal) outcome = 'win';
    else if (total === dealerTotal) outcome = 'push';
    else outcome = 'lose';
    // A winning lane scores its total (multiplied) and takes the dealer's
    // chips — the stronger the house total you beat, the more it pays.
    if (outcome === 'win') points = total * multiplier + (exact ? 5 : 0) + dealerTotal;
    if (outcome === 'push') points = Math.floor(total / 2);
    return {
      total: total, rawTotal: read.total, soft: read.soft, bust: bust,
      shielded: shielded, ember: ember, kings: kings, multiplier: multiplier,
      exact: exact, outcome: outcome, points: points
    };
  }

  // What placing `card` into a lane would do — drives the preview ghost.
  function previewPlacement(laneCards, card, cap, dealerShown) {
    var after = laneCards.concat([card]);
    var read = laneTotal(after, cap);
    var shielded = read.bust && countRank(after, 'Q') > 0;
    var total = shielded ? cap : read.total;
    var ember = emberSuit(after);
    var kings = countRank(after, 'K');
    return {
      total: total, bust: total > cap, shielded: shielded,
      ember: ember, kings: kings, exact: total === cap,
      beatsDealer: total <= cap && total > dealerShown,
      swapBack: card.rank === 'J' && laneCards.length > 1 &&
        laneCards[laneCards.length - 1].rank !== 'J'
        ? laneCards[laneCards.length - 1] : null
    };
  }

  // Two face-up dealer cards that honestly add up to the shown total.
  function dealerFaceCards(total, rng) {
    var first = Math.max(2, Math.min(10, total - 2 - Math.floor(rng() * 4)));
    var second = total - first;
    if (second > 11) { second = 11; first = total - second; }
    if (second < 2) { second = 2; first = total - second; }
    function rankOf(v) { return v === 11 ? 'A' : String(v); }
    return [makeCard(rankOf(first), SUITS[Math.floor(rng() * 3)]),
            makeCard(rankOf(second), SUITS[Math.floor(rng() * 3)])];
  }

  function ratingFor(score, livesLeft, roundsSurvived) {
    if (roundsSurvived < 8) return roundsSurvived >= 6 ? 'C' : 'D';
    if (score >= 850 && livesLeft >= 2) return 'S';
    if (score >= 760) return 'A';
    if (score >= 640) return 'B';
    return 'C';
  }

  window.HOE = window.HOE || {};
  window.HOE.rules = {
    SUITS: SUITS, RANKS: RANKS, LANE_NAMES: LANE_NAMES, ROUNDS: ROUNDS,
    DRAFT_POOL: DRAFT_POOL, makeCard: makeCard, cardLabel: cardLabel,
    isRed: isRed, baseValue: baseValue, buildDeck: buildDeck,
    shuffled: shuffled, laneTotal: laneTotal, emberSuit: emberSuit,
    countRank: countRank, scoreLane: scoreLane,
    previewPlacement: previewPlacement, dealerFaceCards: dealerFaceCards,
    ratingFor: ratingFor
  };
})();
