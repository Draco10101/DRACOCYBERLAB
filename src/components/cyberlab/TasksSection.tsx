import React, { useMemo, useState } from 'react';
import { Calendar, Filter, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { LabProject, LabTask, TaskPriority, TaskStatus } from '../../types/cyberlab';
import { ConfirmModal } from './ConfirmModal';

interface TasksSectionProps {
  projects: LabProject[];
  tasks: LabTask[];
  projectFilter: string;
  onChangeProjectFilter: (projectName: string) => void;
  onAddTask: (task: Omit<LabTask, 'id'>) => void;
  onUpdateTask: (task: LabTask) => void;
  onDeleteTask: (id: string) => void;
}

const COLUMNS: readonly TaskStatus[] = ['To Do', 'In Progress', 'Done'];
const PRIORITIES: readonly TaskPriority[] = ['Low', 'Medium', 'High'];

const PRIORITY_TEXT: Record<TaskPriority, string> = {
  Low: 'text-[#9fb0a6]',
  Medium: 'text-amber-300',
  High: 'text-rose-300',
};

const COLUMN_ACCENT: Record<TaskStatus, string> = {
  'To Do': 'text-[#c4d3ca]',
  'In Progress': 'text-cyan-300',
  Done: 'text-emerald-300',
};

export const TasksSection: React.FC<TasksSectionProps> = ({
  projects,
  tasks,
  projectFilter,
  onChangeProjectFilter,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LabTask | null>(null);

  const projectNames = useMemo(() => projects.map((p) => p.name), [projects]);

  const [title, setTitle] = useState('');
  const [project, setProject] = useState(projectFilter || projectNames[0] || '');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [dueDate, setDueDate] = useState('');
  const [formError, setFormError] = useState('');

  const visibleTasks = useMemo(() => {
    if (!projectFilter) return tasks;
    return tasks.filter((t) => t.project === projectFilter);
  }, [tasks, projectFilter]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setProject(projectFilter || projectNames[0] || '');
    setPriority('Medium');
    setStatus('To Do');
    setDueDate('');
    setFormError('');
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (task: LabTask) => {
    setEditingId(task.id);
    setTitle(task.title);
    setProject(task.project);
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(task.dueDate);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Task title is required.');
      return;
    }
    if (!project.trim()) {
      setFormError('Select a project.');
      return;
    }
    setFormError('');

    if (editingId) {
      onUpdateTask({
        id: editingId,
        title: trimmedTitle,
        project: project.trim(),
        priority,
        status,
        dueDate,
      });
    } else {
      onAddTask({
        title: trimmedTitle,
        project: project.trim(),
        priority,
        status,
        dueDate,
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
            Tasks Board
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Organize lab tasks across To Do, In Progress, and Done.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#0b0f0d] transition hover:bg-emerald-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Task
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#233029] bg-[#121815] p-3.5">
        <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0a6]">
          <Filter className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Project filter
        </div>
        <select
          aria-label="Filter tasks by project"
          value={projectFilter}
          onChange={(e) => onChangeProjectFilter(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-[#233029] bg-[#18201b] px-3 py-1.5 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60 sm:flex-none"
        >
          <option value="">All projects ({tasks.length})</option>
          {projectNames.map((name) => {
            const count = tasks.filter((t) => t.project === name).length;
            return (
              <option key={name} value={name}>
                {name} ({count})
              </option>
            );
          })}
        </select>
        {projectFilter && (
          <button
            type="button"
            onClick={() => onChangeProjectFilter('')}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#233029] bg-[#18201b] px-3 py-1.5 text-xs font-medium text-[#c4d3ca] transition hover:text-[#eef4f0]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filter
          </button>
        )}
      </div>

      {/* Add/Edit form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-xl border border-emerald-500/30 bg-[#121815] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#eef4f0]">
              {editingId ? 'Edit Task' : 'New Task'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close task form"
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
            <div className="sm:col-span-2">
              <label
                htmlFor="task-title"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Title <span className="text-rose-400">*</span>
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Document firewall baseline checklist"
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] placeholder-[#6e8377] outline-none focus:border-emerald-400/60"
              />
            </div>

            <div>
              <label
                htmlFor="task-project"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Project <span className="text-rose-400">*</span>
              </label>
              <select
                id="task-project"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              >
                {projectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due"
                className="mb-1.5 block text-xs font-medium text-[#c4d3ca]"
              >
                Due Date
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-[#233029] bg-[#18201b] px-3 py-2 text-sm text-[#eef4f0] outline-none focus:border-emerald-400/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-[#9fb0a6]">
              <span>Column:</span>
              {COLUMNS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setStatus(col)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    status === col
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#233029] bg-[#18201b] text-[#9fb0a6] hover:text-[#eef4f0]'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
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
                {editingId ? 'Save Changes' : 'Save Task'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Empty banner when no tasks exist in current view */}
      {visibleTasks.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-6 text-center text-sm text-[#9fb0a6]">
          {projectFilter
            ? `No tasks assigned to "${projectFilter}" yet. Add a task above or clear the filter.`
            : 'No tasks yet. Click "Add Task" to create your first item and track progress on the Overview cards.'}
        </div>
      )}

      {/* 3-Column Board */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const colTasks = visibleTasks.filter((t) => t.status === col);
          return (
            <div
              key={col}
              className="flex min-h-[220px] flex-col rounded-xl border border-[#233029] bg-[#121815] p-4"
            >
              <div className="mb-3 flex items-center justify-between border-b border-[#233029] pb-2.5">
                <h3 className={`text-sm font-semibold ${COLUMN_ACCENT[col]}`}>{col}</h3>
                <span className="font-mono text-xs font-medium tabular-nums text-[#9fb0a6]">
                  {colTasks.length}
                </span>
              </div>

              {colTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#233029]/80 px-4 py-8 text-center text-xs text-[#6e8377]">
                  No tasks in {col}.
                </div>
              ) : (
                <div className="space-y-3">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-lg border border-[#233029] bg-[#18201b] p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-snug text-[#eef4f0]">
                          {task.title}
                        </p>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(task)}
                            aria-label={`Edit ${task.title}`}
                            className="rounded p-1 text-[#9fb0a6] transition hover:bg-[#233029] hover:text-[#eef4f0]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(task)}
                            aria-label={`Delete ${task.title}`}
                            className="rounded p-1 text-[#9fb0a6] transition hover:bg-[#233029] hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="truncate text-[#9fb0a6]">{task.project}</span>
                        <span className={`font-medium ${PRIORITY_TEXT[task.priority]}`}>
                          {task.priority} priority
                        </span>
                      </div>

                      {task.dueDate && (
                        <div className="flex items-center gap-1.5 text-xs text-[#9fb0a6] tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-[#6e8377]" aria-hidden="true" />
                          Due {task.dueDate}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 border-t border-[#233029] pt-2.5">
                        {COLUMNS.filter((target) => target !== col).map((target) => (
                          <button
                            key={target}
                            type="button"
                            onClick={() => onUpdateTask({ ...task, status: target })}
                            className="shrink-0 whitespace-nowrap rounded border border-[#2c3b33] bg-[#121815] px-2 py-1 text-[11px] font-medium text-[#c4d3ca] transition hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            Move to {target}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete task?"
        description={`"${deleteTarget?.title ?? ''}" will be removed from the Tasks board.`}
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteTask(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
