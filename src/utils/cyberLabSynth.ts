export type IntroPresetId = 'stealth' | 'emerald' | 'overclock';

export interface IntroPreset {
  id: IntroPresetId;
  name: string;
  tagline: string;
  bpm: number;
  rootHz: number;
  durationSec: number;
  cutoffPeak: number;
  arpPattern: number[]; // semitone offsets from rootHz
}

export const INTRO_PRESETS: Record<IntroPresetId, IntroPreset> = {
  stealth: {
    id: 'stealth',
    name: 'Stealth Boot',
    tagline: 'Deep minimal pulse & quiet terminal chimes',
    bpm: 92,
    rootHz: 73.42, // D2
    durationSec: 14,
    cutoffPeak: 1400,
    arpPattern: [0, 7, 10, 12, 15, 12, 10, 7],
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Grid',
    tagline: 'Signature DRACO10101 synthwave cyber-lab anthem',
    bpm: 112,
    rootHz: 73.42, // D2
    durationSec: 14,
    cutoffPeak: 2800,
    arpPattern: [0, 3, 7, 10, 12, 15, 12, 10, 7, 3, 5, 12],
  },
  overclock: {
    id: 'overclock',
    name: 'Overclock',
    tagline: 'High-energy 128 BPM arpeggio & impact drop',
    bpm: 128,
    rootHz: 65.41, // C2
    durationSec: 13,
    cutoffPeak: 3800,
    arpPattern: [0, 12, 7, 15, 10, 12, 19, 15, 12, 7, 3, 10],
  },
};

export interface IntroOptions {
  presetId: IntroPresetId;
  volume: number; // 0..1
  energy: number; // 0.5..1.5 multiplier on brightness/drive
  delayDepth: number; // 0..0.75
  voiceEnabled: boolean;
  voicePhrase: string;
}

export interface BootStage {
  atSec: number;
  label: string;
  detail: string;
}

export function getBootStages(durationSec: number, phrase: string): BootStage[] {
  const s = durationSec / 14;
  return [
    { atSec: 0, label: 'POWER_RAIL', detail: 'Sub-bass oscillator & noise gate engaged' },
    { atSec: +(2.6 * s).toFixed(1), label: 'CORE_SYNC', detail: 'Loopback telemetry pulse synchronized' },
    { atSec: +(5.4 * s).toFixed(1), label: 'ARP_MATRIX', detail: 'Emerald synth bus sweeping open' },
    { atSec: +(7.6 * s).toFixed(1), label: 'VOICE_CUE', detail: phrase.trim() || 'Initializing DRACO10101 CyberLab' },
    { atSec: +(10.8 * s).toFixed(1), label: 'LOCK_IN', detail: 'D-minor 9th chord cadence & verification chime' },
    { atSec: +(12.8 * s).toFixed(1), label: 'READY', detail: 'Workspace online — awaiting operator input' },
  ];
}

