// All sound is synthesized with WebAudio: no audio files, no network.
// A tiny synth: short blips and sweeps for game events, plus a quiet ambient
// pad with slow plucked notes that runs while the game is open. The context
// is created on the first user gesture, so browsers never block it.

const PENTATONIC = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let padNodes = null;
  let pluckTimer = 0;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      startPad();
      return true;
    } catch {
      return false;
    }
  }

  /** Resume after a gesture (browsers start the context suspended). */
  function unlock() {
    if (ensure() && context.state === 'suspended') void context.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noiseBurst(dur, vol, cutoff) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function startPad() {
    // Two detuned low sines through a slow-breathing gain: the night hum.
    const gain = context.createGain();
    gain.gain.value = 0.05;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const oscA = context.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 110;
    const oscB = context.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 110.7;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    oscA.start();
    oscB.start();
    lfo.start();
    padNodes = { oscA, oscB, lfo };
  }

  /** A soft plucked note now and then, walking the pentatonic scale. */
  function tickPluck(dt, playing) {
    if (!ensure() || muted || !playing) return;
    pluckTimer -= dt;
    if (pluckTimer > 0) return;
    pluckTimer = 2.2 + Math.random() * 1.6;
    const note = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
    tone(note, 1.4, 'triangle', 0.05);
    tone(note * 2, 0.9, 'sine', 0.02);
  }

  return {
    unlock,
    tickPluck,
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** Pickup blip, rising in pitch with the combo multiplier. */
    pickup(combo) {
      const step = Math.min(combo, 8);
      tone(520 * (1 + step * 0.09), 0.14, 'sine', 0.22);
      tone(780 * (1 + step * 0.09), 0.1, 'triangle', 0.1);
    },
    /** A hot ember (near a shade) pays more and chimes brighter. */
    hotPickup(combo) {
      const step = Math.min(combo, 8);
      tone(660 * (1 + step * 0.08), 0.16, 'sine', 0.24);
      tone(990 * (1 + step * 0.08), 0.2, 'triangle', 0.14);
      tone(1320, 0.24, 'sine', 0.08);
    },
    /** The flare: a whoosh of filtered noise over a falling tone. */
    flare() {
      noiseBurst(0.35, 0.3, 1400);
      tone(320, 0.3, 'sine', 0.2, 70);
    },
    /** A shade bursts in the flare: a short pop. */
    shadePop() {
      tone(240, 0.12, 'square', 0.1, 60);
    },
    /** Losing a life: a low thud and a dissonant sting. */
    hit() {
      tone(140, 0.3, 'sawtooth', 0.22, 55);
      tone(148, 0.3, 'sawtooth', 0.14, 58);
      noiseBurst(0.18, 0.2, 500);
    },
    /** A new wave: a rising three-note fanfare. */
    waveUp() {
      tone(392, 0.12, 'triangle', 0.18);
      setTimeout(() => tone(523.25, 0.12, 'triangle', 0.18), 90);
      setTimeout(() => tone(659.25, 0.22, 'triangle', 0.2), 180);
    },
    /** Game over: four descending notes. */
    gameOver() {
      const notes = [392, 329.63, 261.63, 196];
      notes.forEach((note, i) => setTimeout(() => tone(note, 0.3, 'triangle', 0.18), i * 160));
    },
    start() {
      tone(523.25, 0.12, 'triangle', 0.18);
      setTimeout(() => tone(783.99, 0.18, 'triangle', 0.18), 100);
    },
  };
}
