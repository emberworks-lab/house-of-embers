/* House of Embers — render.js
   Paints the state onto the felt: dealer piles, the three lanes with
   their preview ghosts, the hand, the HUD and the overlays. Cards are
   pure DOM with inline SVG suits — legible at thumbnail size, no images. */
(function () {
  'use strict';
  var R = window.HOE.rules;
  var S = window.HOE.state;

  var SUIT_PATHS = {
    H: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
    D: 'M12 1.8l6.4 10.2L12 22.2 5.6 12z',
    S: 'M12 2C9.2 6.8 4 10.4 4 14.4c0 2.9 2.2 4.7 4.7 4.7 1.2 0 2.3-.5 3.1-1.3-.3 1.6-1 2.9-2.2 4.2h4.8c-1.2-1.3-1.9-2.6-2.2-4.2.8.8 1.9 1.3 3.1 1.3 2.5 0 4.7-1.8 4.7-4.7C20 10.4 14.8 6.8 12 2z',
    W: 'M12 2c.9 3.6-3.2 5.2-3.2 8.8a3.2 3.2 0 006.4 0c0-1.3-.6-2.4-1.3-3.4C16 8.9 17.4 11 17.4 13.8a5.4 5.4 0 11-10.8 0C6.6 8.9 10.8 6.9 12 2z',
    N: 'M5 18c2-1 4-1 6 0s4 1 6 0l-1.2 2.4c-1.6.7-3.2.7-4.8 0s-3.2-.7-4.8 0zM8.5 13.5a1.8 1.8 0 103.6 0 1.8 1.8 0 00-3.6 0zM13.5 10a1.4 1.4 0 102.8 0 1.4 1.4 0 00-2.8 0z'
  };
  var SUIT_GLYPH = { H: '\u2665', D: '\u2666', S: '\u2660', W: 'wild', N: 'ash' };
  var CARD_TAGS = {
    K: ['DOUBLE', 'brass'], Q: ['SHIELD', 'green'], J: ['SWAP', ''],
    '0': ['WILD', ''], '-3': ['ASH', 'ash'], A: ['1 / 11', 'brass']
  };

  function suitSvg(suit) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SUIT_PATHS[suit] +
      '" fill="currentColor"/></svg>';
  }
  function flameSvg(lit) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SUIT_PATHS.W +
      '" fill="' + (lit ? '#ff8a3d' : '#3d4a40') + '"/></svg>';
  }
  // Tiny deterministic tilt so cards sit like real cards, not spreadsheet cells.
  function tiltOf(card) { return (((card.id * 37) % 33) - 16) / 10; }

  function cardEl(card, opts) {
    opts = opts || {};
    var el = document.createElement('div');
    el.className = 'card' + (R.isRed(card) ? ' red' : '') +
      (card.suit === 'W' ? ' wild' : '') + (opts.starter ? ' starter' : '') +
      (opts.anim ? ' ' + opts.anim : '');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', R.cardLabel(card));
    if (opts.tilt !== false) el.style.transform = 'rotate(' + tiltOf(card) + 'deg)';
    var tag = CARD_TAGS[card.rank];
    if (card.rank === '2' && card.suit === 'W') tag = ['SPARK', ''];
    el.innerHTML =
      '<div class="corner"><span class="rank">' + card.rank + '</span>' + suitSvg(card.suit) + '</div>' +
      '<div class="pip">' + suitSvg(card.suit) + '</div>' +
      (tag ? '<div class="tag ' + tag[1] + '">' + tag[0] + '</div>'
           : '<div class="corner flip"><span class="rank">' + card.rank + '</span>' + suitSvg(card.suit) + '</div>');
    return el;
  }

  function faceDownEl() {
    var el = document.createElement('div');
    el.className = 'card face-down';
    el.innerHTML = '<div class="pip">?</div>';
    return el;
  }

  function $(id) { return document.getElementById(id); }

  function renderHud(G) {
    var cfg = R.ROUNDS[G.round - 1];
    $('hud-round').innerHTML = G.round + ' <small>/ 8</small>';
    $('hud-score').textContent = G.score;
    $('hud-target').innerHTML = cfg.target +
      (G.results ? ' <small>· got ' + G.roundScore + '</small>' : '');
    var flames = '';
    for (var i = 0; i < 3; i++) flames += flameSvg(i < G.lives);
    $('lives').innerHTML = flames;
  }

  function renderDealer(G) {
    var row = $('dealer-row');
    row.innerHTML = '';
    G.lanes.forEach(function (lane) {
      var cell = document.createElement('div');
      cell.className = 'dealer-cell';
      var pile = document.createElement('div');
      pile.className = 'dealer-pile';
      lane.dealerCards.forEach(function (c) {
        var el = cardEl(c, { tilt: false });
        pile.appendChild(el);
      });
      if (lane.hiddenRange && !lane.revealed) {
        pile.appendChild(faceDownEl());
      } else if (lane.hiddenRange && lane.revealed) {
        var shown = cardEl(R.makeCard(String(lane.hiddenValue), 'S'),
          { tilt: false, anim: G.resolving ? 'revealed' : '' });
        pile.appendChild(shown);
      }
      var total = document.createElement('div');
      total.className = 'dealer-total';
      if (lane.hiddenRange && !lane.revealed) {
        total.innerHTML = lane.dealer + ' <span class="hidden-part">+ ? (' +
          lane.hiddenRange[0] + '\u2013' + lane.hiddenRange[1] + ')</span>';
      } else {
        total.textContent = lane.dealer + lane.hiddenValue;
      }
      cell.innerHTML = '<div class="dealer-label">Dealer</div>';
      cell.appendChild(pile);
      cell.appendChild(total);
      row.appendChild(cell);
    });
  }

  function ghostText(G, lane) {
    var card = G.hand[G.selected];
    var p = R.previewPlacement(lane.cards, card, lane.cap, lane.dealer);
    if (p.swapBack) {
      return { text: 'swap back ' + p.swapBack.rank + SUIT_GLYPH[p.swapBack.suit], cls: 'good' };
    }
    var text = '\u2192 ' + p.total;
    if (p.bust) return { text: text + '  BUST \u22121 flame', cls: 'bad' };
    if (p.shielded) text += '  SHIELD';
    if (p.ember) text += '  EMBER \u00d72';
    if (p.kings) text += '  K \u00d7' + Math.pow(2, p.kings);
    if (!lane.hiddenRange && p.beatsDealer) {
      var pts = p.total * (p.ember ? 2 : 1) * Math.pow(2, p.kings) +
        (p.exact ? 5 : 0) + lane.dealer;
      text += '  ·  +' + pts;
    } else if (!lane.hiddenRange && p.total === lane.dealer) text += '  ·  push';
    else if (!lane.hiddenRange) text += '  ·  behind ' + lane.dealer;
    else text += '  ·  vs ' + lane.dealer + ' + ?';
    return { text: text, cls: p.beatsDealer ? 'good' : '' };
  }

  function renderLanes(G, stampStage) {
    var wrap = $('lanes');
    wrap.innerHTML = '';
    G.lanes.forEach(function (lane, i) {
      var read = R.laneTotal(lane.cards, lane.cap);
      var result = G.results ? G.results[i] : null;
      var shownTotal = result ? result.total : read.total;
      var el = document.createElement('section');
      el.className = 'lane' + (G.selected >= 0 && !G.resolving ? ' armed' : '') +
        (R.emberSuit(lane.cards) ? ' ember-lit' : '');
      el.dataset.lane = i;
      el.setAttribute('aria-label', lane.name + ' lane, total ' + shownTotal + ' of ' + lane.cap);

      var totalCls = 'lane-total';
      if (result && result.bust) totalCls += ' bust';
      else if (result && result.shielded) totalCls += ' shielded';
      else if (shownTotal === lane.cap) totalCls += ' exact';
      else if (read.bust && !result) totalCls += ' bust';

      var head = document.createElement('div');
      head.className = 'lane-head';
      head.innerHTML =
        '<span class="lane-name">' + lane.name + '</span>' +
        (lane.cap < 21 ? '<span class="cap-seal"><small>CAP</small>' + lane.cap + '</span>' : '') +
        '<span class="' + totalCls + '">' + shownTotal +
        '<small style="font-size:11px;color:var(--text-dim)"> / ' + lane.cap + '</small></span>';
      el.appendChild(head);

      var ghost = document.createElement('div');
      ghost.className = 'ghost';
      if (G.selected >= 0 && !G.resolving && G.screen === 'playing') {
        var g = ghostText(G, lane);
        ghost.textContent = g.text;
        ghost.className += ' show ' + g.cls;
      }
      el.appendChild(ghost);

      var cards = document.createElement('div');
      cards.className = 'lane-cards';
      lane.cards.forEach(function (card, ci) {
        cards.appendChild(cardEl(card, {
          starter: ci === 0,
          anim: card.id === G.justPlaced ? 'placed' : (G.dealtAt ? 'dealt' : '')
        }));
      });
      el.appendChild(cards);

      var foot = document.createElement('div');
      foot.className = 'lane-foot';
      var ember = R.emberSuit(lane.cards);
      var kings = R.countRank(lane.cards, 'K');
      var queens = R.countRank(lane.cards, 'Q');
      if (ember) foot.innerHTML += '<span class="pill ember">' + flameSvg(true).replace('<svg', '<svg width="11" height="11"') + 'Ember \u00d72</span>';
      if (kings) foot.innerHTML += '<span class="pill king">King \u00d7' + Math.pow(2, kings) + '</span>';
      if (queens && !(result && result.shielded)) foot.innerHTML += '<span class="pill shield">Shield ready</span>';
      if (result && result.shielded) foot.innerHTML += '<span class="pill shield">Shield spent \u00b7 clamped</span>';
      var beat = document.createElement('span');
      beat.className = 'pill beat';
      beat.textContent = lane.hiddenRange && !lane.revealed
        ? 'beat ' + lane.dealer + ' + ?'
        : 'beat ' + (lane.dealer + lane.hiddenValue);
      foot.appendChild(beat);
      el.appendChild(foot);

      if (result && stampStage > i) {
        var stamp = document.createElement('div');
        var words = { win: 'WIN +' + result.points, bust: 'BUST', push: 'PUSH +' + result.points, lose: 'OUTRUN' };
        stamp.className = 'stamp slam ' + result.outcome;
        stamp.textContent = words[result.outcome];
        el.appendChild(stamp);
      }
      wrap.appendChild(el);
    });
  }

  function renderHand(G) {
    var hand = $('hand');
    hand.innerHTML = '';
    G.hand.forEach(function (card, i) {
      var slot = document.createElement('div');
      slot.className = 'hand-slot' + (i === G.selected ? ' selected' : '');
      var el = cardEl(card, { tilt: false, anim: G.dealtAt ? 'dealt' : '' });
      el.style.animationDelay = G.dealtAt ? (i * 0.09) + 's' : '';
      el.dataset.hand = i;
      slot.appendChild(el);
      var cap = document.createElement('span');
      cap.className = 'keycap';
      cap.textContent = String(i + 1);
      slot.appendChild(cap);
      hand.appendChild(slot);
    });
    if (!G.hand.length && G.screen === 'playing' && !G.resolving) {
      hand.innerHTML = '<div style="color:var(--text-dim);font-size:14px;padding-bottom:26px">Every card placed. The house is watching.</div>';
    }
    if (!G.hand.length && G.resolving) {
      hand.innerHTML = '<div style="font-family:var(--serif);font-size:30px;letter-spacing:.12em;color:var(--brass);padding-bottom:30px">ROUND ' +
        G.round + ' &nbsp;·&nbsp; <span style="color:var(--ember-hi)">' + G.roundScore + '</span> <small style="font-size:15px;color:var(--text-dim)">/ ' +
        R.ROUNDS[G.round - 1].target + '</small></div>';
    }
  }

  function renderHint(G) {
    var hint = $('hint');
    if (G.screen !== 'playing') { hint.innerHTML = ''; return; }
    if (G.resolving) {
      var s = G.summary || {};
      hint.innerHTML = 'Round ' + G.round + ' scores <b>' + G.roundScore + '</b> of ' +
        R.ROUNDS[G.round - 1].target +
        (s.swept ? ' — a clean sweep, a flame returns' :
         s.missedTarget ? ' — target missed, a flame dies' : ' — target met');
      return;
    }
    if (G.selected >= 0) {
      var card = G.hand[G.selected];
      hint.innerHTML = 'Place the <b>' + card.rank + SUIT_GLYPH[card.suit] + '</b> — lanes preview the result' +
        (G.burnUsed ? '' : ' · <b>B</b> burns it');
    } else if (G.hand.length) {
      hint.innerHTML = G.round === 1 && G.history.length === 0
        ? 'Three of a suit ignite an <b>Ember \u00d72</b>. Pick a card, then a lane.'
        : 'Pick a card, then a lane. <b>' + G.hand.length + '</b> to place' +
          (G.burnUsed ? '' : ' · one burn in hand');
    } else {
      hint.innerHTML = 'Press <b>Enter</b> to resolve the round';
    }
  }

  function renderActions(G) {
    $('btn-burn').disabled = !(G.screen === 'playing' && G.selected >= 0 && !G.burnUsed && !G.resolving);
    $('btn-burn').firstChild.textContent = G.burnUsed ? 'Burned ' : 'Burn ';
    $('btn-undo').disabled = !(G.screen === 'playing' && G.history.length && !G.resolving);
    var resolveBtn = $('btn-resolve');
    resolveBtn.disabled = !S.canResolve();
    resolveBtn.firstChild.textContent = G.resolving ? 'Settling\u2026 ' : 'Resolve ';
  }

  function renderDraft(G) {
    var wrap = $('draft-choices');
    wrap.innerHTML = '';
    G.draftOffers.forEach(function (offer, i) {
      var choice = document.createElement('div');
      choice.className = 'draft-choice';
      choice.dataset.draft = i;
      choice.appendChild(cardEl(R.makeCard(offer.rank, offer.suit), { tilt: false }));
      var p = document.createElement('p');
      p.innerHTML = '<b>' + offer.name + '</b>' + offer.blurb;
      choice.appendChild(p);
      wrap.appendChild(choice);
    });
  }

  function renderEnd(G) {
    if (!G.over) return;
    $('end-title').textContent = G.over.win
      ? 'YOU BANK THE EMBERS' : 'THE HOUSE KEEPS ITS EMBERS';
    $('end-rating').textContent = G.over.rating;
    $('end-score').innerHTML = G.score + ' <small>points · ' +
      (G.over.win ? 'all eight rounds survived' : 'the flames went out in round ' + G.round) + '</small>';
    $('end-sub').textContent = G.over.win
      ? (G.lives >= 3 ? 'Not a flame lost. The dealer bows and reaches for the good bottle.'
         : 'Eight rounds against a house that kept tightening the caps — and you are still warm.')
      : 'Three flames, eight rounds, one house edge. Shuffle up and take the table again.';
  }

  function syncOverlays(G) {
    $('menu').classList.toggle('open', G.screen === 'menu' && !G.howOpen);
    $('how').classList.toggle('open', !!G.howOpen);
    $('pause').classList.toggle('open', !!G.paused && !G.howOpen);
    $('draft').classList.toggle('open', G.screen === 'draft');
    $('end').classList.toggle('open', G.screen === 'end');
  }

  var bannerTimer = null, toastTimer = null;
  function banner(title, sub) {
    var el = $('banner');
    el.innerHTML = title + (sub ? '<small>' + sub + '</small>' : '');
    el.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { el.classList.remove('show'); }, 2100);
  }
  function toast(text) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function renderAll(stampStage) {
    var G = S.ensure();
    renderHud(G);
    renderDealer(G);
    renderLanes(G, stampStage === undefined ? 99 : stampStage);
    renderHand(G);
    renderHint(G);
    renderActions(G);
    if (G.screen === 'draft') renderDraft(G);
    if (G.screen === 'end') renderEnd(G);
    syncOverlays(G);
    G.dealtAt = false;
    G.justPlaced = -1;
  }

  window.HOE.render = {
    all: renderAll, banner: banner, toast: toast,
    cardEl: cardEl, flameSvg: flameSvg, suitGlyph: SUIT_GLYPH
  };
})();
