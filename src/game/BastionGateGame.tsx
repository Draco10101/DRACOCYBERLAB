import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { BastionEngine, HudSnapshot, UpgradeId } from './bastionEngine';
import { SoundSynth } from './soundSynth';

const BACKDROP_URL = '/src/assets/images/bastion_gate_backdrop_1797529999455.jpg';

interface BastionGateGameProps {
  onExit: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  bestWave: 0,
  wave: 1,
  targetWave: 8,
  endless: false,
  coreHp: 5,
  coreMaxHp: 5,
  combo: 1,
  pulseCooldown: 0,
  pulseMaxCooldown: 4.6,
  intercepts: 0,
  remainingThreats: 0,
  upgrades: [],
};

export function BastionGateGame({ onExit }: BastionGateGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BastionEngine | null>(null);
  const soundRef = useRef<SoundSynth | null>(null);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const sound = new SoundSynth();
    soundRef.current = sound;
    setMuted(sound.isMuted());

    const engine = new BastionEngine(canvas, sound, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.resize();
    const onBlur = () => {
      engine.clearInputs();
      if (engine.getPhase() === 'PLAYING') {
        engine.togglePause();
      }
    };
    const onVisibility = () => {
      if (document.hidden) onBlur();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && engine.getPhase() === 'TITLE_MENU') {
        e.preventDefault();
        onExitRef.current();
        return;
      }
      if (engine.handleKeyDown(e.code)) {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.stopLoop();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    const sound = soundRef.current;
    if (!sound) return;
    setMuted(sound.toggleMute());
  };

  const handleSelectUpgrade = (id: UpgradeId) => {
    engineRef.current?.selectUpgrade(id);
  };

  const coreStateLabel =
    hud.coreHp <= 1 ? 'CRITICAL' : hud.coreHp <= 2 ? 'CAUTION' : 'STABLE';
  const coreStateColor =
    hud.coreHp <= 1
      ? 'text-red-400'
      : hud.coreHp <= 2
        ? 'text-amber-300'
        : 'text-emerald-400';

  const pulseReady = hud.pulseCooldown <= 0.02;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080c0a] text-[#EEF4F0] overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Bastion Gate defence game"
    >
      {/* Title key-art backdrop with calm contrast scrim */}
      {hud.phase === 'TITLE_MENU' && (
        <div
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_68%,#143225_0%,#0b1410_46%,#070a09_100%)]"
          aria-hidden="true"
        >
          {!backdropFailed && (
            <img
              src={BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="w-full h-full object-cover object-center opacity-85 motion-safe:transition-transform motion-safe:duration-[4000ms] scale-[1.03]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070b09]/92 via-[#070b09]/55 to-[#070b09]/80" />
        </div>
      )}

      {/* Isolated 60fps canvas container */}
      <div className="absolute inset-0">
        <canvas
          ref={canvasRef}
          onContextMenu={(e) => e.preventDefault()}
          onPointerMove={(e) =>
            engineRef.current?.handlePointerMove(e.clientX, e.clientY, e.pointerType === 'touch')
          }
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic pointer capture failures
            }
            engineRef.current?.handlePointerDown(
              e.clientX,
              e.clientY,
              e.button,
              e.pointerType === 'touch'
            );
          }}
          onPointerUp={() => engineRef.current?.handlePointerUp()}
          onPointerCancel={() => engineRef.current?.handlePointerUp()}
          className="block w-full h-full touch-none cursor-crosshair"
        />
      </div>

      {/* Low-occlusion perimeter HUD (zero backdrop-filter, pointer-events-none wrapper) */}
      {hud.phase !== 'TITLE_MENU' && (
        <div className="absolute inset-0 pointer-events-none p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 bg-[#0b100d]/85 border border-[#233029] rounded-lg px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <Shield className={`w-4 h-4 ${coreStateColor}`} aria-hidden="true" />
                <span className="font-bold text-[#EEF4F0]">
                  {hud.coreHp}/{hud.coreMaxHp}
                </span>
                <span className={`font-semibold ${coreStateColor}`}>
                  {coreStateLabel}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#9FB0A6]">
                <Zap
                  className={`w-3.5 h-3.5 ${pulseReady ? 'text-emerald-400' : 'text-[#6E8377]'}`}
                  aria-hidden="true"
                />
                <span className={pulseReady ? 'text-emerald-300 font-semibold' : ''}>
                  {pulseReady ? 'Pulse Ready' : `Pulse ${hud.pulseCooldown.toFixed(1)}s`}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="text-right bg-[#0b100d]/85 border border-[#233029] rounded-lg px-3.5 py-2.5 font-mono tabular-nums">
                <div className="text-base sm:text-lg font-bold text-[#EEF4F0] leading-none">
                  {hud.score.toLocaleString()}
                  {hud.combo > 1 && (
                    <span className="ml-1.5 text-xs text-amber-300">×{hud.combo}</span>
                  )}
                </div>
                <div className="text-[11px] text-[#9FB0A6] mt-1">
                  Wave {hud.wave}
                  {hud.endless ? ' ∞' : `/${hud.targetWave}`} · {hud.remainingThreats} left
                </div>
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="w-10 h-10 inline-flex items-center justify-center bg-[#0b100d]/85 border border-[#233029] hover:border-emerald-500/50 text-[#EEF4F0] rounded-lg cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-[#9FB0A6]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label={hud.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                  className="w-10 h-10 inline-flex items-center justify-center bg-[#0b100d]/85 border border-[#233029] hover:border-emerald-500/50 text-[#EEF4F0] rounded-lg cursor-pointer"
                >
                  {hud.phase === 'PAUSED' ? (
                    <Play className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Pause className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-end justify-end">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerPulse()}
              disabled={!pulseReady || hud.phase !== 'PLAYING'}
              className="pointer-events-auto sm:hidden min-h-12 px-4 py-2.5 text-xs font-mono font-semibold bg-emerald-600 disabled:bg-[#121815] disabled:text-[#6E8377] text-white border border-emerald-400/40 disabled:border-[#233029] rounded-lg"
            >
              {pulseReady ? 'EMP Pulse' : `${hud.pulseCooldown.toFixed(1)}s`}
            </button>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {hud.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 flex flex-col items-center justify-between px-6 py-8 sm:py-12">
          <div className="w-full max-w-5xl flex items-center justify-between">
            <span className="text-xs font-mono text-[#9FB0A6]">DRACO10101</span>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="w-10 h-10 inline-flex items-center justify-center bg-[#0b100d]/80 border border-[#233029] hover:border-emerald-500/50 text-[#EEF4F0] rounded-lg cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#9FB0A6]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center text-center -mt-20 sm:-mt-28 space-y-5 max-w-xl">
            {/* Bespoke inline SVG title lockup */}
            <svg
              viewBox="0 0 460 112"
              className="w-72 sm:w-[420px] h-auto"
              role="img"
              aria-label="Bastion Gate"
            >
              <g transform="translate(230 28)">
                <polygon
                  points="0,-22 16,-15 22,0 16,15 0,22 -16,15 -22,0 -16,-15"
                  fill="#0b1812"
                  stroke="#34d399"
                  strokeWidth="2.4"
                />
                <polygon
                  points="0,-11 8,-7 11,0 8,7 0,11 -8,7 -11,0 -8,-7"
                  fill="#059669"
                  fillOpacity="0.45"
                  stroke="#a7f3d0"
                  strokeWidth="1.4"
                />
                <line x1="-88" y1="0" x2="-34" y2="0" stroke="#294537" strokeWidth="1.6" />
                <line x1="34" y1="0" x2="88" y2="0" stroke="#294537" strokeWidth="1.6" />
                <circle cx="-94" cy="0" r="3" fill="#f59e0b" />
                <circle cx="94" cy="0" r="3" fill="#f59e0b" />
              </g>
              <text
                x="230"
                y="94"
                textAnchor="middle"
                fill="#EEF4F0"
                fontFamily="'Bricolage Grotesque', 'Plus Jakarta Sans', system-ui, sans-serif"
                fontSize="44"
                fontWeight="700"
                letterSpacing="5"
              >
                BASTION GATE
              </text>
            </svg>

            <p className="text-sm text-[#C4D3CA] leading-relaxed">
              Intercept incoming probes, bursts, and armored carriers before they breach the vault core.
            </p>

            {hud.bestScore > 0 && (
              <p className="text-xs font-mono tabular-nums text-emerald-300">
                Best Score {hud.bestScore.toLocaleString()} · Best Wave {hud.bestWave}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="min-h-12 px-8 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Start Game
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-12 px-5 py-3 text-sm font-medium text-[#C4D3CA] bg-[#0b100d]/85 border border-[#233029] hover:border-emerald-500/40 hover:text-[#EEF4F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Back to Lab
              </button>
            </div>
          </div>

          <p className="text-xs font-mono text-[#9FB0A6] text-center">
            WASD Move · Click / Space Fire · E Pulse · Esc Pause
          </p>
        </div>
      )}

      {/* Between-Wave Upgrade Draft */}
      {hud.phase === 'WAVE_UPGRADE' && (
        <div className="absolute inset-0 bg-[#070b09]/78 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#121815] border border-[#233029] rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-mono text-emerald-400">Wave {hud.wave} Cleared</p>
              <h2 className="text-xl font-bold text-[#EEF4F0]">Choose an Upgrade</h2>
              <p className="text-xs text-[#9FB0A6]">
                Select one improvement before Wave {hud.wave + 1} begins (or press 1, 2, 3).
              </p>
            </div>
            <div className="space-y-2.5">
              {hud.upgrades.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectUpgrade(opt.id)}
                  className="w-full text-left px-4 py-3.5 bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500 rounded-lg flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#EEF4F0]">{opt.title}</div>
                    <div className="text-xs text-[#9FB0A6] mt-0.5">{opt.effect}</div>
                  </div>
                  <span className="text-xs font-mono text-emerald-400 shrink-0">{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 bg-[#070b09]/78 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#121815] border border-[#233029] rounded-xl p-6 space-y-4 text-center">
            <h2 className="text-xl font-bold text-[#EEF4F0]">Paused</h2>
            <p className="text-xs font-mono text-[#9FB0A6]">
              WASD Move · Click / Space Fire · E Pulse
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full min-h-11 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="w-full min-h-11 px-4 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full min-h-11 px-4 py-2.5 text-sm font-medium text-[#9FB0A6] hover:text-[#EEF4F0] rounded-lg cursor-pointer"
              >
                Back to Lab
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Game Over Modal */}
      {(hud.phase === 'VICTORY' || hud.phase === 'GAME_OVER') && (
        <div className="absolute inset-0 bg-[#070b09]/82 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#121815] border border-[#233029] rounded-xl p-6 space-y-5 text-center">
            <div className="space-y-1">
              <p
                className={`text-xs font-mono font-semibold ${
                  hud.phase === 'VICTORY' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {hud.phase === 'VICTORY' ? 'All 8 Waves Secured' : 'Vault Core Breached'}
              </p>
              <h2 className="text-2xl font-bold text-[#EEF4F0]">
                {hud.phase === 'VICTORY' ? 'Victory' : 'Game Over'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-[#233029] font-mono tabular-nums text-left">
              <div>
                <div className="text-[11px] text-[#9FB0A6]">Score</div>
                <div className="text-lg font-bold text-[#EEF4F0]">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9FB0A6]">Best</div>
                <div className="text-lg font-bold text-emerald-400">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9FB0A6]">Wave Reached</div>
                <div className="text-sm font-semibold text-[#EEF4F0]">{hud.wave}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#9FB0A6]">Intercepted</div>
                <div className="text-sm font-semibold text-[#EEF4F0]">{hud.intercepts}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {hud.phase === 'VICTORY' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueEndless()}
                  className="w-full min-h-11 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                >
                  Continue Endless
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className={`w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  hud.phase === 'GAME_OVER'
                    ? 'text-white bg-emerald-600 hover:bg-emerald-500'
                    : 'text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] hover:border-emerald-500/40'
                }`}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full min-h-11 px-4 py-2.5 text-sm font-medium text-[#9FB0A6] hover:text-[#EEF4F0] rounded-lg cursor-pointer"
              >
                Back to Lab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