function semitoneToHz(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(2, semitones / 12);
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleIntroGraph(
  ctx: BaseAudioContext,
  destination: AudioNode,
  opts: IntroOptions,
  startTime: number
): { durationSec: number } {
  const preset = INTRO_PRESETS[opts.presetId];
  const duration = preset.durationSec;
  const beatSec = 60 / preset.bpm;
  const sixteenth = beatSec / 4;
  const energy = Math.min(1.5, Math.max(0.5, opts.energy));
  const delayWet = Math.min(0.75, Math.max(0, opts.delayDepth));
  const noiseBuffer = createNoiseBuffer(ctx, 2.0);

  // Master bus with gentle limiter-like dynamics compressor
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.linearRampToValueAtTime(Math.min(1, Math.max(0.05, opts.volume)) * 0.85, startTime + 0.12);
  masterGain.gain.setValueAtTime(Math.min(1, Math.max(0.05, opts.volume)) * 0.85, startTime + duration - 1.8);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-16, startTime);
  comp.knee.setValueAtTime(12, startTime);
  comp.ratio.setValueAtTime(5, startTime);
  comp.attack.setValueAtTime(0.008, startTime);
  comp.release.setValueAtTime(0.18, startTime);

  masterGain.connect(comp);
  comp.connect(destination);

  // Stereo delay send for synth arpeggio & chimes
  const delaySend = ctx.createGain();
  delaySend.gain.setValueAtTime(delayWet, startTime);
  const delayNode = ctx.createDelay(1.0);
  delayNode.delayTime.setValueAtTime(beatSec * 0.75, startTime);
  const delayFb = ctx.createGain();
  delayFb.gain.setValueAtTime(0.38, startTime);
  const delayTone = ctx.createBiquadFilter();
  delayTone.type = 'lowpass';
  delayTone.frequency.setValueAtTime(2200, startTime);

  delaySend.connect(delayNode);
  delayNode.connect(delayTone);
  delayTone.connect(delayFb);
  delayFb.connect(delayNode);
  delayTone.connect(masterGain);

  // 1. Sub-bass & analog drone bed
  const subOsc = ctx.createOscillator();
  subOsc.type = 'triangle';
  subOsc.frequency.setValueAtTime(preset.rootHz, startTime);
  subOsc.frequency.setValueAtTime(preset.rootHz, startTime + duration * 0.55);
  subOsc.frequency.exponentialRampToValueAtTime(preset.rootHz * 1.1892, startTime + duration * 0.58); // minor 3rd lift
  subOsc.frequency.exponentialRampToValueAtTime(preset.rootHz, startTime + duration * 0.76);

  const droneSaw = ctx.createOscillator();
  droneSaw.type = 'sawtooth';
  droneSaw.frequency.setValueAtTime(preset.rootHz * 2, startTime);
  droneSaw.detune.setValueAtTime(6, startTime);

  const droneFilter = ctx.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.Q.setValueAtTime(3.2, startTime);
  droneFilter.frequency.setValueAtTime(140, startTime);
  droneFilter.frequency.exponentialRampToValueAtTime(preset.cutoffPeak * 0.45 * energy, startTime + duration * 0.52);
  droneFilter.frequency.exponentialRampToValueAtTime(preset.cutoffPeak * 0.85 * energy, startTime + duration * 0.76);
  droneFilter.frequency.exponentialRampToValueAtTime(180, startTime + duration);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.0001, startTime);
  subGain.gain.exponentialRampToValueAtTime(0.32, startTime + 1.4);
  subGain.gain.setValueAtTime(0.28, startTime + duration * 0.78);
  subGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration - 0.1);

  const droneGain = ctx.createGain();
  droneGain.gain.setValueAtTime(0.0001, startTime);
  droneGain.gain.exponentialRampToValueAtTime(0.14 * energy, startTime + 2.2);
  // Subtle duck around voice cue
  droneGain.gain.linearRampToValueAtTime(0.075, startTime + duration * 0.54);
  droneGain.gain.linearRampToValueAtTime(0.16 * energy, startTime + duration * 0.76);
  droneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration - 0.1);

  subOsc.connect(subGain);
  subGain.connect(masterGain);

  droneSaw.connect(droneFilter);
  droneFilter.connect(droneGain);
  droneGain.connect(masterGain);

  subOsc.start(startTime);
  droneSaw.start(startTime);
  subOsc.stop(startTime + duration);
  droneSaw.stop(startTime + duration);

  // 2. Telemetry boot clicks (first 2.8s)
  for (let i = 0; i < 8; i++) {
    const t = startTime + 0.25 + i * 0.3;
    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'square';
    const pitch = i % 2 === 0 ? 1180 : 1560;
    clickOsc.frequency.setValueAtTime(pitch + i * 65, t);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, t);
    clickGain.gain.exponentialRampToValueAtTime(0.045, t + 0.006);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    clickOsc.connect(clickGain);
    clickGain.connect(delaySend);
    clickGain.connect(masterGain);
    clickOsc.start(t);
    clickOsc.stop(t + 0.07);
  }

  // 3. Kick pulse & filtered hi-hat groove (starts at ~2.4s until ~11.2s)
  const grooveStart = startTime + 2.4;
  const grooveEnd = startTime + duration * 0.8;
  for (let t = grooveStart; t < grooveEnd; t += beatSec) {
    // Punchy synth kick
    const kick = ctx.createOscillator();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(145, t);
    kick.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const kickGain = ctx.createGain();
    kickGain.gain.setValueAtTime(0.42, t);
    kickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    kick.connect(kickGain);
    kickGain.connect(masterGain);
    kick.start(t);
    kick.stop(t + 0.24);

    // Off-beat crisp hat
    const hatTime = t + beatSec * 0.5;
    if (hatTime < grooveEnd) {
      const hatSrc = ctx.createBufferSource();
      hatSrc.buffer = noiseBuffer;
      const hatFilter = ctx.createBiquadFilter();
      hatFilter.type = 'highpass';
      hatFilter.frequency.setValueAtTime(6500, hatTime);
      const hatGain = ctx.createGain();
      hatGain.gain.setValueAtTime(0.055 * energy, hatTime);
      hatGain.gain.exponentialRampToValueAtTime(0.0001, hatTime + 0.05);
      hatSrc.connect(hatFilter);
      hatFilter.connect(hatGain);
      hatGain.connect(masterGain);
      hatSrc.start(hatTime);
      hatSrc.stop(hatTime + 0.06);
    }
  }

  // 4. Emerald synthwave arpeggio rise (from ~2.8s to ~10.9s)
  const arpStart = startTime + 2.8;
  const arpEnd = startTime + duration * 0.78;
  const stepDur = preset.id === 'stealth' ? beatSec * 0.5 : sixteenth * 2;
  let idx = 0;
  for (let t = arpStart; t < arpEnd; t += stepDur) {
    const progress = (t - arpStart) / Math.max(0.1, arpEnd - arpStart);
    const semi = preset.arpPattern[idx % preset.arpPattern.length];
    const osc = ctx.createOscillator();
    osc.type = preset.id === 'overclock' ? 'sawtooth' : 'triangle';
    const hz = semitoneToHz(preset.rootHz * 4, semi);
    osc.frequency.setValueAtTime(hz, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.6, t);
    filter.frequency.setValueAtTime(520 + progress * preset.cutoffPeak * energy, t);

    const g = ctx.createGain();
    // Subtle duck during vocal window (54%–73%)
    const duck = progress > 0.45 && progress < 0.75 ? 0.58 : 1.0;
    const peak = (0.095 + 0.06 * progress) * duck;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.15);

    osc.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    g.connect(delaySend);
    osc.start(t);
    osc.stop(t + stepDur * 1.25);
    idx++;
  }

  // 5. Filtered white-noise riser sweeping into the lock-in hit
  const hitTime = startTime + duration * 0.76;
  const riserSrc = ctx.createBufferSource();
  riserSrc.buffer = noiseBuffer;
  riserSrc.loop = true;
  const riserFilter = ctx.createBiquadFilter();
  riserFilter.type = 'bandpass';
  riserFilter.Q.setValueAtTime(4.0, startTime + duration * 0.52);
  riserFilter.frequency.setValueAtTime(320, startTime + duration * 0.52);
  riserFilter.frequency.exponentialRampToValueAtTime(4200, hitTime);
  const riserGain = ctx.createGain();
  riserGain.gain.setValueAtTime(0.0001, startTime + duration * 0.52);
  riserGain.gain.exponentialRampToValueAtTime(0.11 * energy, hitTime - 0.04);
  riserGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.05);
  riserSrc.connect(riserFilter);
  riserFilter.connect(riserGain);
  riserGain.connect(masterGain);
  riserSrc.start(startTime + duration * 0.52);
  riserSrc.stop(hitTime + 0.08);

  // 6. Lock-in D-minor 9th chord pad hit + confirmation double-chime
  const chordSemis = [0, 7, 12, 15, 19, 26]; // D, A, D, F, A, E (add9)
  chordSemis.forEach((semi, ci) => {
    const pad = ctx.createOscillator();
    pad.type = ci < 2 ? 'sawtooth' : 'triangle';
    pad.frequency.setValueAtTime(semitoneToHz(preset.rootHz * 2, semi), hitTime);
    pad.detune.setValueAtTime((ci % 2 === 0 ? -1 : 1) * 5, hitTime);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(preset.cutoffPeak * energy, hitTime);
    padFilter.frequency.exponentialRampToValueAtTime(380, startTime + duration - 0.1);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, hitTime);
    padGain.gain.linearRampToValueAtTime(0.085, hitTime + 0.04);
    padGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration - 0.08);

    pad.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(masterGain);
    padGain.connect(delaySend);
    pad.start(hitTime);
    pad.stop(startTime + duration);
  });

  // Final confirmation double-chime ("SYSTEM ONLINE")
  [0, 0.16].forEach((offset, i) => {
    const t = hitTime + 1.15 + offset;
    const chime = ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(i === 0 ? 1174.66 : 1760.0, t); // D6 -> A6
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(0.11, t + 0.012);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    chime.connect(cg);
    cg.connect(masterGain);
    cg.connect(delaySend);
    chime.start(t);
    chime.stop(t + 0.6);
  });

  return { durationSec: duration };
}

