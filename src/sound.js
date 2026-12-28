let ctx = null;
let enabled = false;
let humOsc = null;
let humGain = null;

function ensureContext() {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  ctx = new AudioCtx();
  return ctx;
}

function tone(freq, duration, type = 'sine', volume = 0.04, slideTo = null) {
  if (!enabled) return;
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export const sound = {
  isEnabled: () => enabled,
  setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      if (humGain && ctx) humGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      return;
    }
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    if (!humOsc) {
      humOsc = audio.createOscillator();
      humGain = audio.createGain();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 60;
      humGain.gain.value = 0;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 130;
      humOsc.connect(filter).connect(humGain).connect(audio.destination);
      humOsc.start();
    }
    humGain.gain.setTargetAtTime(0.006, audio.currentTime, 0.2);
  },
  key() {
    tone(920 + Math.random() * 180, 0.018, 'square', 0.012, 420);
  },
  hover() {
    tone(660, 0.045, 'sine', 0.025, 880);
  },
  launch() {
    tone(440, 0.11, 'triangle', 0.045, 880);
    setTimeout(() => tone(880, 0.09, 'sine', 0.03, 1320), 70);
  },
};
