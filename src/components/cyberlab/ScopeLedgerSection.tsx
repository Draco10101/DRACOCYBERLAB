import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ScopeLedgerEntry, ScopeLedgerStatus } from '../../types/cyberlab';
import { exportScopeLedgerCsv, parseScopeLedgerCsv } from '../../utils/scopeLedgerCsv';
import { ConfirmModal } from './ConfirmModal';

interface ScopeLedgerSectionProps {
  entries: ScopeLedgerEntry[];
  onAddEntry: (entry: Omit<ScopeLedgerEntry, 'id'>) => void;
  onUpdateEntry: (entry: ScopeLedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onReplaceEntries: (entries: ScopeLedgerEntry[]) => void;
}

const STATUSES: readonly ScopeLedgerStatus[] = ['blocked', 'planned', 'approved', 'done'];

const STATUS_STYLE: Record<ScopeLedgerStatus, string> = {
  blocked: 'text-rose-300',
  planned: 'text-cyan-300',
  approved: 'text-amber-300',
  done: 'text-emerald-300',
};

const STATUS_SELECT_STYLE: Record<ScopeLedgerStatus, string> = {
  blocked: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  planned: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  approved: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  done: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ScopeLedgerSection: React.FC<ScopeLedgerSectionProps> = ({
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onReplaceEntries,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ScopeLedgerStatus>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScopeLedgerEntry | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [date, setDate] = useState(getTodayIso());
  const [project, setProject] = useState('');
  const [category, setCategory] = useState('scope_check');
  const [target, setTarget] = useState('');
  const [steps, setSteps] = useState('');
  const [result, setResult] = useState('');
  const [status, setStatus] = useState<ScopeLedgerStatus>('planned');
  const [formError, setFormError] = useState('');

  const counts = useMemo(() => {
    return {
      total: entries.length,
      blocked: entries.filter((e) => e.status === 'blocked').length,
      planned: entries.filter((e) => e.status === 'planned').length,
      approved: entries.filter((e) => e.status === 'approved').length,
      done: entries.filter((e) => e.status === 'done').length,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((entry) => {
        if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
        if (!q) return true;
        return (
          entry.project.toLowerCase().includes(q) ||
          entry.category.toLowerCase().includes(q) ||
          entry.target.toLowerCase().includes(q) ||
          entry.steps.toLowerCase().includes(q) ||
          entry.result.toLowerCase().includes(q)
        );
      });
  }, [entries, search, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayIso());
    setProject('');
    setCategory('scope_check');
    setTarget('');
    setSteps('');
    setResult('');
    setStatus('planned');
    setFormError('');
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (entry: ScopeLedgerEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setProject(entry.project);
    setCategory(entry.category);
    setTarget(entry.target);
    setSteps(entry.steps);
    setResult(entry.result);
    setStatus(entry.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date.trim()) {
      setFormError('Date is required.');
      return;
    }
    if (!project.trim()) {
      setFormError('Project is required.');
      return;
    }
    if (!category.trim()) {
      setFormError('Category is required.');
      return;
    }
    if (!target.trim()) {
      setFormError('Target is required.');
      return;
    }
    if (!steps.trim()) {
      setFormError('Record the authorization or review steps.');
      return;
    }
    setFormError('');

    const payload = {
      date: date.trim(),
      project: project.trim(),
      category: category.trim(),
      target: target.trim(),
      steps: steps.trim(),
      result: result.trim(),
      status,
    };

    if (editingId) {
      onUpdateEntry({ id: editingId, ...payload });
    } else {
      onAddEntry(payload);
    }
    setFormOpen(false);
    resetForm();
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setNotice({ kind: 'error', message: 'CSV file must be smaller than 2 MB.' });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseScopeLedgerCsv(text);
      if (parsed.ok === false) {
        setNotice({ kind: 'error', message: parsed.error });
        return;
      }
      onReplaceEntries(parsed.entries);
      setNotice({
        kind: 'success',
        message: `Imported ${parsed.entries.length} scope ledger row(s) from CSV.`,
      });
    } catch {
      setNotice({ kind: 'error', message: 'Could not read the selected CSV file.' });
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="text/csv,.csv"
        onChange={handleImportCsvFile}
        className="sr-only"
        aria-label="Import Scope Ledger CSV file"
      />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Scope Ledger
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Track authorization gates, policy checks, and read-only self-audits before any lab activity.
          </p>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#233029] bg-[#121815] px-3.5 py-2 text-sm font-medium text-[#c4d3ca] transition hover:border-cyan-500/40 hover:text-[#eef4f0]"
          >
            <Upload className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => exportScopeLedgerCsv(entries)}
            disabled={entries.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#233029] bg-[#121815] px-3.5 py-2 text-sm font-medium text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-[#eef4f0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Scope reminder */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <p className="leading-relaxed">
          Pre-loaded from your attached ledger (<span className="font-mono text-xs text-amber-200">scope-ledger-reputation-log-2026-12-29</span>). Keep blocked targets strictly untouched until written scope confirmation is verified.{' '}
          <a
            href="/assets/aistudio/scope-ledger-reputation-log-2026-12-29_e8d894c0.csv"
            download
            className="font-medium text-amber-200 underline underline-offset-4 hover:text-white"
          >
            Download original CSV
          </a>
        </p>
      </div>

      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.kind === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="shrink-0 rounded p-0.5 opacity-80 transition hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <p className="text-xs text-[#9fb0a6]">Total Entries</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
            {counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <p className="text-xs text-[#9fb0a6]">Blocked</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rose-300">
            {counts.blocked}
          </p>
        </div>
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <p className="text-xs text-[#9fb0a6]">Planned</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-cyan-300">
            {counts.planned}
          </p>
        </div>
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <p className="text-xs text-[#9fb0a6]">Approved / Done</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
            {counts.approved + counts.done}
          </p>
        </div>
      </div>

      {/* Add/Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-xl border border-emerald-500/30 bg-[#121815] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#eef4f0]">
              {editingId ? 'Edit Scope Entry' : 'New Scope Entry'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close scope form"
              className="rounded-lg p-1.5 text-[#6e8377] transition hover:bg-[#18201b] hover:text-[#eef4f0]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="scope-date"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Date <span className="text-rose-400">*</span>
              </label>
              <input
                id="scope-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="scope-project"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Project <span className="text-rose-400">*</span>
              </label>
              <input
                id="scope-project"
                type="text"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder="e.g. draco"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="scope-category"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Category <span className="text-rose-400">*</span>
              </label>
              <input
                id="scope-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="scope_check or self_audit"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="scope-target"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Target <span className="text-rose-400">*</span>
              </label>
              <input
                id="scope-target"
                type="text"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="Domain, folder, or lab VM"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="scope-status"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Status
              </label>
              <select
                id="scope-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ScopeLedgerStatus)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="scope-steps"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Steps <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="scope-steps"
                rows={2}
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                placeholder="Describe authorization or policy review steps taken."
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>
            <div>
              <label
                htmlFor="scope-result"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Result
              </label>
              <textarea
                id="scope-result"
                rows={2}
                value={result}
                onChange={(e) => setResult(e.target.value)}
                placeholder="Outcome, safe harbor status, or next blocker."
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="shrink-0 whitespace-nowrap rounded-lg border border-[#233029] bg-[#18201b] px-4 py-2 text-sm font-medium text-[#c4d3ca] transition hover:text-[#eef4f0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="shrink-0 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
            >
              {editingId ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Status filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e8377]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search target, project, steps, or result..."
            aria-label="Search scope ledger"
            className="w-full rounded-lg border border-[#233029] bg-[#121815] py-2 pl-9 pr-3 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
          />
        </div>
        <select
          aria-label="Filter scope ledger by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ScopeLedgerStatus)}
          className="rounded-lg border border-[#233029] bg-[#121815] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
        >
          <option value="all">All statuses</option>
          {STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Empty states / Table */}
      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-10 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">No scope ledger entries yet.</p>
          <p className="mt-1 text-xs text-[#6e8377]">
            Import a CSV or add an entry to track authorization status before testing.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">
            No entries match your search or status filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="mt-2 text-xs font-medium text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
          >
            Clear search &amp; filter
          </button>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#233029] bg-[#121815] lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#233029] bg-[#151d19] text-xs font-medium uppercase tracking-wider text-[#9fb0a6]">
                <tr>
                  <th className="px-4 py-3">Date &amp; Project</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Steps &amp; Result</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#233029]">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="align-top transition hover:bg-[#151d19]/60">
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                      <p className="font-mono tabular-nums text-[#eef4f0]">{entry.date}</p>
                      <p className="mt-0.5 text-[#9fb0a6]">
                        {entry.project} · {entry.category}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#eef4f0]">
                      {entry.target}
                    </td>
                    <td className="max-w-lg px-4 py-3.5 text-xs leading-relaxed">
                      <p className="text-[#c4d3ca]">{entry.steps}</p>
                      <p className={`mt-1 font-medium ${STATUS_STYLE[entry.status]}`}>
                        {entry.result || 'No result recorded.'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <select
                        aria-label={`Status for ${entry.target}`}
                        value={entry.status}
                        onChange={(e) =>
                          onUpdateEntry({
                            ...entry,
                            status: e.target.value as ScopeLedgerStatus,
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium outline-none ${STATUS_SELECT_STYLE[entry.status]}`}
                      >
                        {STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-[#121815] text-[#eef4f0]"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(entry)}
                          aria-label={`Edit ${entry.target}`}
                          className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-[#eef4f0]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(entry)}
                          aria-label={`Delete ${entry.target}`}
                          className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-rose-500/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="grid grid-cols-1 gap-3 lg:hidden">
            {filtered.map((entry) => (
              <div
                key={entry.id}
                className="space-y-2.5 rounded-xl border border-[#233029] bg-[#121815] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs tabular-nums text-[#6e8377]">
                      {entry.date} · {entry.project} · {entry.category}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[#eef4f0]">
                      {entry.target}
                    </h3>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(entry)}
                      aria-label={`Edit ${entry.target}`}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label={`Delete ${entry.target}`}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#c4d3ca]">{entry.steps}</p>
                <p className={`text-xs font-medium ${STATUS_STYLE[entry.status]}`}>
                  {entry.result || 'No result recorded.'}
                </p>
                <div className="pt-1">
                  <select
                    aria-label={`Status for ${entry.target}`}
                    value={entry.status}
                    onChange={(e) =>
                      onUpdateEntry({
                        ...entry,
                        status: e.target.value as ScopeLedgerStatus,
                      })
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium outline-none ${STATUS_SELECT_STYLE[entry.status]}`}
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st} className="bg-[#121815] text-[#eef4f0]">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete scope ledger entry?"
        description={`"${deleteTarget?.target ?? ''}" will be removed from this session. Export CSV or JSON first if you want a backup.`}
        confirmLabel="Delete Entry"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteEntry(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
