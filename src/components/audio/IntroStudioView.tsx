import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Download,
  Play,
  Repeat,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  INTRO_PRESETS,
  getBootStages,
  playLiveIntro,
  renderIntroWav,
} from '../../utils/cyberLabSynth';
import type {
  IntroPresetId,
  LiveIntroHandle,
} from '../../utils/cyberLabSynth';

const PRESET_LIST = Object.values(INTRO_PRESETS);

export function IntroStudioView() {
  const [presetId, setPresetId] = useState<IntroPresetId>('emerald');
  const [volume, setVolume] = useState(0.75);
  const [energy, setEnergy] = useState(1.0);
  const [delayDepth, setDelayDepth] = useState(0.35);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voicePhrase, setVoicePhrase] = useState('Initializing DRACO10101 CyberLab');
  const [loopEnabled, setLoopEnabled] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRef = useRef<LiveIntroHandle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const loopRef = useRef(loopEnabled);
  loopRef.current = loopEnabled;

  const preset = INTRO_PRESETS[presetId];
  const stages = useMemo(
    () => getBootStages(preset.durationSec, voicePhrase),
    [preset.durationSec, voicePhrase]
  );

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (handleRef.current) {
      handleRef.current.stop();
      handleRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const drawIdleCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0B0F0D';
    ctx.fillRect(0, 0, w, h);

    // Subtle baseline grid
    ctx.strokeStyle = '#18241E';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Idle emerald bar silhouettes
    const barCount = 48;
    const gap = w / barCount;
    for (let i = 0; i < barCount; i++) {
      const wave = 0.08 + 0.05 * Math.sin(i * 0.42);
      const bh = h * wave;
      ctx.fillStyle = '#1D3327';
      ctx.fillRect(i * gap + 2, h - bh - 12, Math.max(2, gap - 4), bh);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) drawIdleCanvas();
  }, [isPlaying, drawIdleCanvas]);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const startPlayback = useCallback(() => {
    stopPlayback();
    setNotice(null);
    setElapsedSec(0);

    let handle: LiveIntroHandle;
    try {
      handle = playLiveIntro(
        {
          presetId,
          volume,
          energy,
          delayDepth,
          voiceEnabled,
          voicePhrase,
        },
        () => {
          if (loopRef.current) {
            startPlayback();
          } else {
            stopPlayback();
            setElapsedSec(preset.durationSec);
          }
        }
      );
    } catch {
      setNotice('Audio playback could not start in this browser. Try clicking Play again.');
      return;
    }

    handleRef.current = handle;
    setIsPlaying(true);

    const freqData = new Uint8Array(handle.analyser.frequencyBinCount);
    const waveData = new Uint8Array(handle.analyser.fftSize);

    const renderFrame = () => {
      if (!handleRef.current) return;
      const elapsed = Math.min(
        handle.durationSec,
        (performance.now() - handle.startedAtPerf) / 1000
      );
      setElapsedSec(elapsed);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#0B0F0D';
        ctx.fillRect(0, 0, w, h);

        // Frequency spectrum bars
        handle.analyser.getByteFrequencyData(freqData);
        const barCount = 48;
        const step = Math.floor(freqData.length / barCount);
        const gap = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const val = freqData[i * step] / 255;
          const bh = Math.max(4, val * (h - 28));
          ctx.fillStyle = val > 0.65 ? '#34D399' : '#059669';
          ctx.fillRect(i * gap + 2, h - bh - 10, Math.max(2, gap - 4), bh);
        }

        // Crisp oscilloscope trace
        handle.analyser.getByteTimeDomainData(waveData);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#A7F3D0';
        ctx.beginPath();
        const slice = w / waveData.length;
        for (let i = 0; i < waveData.length; i++) {
          const v = waveData[i] / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
        ctx.stroke();
      }

      rafRef.current = window.requestAnimationFrame(renderFrame);
    };

    rafRef.current = window.requestAnimationFrame(renderFrame);
  }, [delayDepth, energy, preset.durationSec, presetId, stopPlayback, voiceEnabled, voicePhrase, volume]);

  const handleExportWav = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const blob = await renderIntroWav({
        presetId,
        volume,
        energy,
        delayDepth,
        voiceEnabled: false,
        voicePhrase,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `draco10101-cyberlab-intro-${presetId}.wav`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(
        `Exported 44.1 kHz stereo WAV (${preset.name} · ${preset.durationSec}s instrumental).`
      );
    } catch {
      setNotice('Could not render WAV audio in this browser.');
    } finally {
      setExporting(false);
    }
  };

  const progressPct = Math.min(
    100,
    preset.durationSec > 0 ? (elapsedSec / preset.durationSec) * 100 : 0
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <AudioWaveform className="w-4 h-4" aria-hidden="true" />
              <span>Offline Web Audio Engine · Zero API Key</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#EEF4F0]">
              Initializing DRACO10101 CyberLab
            </h1>
            <p className="text-sm text-[#9FB0A6]">
              Generate, preview, loop, and export a 16-bit stereo WAV intro sequence right in your browser—100% offline.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  Play Intro
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setLoopEnabled((v) => !v)}
              aria-pressed={loopEnabled}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                loopEnabled
                  ? 'bg-[#18201B] text-emerald-400 border-emerald-500/50'
                  : 'bg-[#0B0F0D] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
              Loop
            </button>
            <button
              type="button"
              onClick={() => void handleExportWav()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              {exporting ? 'Rendering...' : 'Export .wav'}
            </button>
          </div>
        </div>

        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden">
          <canvas
            ref={canvasRef}
            width={960}
            height={200}
            className="w-full h-44 sm:h-52 block"
            aria-label="Live audio spectrum and waveform visualizer"
          />
          <div className="px-4 py-2.5 border-t border-[#233029] flex items-center gap-3">
            <span className="font-mono text-xs text-emerald-400 tabular-nums w-12 shrink-0">
              {elapsedSec.toFixed(1)}s
            </span>
            <div className="flex-1 h-1.5 bg-[#18201B] rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs text-[#6E8377] tabular-nums w-12 text-right shrink-0">
              {preset.durationSec.toFixed(1)}s
            </span>
          </div>
        </div>

        {notice && (
          <p className="text-xs text-emerald-400 bg-[#0B0F0D] border border-[#233029] rounded-lg px-3.5 py-2">
            {notice}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#EEF4F0]">
              Sound Profile &amp; Controls
            </h2>
            <p className="text-xs text-[#9FB0A6]">
              Changes apply on next play and during offline .wav export.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRESET_LIST.map((p) => {
              const active = p.id === presetId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (isPlaying) stopPlayback();
                    setPresetId(p.id);
                    setElapsedSec(0);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#18201B] border-emerald-500/60'
                      : 'bg-[#0B0F0D] border-[#233029] hover:border-emerald-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#EEF4F0]">
                      {p.name}
                    </span>
                    <span className="font-mono text-xs text-emerald-400 tabular-nums">
                      {p.bpm} BPM
                    </span>
                  </div>
                  <p className="text-xs text-[#9FB0A6] mt-1 leading-relaxed">
                    {p.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C4D3CA]">Master Volume</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {Math.round(volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C4D3CA]">Synth Energy</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {Math.round(energy * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={energy}
                onChange={(e) => setEnergy(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C4D3CA]">Stereo Delay</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {Math.round(delayDepth * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.7}
                step={0.05}
                value={delayDepth}
                onChange={(e) => setDelayDepth(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-[#233029] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {voiceEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#6E8377]" aria-hidden="true" />
                )}
                <span className="text-xs font-semibold text-[#EEF4F0]">
                  Live Voice Cue (browser SpeechSynthesis)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setVoiceEnabled((v) => !v)}
                className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                  voiceEnabled
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-[#0B0F0D] text-[#9FB0A6] border-[#233029]'
                }`}
              >
                {voiceEnabled ? 'Enabled' : 'Muted'}
              </button>
            </div>
            <input
              type="text"
              value={voicePhrase}
              maxLength={80}
              onChange={(e) => setVoicePhrase(e.target.value)}
              disabled={!voiceEnabled}
              aria-label="Spoken boot phrase"
              className="w-full px-3 py-2 text-sm font-mono text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 disabled:opacity-50 rounded-lg outline-none"
            />
            <p className="text-xs text-[#6E8377]">
              Voice cue plays during live preview; exported .wav files contain the pure stereo instrumental mix.
            </p>
          </div>
        </section>

        <section className="lg:col-span-5 bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#EEF4F0]">
              Boot Sequence Timeline
            </h2>
            <p className="text-xs text-[#9FB0A6]">
              Synced cues across the {preset.durationSec}-second intro progression.
            </p>
          </div>

          <div className="divide-y divide-[#233029] border border-[#233029] rounded-xl overflow-hidden bg-[#0B0F0D]">
            {stages.map((stage, idx) => {
              const nextAt = stages[idx + 1]?.atSec ?? preset.durationSec + 1;
              const isActive =
                elapsedSec >= stage.atSec && elapsedSec < nextAt && (isPlaying || elapsedSec > 0);
              const isDone = elapsedSec >= nextAt;
              return (
                <div
                  key={stage.label}
                  className={`px-3.5 py-2.5 flex items-start gap-3 transition-colors ${
                    isActive ? 'bg-[#18201B]' : ''
                  }`}
                >
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 w-10 pt-0.5 ${
                      isActive || isDone ? 'text-emerald-400' : 'text-[#6E8377]'
                    }`}
                  >
                    {stage.atSec.toFixed(1)}s
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`font-mono text-xs font-semibold ${
                        isActive ? 'text-[#EEF4F0]' : isDone ? 'text-emerald-300' : 'text-[#9FB0A6]'
                      }`}
                    >
                      {stage.label}
                    </div>
                    <div className="text-xs text-[#9FB0A6] leading-relaxed">
                      {stage.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
