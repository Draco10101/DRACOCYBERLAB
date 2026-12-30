export interface TimingLogEntry {
  id: string;
  timestamp: string; // ISO-8601 or formatted local time
  stopwatchMs: number;
  lapMs?: number | null;
  movement?: string; // e.g., "idle", "walking", "accelerometer:0.42g"
  notes?: string;
}

function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  const needsQuotes = /[",\n\r]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function formatDuration(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = Math.floor(safeMs % 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function exportTimingLogsCsv(
  logs: TimingLogEntry[],
  filenamePrefix = 'timing-logs'
): void {
  if (logs.length === 0) return;

  const headers = [
    'id',
    'timestamp',
    'stopwatch_ms',
    'stopwatch_formatted',
    'lap_ms',
    'movement',
    'notes',
  ];

  const rows = logs.map((entry) => [
    escapeCsvCell(entry.id),
    escapeCsvCell(entry.timestamp),
    escapeCsvCell(entry.stopwatchMs),
    escapeCsvCell(formatDuration(entry.stopwatchMs)),
    escapeCsvCell(entry.lapMs ?? ''),
    escapeCsvCell(entry.movement ?? ''),
    escapeCsvCell(entry.notes ?? ''),
  ]);

  const csvBody = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  // UTF-8 BOM helps Excel open non-ASCII characters cleanly
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  link.href = url;
  link.download = `${filenamePrefix}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
