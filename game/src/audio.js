// audio.js — every sound is synthesised with WebAudio; no audio files are loaded.
export function createAudio() {
  let context = null;
  let crowdGain = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      // A low bed of filtered noise: the crowd murmur that runs under play.
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = context.createGain();
      crowdGain.gain.value = 0.018;
      noise.connect(filter).connect(crowdGain).connect(context.destination);
      noise.start();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function noiseBurst(duration, volume, frequency) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() {
      ensureContext();
    },
    kick() {
      tone(140, 0.12, 'sine', 0.35, 55);
      noiseBurst(0.08, 0.25, 900);
    },
    pass() {
      tone(220, 0.08, 'triangle', 0.18, 160);
    },
    bounce() {
      tone(90, 0.06, 'sine', 0.12, 60);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i++) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.08), i * 340);
      }
    },
    goalCheer() {
      if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.16, context.currentTime + 0.15);
      noiseBurst(1.6, 0.5, 1100);
      tone(523, 0.5, 'triangle', 0.12);
      tone(659, 0.5, 'triangle', 0.12);
      tone(784, 0.7, 'triangle', 0.14);
      setTimeout(() => {
        if (crowdGain) crowdGain.gain.linearRampToValueAtTime(0.018, context.currentTime + 1.2);
      }, 1800);
    },
    toggleMute() {
      muted = !muted;
      if (crowdGain && context) crowdGain.gain.value = muted ? 0 : 0.018;
      return muted;
    },
  };
}
