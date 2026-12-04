// All sound is synthesized live with WebAudio — no audio files, nothing fetched.
// A low drone beds the whole expedition; pings, chimes and a thrust rumble answer the player.
export function makeAudio() {
  let ctx = null;
  let master = null;
  let droneNodes = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      startDrone();
      return true;
    } catch {
      return false;
    }
  }

  function startDrone() {
    // Two detuned low oscillators through a slow-breathing filter: the sound of deep space.
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55.7;
    const o3 = ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = 110.3;
    const g3 = ctx.createGain(); g3.gain.value = 0.25;
    o1.connect(filter); o2.connect(filter); o3.connect(g3); g3.connect(filter);
    filter.connect(gain); gain.connect(master);
    o1.start(); o2.start(); o3.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 140;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
    droneNodes = { gain };
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    click() { tone(660, 0.07, 'square', 0.08); },
    scan() {
      tone(880, 0.5, 'sine', 0.16, 0, 1320);
      tone(1320, 0.4, 'sine', 0.08, 0.08, 1760);
    },
    bearing() {
      tone(520, 0.3, 'sine', 0.14, 0, 780);
      tone(780, 0.35, 'sine', 0.12, 0.12, 1040);
    },
    discovery() {
      // A rising fifth: the sound of something found.
      tone(523, 0.5, 'triangle', 0.16);
      tone(659, 0.5, 'triangle', 0.16, 0.12);
      tone(784, 0.9, 'triangle', 0.18, 0.24);
      tone(1046, 0.7, 'sine', 0.10, 0.36);
    },
    beacon() {
      tone(392, 0.8, 'sine', 0.18);
      tone(523, 0.8, 'sine', 0.18, 0.15);
      tone(659, 0.8, 'sine', 0.18, 0.3);
      tone(784, 1.4, 'sine', 0.2, 0.45);
      tone(1568, 1.0, 'sine', 0.06, 0.6);
    },
    bump() { noiseBurst(0.18, 0.25, 220); tone(90, 0.2, 'sine', 0.2, 0, 55); },
    alarm() { tone(440, 0.25, 'square', 0.07); tone(440, 0.25, 'square', 0.07, 0.3); },
    thrustStart() {
      if (!ctx || muted || thrustNodes) return;
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      const g = ctx.createGain(); g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.1);
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
      thrustNodes = { src, gain: g };
    },
    thrustStop() {
      if (!thrustNodes) return;
      const { src, gain } = thrustNodes;
      thrustNodes = null;
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
      setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 200);
    },
  };
}
