import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ROCKS_PHASES } from '../../data/rocksDefaults';
import type {
  AssistantConnectionState,
  RocksPhase,
  RocksPriority,
  RocksTask,
  RocksTaskStatus,
  TriageResult,
} from '../../types/rocks';
import { requestTaskTriage } from '../../utils/rocksClient';
import { downloadJsonFile, priorityTextClass, sourceLabel } from './rocksShared';

interface TasksTriageTabProps {
  tasks: RocksTask[];
  triage: TriageResult | null;
  onTasksChange: (next: RocksTask[]) => void;
  onTriageChange: (next: TriageResult | null) => void;
  onStatusUpdate: (state: AssistantConnectionState, message?: string) => void;
  onResetDefaults: () => void;
}

const STATUS_OPTIONS: readonly RocksTaskStatus[] = [
  'Pending',
  'In Progress',
  'Blocked',
  'Done',
];

const PRIORITY_OPTIONS: readonly RocksPriority[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
];

export function TasksTriageTab({
  tasks,
  triage,
  onTasksChange,
  onTriageChange,
  onStatusUpdate,
  onResetDefaults,
}: TasksTriageTabProps) {
  const [phaseFilter, setPhaseFilter] = useState<'ALL' | RocksPhase>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RocksTaskStatus>('ALL');
  const [focusNote, setFocusNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [addingOpen, setAddingOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newPhase, setNewPhase] = useState<RocksPhase>('Planning & Content');
  const [newDescription, setNewDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    const list = tasks.filter((t) => {
      if (phaseFilter !== 'ALL' && t.phase !== phaseFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.rank !== undefined && b.rank !== undefined) return a.rank - b.rank;
      if (a.rank !== undefined) return -1;
      if (b.rank !== undefined) return 1;
      return ROCKS_PHASES.indexOf(a.phase) - ROCKS_PHASES.indexOf(b.phase);
    });
  }, [tasks, phaseFilter, statusFilter]);

  const groupedByPhase = useMemo(() => {
    return ROCKS_PHASES.map((phase) => ({
      phase,
      items: filteredTasks.filter((t) => t.phase === phase),
    })).filter((g) => g.items.length > 0);
  }, [filteredTasks]);

  const updateTask = (id: string, patch: Partial<RocksTask>) => {
    const stamp = new Date().toISOString().slice(0, 10);
    onTasksChange(
      tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: stamp } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    onTasksChange(tasks.filter((t) => t.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setFormError('Enter a task title before adding.');
      return;
    }
    const created: RocksTask = {
      id: `rc-task-${Date.now()}`,
      title,
      phase: newPhase,
      description: newDescription.trim(),
      status: 'Pending',
      priority: 'Medium',
      effortEstimate: '2h',
      notes: '',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onTasksChange([...tasks, created]);
    setNewTitle('');
    setNewDescription('');
    setFormError(null);
    setAddingOpen(false);
  };

  const handleRunTriage = async () => {
    if (tasks.length === 0) return;
    setLoading(true);
    setAppliedMsg(null);
    try {
      const response = await requestTaskTriage(tasks, focusNote);
      onTriageChange(response.data);
      onStatusUpdate(response.statusState, response.notice);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyTriage = () => {
    if (!triage) return;
    const byId = new Map(triage.recommendedOrder.map((rec) => [rec.taskId, rec]));
    const stamp = new Date().toISOString().slice(0, 10);
    const updated = tasks.map((task) => {
      const rec = byId.get(task.id);
      if (!rec) return task;
      return {
        ...task,
        rank: rec.rank,
        priority: rec.priority,
        effortEstimate: rec.effortEstimate || task.effortEstimate,
        quickWin: rec.quickWin,
        triageSource: triage.source,
        updatedAt: stamp,
      };
    });
    onTasksChange(updated);
    setAppliedMsg('Priorities, effort estimates, and launch order applied to your tasks.');
  };

  const sourceMeta = triage ? sourceLabel(triage.source) : null;

  return (
    <div className="space-y-6">
      <div className="bg-[#121815] border border-[#233029] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#EEF4F0]">
              Launch Task Triage
            </h2>
            <p className="text-sm text-[#9FB0A6]">
              Rank the 9 Rocks Computers Website launch tasks by dependency, priority, and quick wins.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() =>
                downloadJsonFile('rocks-computers-launch-tasks.json', {
                  exportedAt: new Date().toISOString(),
                  tasks,
                  triage,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#C4D3CA] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleRunTriage}
              disabled={loading || tasks.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {loading ? 'Triaging...' : 'Run Triage'}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={focusNote}
            onChange={(e) => setFocusNote(e.target.value)}
            maxLength={400}
            placeholder="Optional focus note (e.g., ship Home & Contact first, low budget hosting)"
            className="flex-1 px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
          />
          <button
            type="button"
            onClick={() => setAddingOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Add Task
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9FB0A6] hover:text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset 9 Tasks
          </button>
        </div>

        {addingOpen && (
          <form
            onSubmit={handleAddTask}
            className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                  Task title
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={160}
                  placeholder="e.g., Configure DNS TXT records for email"
                  className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#121815] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                  Launch phase
                </label>
                <select
                  value={newPhase}
                  onChange={(e) => setNewPhase(e.target.value as RocksPhase)}
                  className="w-full px-3 py-2 text-sm text-[#EEF4F0] bg-[#121815] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                >
                  {ROCKS_PHASES.map((phase) => (
                    <option key={phase} value={phase}>
                      {phase}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9FB0A6] mb-1">
                Details (optional)
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                maxLength={400}
                placeholder="Short acceptance criteria or dependency note"
                className="w-full px-3 py-2 text-sm text-[#EEF4F0] placeholder-[#6E8377] bg-[#121815] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
              />
            </div>
            {formError && (
              <p className="text-xs text-rose-400">{formError}</p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingOpen(false);
                  setFormError(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                Save Task
              </button>
            </div>
          </form>
        )}

        {triage && sourceMeta && (
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#233029] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className={sourceMeta.className}>{sourceMeta.text}</span>
                <span className="text-[#6E8377]">·</span>
                <span className="text-[#9FB0A6] tabular-nums">{triage.generatedAt}</span>
              </div>
              <button
                type="button"
                onClick={handleApplyTriage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Apply Priorities &amp; Order
              </button>
            </div>
            {triage.notice && (
              <p className="text-xs text-amber-300">{triage.notice}</p>
            )}
            <p className="text-sm text-[#C4D3CA] leading-relaxed">{triage.summary}</p>
            {appliedMsg && (
              <p className="text-xs text-emerald-400">{appliedMsg}</p>
            )}
            {triage.criticalPath.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#9FB0A6]">Critical Path</div>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#C4D3CA]">
                  {triage.criticalPath.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setPhaseFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              phaseFilter === 'ALL'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-[#121815] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
            }`}
          >
            All Phases ({tasks.length})
          </button>
          {ROCKS_PHASES.map((phase) => {
            const count = tasks.filter((t) => t.phase === phase).length;
            return (
              <button
                key={phase}
                type="button"
                onClick={() => setPhaseFilter(phase)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  phaseFilter === phase
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-[#121815] text-[#C4D3CA] border-[#233029] hover:border-emerald-500/40'
                }`}
              >
                {phase} ({count})
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter tasks by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RocksTaskStatus)}
          className="px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#121815] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none shrink-0"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {groupedByPhase.length === 0 ? (
        <div className="bg-[#121815] border border-[#233029] rounded-xl p-8 text-center space-y-2">
          <ListChecks className="w-6 h-6 text-[#6E8377] mx-auto" aria-hidden="true" />
          <p className="text-sm text-[#C4D3CA]">No tasks match the current filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByPhase.map(({ phase, items }) => (
            <section
              key={phase}
              className="bg-[#121815] border border-[#233029] rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#233029] bg-[#18201B] flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#EEF4F0]">
                  {phase}
                </h3>
                <span className="text-xs font-mono text-[#9FB0A6] tabular-nums">
                  {items.filter((t) => t.status === 'Done').length}/{items.length} done
                </span>
              </div>
              <div className="divide-y divide-[#233029]">
                {items.map((task) => {
                  const isOpen = expandedId === task.id;
                  const triageItem = triage?.recommendedOrder.find(
                    (rec) => rec.taskId === task.id
                  );
                  return (
                    <div key={task.id} className="p-4 space-y-3 hover:bg-[#18201B]/40 transition-colors">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {task.rank !== undefined && (
                              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                                #{task.rank}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : task.id)}
                              className="text-left text-sm font-semibold text-[#EEF4F0] hover:text-emerald-300 transition-colors cursor-pointer"
                            >
                              {task.title}
                            </button>
                            {task.quickWin && (
                              <span className="text-xs font-mono text-emerald-400">
                                Quick win
                              </span>
                            )}
                          </div>
                          {task.description && (
                            <p className="text-xs text-[#9FB0A6] leading-relaxed">
                              {task.description}
                            </p>
                          )}
                          {triageItem?.nextAction && (
                            <p className="text-xs text-[#C4D3CA]">
                              Next: {triageItem.nextAction}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <span
                            className={`text-xs font-mono ${priorityTextClass(task.priority)}`}
                          >
                            {task.priority}
                          </span>
                          <span className="text-xs font-mono text-[#9FB0A6] tabular-nums">
                            {task.effortEstimate || '—'}
                          </span>
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(e) =>
                              updateTask(task.id, {
                                status: e.target.value as RocksTaskStatus,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] focus:border-emerald-500 rounded-lg outline-none"
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="pt-3 border-t border-[#233029] grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-xs text-[#9FB0A6] mb-1">
                              Priority
                            </label>
                            <select
                              value={task.priority}
                              onChange={(e) =>
                                updateTask(task.id, {
                                  priority: e.target.value as RocksPriority,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg outline-none"
                            >
                              {PRIORITY_OPTIONS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-[#9FB0A6] mb-1">
                              Effort estimate
                            </label>
                            <input
                              type="text"
                              value={task.effortEstimate}
                              maxLength={24}
                              onChange={(e) =>
                                updateTask(task.id, { effortEstimate: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono text-[#EEF4F0] bg-[#0B0F0D] border border-[#233029] rounded-lg outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2 flex items-end gap-2">
                            <div className="flex-1">
                              <label className="block text-xs text-[#9FB0A6] mb-1">
                                Working notes
                              </label>
                              <input
                                type="text"
                                value={task.notes}
                                maxLength={400}
                                placeholder="Add DNS notes, provider link, or blocker details"
                                onChange={(e) =>
                                  updateTask(task.id, { notes: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs text-[#EEF4F0] placeholder-[#6E8377] bg-[#0B0F0D] border border-[#233029] rounded-lg outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label={`Delete ${task.title}`}
                              className="p-2 text-[#9FB0A6] hover:text-rose-400 bg-[#0B0F0D] border border-[#233029] rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
