import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { LabModule, SessionLogEntry } from '../../types/cyberlab';
import { ConfirmModal } from './ConfirmModal';

interface SessionLogSectionProps {
  logs: SessionLogEntry[];
  modules: LabModule[];
  onAddLog: (entry: Omit<SessionLogEntry, 'id'>) => void;
  onUpdateLog: (entry: SessionLogEntry) => void;
  onDeleteLog: (id: string) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const SessionLogSection: React.FC<SessionLogSectionProps> = ({
  logs,
  modules,
  onAddLog,
  onUpdateLog,
  onDeleteLog,
}) => {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SessionLogEntry | null>(null);

  const [date, setDate] = useState(getTodayIso());
  const [duration, setDuration] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [learned, setLearned] = useState('');
  const [blockers, setBlockers] = useState('');
  const [formError, setFormError] = useState('');

  const moduleOptions = useMemo(() => {
    const names = new Set<string>();
    modules.forEach((m) => {
      if (m.title) names.add(m.title);
    });
    logs.forEach((l) => {
      if (l.module) names.add(l.module);
    });
    return Array.from(names);
  }, [modules, logs]);

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      })
      .filter((entry) => {
        if (moduleFilter !== 'All' && entry.module !== moduleFilter) return false;
        if (!q) return true;
        return (
          entry.module.toLowerCase().includes(q) ||
          entry.learned.toLowerCase().includes(q) ||
          entry.blockers.toLowerCase().includes(q) ||
          entry.duration.toLowerCase().includes(q) ||
          entry.date.toLowerCase().includes(q)
        );
      });
  }, [logs, search, moduleFilter]);

  const resetForm = () => {
    setEditingId(null);
    setDate(getTodayIso());
    setDuration('');
    setModuleName(modules[0]?.title ?? '');
    setLearned('');
    setBlockers('');
    setFormError('');
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (entry: SessionLogEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setDuration(entry.duration);
    setModuleName(entry.module);
    setLearned(entry.learned);
    setBlockers(entry.blockers);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date.trim()) {
      setFormError('Session date is required.');
      return;
    }
    if (!duration.trim()) {
      setFormError('Duration is required (for example, "45 min").');
      return;
    }
    if (!moduleName.trim()) {
      setFormError('Module worked on is required.');
      return;
    }
    if (!learned.trim()) {
      setFormError('Record at least a short note on what was learned.');
      return;
    }
    setFormError('');

    const payload = {
      date: date.trim(),
      duration: duration.trim(),
      module: moduleName.trim(),
      learned: learned.trim(),
      blockers: blockers.trim(),
    };

    if (editingId) {
      onUpdateLog({ id: editingId, ...payload });
    } else {
      onAddLog(payload);
    }
    setFormOpen(false);
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Session Log
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Record what you studied, how long you practiced, and any blockers. Newest entries appear first.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Entry
        </button>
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
              {editingId ? 'Edit Session Entry' : 'New Session Entry'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close session form"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="log-date"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Date <span className="text-rose-400">*</span>
              </label>
              <input
                id="log-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="log-duration"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Duration <span className="text-rose-400">*</span>
              </label>
              <input
                id="log-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 45 min"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="log-module"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Module worked on <span className="text-rose-400">*</span>
              </label>
              <input
                id="log-module"
                type="text"
                list="lab-module-datalist"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                placeholder="Pick or type a module"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
              <datalist id="lab-module-datalist">
                {moduleOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label
              htmlFor="log-learned"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              What was learned <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="log-learned"
              rows={3}
              value={learned}
              onChange={(e) => setLearned(e.target.value)}
              placeholder="Summarize concepts covered, commands reviewed, or documentation completed."
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
          </div>

          <div>
            <label
              htmlFor="log-blockers"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              Blockers (optional)
            </label>
            <textarea
              id="log-blockers"
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Note open questions or setup hurdles to revisit next session."
              className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
            />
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

      {/* Search & Filter */}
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
            placeholder="Search session notes, modules, or blockers..."
            aria-label="Search session logs"
            className="w-full rounded-lg border border-[#233029] bg-[#121815] py-2 pl-9 pr-3 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
          />
        </div>
        <select
          aria-label="Filter session logs by module"
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded-lg border border-[#233029] bg-[#121815] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
        >
          <option value="All">All modules</option>
          {moduleOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Empty state / List */}
      {logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-10 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">No session entries yet.</p>
          <p className="mt-1 text-xs text-[#6e8377]">
            Log your study sessions to keep a clear record of what you worked on and when.
          </p>
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">
            No session entries match your search or module filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setModuleFilter('All');
            }}
            className="mt-2 text-xs font-medium text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
          >
            Clear search &amp; filter
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedAndFiltered.map((entry) => (
            <article
              key={entry.id}
              className="rounded-xl border border-[#233029] bg-[#121815] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#eef4f0]">{entry.module}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-[#9fb0a6] tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      {entry.date}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      {entry.duration}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditForm(entry)}
                    aria-label={`Edit session on ${entry.date}`}
                    className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-[#eef4f0]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`Delete session on ${entry.date}`}
                    className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#233029] pt-3 md:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6e8377]">
                    What was learned
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#c4d3ca]">
                    {entry.learned}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6e8377]">
                    Blockers
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#9fb0a6]">
                    {entry.blockers || 'None recorded.'}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete session entry?"
        description={`The session entry for "${deleteTarget?.module ?? ''}" on ${deleteTarget?.date ?? ''} will be removed.`}
        confirmLabel="Delete Entry"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteLog(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
