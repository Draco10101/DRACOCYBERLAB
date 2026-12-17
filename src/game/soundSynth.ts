/** Lightweight procedural Web Audio synthesizer for Bastion Gate (zero asset files). */

const MUTE_KEY = 'draco_bastion_muted_v1';

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    let saved = false;
    try {
      saved = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      saved = false;
    }
    this.muted = saved;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFire(): void {
    this.tone(680, 290, 0.075, 'triangle', 0.065);
  }

  playHit(heavy = false): void {
    this.tone(heavy ? 180 : 280, heavy ? 95 : 140, 0.06, 'square', heavy ? 0.055 : 0.035);
  }

  playDestroy(heavy = false): void {
    if (heavy) {
      this.tone(220, 48, 0.24, 'sawtooth', 0.11);
      this.tone(140, 38, 0.28, 'triangle', 0.09, 0.03);
    } else {
      this.tone(420, 120, 0.13, 'triangle', 0.08);
    }
  }

  playPulse(): void {
    this.tone(190, 520, 0.14, 'sine', 0.1);
    this.tone(520, 92, 0.32, 'triangle', 0.09, 0.06);
  }

  playCoreHit(): void {
    this.tone(150, 52, 0.3, 'sawtooth', 0.13);
    this.tone(110, 40, 0.34, 'square', 0.07, 0.04);
  }

  playPickup(): void {
    this.tone(520, 780, 0.09, 'sine', 0.08);
    this.tone(780, 1040, 0.12, 'sine', 0.08, 0.07);
  }

  playWaveClear(): void {
    this.tone(440, 440, 0.11, 'triangle', 0.08, 0);
    this.tone(554, 554, 0.11, 'triangle', 0.08, 0.09);
    this.tone(659, 880, 0.22, 'triangle', 0.09, 0.18);
  }

  playVictory(): void {
    this.tone(440, 440, 0.12, 'triangle', 0.09, 0);
    this.tone(554, 554, 0.12, 'triangle', 0.09, 0.1);
    this.tone(659, 659, 0.12, 'triangle', 0.09, 0.2);
    this.tone(880, 880, 0.35, 'sine', 0.11, 0.3);
  }

  playGameOver(): void {
    this.tone(300, 210, 0.18, 'sawtooth', 0.09, 0);
    this.tone(210, 120, 0.24, 'sawtooth', 0.09, 0.15);
    this.tone(120, 62, 0.38, 'triangle', 0.1, 0.32);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
