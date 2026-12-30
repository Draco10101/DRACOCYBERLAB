import React from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, FolderKanban, Layers } from 'lucide-react';
import type { LabProject, LabTask, ProjectStatus } from '../../types/cyberlab';

interface OverviewSectionProps {
  projects: LabProject[];
  tasks: LabTask[];
  onSelectProject: (projectName: string) => void;
  onUpdateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  onGoToTasks: () => void;
}

const PROJECT_STATUSES: readonly ProjectStatus[] = ['Planning', 'Active', 'Paused', 'Done'];

const STATUS_STYLE: Record<ProjectStatus, string> = {
  Planning: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  Active: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Paused: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  Done: 'border-[#34473d] bg-[#18201b] text-[#c4d3ca]',
};

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  projects,
  tasks,
  onSelectProject,
  onUpdateProjectStatus,
  onGoToTasks,
}) => {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Done').length;
  const pendingTasks = totalTasks - completedTasks;
  const activeProjects = projects.filter((p) => p.status === 'Active').length;
  const overallPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Lab Overview
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Select any project card to filter the Tasks board to that track.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToTasks}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
        >
          Open Tasks Board
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0a6]">
            <FolderKanban className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Projects
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
            {projects.length}
          </p>
          <p className="mt-0.5 text-xs text-[#6e8377] tabular-nums">
            {activeProjects} active
          </p>
        </div>

        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0a6]">
            <ClipboardList className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Pending Tasks
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
            {pendingTasks}
          </p>
          <p className="mt-0.5 text-xs text-[#6e8377]">To Do &amp; In Progress</p>
        </div>

        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0a6]">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Completed
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
            {completedTasks}
          </p>
          <p className="mt-0.5 text-xs text-[#6e8377] tabular-nums">
            of {totalTasks} total
          </p>
        </div>

        <div className="rounded-xl border border-[#233029] bg-[#121815] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#9fb0a6]">
            <Layers className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Completion
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#eef4f0]">
            {overallPercent}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#18201b]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Six project cards */}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center">
          <p className="text-sm font-medium text-[#c4d3ca]">No projects loaded.</p>
          <p className="mt-1 text-xs text-[#6e8377]">
            Import a valid backup JSON file to restore your project tracks.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const projectTasks = tasks.filter((t) => t.project === project.name);
            const doneCount = projectTasks.filter((t) => t.status === 'Done').length;
            const pendingCount = projectTasks.length - doneCount;
            const pct =
              projectTasks.length === 0
                ? 0
                : Math.round((doneCount / projectTasks.length) * 100);

            return (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectProject(project.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProject(project.name);
                  }
                }}
                className="group flex h-full cursor-pointer flex-col justify-between rounded-xl border border-[#233029] bg-[#121815] p-5 text-left transition hover:border-emerald-500/40 hover:bg-[#151d19] focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold leading-snug text-[#eef4f0] transition group-hover:text-emerald-300">
                      {project.name}
                    </h3>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <label htmlFor={`status-${project.id}`} className="sr-only">
                        Status for {project.name}
                      </label>
                      <select
                        id={`status-${project.id}`}
                        value={project.status}
                        onChange={(e) =>
                          onUpdateProjectStatus(project.id, e.target.value as ProjectStatus)
                        }
                        className={`rounded-md border px-2 py-1 text-xs font-medium outline-none transition focus:ring-2 focus:ring-emerald-400/40 ${STATUS_STYLE[project.status]}`}
                      >
                        {PROJECT_STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-[#121815] text-[#eef4f0]"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#9fb0a6]">
                    {project.description}
                  </p>
                </div>

                <div className="mt-5 space-y-2.5 border-t border-[#233029] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9fb0a6]">Task progress</span>
                    <span className="font-mono font-medium tabular-nums text-[#eef4f0]">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#18201b]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <span className="tabular-nums text-[#c4d3ca]">
                      <strong className="font-semibold text-[#eef4f0]">
                        {pendingCount}
                      </strong>{' '}
                      pending {pendingCount === 1 ? 'task' : 'tasks'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-400 transition group-hover:translate-x-0.5">
                      View tasks
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalTasks === 0 && (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-5 text-sm text-[#9fb0a6]">
          No tasks have been added yet. Open the{' '}
          <button
            type="button"
            onClick={onGoToTasks}
            className="font-medium text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
          >
            Tasks
          </button>{' '}
          section to create your first item and track progress across these six projects.
        </div>
      )}
    </div>
  );
};
