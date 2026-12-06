/* Tiny WebAudio cue kit: no external audio payload, instant on mobile. */
window.MG = window.MG || {};

MG.AudioFX = (function () {
  var ctx = null;
  var muted = false;

  function ensure() {
    if (muted) return null;
    try {
      if (!ctx) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, duration, type, volume, delay, endFreq) {
    var ac = ensure();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }
    var vol = volume == null ? 0.14 : volume;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  function noise(duration, volume) {
    var ac = ensure();
    if (!ac) return;
    var frames = Math.floor(ac.sampleRate * duration);
    var buffer = ac.createBuffer(1, frames, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    var src = ac.createBufferSource();
    var gain = ac.createGain();
    gain.gain.value = volume || 0.1;
    src.buffer = buffer;
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  var SOUNDS = {
    tap: function () { tone(540, 0.05, 'triangle', 0.08); },
    select: function () { tone(420, 0.05, 'triangle', 0.07); },
    correct: function () { tone(660, 0.09, 'triangle', 0.12); tone(990, 0.12, 'triangle', 0.1, 0.07); },
    wrong: function () { tone(190, 0.22, 'sawtooth', 0.1, 0, 110); },
    crit: function () { tone(880, 0.1, 'square', 0.1, 0, 1400); noise(0.08, 0.05); },
    perfect: function () { tone(988, 0.08, 'square', 0.1); tone(1318, 0.1, 'square', 0.1, 0.07); tone(1760, 0.16, 'square', 0.09, 0.14); },
    miss: function () { tone(220, 0.14, 'sawtooth', 0.07, 0, 120); },
    beam: function () { tone(1200, 0.08, 'sine', 0.1); },
    beamMiss: function () { tone(140, 0.2, 'sawtooth', 0.1, 0, 80); },
    ultimate: function () { tone(1400, 0.28, 'sawtooth', 0.09, 0, 220); noise(0.3, 0.08); },
    guard: function () { tone(300, 0.1, 'square', 0.09); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.12, i * 0.1); }); },
    lose: function () { [330, 262, 196].forEach(function (f, i) { tone(f, 0.2, 'sawtooth', 0.09, i * 0.15); }); },
    coin: function () { tone(1046, 0.06, 'square', 0.08); tone(1568, 0.1, 'square', 0.08, 0.06); },
    unlock: function () { tone(784, 0.08, 'triangle', 0.1); tone(1046, 0.14, 'triangle', 0.1, 0.08); },
  };

  return {
    unlock: function () { ensure(); },
    setMuted: function (value) { muted = !!value; if (!muted) ensure(); },
    isMuted: function () { return muted; },
    play: function (name) {
      if (muted) return;
      var fn = SOUNDS[name];
      if (fn) {
        try { fn(); } catch (e) { /* audio must never break a battle */ }
      }
    },
  };
})();
