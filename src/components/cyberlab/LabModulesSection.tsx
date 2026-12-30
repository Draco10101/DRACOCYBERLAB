import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { MODULE_CATEGORIES } from '../../data/cyberlabDefaults';
import type { LabModule, ModuleDifficulty, ModuleStatus } from '../../types/cyberlab';
import { ConfirmModal } from './ConfirmModal';

interface LabModulesSectionProps {
  modules: LabModule[];
  onAddModule: (module: Omit<LabModule, 'id'>) => void;
  onUpdateModule: (module: LabModule) => void;
  onDeleteModule: (id: string) => void;
}

const DIFFICULTIES: readonly ModuleDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const STATUSES: readonly ModuleStatus[] = ['Not Started', 'In Progress', 'Complete'];

const STATUS_STYLE: Record<ModuleStatus, string> = {
  'Not Started': 'border-[#34473d] bg-[#18201b] text-[#9fb0a6]',
  'In Progress': 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  Complete: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

export const LabModulesSection: React.FC<LabModulesSectionProps> = ({
  modules,
  onAddModule,
  onUpdateModule,
  onDeleteModule,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LabModule | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(MODULE_CATEGORIES[0]);
  const [difficulty, setDifficulty] = useState<ModuleDifficulty>('Beginner');
  const [status, setStatus] = useState<ModuleStatus>('Not Started');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const summary = useMemo(() => {
    const total = modules.length;
    const complete = modules.filter((m) => m.status === 'Complete').length;
    const inProgress = modules.filter((m) => m.status === 'In Progress').length;
    const notStarted = modules.filter((m) => m.status === 'Not Started').length;
    const pct = total === 0 ? 0 : Math.round((complete / total) * 100);
    return { total, complete, inProgress, notStarted, pct };
  }, [modules]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(MODULE_CATEGORIES);
    modules.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return Array.from(set);
  }, [modules]);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
      );
    });
  }, [modules, search, categoryFilter]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory(MODULE_CATEGORIES[0]);
    setDifficulty('Beginner');
    setStatus('Not Started');
    setNotes('');
    setFormError('');
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (mod: LabModule) => {
    setEditingId(mod.id);
    setTitle(mod.title);
    setCategory(mod.category);
    setDifficulty(mod.difficulty);
    setStatus(mod.status);
    setNotes(mod.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedCategory = category.trim();
    if (!trimmedTitle) {
      setFormError('Module title is required.');
      return;
    }
    if (!trimmedCategory) {
      setFormError('Category is required.');
      return;
    }
    setFormError('');

    if (editingId) {
      onUpdateModule({
        id: editingId,
        title: trimmedTitle,
        category: trimmedCategory,
        difficulty,
        status,
        notes: notes.trim(),
      });
    } else {
      onAddModule({
        title: trimmedTitle,
        category: trimmedCategory,
        difficulty,
        status,
        notes: notes.trim(),
      });
    }
    setFormOpen(false);
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Lab Modules
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Track defensive learning modules, difficulty levels, and study notes.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Module
        </button>
      </div>

      {/* Progress Summary */}
      <div className="rounded-xl border border-[#233029] bg-[#121815] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid grid-cols-3 gap-6 sm:gap-10">
            <div>
              <p className="text-xs text-[#9fb0a6]">Not Started</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#eef4f0]">
                {summary.notStarted}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9fb0a6]">In Progress</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-cyan-300">
                {summary.inProgress}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9fb0a6]">Complete</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-300">
                {summary.complete}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#9fb0a6]">Module Progress</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#eef4f0]">
              {summary.pct}%
            </p>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#18201b]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
            style={{ width: `${summary.pct}%` }}
          />
        </div>
      </div>

      {/* Add/Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-emerald-500/30 bg-[#121815] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#eef4f0]">
              {editingId ? 'Edit Module' : 'New Module'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close module form"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="mod-title"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="mod-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Packet capture basics in an isolated VM"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="mod-category"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Category <span className="text-rose-400">*</span>
              </label>
              <select
                id="mod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="mod-difficulty"
                  className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
                >
                  Difficulty
                </label>
                <select
                  id="mod-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as ModuleDifficulty)}
                  className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-2.5 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="mod-status"
                  className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
                >
                  Status
                </label>
                <select
                  id="mod-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ModuleStatus)}
                  className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-2.5 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="mod-notes"
              className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
            >
              Notes
            </label>
            <textarea
              id="mod-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write study objectives, lab setup reminders, or key takeaways."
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
              {editingId ? 'Save Changes' : 'Save Module'}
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
            placeholder="Search modules or notes..."
            aria-label="Search modules"
            className="w-full rounded-lg border border-[#233029] bg-[#121815] py-2 pl-9 pr-3 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter modules by category"
          className="rounded-lg border border-[#233029] bg-[#121815] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
        >
          <option value="All">All categories</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Empty states / Table & Cards */}
      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-10 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">No lab modules yet.</p>
          <p className="mt-1 text-xs text-[#6e8377]">
            Click &ldquo;Add Module&rdquo; to start tracking your defensive learning plan.
          </p>
        </div>
      ) : filteredModules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">No modules match your filter.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryFilter('All');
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
                  <th className="px-4 py-3">Title &amp; Notes</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Difficulty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#233029]">
                {filteredModules.map((mod) => (
                  <tr key={mod.id} className="align-top transition hover:bg-[#151d19]/60">
                    <td className="max-w-md px-4 py-3.5">
                      <p className="font-medium text-[#eef4f0]">{mod.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#9fb0a6]">
                        {mod.notes || 'No notes recorded.'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#c4d3ca]">
                      {mod.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#c4d3ca]">
                      {mod.difficulty}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <select
                        aria-label={`Status for ${mod.title}`}
                        value={mod.status}
                        onChange={(e) =>
                          onUpdateModule({
                            ...mod,
                            status: e.target.value as ModuleStatus,
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-400/40 ${STATUS_STYLE[mod.status]}`}
                      >
                        {STATUSES.map((s) => (
                          <option
                            key={s}
                            value={s}
                            className="bg-[#121815] text-[#eef4f0]"
                          >
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(mod)}
                          aria-label={`Edit ${mod.title}`}
                          className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-[#eef4f0]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(mod)}
                          aria-label={`Delete ${mod.title}`}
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

          {/* Mobile/Tablet cards */}
          <div className="grid grid-cols-1 gap-3 lg:hidden">
            {filteredModules.map((mod) => (
              <div
                key={mod.id}
                className="rounded-xl border border-[#233029] bg-[#121815] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#eef4f0]">{mod.title}</h3>
                    <p className="mt-0.5 text-xs text-[#9fb0a6]">
                      {mod.category} &middot; {mod.difficulty}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(mod)}
                      aria-label={`Edit ${mod.title}`}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(mod)}
                      aria-label={`Delete ${mod.title}`}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-1.5 text-[#c4d3ca] hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#9fb0a6]">
                  {mod.notes || 'No notes recorded.'}
                </p>
                <div className="pt-1">
                  <select
                    aria-label={`Status for ${mod.title}`}
                    value={mod.status}
                    onChange={(e) =>
                      onUpdateModule({
                        ...mod,
                        status: e.target.value as ModuleStatus,
                      })
                    }
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium outline-none ${STATUS_STYLE[mod.status]}`}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-[#121815] text-[#eef4f0]">
                        {s}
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
        title="Delete lab module?"
        description={`"${deleteTarget?.title ?? ''}" will be removed from this session. Export JSON first if you want a backup.`}
        confirmLabel="Delete Module"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteModule(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
