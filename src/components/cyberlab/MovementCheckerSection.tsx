import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  MovementCheckStatus,
  MovementMode,
  MovementReading,
} from '../../types/cyberlab';
import {
  exportTimingLogsCsv,
  type TimingLogEntry,
} from '../../utils/timingLogsCsv';
import { ConfirmModal } from './ConfirmModal';

interface MovementCheckerSectionProps {
  readings: MovementReading[];
  onAddReading: (reading: Omit<MovementReading, 'id'>) => void;
  onDeleteReading: (id: string) => void;
  onClearReadings: () => void;
}

interface AnalyzedReading {
  reading: MovementReading;
  index: number;
  elapsedSec: number;
  dtSec: number | null;
  stepDelta: number | null;
  signedDeltaX: number | null;
  cumulativeDistance: number;
  speed: number | null;
  accel: number | null;
  status: MovementCheckStatus;
  reason: string;
}

type LogFilter = 'all' | 'ok' | 'flagged';

const MODES: readonly MovementMode[] = ['1D', '2D', '3D'];
const UNITS = ['m', 'cm', 'mm', 'px', 'units'] as const;

function formatStopwatch(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const hours = Math.floor(safe / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const centiseconds = Math.floor((safe % 1000) / 10);

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centiseconds).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}.${cc}`;
  }
  return `${mm}:${ss}.${cc}`;
}

function formatNum(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

function parseOptionalNumber(raw: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return { ok: false };
  return { ok: true, value: n };
}

function formatReadingCoords(r: MovementReading): string {
  if (r.mode === '1D') return `${r.x} ${r.unit}`;
  if (r.mode === '2D') return `(${r.x}, ${r.y}) ${r.unit}`;
  return `(${r.x}, ${r.y}, ${r.z}) ${r.unit}`;
}

function statusTextColor(status: MovementCheckStatus): string {
  switch (status) {
    case 'In Range':
      return 'text-emerald-300';
    case 'Baseline':
      return 'text-cyan-300';
    case 'No Movement':
    case 'Reversed':
      return 'text-amber-300';
    case 'Below Min':
    case 'Exceeds Limit':
      return 'text-rose-300';
  }
}

function statusDotColor(status: MovementCheckStatus): string {
  switch (status) {
    case 'In Range':
      return '#34d399';
    case 'Baseline':
      return '#22d3ee';
    case 'No Movement':
    case 'Reversed':
      return '#fbbf24';
    case 'Below Min':
    case 'Exceeds Limit':
      return '#fb7185';
  }
}

export const MovementCheckerSection: React.FC<MovementCheckerSectionProps> = ({
  readings,
  onAddReading,
  onDeleteReading,
  onClearReadings,
}) => {
  // High-precision stopwatch state
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const accumulatedRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  // Checker configuration
  const [objectLabel, setObjectLabel] = useState('Object 1');
  const [mode, setMode] = useState<MovementMode>('1D');
  const [unit, setUnit] = useState<string>('m');
  const [minValueRaw, setMinValueRaw] = useState('');
  const [maxValueRaw, setMaxValueRaw] = useState('');
  const [maxStepRaw, setMaxStepRaw] = useState('');
  const [maxSpeedRaw, setMaxSpeedRaw] = useState('');
  const [increasingOnly, setIncreasingOnly] = useState(false);

  // Current reading entry
  const [xRaw, setXRaw] = useState('');
  const [yRaw, setYRaw] = useState('0');
  const [zRaw, setZRaw] = useState('0');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  // Log controls
  const [filter, setFilter] = useState<LogFilter>('all');
  const [deleteTarget, setDeleteTarget] = useState<MovementReading | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const getCurrentElapsedMs = useCallback((): number => {
    if (startTimeRef.current !== null) {
      return accumulatedRef.current + (performance.now() - startTimeRef.current);
    }
    return accumulatedRef.current;
  }, []);

  const handleStart = useCallback(() => {
    if (startTimeRef.current !== null) return;
    startTimeRef.current = performance.now();
    setRunning(true);

    const tick = () => {
      setElapsedMs(getCurrentElapsedMs());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [getCurrentElapsedMs]);

  const handleStop = useCallback(() => {
    if (startTimeRef.current !== null) {
      accumulatedRef.current += performance.now() - startTimeRef.current;
      startTimeRef.current = null;
    }
    stopLoop();
    setElapsedMs(accumulatedRef.current);
    setRunning(false);
  }, [stopLoop]);

  const handleResetWatch = useCallback(() => {
    stopLoop();
    startTimeRef.current = null;
    accumulatedRef.current = 0;
    setElapsedMs(0);
    setRunning(false);
  }, [stopLoop]);

  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  // Space bar toggles start/stop when not typing in a field
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      if (startTimeRef.current !== null) {
        handleStop();
      } else {
        handleStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, handleStop]);

  // Parse configured limits
  const limits = useMemo(() => {
    const minVal = parseOptionalNumber(minValueRaw);
    const maxVal = parseOptionalNumber(maxValueRaw);
    const maxStep = parseOptionalNumber(maxStepRaw);
    const maxSpeed = parseOptionalNumber(maxSpeedRaw);
    return {
      minValue: minVal.ok ? minVal.value : null,
      maxValue: maxVal.ok ? maxVal.value : null,
      maxStep: maxStep.ok ? maxStep.value : null,
      maxSpeed: maxSpeed.ok ? maxSpeed.value : null,
    };
  }, [minValueRaw, maxValueRaw, maxStepRaw, maxSpeedRaw]);

  // Analyze readings chronologically per object
  const analyzed = useMemo<AnalyzedReading[]>(() => {
    const sorted = [...readings].sort((a, b) => {
      if (a.elapsedMs !== b.elapsedMs) return a.elapsedMs - b.elapsedMs;
      return a.id.localeCompare(b.id);
    });

    const prevByObject = new Map<
      string,
      { reading: MovementReading; speed: number | null; cumulative: number }
    >();

    return sorted.map((reading, idx) => {
      const elapsedSec = reading.elapsedMs / 1000;
      const prevEntry = prevByObject.get(reading.objectLabel);
      const valueToCheck = reading.x;

      if (!prevEntry) {
        let status: MovementCheckStatus = 'Baseline';
        let reason = 'First reading for this object';
        if (limits.minValue !== null && reading.mode === '1D' && valueToCheck < limits.minValue) {
          status = 'Below Min';
          reason = `Value ${valueToCheck} below min ${limits.minValue}`;
        } else if (
          limits.maxValue !== null &&
          reading.mode === '1D' &&
          valueToCheck > limits.maxValue
        ) {
          status = 'Exceeds Limit';
          reason = `Value ${valueToCheck} above max ${limits.maxValue}`;
        }
        prevByObject.set(reading.objectLabel, {
          reading,
          speed: null,
          cumulative: 0,
        });
        return {
          reading,
          index: idx + 1,
          elapsedSec,
          dtSec: null,
          stepDelta: null,
          signedDeltaX: null,
          cumulativeDistance: 0,
          speed: null,
          accel: null,
          status,
          reason,
        };
      }

      const prev = prevEntry.reading;
      const dx = reading.x - prev.x;
      const dy = reading.mode === '1D' || prev.mode === '1D' ? 0 : reading.y - prev.y;
      const dz =
        reading.mode === '3D' && prev.mode === '3D' ? reading.z - prev.z : 0;
      const stepDelta = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const dtSec = (reading.elapsedMs - prev.elapsedMs) / 1000;
      const speed = dtSec > 0 ? stepDelta / dtSec : null;
      const accel =
        speed !== null && prevEntry.speed !== null && dtSec > 0
          ? (speed - prevEntry.speed) / dtSec
          : null;
      const cumulativeDistance = prevEntry.cumulative + stepDelta;

      let status: MovementCheckStatus = 'In Range';
      let reason = 'Within configured limits';

      if (limits.minValue !== null && reading.mode === '1D' && valueToCheck < limits.minValue) {
        status = 'Below Min';
        reason = `Value ${valueToCheck} < min ${limits.minValue}`;
      } else if (
        limits.maxValue !== null &&
        reading.mode === '1D' &&
        valueToCheck > limits.maxValue
      ) {
        status = 'Exceeds Limit';
        reason = `Value ${valueToCheck} > max ${limits.maxValue}`;
      } else if (limits.maxStep !== null && stepDelta > limits.maxStep) {
        status = 'Exceeds Limit';
        reason = `Step Δ ${stepDelta.toFixed(2)} > max ${limits.maxStep}`;
      } else if (limits.maxSpeed !== null && speed !== null && speed > limits.maxSpeed) {
        status = 'Exceeds Limit';
        reason = `Speed ${speed.toFixed(2)}/s > max ${limits.maxSpeed}/s`;
      } else if (stepDelta === 0) {
        status = 'No Movement';
        reason = 'Reading unchanged from previous step';
      } else if (increasingOnly && dx < 0) {
        status = 'Reversed';
        reason = `Decreased by ${Math.abs(dx).toFixed(2)} while increasing-only`;
      }

      prevByObject.set(reading.objectLabel, {
        reading,
        speed,
        cumulative: cumulativeDistance,
      });

      return {
        reading,
        index: idx + 1,
        elapsedSec,
        dtSec: dtSec >= 0 ? dtSec : null,
        stepDelta,
        signedDeltaX: dx,
        cumulativeDistance,
        speed,
        accel,
        status,
        reason,
      };
    });
  }, [readings, limits, increasingOnly]);

  const summary = useMemo(() => {
    const count = analyzed.length;
    if (count === 0) {
      return {
        count: 0,
        totalDistance: 0,
        netDisplacement: 0,
        avgSpeed: null as number | null,
        flagged: 0,
        latestStatus: null as MovementCheckStatus | null,
        latestReason: '',
      };
    }

    const latest = analyzed[analyzed.length - 1];
    const first =
      analyzed.find((a) => a.reading.objectLabel === latest.reading.objectLabel) ??
      analyzed[0];
    const dx = latest.reading.x - first.reading.x;
    const dy =
      latest.reading.mode === '1D' || first.reading.mode === '1D'
        ? 0
        : latest.reading.y - first.reading.y;
    const dz =
      latest.reading.mode === '3D' && first.reading.mode === '3D'
        ? latest.reading.z - first.reading.z
        : 0;
    const netDisplacement = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const totalDuration = (latest.reading.elapsedMs - first.reading.elapsedMs) / 1000;
    const avgSpeed = totalDuration > 0 ? latest.cumulativeDistance / totalDuration : null;
    const flagged = analyzed.filter(
      (a) =>
        a.status === 'Exceeds Limit' ||
        a.status === 'Below Min' ||
        a.status === 'No Movement' ||
        a.status === 'Reversed'
    ).length;

    return {
      count,
      totalDistance: latest.cumulativeDistance,
      netDisplacement,
      avgSpeed,
      flagged,
      latestStatus: latest.status,
      latestReason: latest.reason,
    };
  }, [analyzed]);

  const filteredAnalyzed = useMemo(() => {
    if (filter === 'all') return analyzed;
    if (filter === 'ok') {
      return analyzed.filter((a) => a.status === 'In Range' || a.status === 'Baseline');
    }
    return analyzed.filter(
      (a) =>
        a.status === 'Exceeds Limit' ||
        a.status === 'Below Min' ||
        a.status === 'No Movement' ||
        a.status === 'Reversed'
    );
  }, [analyzed, filter]);

  const handleRecordReading = (e: React.FormEvent) => {
    e.preventDefault();
    const label = objectLabel.trim();
    if (!label) {
      setFormError('Enter an object label before recording a reading.');
      return;
    }

    const xParsed = Number(xRaw.trim());
    if (xRaw.trim() === '' || !Number.isFinite(xParsed)) {
      setFormError(
        mode === '1D'
          ? 'Enter a valid numeric movement value.'
          : 'Enter a valid numeric X value.'
      );
      return;
    }

    let yParsed = 0;
    if (mode !== '1D') {
      yParsed = Number(yRaw.trim());
      if (yRaw.trim() === '' || !Number.isFinite(yParsed)) {
        setFormError('Enter a valid numeric Y value.');
        return;
      }
    }

    let zParsed = 0;
    if (mode === '3D') {
      zParsed = Number(zRaw.trim());
      if (zRaw.trim() === '' || !Number.isFinite(zParsed)) {
        setFormError('Enter a valid numeric Z value.');
        return;
      }
    }

    setFormError('');
    const stampMs = Math.round(getCurrentElapsedMs());
    setElapsedMs(stampMs);

    onAddReading({
      objectLabel: label,
      mode,
      elapsedMs: stampMs,
      x: xParsed,
      y: yParsed,
      z: zParsed,
      unit: unit.trim() || 'units',
      note: note.trim(),
      recordedAt: new Date().toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    });

    setXRaw('');
    if (mode !== '1D') setYRaw('');
    if (mode === '3D') setZRaw('');
    setNote('');
  };

  const handleExportTimingLogsCsv = () => {
    const entries: TimingLogEntry[] = analyzed.map((a) => {
      const movementParts = [
        `${a.reading.objectLabel}: ${formatReadingCoords(a.reading)}`,
        a.status,
      ];
      if (a.stepDelta !== null) {
        movementParts.push(`delta=${a.stepDelta.toFixed(2)} ${a.reading.unit}`);
      }
      if (a.speed !== null) {
        movementParts.push(`speed=${a.speed.toFixed(2)} ${a.reading.unit}/s`);
      }

      const noteText = a.reading.note
        ? `${a.reading.note} (${a.reason})`
        : a.reason;

      return {
        id: a.reading.id,
        timestamp: a.reading.recordedAt || new Date().toISOString(),
        stopwatchMs: Math.round(a.reading.elapsedMs),
        lapMs: a.dtSec === null ? null : Math.round(a.dtSec * 1000),
        movement: movementParts.join(' | '),
        notes: noteText,
      };
    });

    exportTimingLogsCsv(entries, 'timing-logs');
  };

  const handleExportCsv = () => {
    const headers = [
      'Index',
      'Object',
      'Mode',
      'Elapsed_s',
      'Interval_dt_s',
      'X',
      'Y',
      'Z',
      'Unit',
      'Step_Delta',
      'Cumulative_Distance',
      'Speed_per_s',
      'Accel_per_s2',
      'Check_Status',
      'Reason',
      'Note',
    ];
    const escape = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = analyzed.map((a) =>
      [
        a.index,
        a.reading.objectLabel,
        a.reading.mode,
        a.elapsedSec.toFixed(2),
        a.dtSec === null ? '' : a.dtSec.toFixed(2),
        a.reading.x,
        a.reading.y,
        a.reading.z,
        a.reading.unit,
        a.stepDelta === null ? '' : a.stepDelta.toFixed(4),
        a.cumulativeDistance.toFixed(4),
        a.speed === null ? '' : a.speed.toFixed(4),
        a.accel === null ? '' : a.accel.toFixed(4),
        a.status,
        a.reason,
        a.reading.note,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `movement-checker-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Inline SVG motion plot geometry
  const chartModel = useMemo(() => {
    if (analyzed.length === 0) return null;
    const width = 760;
    const height = 190;
    const padL = 52;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const times = analyzed.map((a) => a.elapsedSec);
    const values = analyzed.map((a) =>
      a.reading.mode === '1D' ? a.reading.x : a.cumulativeDistance
    );

    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const tSpan = maxT - minT || 1;

    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (mode === '1D') {
      if (limits.minValue !== null) minV = Math.min(minV, limits.minValue);
      if (limits.maxValue !== null) maxV = Math.max(maxV, limits.maxValue);
    }
    const vPad = (maxV - minV) * 0.12 || 1;
    minV -= vPad;
    maxV += vPad;
    const vSpan = maxV - minV || 1;

    const xOf = (t: number) => padL + ((t - minT) / tSpan) * plotW;
    const yOf = (v: number) => padT + plotH - ((v - minV) / vSpan) * plotH;

    const points = analyzed.map((a, i) => ({
      cx: xOf(times[i]),
      cy: yOf(values[i]),
      time: times[i],
      val: values[i],
      status: a.status,
      label: a.reading.objectLabel,
    }));

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
      .join(' ');

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      minT,
      maxT,
      minV,
      maxV,
      yOf,
      points,
      linePath,
      yLabel: mode === '1D' ? `Value (${unit})` : `Distance (${unit})`,
    };
  }, [analyzed, limits, mode, unit]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Stopwatch &amp; Movement Checker
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Time an object with start/stop precision and check displacement, speed, and threshold limits across recorded numbers.
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleExportTimingLogsCsv}
            disabled={readings.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export Timing CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={readings.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#233029] bg-[#121815] px-3.5 py-2 text-sm font-medium text-[#c4d3ca] transition hover:border-cyan-500/40 hover:text-[#eef4f0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Analysis CSV
          </button>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            disabled={readings.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#233029] bg-[#121815] px-3.5 py-2 text-sm font-medium text-[#c4d3ca] transition hover:border-rose-500/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear Readings
          </button>
        </div>
      </div>

      {/* Stopwatch + Live Object Status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-[#233029] bg-[#121815] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#9fb0a6]">
              <span>Stopwatch</span>
              <span>{running ? 'Running' : elapsedMs > 0 ? 'Stopped' : 'Ready'}</span>
            </div>

            <div
              className="mt-4 font-mono text-4xl font-semibold tracking-tight tabular-nums text-[#eef4f0] sm:text-5xl"
              aria-live="off"
            >
              {formatStopwatch(elapsedMs)}
            </div>
            <p className="mt-2 text-xs text-[#6e8377] tabular-nums">
              Elapsed: {(elapsedMs / 1000).toFixed(2)} seconds · Press Space outside fields to start or stop
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {running ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-semibold text-[#0b0f0d] transition hover:bg-amber-300"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
                Stop Watch
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {elapsedMs > 0 ? 'Resume Watch' : 'Start Watch'}
              </button>
            )}

            <button
              type="button"
              onClick={handleResetWatch}
              disabled={elapsedMs === 0 && !running}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#233029] bg-[#18201b] px-4 py-2.5 text-sm font-medium text-[#c4d3ca] transition hover:text-[#eef4f0] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Watch
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
          <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
            <p className="text-xs text-[#9fb0a6]">Readings</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
              {summary.count}
            </p>
            <p className="mt-1 text-xs text-[#6e8377] tabular-nums">
              {summary.flagged} flagged
            </p>
          </div>

          <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
            <p className="text-xs text-[#9fb0a6]">Total Distance</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
              {summary.totalDistance.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-[#6e8377]">{unit}</p>
          </div>

          <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
            <p className="text-xs text-[#9fb0a6]">Net Displacement</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-cyan-300">
              {summary.netDisplacement.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-[#6e8377]">{unit} start to latest</p>
          </div>

          <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
            <p className="text-xs text-[#9fb0a6]">Average Speed</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
              {formatNum(summary.avgSpeed)}
            </p>
            <p className="mt-1 text-xs text-[#6e8377]">{unit}/s</p>
          </div>

          <div className="col-span-2 rounded-xl border border-[#233029] bg-[#121815] p-4">
            <p className="text-xs text-[#9fb0a6]">Latest Check</p>
            <p
              className={`mt-2 text-lg font-semibold ${
                summary.latestStatus
                  ? statusTextColor(summary.latestStatus)
                  : 'text-[#6e8377]'
              }`}
            >
              {summary.latestStatus ?? 'Waiting for first reading'}
            </p>
            <p className="mt-1 text-xs text-[#9fb0a6]">
              {summary.latestStatus
                ? summary.latestReason
                : 'Enter an object number below and click Record Reading.'}
            </p>
          </div>
        </div>
      </div>

      {/* Record Movement Reading Form */}
      <form
        onSubmit={handleRecordReading}
        noValidate
        className="space-y-5 rounded-xl border border-[#233029] bg-[#121815] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#233029] pb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#eef4f0]">
              Object Movement Entry &amp; Limits
            </h3>
          </div>

          <div
            className="flex items-center gap-1 rounded-lg bg-[#18201b] p-1"
            role="group"
            aria-label="Coordinate mode"
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setFormError('');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === m
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#9fb0a6] hover:text-[#eef4f0]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-200"
          >
            {formError}
          </div>
        )}

        {/* Primary reading fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label
              htmlFor="mv-object"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              Object label
            </label>
            <input
              id="mv-object"
              type="text"
              value={objectLabel}
              onChange={(e) => setObjectLabel(e.target.value)}
              placeholder="e.g. Object 1"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="mv-x"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              {mode === '1D' ? 'Position / Value' : 'X'} <span className="text-rose-400">*</span>
            </label>
            <input
              id="mv-x"
              type="number"
              step="any"
              value={xRaw}
              onChange={(e) => setXRaw(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          {mode !== '1D' && (
            <div>
              <label
                htmlFor="mv-y"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Y <span className="text-rose-400">*</span>
              </label>
              <input
                id="mv-y"
                type="number"
                step="any"
                value={yRaw}
                onChange={(e) => setYRaw(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>
          )}

          {mode === '3D' && (
            <div>
              <label
                htmlFor="mv-z"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Z <span className="text-rose-400">*</span>
              </label>
              <input
                id="mv-z"
                type="number"
                step="any"
                value={zRaw}
                onChange={(e) => setZRaw(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="mv-unit"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              Unit
            </label>
            <select
              id="mv-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional threshold checks */}
        <div className="grid grid-cols-1 gap-4 border-t border-[#233029] pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="mv-min"
              className="mb-1.5 block text-xs font-medium text-[#9fb0a6]"
            >
              Min value (1D)
            </label>
            <input
              id="mv-min"
              type="number"
              step="any"
              value={minValueRaw}
              onChange={(e) => setMinValueRaw(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="mv-max"
              className="mb-1.5 block text-xs font-medium text-[#9fb0a6]"
            >
              Max value (1D)
            </label>
            <input
              id="mv-max"
              type="number"
              step="any"
              value={maxValueRaw}
              onChange={(e) => setMaxValueRaw(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="mv-max-step"
              className="mb-1.5 block text-xs font-medium text-[#9fb0a6]"
            >
              Max step Δ ({unit})
            </label>
            <input
              id="mv-max-step"
              type="number"
              step="any"
              min="0"
              value={maxStepRaw}
              onChange={(e) => setMaxStepRaw(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="mv-max-speed"
              className="mb-1.5 block text-xs font-medium text-[#9fb0a6]"
            >
              Max speed ({unit}/s)
            </label>
            <input
              id="mv-max-speed"
              type="number"
              step="any"
              min="0"
              value={maxSpeedRaw}
              onChange={(e) => setMaxSpeedRaw(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 font-mono text-sm tabular-nums text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-xs text-[#c4d3ca]">
              <input
                type="checkbox"
                checked={increasingOnly}
                onChange={(e) => setIncreasingOnly(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
              Flag decreases
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="mv-note"
              className="mb-1.5 block text-xs font-medium text-[#9fb0a6]"
            >
              Note (optional)
            </label>
            <input
              id="mv-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Observation at this timestamp"
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-5 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Record Reading at {formatStopwatch(elapsedMs)}
          </button>
        </div>
      </form>

      {/* Motion Plot */}
      {chartModel && (
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#c4d3ca]">
              {chartModel.yLabel} over Stopwatch Time (s)
            </span>
            <span className="text-[#6e8377]">
              Cyan baseline · Emerald in range · Amber unchanged/reversed · Rose out of limit
            </span>
          </div>
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartModel.width} ${chartModel.height}`}
              className="h-48 w-full min-w-[420px]"
              role="img"
              aria-label="Object movement numbers chart over elapsed time"
            >
              {/* Grid lines */}
              {[0, 0.5, 1].map((frac) => {
                const y = chartModel.padT + frac * chartModel.plotH;
                const val = chartModel.maxV - frac * (chartModel.maxV - chartModel.minV);
                return (
                  <g key={frac}>
                    <line
                      x1={chartModel.padL}
                      y1={y}
                      x2={chartModel.width - chartModel.padR}
                      y2={y}
                      stroke="#233029"
                      strokeWidth="1"
                    />
                    <text
                      x={chartModel.padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#6e8377"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Threshold guides in 1D */}
              {mode === '1D' && limits.maxValue !== null && (
                <line
                  x1={chartModel.padL}
                  y1={chartModel.yOf(limits.maxValue)}
                  x2={chartModel.width - chartModel.padR}
                  y2={chartModel.yOf(limits.maxValue)}
                  stroke="#fb7185"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  opacity="0.7"
                />
              )}
              {mode === '1D' && limits.minValue !== null && (
                <line
                  x1={chartModel.padL}
                  y1={chartModel.yOf(limits.minValue)}
                  x2={chartModel.width - chartModel.padR}
                  y2={chartModel.yOf(limits.minValue)}
                  stroke="#fb7185"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  opacity="0.7"
                />
              )}

              {/* Movement line */}
              {chartModel.points.length > 1 && (
                <path
                  d={chartModel.linePath}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Points */}
              {chartModel.points.map((pt, i) => (
                <circle
                  key={`${pt.label}-${i}`}
                  cx={pt.cx}
                  cy={pt.cy}
                  r="4.5"
                  fill={statusDotColor(pt.status)}
                  stroke="#0b0f0d"
                  strokeWidth="1.5"
                >
                  <title>
                    {pt.label}: {pt.val.toFixed(2)} {unit} at {pt.time.toFixed(2)}s ({pt.status})
                  </title>
                </circle>
              ))}

              {/* X-axis min/max labels */}
              <text
                x={chartModel.padL}
                y={chartModel.height - 8}
                fill="#6e8377"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {chartModel.minT.toFixed(1)}s
              </text>
              <text
                x={chartModel.width - chartModel.padR}
                y={chartModel.height - 8}
                textAnchor="end"
                fill="#6e8377"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {chartModel.maxT.toFixed(1)}s
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* Filter & Recorded Readings */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[#eef4f0]">
            Recorded Readings
          </h3>
          <div className="flex items-center gap-1 rounded-lg bg-[#121815] p-1 border border-[#233029]">
            {(
              [
                ['all', `All (${analyzed.length})`],
                [
                  'ok',
                  `In Range (${
                    analyzed.filter(
                      (a) => a.status === 'In Range' || a.status === 'Baseline'
                    ).length
                  })`,
                ],
                ['flagged', `Flagged (${summary.flagged})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  filter === key
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-[#9fb0a6] hover:text-[#eef4f0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {analyzed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-10 text-center">
            <p className="text-sm font-medium text-[#c4d3ca]">
              No movement readings recorded yet.
            </p>
            <p className="mt-1 text-xs text-[#6e8377]">
              Start the stopwatch, enter an object number above, and click &ldquo;Record Reading&rdquo; to check displacement, speed, and limits.
            </p>
          </div>
        ) : filteredAnalyzed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center">
            <p className="text-sm font-medium text-[#c4d3ca]">
              No readings match the selected filter.
            </p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="mt-2 text-xs font-medium text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
            >
              Show all readings
            </button>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-xl border border-[#233029] bg-[#121815] lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#233029] bg-[#151d19] text-xs font-medium uppercase tracking-wider text-[#9fb0a6]">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Δt</th>
                    <th className="px-4 py-3">Object &amp; Reading</th>
                    <th className="px-4 py-3">Step Δ</th>
                    <th className="px-4 py-3">Speed</th>
                    <th className="px-4 py-3">Accel</th>
                    <th className="px-4 py-3">Check</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#233029]">
                  {filteredAnalyzed.map((row) => (
                    <tr
                      key={row.reading.id}
                      className="align-top transition hover:bg-[#151d19]/60"
                    >
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#6e8377]">
                        {row.index}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#eef4f0]">
                        {formatStopwatch(row.reading.elapsedMs)}
                        <div className="text-[11px] text-[#6e8377]">
                          {row.elapsedSec.toFixed(2)}s
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#9fb0a6]">
                        {row.dtSec === null ? '—' : `${row.dtSec.toFixed(2)}s`}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#eef4f0]">
                          {row.reading.objectLabel} ·{' '}
                          <span className="font-mono tabular-nums text-cyan-300">
                            {formatReadingCoords(row.reading)}
                          </span>
                        </p>
                        {row.reading.note && (
                          <p className="mt-0.5 text-xs text-[#9fb0a6]">
                            {row.reading.note}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#c4d3ca]">
                        {row.stepDelta === null
                          ? '—'
                          : `${row.stepDelta.toFixed(2)} ${row.reading.unit}`}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#c4d3ca]">
                        {row.speed === null
                          ? '—'
                          : `${row.speed.toFixed(2)} ${row.reading.unit}/s`}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#9fb0a6]">
                        {row.accel === null
                          ? '—'
                          : `${row.accel.toFixed(2)} ${row.reading.unit}/s²`}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={`font-semibold ${statusTextColor(row.status)}`}>
                          {row.status}
                        </span>
                        <div className="mt-0.5 text-[11px] text-[#6e8377]">
                          {row.reason}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row.reading)}
                          aria-label={`Delete reading #${row.index}`}
                          className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-rose-500/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="grid grid-cols-1 gap-3 lg:hidden">
              {filteredAnalyzed.map((row) => (
                <div
                  key={row.reading.id}
                  className="space-y-2.5 rounded-xl border border-[#233029] bg-[#121815] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#6e8377] font-mono tabular-nums">
                        #{row.index} · {formatStopwatch(row.reading.elapsedMs)} ({row.elapsedSec.toFixed(2)}s)
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#eef4f0]">
                        {row.reading.objectLabel} ·{' '}
                        <span className="font-mono tabular-nums text-cyan-300">
                          {formatReadingCoords(row.reading)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row.reading)}
                      aria-label={`Delete reading #${row.index}`}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#9fb0a6]">
                    <span>Δt: {row.dtSec === null ? '—' : `${row.dtSec.toFixed(2)}s`}</span>
                    <span>Step Δ: {formatNum(row.stepDelta)}</span>
                    <span>Speed: {formatNum(row.speed)}/s</span>
                  </div>

                  <div className="text-xs">
                    <span className={`font-semibold ${statusTextColor(row.status)}`}>
                      {row.status}
                    </span>
                    <span className="text-[#6e8377]"> · {row.reason}</span>
                  </div>

                  {row.reading.note && (
                    <p className="text-xs text-[#9fb0a6]">{row.reading.note}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete movement reading?"
        description={`Remove the reading for "${deleteTarget?.objectLabel ?? ''}" recorded at ${formatStopwatch(deleteTarget?.elapsedMs ?? 0)}?`}
        confirmLabel="Delete Reading"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteReading(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear all movement readings?"
        description="All recorded object movement numbers will be removed from this session. Export CSV or JSON first if you want a backup."
        confirmLabel="Clear Readings"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearReadings();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
