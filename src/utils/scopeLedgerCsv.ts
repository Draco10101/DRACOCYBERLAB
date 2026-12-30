import type { ScopeLedgerEntry, ScopeLedgerStatus } from '../types/cyberlab';

const ALLOWED_STATUSES: readonly ScopeLedgerStatus[] = [
  'blocked',
  'planned',
  'approved',
  'done',
];

function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  const needsQuotes = /[",\n\r]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

/** Minimal RFC-4180 CSV parser supporting quoted cells, commas, and newlines. */
function parseCsvRows(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export type ParseScopeCsvResult =
  | { ok: true; entries: ScopeLedgerEntry[] }
  | { ok: false; error: string };

export function parseScopeLedgerCsv(raw: string): ParseScopeCsvResult {
  const rows = parseCsvRows(raw);
  if (rows.length === 0) {
    return { ok: false, error: 'The CSV file is empty.' };
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const required = ['date', 'project', 'category', 'target', 'steps', 'result', 'status'];
  const missing = required.filter((col) => !header.includes(col));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `CSV is missing required column(s): ${missing.join(', ')}.`,
    };
  }

  const colIndex = (name: string) => header.indexOf(name);
  const entries: ScopeLedgerEntry[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const date = (r[colIndex('date')] ?? '').trim();
    const project = (r[colIndex('project')] ?? '').trim();
    const category = (r[colIndex('category')] ?? '').trim();
    const target = (r[colIndex('target')] ?? '').trim();
    const steps = (r[colIndex('steps')] ?? '').trim();
    const result = (r[colIndex('result')] ?? '').trim();
    const statusRaw = (r[colIndex('status')] ?? '').trim().toLowerCase();

    if (!date || !project || !category || !target) {
      return {
        ok: false,
        error: `Row #${i + 1} is missing Date, Project, Category, or Target.`,
      };
    }

    if (!ALLOWED_STATUSES.includes(statusRaw as ScopeLedgerStatus)) {
      return {
        ok: false,
        error: `Row #${i + 1} has invalid status "${statusRaw}". Use blocked, planned, approved, or done.`,
      };
    }

    entries.push({
      id: `scope-csv-${Date.now()}-${i}`,
      date,
      project,
      category,
      target,
      steps,
      result,
      status: statusRaw as ScopeLedgerStatus,
    });
  }

  return { ok: true, entries };
}

export function exportScopeLedgerCsv(
  entries: ScopeLedgerEntry[],
  filenamePrefix = 'scope-ledger-reputation-log'
): void {
  if (entries.length === 0) return;
  const headers = ['Date', 'Project', 'Category', 'Target', 'Steps', 'Result', 'Status'];
  const rows = entries.map((e) => [
    escapeCsvCell(e.date),
    escapeCsvCell(e.project),
    escapeCsvCell(e.category),
    escapeCsvCell(e.target),
    escapeCsvCell(e.steps),
    escapeCsvCell(e.result),
    escapeCsvCell(e.status),
  ]);
  const csvBody = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${datePart}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
