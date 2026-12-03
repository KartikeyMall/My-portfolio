import type { CelestialId } from '../data/portfolioData';

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let reverbNode: ConvolverNode | null = null;

function createSpaceImpulse(ctx: AudioContext, duration = 1.4, decay = 2.8): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Smooth early fade-in to avoid metallic pre-ringing, followed by warm exponential tail
      const fadeIn = Math.min(1, i / (sampleRate * 0.018));
      const envelope = fadeIn * Math.pow(1 - t, decay);
      data[i] = (Math.random() * 2 - 1) * envelope * 0.45;
    }
  }
  return impulse;
}

function getAudioEngine(): { ctx: AudioContext; destination: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  if (!masterBus) {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1650, audioCtx.currentTime);
    filter.Q.setValueAtTime(0.6, audioCtx.currentTime);

    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.7, audioCtx.currentTime);

    const dryGain = audioCtx.createGain();
    dryGain.gain.setValueAtTime(0.68, audioCtx.currentTime);

    const wetGain = audioCtx.createGain();
    wetGain.gain.setValueAtTime(0.36, audioCtx.currentTime);

    reverbNode = audioCtx.createConvolver();
    reverbNode.buffer = createSpaceImpulse(audioCtx);

    filter.connect(dryGain);
    filter.connect(reverbNode);
    reverbNode.connect(wetGain);

    dryGain.connect(master);
    wetGain.connect(master);
    master.connect(audioCtx.destination);

    masterBus = createEntryGain(audioCtx, filter);
  }

  return { ctx: audioCtx, destination: masterBus };
}

function createEntryGain(ctx: AudioContext, target: AudioNode): GainNode {
  const entry = ctx.createGain();
  entry.gain.setValueAtTime(1.0, ctx.currentTime);
  entry.connect(target);
  return entry;
}

interface ChordNote {
  freq: number;
  delay: number;
  duration: number;
  gain: number;
  detune?: number;
}

// Warm ambient Lydian / suspended voicings per celestial body
const CELESTIAL_VOICINGS: Record<CelestialId, ChordNote[]> = {
  about: [
    // Deep radiant solar swell (D3 - A3 - E4)
    { freq: 146.83, delay: 0.0, duration: 1.55, gain: 0.048, detune: -3 },
    { freq: 220.0, delay: 0.045, duration: 1.4, gain: 0.032, detune: 3 },
    { freq: 329.63, delay: 0.095, duration: 1.25, gain: 0.022, detune: -2 },
  ],
  projects: [
    // Crystalline major-9 shimmer (E4 - B4 - F#5)
    { freq: 329.63, delay: 0.0, duration: 1.15, gain: 0.036, detune: -2 },
    { freq: 493.88, delay: 0.055, duration: 1.05, gain: 0.024, detune: 3 },
    { freq: 739.99, delay: 0.11, duration: 0.95, gain: 0.012, detune: 0 },
  ],
  skills: [
    // Airy glass harmonic (G4 - D5 - A5)
    { freq: 392.0, delay: 0.0, duration: 1.1, gain: 0.034, detune: -2 },
    { freq: 587.33, delay: 0.05, duration: 1.0, gain: 0.02, detune: 3 },
    { freq: 880.0, delay: 0.1, duration: 0.85, gain: 0.01, detune: 0 },
  ],
  experience: [
    // Warm mellow fifth (C4 - G4 - D5)
    { freq: 261.63, delay: 0.0, duration: 1.25, gain: 0.04, detune: -3 },
    { freq: 392.0, delay: 0.055, duration: 1.15, gain: 0.026, detune: 2 },
    { freq: 587.33, delay: 0.11, duration: 1.0, gain: 0.014, detune: 0 },
  ],
  contact: [
    // Open inviting beacon bell (A4 - E5)
    { freq: 440.0, delay: 0.0, duration: 1.15, gain: 0.03, detune: -2 },
    { freq: 659.25, delay: 0.065, duration: 1.05, gain: 0.018, detune: 3 },
  ],
};