function encodeWavStereo(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderIntroWav(opts: IntroOptions): Promise<Blob> {
  const preset = INTRO_PRESETS[opts.presetId];
  const sampleRate = 44_100;
  const length = Math.ceil(preset.durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);
  scheduleIntroGraph(offline, offline.destination, opts, 0);
  const rendered = await offline.startRendering();
  return encodeWavStereo(rendered);
}

export interface LiveIntroHandle {
  analyser: AnalyserNode;
  durationSec: number;
  startedAtPerf: number;
  stop: () => void;
}

export function playLiveIntro(
  opts: IntroOptions,
  onEnded?: () => void
): LiveIntroHandle {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.78;
  analyser.connect(ctx.destination);

  const startTime = ctx.currentTime + 0.05;
  const { durationSec } = scheduleIntroGraph(ctx, analyser, opts, startTime);

  let stopped = false;
  let speechTimer: number | undefined;
  let endTimer: number | undefined;

  if (
    opts.voiceEnabled &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    const phrase = opts.voicePhrase.trim() || 'Initializing DRACO10101 CyberLab';
    const cueDelayMs = Math.round(durationSec * 0.54 * 1000);
    speechTimer = window.setTimeout(() => {
      if (stopped) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.rate = 0.92;
        utter.pitch = 0.8;
        utter.volume = Math.min(1, Math.max(0.2, opts.volume));
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /en/i.test(v.lang) && /daniel|george|google uk english male|samantha/i.test(v.name)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis errors on unsupported browsers
      }
    }, cueDelayMs);
  }

  endTimer = window.setTimeout(() => {
    if (stopped) return;
    stopped = true;
    void ctx.close().catch(() => {});
    onEnded?.();
  }, Math.round(durationSec * 1000) + 180);

  return {
    analyser,
    durationSec,
    startedAtPerf: performance.now(),
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (speechTimer !== undefined) window.clearTimeout(speechTimer);
      if (endTimer !== undefined) window.clearTimeout(endTimer);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
      void ctx.close().catch(() => {});
    },
  };
}
