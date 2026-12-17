/** Isolated 60fps 2D arena core-defence simulation for Bastion Gate. */
import { SoundSynth } from './soundSynth';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'WAVE_UPGRADE'
  | 'VICTORY'
  | 'GAME_OVER';

export type UpgradeId = 'fire_rate' | 'pulse' | 'twin_bolts' | 'core_patch' | 'thrusters';

export interface UpgradeOption {
  id: UpgradeId;
  title: string;
  effect: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  bestWave: number;
  wave: number;
  targetWave: number;
  endless: boolean;
  coreHp: number;
  coreMaxHp: number;
  combo: number;
  pulseCooldown: number;
  pulseMaxCooldown: number;
  intercepts: number;
  remainingThreats: number;
  upgrades: UpgradeOption[];
}

type EnemyKind = 'probe' | 'burst' | 'spoof' | 'heavy';

interface Enemy {
  active: boolean;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  age: number;
  telegraph: number;
  dashing: boolean;
  shifted: boolean;
  shotTimer: number;
  slowTimer: number;
  flash: number;
  squash: number;
  phaseOffset: number;
  points: number;
}

interface Bullet {
  active: boolean;
  hostile: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  damage: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Pickup {
  active: boolean;
  x: number;
  y: number;
  life: number;
  bob: number;
}

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface SpawnTicket {
  delay: number;
  kind: EnemyKind;
  angle: number;
}

const BEST_KEY = 'draco_bastion_best_v1';
const TARGET_VICTORY_WAVE = 8;
const WORLD_RADIUS = 380;
const CORE_RADIUS = 34;

const UPGRADE_POOL: UpgradeOption[] = [
  { id: 'fire_rate', title: 'Faster Filter', effect: '+22% bolt fire rate' },
  { id: 'pulse', title: 'Wide EMP Pulse', effect: '+28% pulse radius and faster recharge' },
  { id: 'twin_bolts', title: 'Split Bolt', effect: 'Fire an additional angled quarantine bolt' },
  { id: 'core_patch', title: 'Vault Patch', effect: 'Restore +2 Core Integrity and raise max by 1' },
  { id: 'thrusters', title: 'Sentinel Drive', effect: '+16% movement speed and faster bolts' },
];

const ENEMY_COLORS: Record<EnemyKind, string> = {
  probe: '#f59e0b',
  burst: '#fb923c',
  spoof: '#a78bfa',
  heavy: '#f87171',
};

function readBest(): { bestScore: number; bestWave: number } {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { bestScore: 0, bestWave: 0 };
    const parsed = JSON.parse(raw) as { bestScore?: number; bestWave?: number };
    return {
      bestScore: Math.max(0, Math.floor(Number(parsed.bestScore) || 0)),
      bestWave: Math.max(0, Math.floor(Number(parsed.bestWave) || 0)),
    };
  } catch {
    return { bestScore: 0, bestWave: 0 };
  }
}

