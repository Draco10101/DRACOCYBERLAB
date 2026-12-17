import { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Flag,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ProjectMilestone, SoftwareProject } from '../../types/dashboard';
import type { DashboardSection } from './OverviewView';

interface ProjectTimelineWidgetProps {
  projects: SoftwareProject[];
  onNavigate: (section: DashboardSection) => void;
  onOpenProject?: (projectId: string) => void;
  onToggleMilestone?: (projectId: string, milestoneId: string) => void;
}

type TimelineChartMode = 'deadlines' | 'milestones';
type TimelineScope = 'all' | 'active';

interface NormalizedTimelineProject {
  project: SoftwareProject;
  deadline: string;
  progress: number;
  milestones: ProjectMilestone[];
  completedMilestones: number;
  milestonePct: number;
  daysDelta: number;
  shortName: string;
  dateLabel: string;
}

function addDays(isoDate: string, days: number): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  parsed.setDate(parsed.getDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function diffDays(targetIso: string, baseIso: string): number {
  const a = new Date(`${targetIso}T00:00:00`).getTime();
  const b = new Date(`${baseIso}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
  });
}

function shortenProjectName(name: string): string {
  return name.length > 26 ? `${name.slice(0, 24).trimEnd()}...` : name;
}

function formatDueText(daysDelta: number, status: SoftwareProject['status']): string {
  if (status === 'Archived') return 'Archived';
  if (daysDelta === 0) return 'Due today';
  if (daysDelta > 0) return `In ${daysDelta}d`;
  return `Overdue ${Math.abs(daysDelta)}d`;
}

export function normalizeProjectTimeline(
  project: SoftwareProject,
  index: number,
  todayIso: string
): NormalizedTimelineProject {
  const baseDate = project.updatedAt || todayIso;
  const deadline = project.deadline || addDays(baseDate, (index + 1) * 7);

  const milestones: ProjectMilestone[] =
    project.milestones && project.milestones.length > 0
      ? project.milestones
      : [
          {
            id: `${project.id}-ms-default-1`,
            title: 'Initial local setup & baseline backup',
            targetDate: baseDate,
            completed: project.status !== 'Paused',
          },
          {
            id: `${project.id}-ms-default-2`,
            title: 'Target deliverable verification',
            targetDate: deadline,
            completed: project.status === 'Archived',
          },
        ];

  const completedMilestones = milestones.filter((m) => m.completed).length;
  const milestonePct =
    milestones.length > 0
      ? Math.round((completedMilestones / milestones.length) * 100)
      : 0;

  const fallbackProgress =
    project.status === 'Archived'
      ? 100
      : project.milestones && project.milestones.length > 0
        ? milestonePct
        : project.status === 'Active'
          ? 65
          : 35;

  const progress =
    typeof project.progress === 'number'
      ? Math.max(0, Math.min(100, project.progress))
      : fallbackProgress;

  return {
    project,
    deadline,
    progress,
    milestones,
    completedMilestones,
    milestonePct,
    daysDelta: diffDays(deadline, todayIso),
    shortName: shortenProjectName(project.name),
    dateLabel: formatShortDate(deadline),
  };
}

interface DeadlinePoint {
  axisKey: string;
  axisLabel: string;
  projectName: string;
  status: SoftwareProject['status'];
  deadline: string;
  dueText: string;
  progress: number;
  milestonePct: number;
  completedMilestones: number;
  totalMilestones: number;
  nextMilestone: string;
}

interface MilestonePoint {
  axisKey: string;
  axisLabel: string;
  milestoneTitle: string;
  projectName: string;
  targetDate: string;
  completed: boolean;
  cumulativeCompletedPct: number;
  plannedLinearPct: number;
}

function DeadlineChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: DeadlinePoint }>;
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="bg-[#0B0F0D] border border-[#34493E] rounded-lg px-3.5 py-2.5 text-xs space-y-1.5 max-w-[260px]">
      <div className="font-semibold text-[#EEF4F0] leading-snug">
        {item.projectName}
      </div>
      <div className="text-[#9FB0A6] font-mono tabular-nums text-[11px]">
        Deadline: {item.deadline} · {item.dueText}
      </div>
      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#233029] font-mono tabular-nums">
        <div>
          <span className="text-[#9FB0A6]">Progress: </span>
          <span className="text-emerald-400 font-semibold">{item.progress}%</span>
        </div>
        <div>
          <span className="text-[#9FB0A6]">Milestones: </span>
          <span className="text-sky-400 font-semibold">
            {item.completedMilestones}/{item.totalMilestones}
          </span>
        </div>
      </div>
      {item.nextMilestone && (
        <div className="text-[11px] text-[#D1DCD5] leading-snug">
          Next: {item.nextMilestone}
        </div>
      )}
    </div>
  );
}

function MilestoneChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: MilestonePoint }>;
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="bg-[#0B0F0D] border border-[#34493E] rounded-lg px-3.5 py-2.5 text-xs space-y-1 max-w-[260px]">
      <div className="font-semibold text-[#EEF4F0] leading-snug">
        {item.milestoneTitle}
      </div>
      <div className="text-[#9FB0A6] truncate">{item.projectName}</div>
      <div className="font-mono tabular-nums text-[11px] text-[#D1DCD5]">
        {item.targetDate} ·{' '}
        <span className={item.completed ? 'text-emerald-400' : 'text-amber-300'}>
          {item.completed ? 'Completed' : 'Pending'}
        </span>
      </div>
      <div className="pt-1 border-t border-[#233029] font-mono tabular-nums text-[11px]">
        <span className="text-emerald-400">
          Actual {item.cumulativeCompletedPct}%
        </span>{' '}
        ·{' '}
        <span className="text-sky-400">Planned {item.plannedLinearPct}%</span>
      </div>
    </div>
  );
}

export function ProjectTimelineWidget({
  projects,
  onNavigate,
  onOpenProject,
  onToggleMilestone,
}: ProjectTimelineWidgetProps) {
  const [chartMode, setChartMode] = useState<TimelineChartMode>('deadlines');
  const [scope, setScope] = useState<TimelineScope>('all');

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const scopedProjects = useMemo(() => {
    const filtered =
      scope === 'active'
        ? projects.filter((p) => p.status === 'Active')
        : projects;

    return filtered
      .map((proj, idx) => normalizeProjectTimeline(proj, idx, todayIso))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [projects, scope, todayIso]);

  const deadlineChartData: DeadlinePoint[] = useMemo(() => {
    const seenDates: Record<string, number> = {};
    return scopedProjects.map((item) => {
      seenDates[item.dateLabel] = (seenDates[item.dateLabel] ?? 0) + 1;
      const suffix =
        seenDates[item.dateLabel] > 1 ? ` (${seenDates[item.dateLabel]})` : '';
      const nextMs = item.milestones.find((m) => !m.completed);

      return {
        axisKey: `${item.project.id}-${item.deadline}`,
        axisLabel: `${item.dateLabel}${suffix}`,
        projectName: item.project.name,
        status: item.project.status,
        deadline: item.deadline,
        dueText: formatDueText(item.daysDelta, item.project.status),
        progress: item.progress,
        milestonePct: item.milestonePct,
        completedMilestones: item.completedMilestones,
        totalMilestones: item.milestones.length,
        nextMilestone: nextMs
          ? nextMs.title
          : 'All current milestones completed',
      };
    });
  }, [scopedProjects]);

  const milestoneChartData: MilestonePoint[] = useMemo(() => {
    const flattened = scopedProjects.flatMap((entry) =>
      entry.milestones.map((ms) => ({
        milestone: ms,
        projectName: entry.project.name,
      }))
    );

    const sorted = [...flattened].sort((a, b) =>
      a.milestone.targetDate.localeCompare(b.milestone.targetDate)
    );

    const total = sorted.length;
    let completedSoFar = 0;

    return sorted.map((row, idx) => {
      if (row.milestone.completed) completedSoFar += 1;
      const cumulativeCompletedPct =
        total > 0 ? Math.round((completedSoFar / total) * 100) : 0;
      const plannedLinearPct =
        total > 0 ? Math.round(((idx + 1) / total) * 100) : 0;

      return {
        axisKey: `${row.milestone.id}-${idx}`,
        axisLabel: formatShortDate(row.milestone.targetDate),
        milestoneTitle: row.milestone.title,
        projectName: row.projectName,
        targetDate: row.milestone.targetDate,
        completed: row.milestone.completed,
        cumulativeCompletedPct,
        plannedLinearPct,
      };
    });
  }, [scopedProjects]);

  const summaryStats = useMemo(() => {
    const totalMilestones = scopedProjects.reduce(
      (sum, item) => sum + item.milestones.length,
      0
    );
    const doneMilestones = scopedProjects.reduce(
      (sum, item) => sum + item.completedMilestones,
      0
    );
    const avgProgress =
      scopedProjects.length > 0
        ? Math.round(
            scopedProjects.reduce((sum, item) => sum + item.progress, 0) /
              scopedProjects.length
          )
        : 0;
    const nextDeadlineItem = scopedProjects.find(
      (item) => item.project.status !== 'Archived' && item.daysDelta >= 0
    );

    return {
      totalMilestones,
      doneMilestones,
      avgProgress,
      nextDeadlineItem,
    };
  }, [scopedProjects]);

  return (
    <section
      aria-labelledby="project-timeline-heading"
      className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#233029]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarClock
              className="w-4 h-4 text-emerald-400"
              aria-hidden="true"
            />
            <h2
              id="project-timeline-heading"
              className="text-base font-bold text-[#EEF4F0]"
            >
              Project Timeline & Milestones
            </h2>
          </div>
          <p className="text-xs text-[#9FB0A6]">
            Linear progress across project deadlines and milestone checkpoints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#0B0F0D] border border-[#233029] rounded-lg">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === 'all'
                  ? 'bg-[#18201B] text-emerald-400'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              All ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('active')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === 'active'
                  ? 'bg-[#18201B] text-emerald-400'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              Active Only
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Timeline chart mode"
            className="inline-flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'deadlines'}
              onClick={() => setChartMode('deadlines')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'deadlines'
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              Deadlines
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartMode === 'milestones'}
              onClick={() => setChartMode('milestones')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'milestones'
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              Milestones
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl px-4 py-3">
          <div className="text-xs text-[#9FB0A6]">Average Completion</div>
          <div className="text-xl font-bold font-mono text-[#EEF4F0] tabular-nums mt-0.5">
            {summaryStats.avgProgress}%
          </div>
        </div>

        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl px-4 py-3">
          <div className="text-xs text-[#9FB0A6]">Milestones Completed</div>
          <div className="text-xl font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
            {summaryStats.doneMilestones}
            <span className="text-sm font-normal text-[#9FB0A6]">
              {' '}
              / {summaryStats.totalMilestones}
            </span>
          </div>
        </div>

        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl px-4 py-3 min-w-0">
          <div className="text-xs text-[#9FB0A6]">Next Target Deadline</div>
          <div className="text-sm font-semibold text-[#EEF4F0] truncate mt-1">
            {summaryStats.nextDeadlineItem ? (
              <>
                <span className="font-mono text-amber-300 tabular-nums mr-2">
                  {summaryStats.nextDeadlineItem.deadline}
                </span>
                <span>{summaryStats.nextDeadlineItem.shortName}</span>
              </>
            ) : (
              <span className="text-[#9FB0A6]">No upcoming deadlines</span>
            )}
          </div>
        </div>
      </div>

      {scopedProjects.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-sm text-[#9FB0A6]">
            No projects match this timeline filter yet.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Software Projects
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 text-[#9FB0A6]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-0.5 bg-emerald-500 inline-block"
                    aria-hidden="true"
                  />
                  <span>
                    {chartMode === 'deadlines'
                      ? 'Project Progress (%)'
                      : 'Completed Milestones (%)'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-0.5 bg-sky-400 inline-block"
                    aria-hidden="true"
                  />
                  <span>
                    {chartMode === 'deadlines'
                      ? 'Milestone Completion (%)'
                      : 'Planned Linear Target (%)'}
                  </span>
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#6E8377] tabular-nums">
                Linear Scale · 0–100%
              </span>
            </div>

            <div className="h-60 bg-[#0B0F0D] border border-[#233029] rounded-xl p-3">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                {chartMode === 'deadlines' ? (
                  <LineChart
                    data={deadlineChartData}
                    margin={{ top: 10, right: 16, left: -14, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="#233029"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="axisLabel"
                      stroke="#9FB0A6"
                      tick={{ fill: '#D1DCD5', fontSize: 11 }}
                      axisLine={{ stroke: '#233029' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      unit="%"
                      stroke="#9FB0A6"
                      tick={{ fill: '#9FB0A6', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine
                      y={100}
                      stroke="#233029"
                      strokeDasharray="4 4"
                    />
                    <Tooltip content={<DeadlineChartTooltip />} />
                    <Line
                      type="linear"
                      dataKey="progress"
                      name="Project Progress"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={{
                        r: 4,
                        fill: '#10B981',
                        stroke: '#0B0F0D',
                        strokeWidth: 2,
                      }}
                      activeDot={{ r: 6, fill: '#34D399' }}
                      animationDuration={250}
                    />
                    <Line
                      type="linear"
                      dataKey="milestonePct"
                      name="Milestones Completed"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={{
                        r: 3.5,
                        fill: '#38BDF8',
                        stroke: '#0B0F0D',
                        strokeWidth: 1.5,
                      }}
                      activeDot={{ r: 5, fill: '#7DD3FC' }}
                      animationDuration={250}
                    />
                  </LineChart>
                ) : (
                  <LineChart
                    data={milestoneChartData}
                    margin={{ top: 10, right: 16, left: -14, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="#233029"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="axisLabel"
                      stroke="#9FB0A6"
                      tick={{ fill: '#D1DCD5', fontSize: 11 }}
                      axisLine={{ stroke: '#233029' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      unit="%"
                      stroke="#9FB0A6"
                      tick={{ fill: '#9FB0A6', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<MilestoneChartTooltip />} />
                    <Line
                      type="linear"
                      dataKey="cumulativeCompletedPct"
                      name="Completed Milestones"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={{
                        r: 4,
                        fill: '#10B981',
                        stroke: '#0B0F0D',
                        strokeWidth: 2,
                      }}
                      activeDot={{ r: 6, fill: '#34D399' }}
                      animationDuration={250}
                    />
                    <Line
                      type="linear"
                      dataKey="plannedLinearPct"
                      name="Planned Linear Target"
                      stroke="#38BDF8"
                      strokeWidth={1.75}
                      strokeDasharray="5 4"
                      dot={false}
                      activeDot={{ r: 4, fill: '#7DD3FC' }}
                      animationDuration={250}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#EEF4F0] inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Deadlines & Next Milestones</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-emerald-400 font-semibold hover:underline cursor-pointer"
              >
                Edit Deadlines
              </button>
            </div>

            <div className="divide-y divide-[#233029] bg-[#0B0F0D] border border-[#233029] rounded-xl">
              {scopedProjects.map((entry) => {
                const nextMilestone =
                  entry.milestones.find((m) => !m.completed) ||
                  entry.milestones[entry.milestones.length - 1];
                const isOverdue =
                  entry.daysDelta < 0 && entry.project.status !== 'Archived';

                return (
                  <div key={entry.project.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenProject
                            ? onOpenProject(entry.project.id)
                            : onNavigate('projects')
                        }
                        className="text-left text-xs font-semibold text-[#EEF4F0] hover:text-emerald-400 transition-colors truncate cursor-pointer"
                      >
                        {entry.project.name}
                      </button>
                      <span
                        className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                          isOverdue ? 'text-amber-300' : 'text-[#9FB0A6]'
                        }`}
                      >
                        {entry.deadline} ·{' '}
                        {formatDueText(entry.daysDelta, entry.project.status)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 bg-[#18201B] rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${entry.progress}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#D1DCD5] shrink-0">
                        {entry.progress}% · {entry.completedMilestones}/
                        {entry.milestones.length}
                      </span>
                    </div>

                    {nextMilestone && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#9FB0A6]">
                        {onToggleMilestone ? (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleMilestone(
                                entry.project.id,
                                nextMilestone.id
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-left hover:text-[#EEF4F0] min-w-0 cursor-pointer"
                          >
                            {nextMilestone.completed ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="w-3.5 h-3.5 text-[#6E8377] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">{nextMilestone.title}</span>
                          </button>
                        ) : (
                          <span className="truncate">{nextMilestone.title}</span>
                        )}
                        <span className="font-mono tabular-nums text-[#6E8377] shrink-0">
                          {formatShortDate(nextMilestone.targetDate)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