function scheduleSoftVoice(
  ctx: AudioContext,
  destination: AudioNode,
  startTime: number,
  note: ChordNote
) {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const voiceGain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(note.freq, startTime);
  if (note.detune) {
    osc.detune.setValueAtTime(note.detune, startTime);
  }

  // Gentle octave-below sine warmth at low level instead of harsh triangle harmonics
  sub.type = 'sine';
  sub.frequency.setValueAtTime(note.freq * 0.5, startTime);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.28, startTime);

  // Soft pad-like attack (32ms) and smooth exponential tail
  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(note.gain, startTime + 0.032);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + note.duration);

  osc.connect(voiceGain);
  sub.connect(subGain);
  subGain.connect(voiceGain);
  voiceGain.connect(destination);

  osc.start(startTime);
  sub.start(startTime);
  osc.stop(startTime + note.duration + 0.05);
  sub.stop(startTime + note.duration + 0.05);
}

export function playCelestialChime(id: CelestialId, enabled: boolean) {
  if (!enabled) return;
  const engine = getAudioEngine();
  if (!engine) return;

  try {
    const { ctx, destination } = engine;
    const now = ctx.currentTime;
    const notes = CELESTIAL_VOICINGS[id] ?? CELESTIAL_VOICINGS.projects;

    for (const note of notes) {
      scheduleSoftVoice(ctx, destination, now + note.delay, note);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function playPulseTone(enabled: boolean, isAlert = false) {
  if (!enabled) return;
  const engine = getAudioEngine();
  if (!engine) return;

  try {
    const { ctx, destination } = engine;
    const now = ctx.currentTime;

    // Soft glass sonar pulse for Pipeline Digital Twin telemetry toggle
    const freqs = isAlert ? [392.0, 329.63] : [329.63, 493.88];
    freqs.forEach((freq, idx) => {
      scheduleSoftVoice(ctx, destination, now + idx * 0.065, {
        freq,
        delay: 0,
        duration: 0.45,
        gain: 0.024,
        detune: idx === 0 ? -2 : 2,
      });
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function playSoundToggleConfirm() {
  const engine = getAudioEngine();
  if (!engine) return;

  try {
    const { ctx, destination } = engine;
    const now = ctx.currentTime;
    scheduleSoftVoice(ctx, destination, now, {
      freq: 392.0,
      delay: 0,
      duration: 0.5,
      gain: 0.022,
    });
    scheduleSoftVoice(ctx, destination, now + 0.06, {
      freq: 587.33,
      delay: 0,
      duration: 0.65,
      gain: 0.016,
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function playAsteroidCatch(enabled: boolean) {
  if (!enabled) return;
  const engine = getAudioEngine();
  if (!engine) return;

  try {
    const { ctx, destination } = engine;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.25);
  } catch {
    // Ignore audio context restrictions
  }
}

export function playAsteroidImpact(enabled: boolean, isStar = false) {
  if (!enabled) return;
  const engine = getAudioEngine();
  if (!engine) return;

  try {
    const { ctx, destination } = engine;
    const now = ctx.currentTime;

    // 1. Deep resonant cosmic thud (sub-bass pitch drop)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isStar ? 145 : 118, now);
    subOsc.frequency.exponentialRampToValueAtTime(isStar ? 42 : 36, now + 0.45);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(isStar ? 0.14 : 0.12, now + 0.014);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    subOsc.connect(subGain);
    subGain.connect(destination);
    subOsc.start(now);
    subOsc.stop(now + 0.7);

    // 2. Filtered debris crackle burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 2.2);
      output[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(isStar ? 680 : 480, now);
    noiseFilter.Q.setValueAtTime(1.1, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.065, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(destination);
    noise.start(now);

    // 3. Soft shimmering harmonic tail
    scheduleSoftVoice(ctx, destination, now + 0.03, {
      freq: isStar ? 293.66 : 220.0,
      delay: 0,
      duration: 0.9,
      gain: 0.022,
    });
    scheduleSoftVoice(ctx, destination, now + 0.07, {
      freq: isStar ? 440.0 : 329.63,
      delay: 0,
      duration: 0.85,
      gain: 0.015,
    });
  } catch {
    // Ignore audio context restrictions
  }
}