function writeBest(bestScore: number, bestWave: number): void {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify({ bestScore, bestWave }));
  } catch {
    // Ignore storage restrictions
  }
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i * Math.PI * 2) / sides;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class BastionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundSynth;
  private onHud: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudTimer = 0;
  private viewW = 1280;
  private viewH = 720;
  private scale = 1;
  private reducedMotion = false;

  private phase: GamePhase = 'TITLE_MENU';
  private score = 0;
  private bestScore = 0;
  private bestWave = 0;
  private wave = 1;
  private endless = false;
  private coreHp = 5;
  private coreMaxHp = 5;
  private coreFlash = 0;
  private combo = 1;
  private comboTimer = 0;
  private intercepts = 0;
  private waveClearDelay = 0;
  private ambientTime = 0;

  private hitstop = 0;
  private shakeMag = 0;

  // Player (Sentinel)
  private px = 0;
  private py = 120;
  private pvx = 0;
  private pvy = 0;
  private pAngle = -Math.PI / 2;
  private pRadius = 15;
  private pSpeed = 290;
  private pFireInterval = 0.21;
  private pFireCd = 0;
  private pBulletSpeed = 640;
  private pBoltCount = 1;
  private pPulseCd = 0;
  private pPulseMaxCd = 4.6;
  private pPulseRadius = 175;
  private pRecoil = 0;
  private pInvuln = 0;

  // Input state
  private heldKeys = new Set<string>();
  private fireBuffer = 0;
  private pulseBuffer = 0;
  private pointerDown = false;
  private pointerWorldX = 0;
  private pointerWorldY = -120;
  private hasPointer = false;
  private touchMoveActive = false;
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Pooled entities
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private pickups: Pickup[] = [];
  private shockwaves: Shockwave[] = [];
  private popups: FloatingText[] = [];
  private spawnQueue: SpawnTicket[] = [];
  private spawnClock = 0;
  private upgrades: UpgradeOption[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundSynth,
    onHud: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable.');
    }
    this.ctx = ctx;
    this.sound = sound;
    this.onHud = onHud;

    const best = readBest();
    this.bestScore = best.bestScore;
    this.bestWave = best.bestWave;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    for (let i = 0; i < 64; i += 1) {
      this.enemies.push({
        active: false,
        kind: 'probe',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 14,
        hp: 1,
        maxHp: 1,
        speed: 80,
        angle: 0,
        age: 0,
        telegraph: 0,
        dashing: false,
        shifted: false,
        shotTimer: 0,
        slowTimer: 0,
        flash: 0,
        squash: 0,
        phaseOffset: 0,
        points: 100,
      });
    }
    for (let i = 0; i < 96; i += 1) {
      this.bullets.push({ active: false, hostile: false, x: 0, y: 0, vx: 0, vy: 0, radius: 4, life: 0, damage: 1 });
    }
    for (let i = 0; i < 180; i += 1) {
      this.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 2, life: 0, maxLife: 0.3, color: '#34d399' });
    }
    for (let i = 0; i < 12; i += 1) {
      this.pickups.push({ active: false, x: 0, y: 0, life: 0, bob: 0 });
    }
    for (let i = 0; i < 16; i += 1) {
      this.shockwaves.push({ active: false, x: 0, y: 0, radius: 0, maxRadius: 100, life: 0, maxLife: 0.4, color: '#34d399' });
    }
    for (let i = 0; i < 24; i += 1) {
      this.popups.push({ active: false, x: 0, y: 0, vy: -30, life: 0, maxLife: 0.65, text: '', color: '#eef4f0' });
    }

    this.resize();
    this.emitHud();
  }

  startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearInputs();
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(320, height);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const minDim = Math.min(this.viewW, this.viewH);
    this.scale = (minDim * 0.45) / WORLD_RADIUS;
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left - this.viewW / 2;
    const sy = clientY - rect.top - this.viewH / 2;
    return { x: sx / this.scale, y: sy / this.scale };
  }

  clearInputs(): void {
    this.heldKeys.clear();
    this.pointerDown = false;
    this.touchMoveActive = false;
    this.fireBuffer = 0;
    this.pulseBuffer = 0;
  }

  handleKeyDown(code: string): boolean {
    this.sound.unlock();
    if (this.phase === 'TITLE_MENU') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame();
        return true;
      }
      return false;
    }
    if (this.phase === 'GAME_OVER') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame();
        return true;
      }
      return false;
    }
    if (this.phase === 'VICTORY') {
      if (code === 'Enter') {
        this.continueEndless();
        return true;
      }
      return false;
    }
    if (this.phase === 'WAVE_UPGRADE') {
      if (code === 'Digit1' && this.upgrades[0]) {
        this.selectUpgrade(this.upgrades[0].id);
        return true;
      }
      if (code === 'Digit2' && this.upgrades[1]) {
        this.selectUpgrade(this.upgrades[1].id);
        return true;
      }
      if (code === 'Digit3' && this.upgrades[2]) {
        this.selectUpgrade(this.upgrades[2].id);
        return true;
      }
      return false;
    }
    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return true;
    }
    if (this.phase !== 'PLAYING') return false;

    const isMovement =
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight';
    if (isMovement) {
      this.heldKeys.add(code);
      return true;
    }
    if (code === 'Space') {
      this.heldKeys.add(code);
      this.fireBuffer = 0.14;
      return true;
    }
    if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.pulseBuffer = 0.16;
      return true;
    }
    return false;
  }

  handleKeyUp(code: string): void {
    this.heldKeys.delete(code);
  }

  handlePointerMove(clientX: number, clientY: number, isTouch: boolean): void {
    const w = this.screenToWorld(clientX, clientY);
    this.pointerWorldX = w.x;
    this.pointerWorldY = w.y;
    this.hasPointer = true;
    if (isTouch && this.touchMoveActive) {
      this.touchMoveX = w.x;
      this.touchMoveY = w.y;
    }
  }

  handlePointerDown(clientX: number, clientY: number, button: number, isTouch: boolean): void {
    this.sound.unlock();
    if (this.phase !== 'PLAYING') return;
    const w = this.screenToWorld(clientX, clientY);
    this.pointerWorldX = w.x;
    this.pointerWorldY = w.y;
    this.hasPointer = true;
    if (button === 2) {
      this.pulseBuffer = 0.16;
      return;
    }
    this.pointerDown = true;
    this.fireBuffer = 0.14;
    if (isTouch) {
      this.touchMoveActive = true;
      this.touchMoveX = w.x;
      this.touchMoveY = w.y;
    }
  }

  handlePointerUp(): void {
    this.pointerDown = false;
    this.touchMoveActive = false;
  }

  triggerPulse(): void {
    this.sound.unlock();
    if (this.phase === 'PLAYING') {
      this.pulseBuffer = 0.16;
    }
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  startNewGame(): void {
    this.sound.unlock();
    this.clearInputs();
    this.score = 0;
    this.wave = 1;
    this.endless = false;
    this.coreMaxHp = 5;
    this.coreHp = 5;
    this.coreFlash = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.intercepts = 0;
    this.hitstop = 0;
    this.shakeMag = 0;
    this.waveClearDelay = 0;

    this.px = 0;
    this.py = 115;
    this.pvx = 0;
    this.pvy = 0;
    this.pAngle = -Math.PI / 2;
    this.pSpeed = 290;
    this.pFireInterval = 0.21;
    this.pFireCd = 0;
    this.pBulletSpeed = 640;
    this.pBoltCount = 1;
    this.pPulseCd = 0;
    this.pPulseMaxCd = 4.6;
    this.pPulseRadius = 175;
    this.pRecoil = 0;
    this.pInvuln = 0;

    for (const e of this.enemies) e.active = false;
    for (const b of this.bullets) b.active = false;
    for (const p of this.particles) p.active = false;
    for (const k of this.pickups) k.active = false;
    for (const s of this.shockwaves) s.active = false;
    for (const t of this.popups) t.active = false;

    this.queueWave(1);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.clearInputs();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  returnToTitle(): void {
    this.clearInputs();
    this.phase = 'TITLE_MENU';
    this.emitHud();
  }

  continueEndless(): void {
    if (this.phase !== 'VICTORY') return;
    this.endless = true;
    this.wave += 1;
    this.queueWave(this.wave);
    this.phase = 'PLAYING';
    this.lastTime = performance.now();
    this.emitHud();
  }

  selectUpgrade(id: UpgradeId): void {
    if (this.phase !== 'WAVE_UPGRADE') return;
    if (id === 'fire_rate') {
      this.pFireInterval = Math.max(0.09, this.pFireInterval * 0.78);
    } else if (id === 'pulse') {
      this.pPulseRadius = Math.min(310, this.pPulseRadius * 1.28);
      this.pPulseMaxCd = Math.max(2.1, this.pPulseMaxCd * 0.82);
      this.pPulseCd = 0;
    } else if (id === 'twin_bolts') {
      this.pBoltCount = Math.min(3, this.pBoltCount + 1);
    } else if (id === 'core_patch') {
      this.coreMaxHp = Math.min(8, this.coreMaxHp + 1);
      this.coreHp = Math.min(this.coreMaxHp, this.coreHp + 2);
    } else if (id === 'thrusters') {
      this.pSpeed = Math.min(430, this.pSpeed * 1.16);
      this.pBulletSpeed = Math.min(860, this.pBulletSpeed * 1.12);
    }
    this.sound.playPickup();
    this.wave += 1;
    this.queueWave(this.wave);
    this.phase = 'PLAYING';
    this.lastTime = performance.now();
    this.emitHud();
  }

  private rollUpgrades(): UpgradeOption[] {
    const candidates = UPGRADE_POOL.filter((opt) => {
      if (opt.id === 'twin_bolts' && this.pBoltCount >= 3) return false;
      return true;
    });
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }

  private queueWave(waveNum: number): void {
    this.spawnQueue = [];
    this.spawnClock = 0;
    const total = 7 + waveNum * 3;
    let t = 0.55;
    for (let i = 0; i < total; i += 1) {
      const gate = Math.floor(Math.random() * 8);
      const baseAngle = (gate * Math.PI * 2) / 8 + (Math.random() - 0.5) * 0.14;
      let kind: EnemyKind = 'probe';
      const r = Math.random();
      if (waveNum >= 3 && i > 2 && i % 6 === 0) {
        kind = 'heavy';
      } else if (waveNum >= 2 && r > 0.72) {
        kind = 'spoof';
      } else if (r > 0.42) {
        kind = 'burst';
      }
      if (kind === 'burst') {
        for (let b = -1; b <= 1; b += 1) {
          this.spawnQueue.push({ delay: t + (b + 1) * 0.12, kind: 'burst', angle: baseAngle + b * 0.18 });
        }
        t += Math.max(0.55, 1.35 - waveNum * 0.08);
      } else {
        this.spawnQueue.push({ delay: t, kind, angle: baseAngle });
        t += Math.max(0.42, 1.05 - waveNum * 0.06);
      }
    }
    this.spawnQueue.sort((a, b) => a.delay - b.delay);
  }

  private spawnEnemy(kind: EnemyKind, angle: number): void {
    const slot = this.enemies.find((e) => !e.active);
    if (!slot) return;
    const dist = WORLD_RADIUS + 26;
    const scaleSpeed = 1 + (this.wave - 1) * 0.065;
    slot.active = true;
    slot.kind = kind;
    slot.x = Math.cos(angle) * dist;
    slot.y = Math.sin(angle) * dist;
    slot.vx = 0;
    slot.vy = 0;
    slot.angle = angle + Math.PI;
    slot.age = 0;
    slot.dashing = false;
    slot.shifted = false;
    slot.slowTimer = 0;
    slot.flash = 0;
    slot.squash = 0;
    slot.phaseOffset = Math.random() * Math.PI * 2;
    slot.shotTimer = 2.0 + Math.random() * 0.9;

    if (kind === 'probe') {
      slot.radius = 13;
      slot.hp = 1;
      slot.maxHp = 1;
      slot.speed = 112 * scaleSpeed;
      slot.telegraph = 0.7;
      slot.points = 100;
    } else if (kind === 'burst') {
      slot.radius = 11;
      slot.hp = 1;
      slot.maxHp = 1;
      slot.speed = 92 * scaleSpeed;
      slot.telegraph = 0.35;
      slot.points = 80;
    } else if (kind === 'spoof') {
      slot.radius = 15;
      slot.hp = 2 + (this.wave >= 6 ? 1 : 0);
      slot.maxHp = slot.hp;
      slot.speed = 74 * scaleSpeed;
      slot.telegraph = 0.6;
      slot.points = 180;
    } else {
      slot.radius = 23;
      slot.hp = 4 + Math.floor(this.wave / 2);
      slot.maxHp = slot.hp;
      slot.speed = 48 * scaleSpeed;
      slot.telegraph = 0.5;
      slot.points = 320;
    }
  }

  private spawnBullet(hostile: boolean, x: number, y: number, vx: number, vy: number, radius: number, life: number): void {
    const slot = this.bullets.find((b) => !b.active);
    if (!slot) return;
    slot.active = true;
    slot.hostile = hostile;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.radius = radius;
    slot.life = life;
    slot.damage = 1;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
      p.size = 1.8 + Math.random() * 2.6;
      p.maxLife = 0.22 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.color = color;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, maxLife = 0.42): void {
    const slot = this.shockwaves.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = 12;
    slot.maxRadius = maxRadius;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.color = color;
  }

  private spawnPopup(x: number, y: number, text: string, color: string): void {
    const slot = this.popups.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -38;
    slot.life = 0.65;
    slot.maxLife = 0.65;
    slot.text = text;
    slot.color = color;
  }

  private spawnPickup(x: number, y: number): void {
    const slot = this.pickups.find((k) => !k.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.life = 11;
    slot.bob = 0;
  }

  private addShake(amount: number): void {
    if (this.reducedMotion) return;
    this.shakeMag = Math.min(14, Math.max(this.shakeMag, amount));
  }

  private fireBolts(): void {
    const spread = 0.14;
    const count = this.pBoltCount;
    for (let i = 0; i < count; i += 1) {
      const offset = (i - (count - 1) / 2) * spread;
      const a = this.pAngle + offset;
      const bx = this.px + Math.cos(a) * (this.pRadius + 4);
      const by = this.py + Math.sin(a) * (this.pRadius + 4);
      this.spawnBullet(
        false,
        bx,
        by,
        Math.cos(a) * this.pBulletSpeed,
        Math.sin(a) * this.pBulletSpeed,
        4.2,
        1.1
      );
    }
    this.pFireCd = this.pFireInterval;
    this.pRecoil = 0.28;
    this.sound.playFire();
  }

  private activatePulse(): void {
    this.pPulseCd = this.pPulseMaxCd;
    this.spawnShockwave(this.px, this.py, this.pPulseRadius, '#34d399', 0.44);
    this.spawnParticles(this.px, this.py, '#34d399', 18, 220);
    this.addShake(6);
    this.sound.playPulse();

    for (const b of this.bullets) {
      if (!b.active || !b.hostile) continue;
      const d = Math.hypot(b.x - this.px, b.y - this.py);
      if (d <= this.pPulseRadius) {
        b.active = false;
        this.spawnParticles(b.x, b.y, '#a78bfa', 5, 110);
      }
    }

    for (const e of this.enemies) {
      if (!e.active) continue;
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy);
      if (d <= this.pPulseRadius + e.radius) {
        const nx = d > 0.001 ? dx / d : 1;
        const ny = d > 0.001 ? dy / d : 0;
        const push = e.kind === 'heavy' ? 110 : 250;
        e.vx += nx * push;
        e.vy += ny * push;
        e.slowTimer = e.kind === 'burst' ? 3.2 : 2.2;
        e.flash = 0.1;
        if (e.kind === 'burst') {
          this.damageEnemy(e, 1);
        }
      }
    }
    this.emitHud();
  }

  private damageEnemy(e: Enemy, amount: number): void {
    if (!e.active) return;
    e.hp -= amount;
    e.flash = 0.08;
    e.squash = 0.32;
    if (e.hp > 0) {
      this.sound.playHit(e.kind === 'heavy');
      this.spawnParticles(e.x, e.y, ENEMY_COLORS[e.kind], 5, 120);
      return;
    }
    e.active = false;
    this.intercepts += 1;
    this.combo = Math.min(8, this.combo + (this.comboTimer > 0 ? 1 : 0));
    this.comboTimer = 2.6;
    const gained = e.points * this.combo;
    this.score += gained;
    const isHeavy = e.kind === 'heavy';
    this.hitstop = Math.max(this.hitstop, isHeavy ? 0.065 : e.kind === 'spoof' ? 0.032 : 0.015);
    this.addShake(isHeavy ? 8.5 : 3.2);
    this.sound.playDestroy(isHeavy);
    this.spawnParticles(e.x, e.y, ENEMY_COLORS[e.kind], isHeavy ? 26 : 12, isHeavy ? 260 : 170);
    if (isHeavy) {
      this.spawnShockwave(e.x, e.y, 78, '#f87171', 0.32);
      this.spawnPickup(e.x, e.y);
    }
    this.spawnPopup(e.x, e.y - 8, `+${gained}`, isHeavy ? '#fca5a5' : '#eef4f0');
    this.persistBestIfNeeded();
  }

  private damageCore(amount: number): void {
    this.coreHp = Math.max(0, this.coreHp - amount);
    this.coreFlash = 0.22;
    this.combo = 1;
    this.comboTimer = 0;
    this.hitstop = 0.065;
    this.addShake(11);
    this.sound.playCoreHit();
    this.spawnShockwave(0, 0, 120, '#f87171', 0.45);
    this.spawnParticles(0, 0, '#f87171', 24, 240);
    if (this.coreHp <= 0) {
      this.persistBestIfNeeded();
      this.phase = 'GAME_OVER';
      this.clearInputs();
      this.sound.playGameOver();
    }
    this.emitHud();
  }

  private persistBestIfNeeded(): void {
    if (this.score > this.bestScore || this.wave > this.bestWave) {
      this.bestScore = Math.max(this.bestScore, this.score);
      this.bestWave = Math.max(this.bestWave, this.wave);
      writeBest(this.bestScore, this.bestWave);
    }
  }

  private update(dt: number): void {
    this.ambientTime += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
    this.coreFlash = Math.max(0, this.coreFlash - dt);

    if (this.phase !== 'PLAYING') {
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    this.pFireCd = Math.max(0, this.pFireCd - dt);
    this.pPulseCd = Math.max(0, this.pPulseCd - dt);
    this.pRecoil = Math.max(0, this.pRecoil - dt * 2.2);
    this.pInvuln = Math.max(0, this.pInvuln - dt);
    this.fireBuffer = Math.max(0, this.fireBuffer - dt);
    this.pulseBuffer = Math.max(0, this.pulseBuffer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Player movement
    let ix = 0;
    let iy = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy += 1;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    } else if (this.touchMoveActive) {
      const dx = this.touchMoveX - this.px;
      const dy = this.touchMoveY - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        ix = dx / dist;
        iy = dy / dist;
      }
    }

    const accel = 14;
    this.pvx += (ix * this.pSpeed - this.pvx) * Math.min(1, accel * dt);
    this.pvy += (iy * this.pSpeed - this.pvy) * Math.min(1, accel * dt);
    this.px += this.pvx * dt;
    this.py += this.pvy * dt;

    // Keep sentinel outside core and inside arena ring
    const pDist = Math.hypot(this.px, this.py);
    const minDist = CORE_RADIUS + this.pRadius + 8;
    const maxDist = WORLD_RADIUS - this.pRadius - 6;
    if (pDist < minDist) {
      const nx = pDist > 0.001 ? this.px / pDist : 0;
      const ny = pDist > 0.001 ? this.py / pDist : 1;
      this.px = nx * minDist;
      this.py = ny * minDist;
    } else if (pDist > maxDist) {
      this.px = (this.px / pDist) * maxDist;
      this.py = (this.py / pDist) * maxDist;
    }

    // Aim toward pointer or nearest active enemy
    if (this.hasPointer && !this.touchMoveActive) {
      this.pAngle = Math.atan2(this.pointerWorldY - this.py, this.pointerWorldX - this.px);
    } else {
      let nearest: Enemy | null = null;
      let bestD = Infinity;
      for (const e of this.enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        this.pAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
      } else if (Math.hypot(this.pvx, this.pvy) > 20) {
        this.pAngle = Math.atan2(this.pvy, this.pvx);
      }
    }

    if ((this.pointerDown || this.heldKeys.has('Space') || this.fireBuffer > 0) && this.pFireCd <= 0) {
      this.fireBuffer = 0;
      this.fireBolts();
    }
    if (this.pulseBuffer > 0 && this.pPulseCd <= 0) {
      this.pulseBuffer = 0;
      this.activatePulse();
    }

    // Wave spawning
    this.spawnClock += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].delay <= this.spawnClock) {
      const next = this.spawnQueue.shift()!;
      this.spawnEnemy(next.kind, next.angle);
    }

    // Update bullets
    for (const b of this.bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || Math.hypot(b.x, b.y) > WORLD_RADIUS + 80) {
        b.active = false;
        continue;
      }
      if (b.hostile) {
        if (Math.hypot(b.x, b.y) < CORE_RADIUS + b.radius) {
          b.active = false;
          this.damageCore(1);
          continue;
        }
        if (this.pInvuln <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < this.pRadius + b.radius) {
          b.active = false;
          this.pInvuln = 0.7;
          this.combo = 1;
          this.addShake(6);
          this.sound.playHit(true);
          this.spawnParticles(this.px, this.py, '#a78bfa', 10, 160);
          this.spawnPopup(this.px, this.py - 14, 'STUN', '#c4b5fd');
          continue;
        }
      } else {
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + b.radius) {
            b.active = false;
            const k = e.kind === 'heavy' ? 18 : 60;
            const bl = Math.hypot(b.vx, b.vy) || 1;
            e.vx += (b.vx / bl) * k;
            e.vy += (b.vy / bl) * k;
            this.damageEnemy(e, b.damage);
            break;
          }
        }
      }
    }

    // Update enemies
    let activeEnemyCount = 0;
    for (const e of this.enemies) {
      if (!e.active) continue;
      activeEnemyCount += 1;
      e.age += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.squash = Math.max(0, e.squash - dt * 2.5);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      const slowFactor = e.slowTimer > 0 ? 0.42 : 1;

      const toCoreX = -e.x;
      const toCoreY = -e.y;
      const dist = Math.hypot(toCoreX, toCoreY) || 1;
      const nx = toCoreX / dist;
      const ny = toCoreY / dist;
      e.angle = Math.atan2(ny, nx);

      let desiredVx = nx * e.speed * slowFactor;
      let desiredVy = ny * e.speed * slowFactor;

      if (e.kind === 'probe') {
        if (dist < 260 && !e.dashing) {
          e.telegraph -= dt;
          desiredVx *= 0.25;
          desiredVy *= 0.25;
          if (e.telegraph <= 0) {
            e.dashing = true;
            e.squash = 0.28;
          }
        } else if (e.dashing) {
          desiredVx = nx * e.speed * 1.95 * slowFactor;
          desiredVy = ny * e.speed * 1.95 * slowFactor;
        }
      } else if (e.kind === 'burst') {
        const perpX = -ny;
        const perpY = nx;
        const weave = Math.sin(e.age * 5.2 + e.phaseOffset) * 58 * slowFactor;
        desiredVx += perpX * weave;
        desiredVy += perpY * weave;
      } else if (e.kind === 'spoof') {
        if (dist < 230 && !e.shifted) {
          e.telegraph -= dt;
          desiredVx *= 0.15;
          desiredVy *= 0.15;
          if (e.telegraph <= 0) {
            e.shifted = true;
            const side = e.phaseOffset > Math.PI ? 1 : -1;
            e.vx += -ny * 220 * side;
            e.vy += nx * 220 * side;
            this.spawnParticles(e.x, e.y, '#a78bfa', 8, 120);
          }
        }
        e.shotTimer -= dt;
        if (e.shotTimer <= 0 && dist < 320) {
          e.shotTimer = 2.8;
          const aimX = this.px - e.x;
          const aimY = this.py - e.y;
          const al = Math.hypot(aimX, aimY) || 1;
          this.spawnBullet(true, e.x, e.y, (aimX / al) * 185, (aimY / al) * 185, 5, 2.8);
          e.flash = 0.08;
        }
      }

      e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (Math.hypot(e.x, e.y) <= CORE_RADIUS + e.radius - 2) {
        e.active = false;
        this.damageCore(e.kind === 'heavy' ? 2 : 1);
      }
    }

    // Update pickups
    for (const k of this.pickups) {
      if (!k.active) continue;
      k.life -= dt;
      k.bob += dt * 4;
      if (k.life <= 0) {
        k.active = false;
        continue;
      }
      if (Math.hypot(k.x - this.px, k.y - this.py) <= this.pRadius + 16) {
        k.active = false;
        this.sound.playPickup();
        this.spawnParticles(k.x, k.y, '#34d399', 14, 150);
        if (this.coreHp < this.coreMaxHp) {
          this.coreHp += 1;
          this.spawnPopup(k.x, k.y - 10, 'PATCH +1', '#34d399');
        } else {
          this.score += 300;
          this.spawnPopup(k.x, k.y - 10, '+300', '#34d399');
          this.persistBestIfNeeded();
        }
        this.emitHud();
      }
    }

    // Update particles, shockwaves, popups
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.radius = 12 + (s.maxRadius - 12) * (1 - (1 - prog) * (1 - prog));
    }
    for (const t of this.popups) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
    }

    // Wave completion
    if (this.spawnQueue.length === 0 && activeEnemyCount === 0 && this.phase === 'PLAYING') {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 0.7) {
        this.waveClearDelay = 0;
        this.score += this.wave * 200;
        this.persistBestIfNeeded();
        this.clearInputs();
        if (!this.endless && this.wave >= TARGET_VICTORY_WAVE) {
          this.phase = 'VICTORY';
          this.sound.playVictory();
        } else {
          this.upgrades = this.rollUpgrades();
          this.phase = 'WAVE_UPGRADE';
          this.sound.playWaveClear();
        }
        this.emitHud();
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    let activeEnemies = 0;
    for (const e of this.enemies) {
      if (e.active) activeEnemies += 1;
    }
    this.onHud({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      bestWave: this.bestWave,
      wave: this.wave,
      targetWave: TARGET_VICTORY_WAVE,
      endless: this.endless,
      coreHp: this.coreHp,
      coreMaxHp: this.coreMaxHp,
      combo: this.combo,
      pulseCooldown: this.pPulseCd,
      pulseMaxCooldown: this.pPulseMaxCd,
      intercepts: this.intercepts,
      remainingThreats: activeEnemies + this.spawnQueue.length,
      upgrades: this.upgrades,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    // Subtle transparent radial floor on Title Screen so key-art shines through
    const isTitle = this.phase === 'TITLE_MENU';
    if (!isTitle) {
      const bgGrad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        40,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      bgGrad.addColorStop(0, '#101915');
      bgGrad.addColorStop(1, '#080c0a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    const shakeX = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.translate(this.viewW / 2 + shakeX, this.viewH / 2 + shakeY + (isTitle ? this.viewH * 0.14 : 0));
    ctx.scale(this.scale, this.scale);

    // Arena concentric rings & 8 sector gates
    ctx.globalAlpha = isTitle ? 0.34 : 1;
    const rings = [110, 215, 315, WORLD_RADIUS];
    for (let i = 0; i < rings.length; i += 1) {
      const r = rings[i];
      drawPolygon(ctx, 0, 0, r, 8, Math.PI / 8 + (i === 1 ? Math.sin(this.ambientTime * 0.18) * 0.02 : 0));
      ctx.strokeStyle = i === rings.length - 1 ? '#294034' : '#192620';
      ctx.lineWidth = i === rings.length - 1 ? 2.5 : 1.2;
      ctx.stroke();
    }

    for (let g = 0; g < 8; g += 1) {
      const a = (g * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (CORE_RADIUS + 18), Math.sin(a) * (CORE_RADIUS + 18));
      ctx.lineTo(Math.cos(a) * WORLD_RADIUS, Math.sin(a) * WORLD_RADIUS);
      ctx.strokeStyle = '#15201b';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Amber outer bulkhead gate marker
      const gx = Math.cos(a) * (WORLD_RADIUS + 4);
      const gy = Math.sin(a) * (WORLD_RADIUS + 4);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ambient rotating radar sweep
    if (!isTitle) {
      const sweep = this.ambientTime * 0.65;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, WORLD_RADIUS - 4, sweep, sweep + 0.34);
      ctx.closePath();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.035)';
      ctx.fill();
    }

    // Central Vault Core
    if (!isTitle) {
      const corePulse = 1 + Math.sin(this.ambientTime * 2.8) * 0.04;
      const coreColor =
        this.coreFlash > 0
          ? '#fee2e2'
          : this.coreHp <= 1
            ? '#f87171'
            : this.coreHp <= 2
              ? '#f59e0b'
              : '#10b981';
      drawPolygon(ctx, 0, 0, CORE_RADIUS * corePulse, 8, Math.PI / 8 - this.ambientTime * 0.15);
      ctx.fillStyle = '#0f1c16';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = coreColor;
      ctx.stroke();

      drawPolygon(ctx, 0, 0, CORE_RADIUS * 0.54 * corePulse, 8, this.ambientTime * 0.35);
      ctx.fillStyle = coreColor;
      ctx.globalAlpha = 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = coreColor;
      ctx.stroke();

      // Core integrity arc pips
      for (let i = 0; i < this.coreMaxHp; i += 1) {
        const seg = (Math.PI * 2) / this.coreMaxHp;
        const start = -Math.PI / 2 + i * seg + 0.09;
        const end = -Math.PI / 2 + (i + 1) * seg - 0.09;
        ctx.beginPath();
        ctx.arc(0, 0, CORE_RADIUS + 10, start, end);
        ctx.strokeStyle = i < this.coreHp ? coreColor : '#1f2d26';
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }
    }

    // Shockwaves
    for (const s of this.shockwaves) {
      if (!s.active) continue;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.7;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Pickups (Patch shards)
    for (const k of this.pickups) {
      if (!k.active) continue;
      const by = Math.sin(k.bob) * 3;
      ctx.save();
      ctx.translate(k.x, k.y + by);
      drawPolygon(ctx, 0, 0, 10, 4, this.ambientTime * 1.4);
      ctx.fillStyle = '#064e3b';
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#eef4f0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }

    // Enemies + windup telegraphs
    for (const e of this.enemies) {
      if (!e.active) continue;
      const dist = Math.hypot(e.x, e.y);
      if (e.kind === 'probe' && dist < 260 && !e.dashing) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(0, 0);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      if (e.kind === 'spoof' && dist < 230 && !e.shifted) {
        const prog = 1 - Math.max(0, e.telegraph) / 0.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 6 + prog * 14, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      const sx = 1 + e.squash * 0.3;
      const sy = 1 - e.squash * 0.25;
      const color = e.flash > 0 ? '#ffffff' : e.slowTimer > 0 ? '#6ee7b7' : ENEMY_COLORS[e.kind];

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.scale(sx, sy);

      if (e.kind === 'probe') {
        drawPolygon(ctx, 0, 0, e.radius, 4, 0);
      } else if (e.kind === 'burst') {
        drawPolygon(ctx, 0, 0, e.radius, 3, 0);
      } else if (e.kind === 'spoof') {
        drawPolygon(ctx, 0, 0, e.radius, 6, 0);
      } else {
        drawPolygon(ctx, 0, 0, e.radius, 8, Math.PI / 8);
      }
      ctx.fillStyle = '#141917';
      ctx.fill();
      ctx.lineWidth = e.kind === 'heavy' ? 3 : 2.2;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();

      if (e.maxHp > 1 && e.hp < e.maxHp) {
        const bw = e.radius * 1.9;
        ctx.fillStyle = '#1b2420';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
        ctx.fillStyle = color;
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * (e.hp / e.maxHp), 4);
      }
    }

    // Bullets
    for (const b of this.bullets) {
      if (!b.active) continue;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = b.hostile ? '#c4b5fd' : '#34d399';
      ctx.fill();
    }

    // Player Sentinel
    if (!isTitle) {
      ctx.save();
      ctx.translate(this.px, this.py);
      ctx.rotate(this.pAngle);
      const sx = 1 - this.pRecoil * 0.28;
      const sy = 1 + this.pRecoil * 0.22;
      ctx.scale(sx, sy);

      // Subtle pulse-ready ring around drone
      if (this.pPulseCd <= 0) {
        ctx.beginPath();
        ctx.arc(0, 0, this.pRadius + 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(this.pRadius + 5, 0);
      ctx.lineTo(-this.pRadius + 2, -this.pRadius * 0.85);
      ctx.lineTo(-this.pRadius * 0.55, 0);
      ctx.lineTo(-this.pRadius + 2, this.pRadius * 0.85);
      ctx.closePath();
      ctx.fillStyle = this.pInvuln > 0 ? '#a78bfa' : '#059669';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#eef4f0';
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const t of this.popups) {
      if (!t.active) continue;
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
