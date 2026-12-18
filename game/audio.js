/* House of Embers — audio.js
   Every sound is synthesized with WebAudio: card flips, the thock of a
   placed card, ember ignition, a bust crack, draft chimes. No audio files,
   so the game stays a handful of offline text files. */
(function () {
  'use strict';

  var ctx = null, master = null, muted = false;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    var rate = ctx.sampleRate;
    var buffer = ctx.createBuffer(1, Math.max(1, rate * seconds), rate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // A short filtered noise burst — the paper of a card.
  function paper(dur, freqFrom, freqTo, gain, delay) {
    if (!ensureContext() || muted) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(freqFrom, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqTo), t + dur);
    var env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + dur * 0.25);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(env); env.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // A pitched tone with a soft pluck envelope.
  function tone(freq, dur, gain, delay, type) {
    if (!ensureContext() || muted) return;
    var t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    var env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(env); env.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  var sounds = {
    deal: function (i) { paper(0.16, 2600, 900, 0.20, (i || 0) * 0.09); },
    select: function () { paper(0.07, 3200, 1800, 0.10); },
    place: function () { paper(0.1, 1500, 420, 0.30); tone(118, 0.12, 0.22, 0, 'triangle'); },
    swap: function () { paper(0.14, 900, 2400, 0.18); paper(0.14, 2400, 900, 0.14, 0.1); },
    burn: function () { paper(0.55, 700, 2400, 0.22); paper(0.4, 1800, 300, 0.12, 0.08); },
    undo: function () { paper(0.1, 1100, 2200, 0.12); },
    ember: function () {
      paper(0.7, 500, 3400, 0.20);
      tone(523.25, 0.5, 0.10, 0.05); tone(783.99, 0.6, 0.10, 0.14); tone(1046.5, 0.8, 0.09, 0.24);
    },
    shield: function () { tone(392, 0.4, 0.12); tone(587.33, 0.55, 0.12, 0.09); },
    bust: function () { paper(0.22, 900, 160, 0.34); tone(82, 0.4, 0.26, 0, 'triangle'); },
    winLane: function (i) { tone(440 * Math.pow(1.335, i || 0), 0.45, 0.13); paper(0.12, 2000, 900, 0.10); },
    push: function () { tone(330, 0.3, 0.09); },
    loseLane: function () { tone(196, 0.45, 0.12, 0, 'triangle'); },
    chime: function () { tone(880, 0.6, 0.10); tone(1318.5, 0.8, 0.08, 0.1); },
    draft: function () { tone(659.25, 0.5, 0.11); tone(987.77, 0.7, 0.10, 0.11); paper(0.2, 2400, 1100, 0.12, 0.05); },
    fanfare: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.9, 0.13, i * 0.16); });
      paper(1.1, 600, 3200, 0.14, 0.1);
    },
    dirge: function () {
      [392, 370, 349.23, 311.13].forEach(function (f, i) { tone(f, 0.9, 0.12, i * 0.34, 'triangle'); });
    },
    click: function () { tone(740, 0.07, 0.06); }
  };

  window.HOE = window.HOE || {};
  window.HOE.audio = {
    play: function (name, arg) { if (sounds[name]) sounds[name](arg); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    unlock: function () { ensureContext(); }
  };
})();
