import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ProjectStatus,
  SkillCategory,
  SkillStage,
  SoftwareProject,
  TechnicalSkill,
} from '../../types/dashboard';
import type { DashboardSection } from './OverviewView';

interface ProjectStatisticsWidgetProps {
  projects: SoftwareProject[];
  skills: TechnicalSkill[];
  onNavigate: (section: DashboardSection) => void;
}

type StatsViewMode = 'all' | 'projects' | 'skills';
type SkillMetricMode = 'categories' | 'proficiency';

const STATUS_META: Array<{ status: ProjectStatus; color: string }> = [
  { status: 'Active', color: '#10B981' },
  { status: 'Paused', color: '#F59E0B' },
  { status: 'Archived', color: '#64748B' },
];

const SKILL_CATEGORY_META: Array<{
  category: SkillCategory;
  shortLabel: string;
  color: string;
}> = [
  { category: 'Cyber Defence & Security', shortLabel: 'Defence', color: '#059669' },
  { category: 'Windows & Hardware', shortLabel: 'Windows', color: '#10B981' },
  { category: 'Termux & Android', shortLabel: 'Termux', color: '#34D399' },
  { category: 'Networking', shortLabel: 'Network', color: '#14B8A6' },
  { category: 'Web & Automation', shortLabel: 'Web / Auto', color: '#6EE7B7' },
];

const SKILL_PROFICIENCY_META: Array<{
  stage: SkillStage;
  description: string;
  color: string;
}> = [
  { stage: 'Dependable', description: 'Production-ready', color: '#10B981' },
  { stage: 'Practicing', description: 'Active hands-on', color: '#38BDF8' },
  { stage: 'Learning', description: 'Exploratory notes', color: '#F59E0B' },
];

interface StatusTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: {
      status: string;
      count: number;
      share: number;
    };
  }>;
}

function StatusChartTooltip({ active, payload }: StatusTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="bg-[#0B0F0D] border border-[#34493E] rounded-lg px-3 py-2 text-xs">
      <div className="font-semibold text-[#EEF4F0]">{item.status}</div>
      <div className="text-[#9FB0A6] font-mono tabular-nums mt-0.5">
        {item.count} {item.count === 1 ? 'project' : 'projects'} ({item.share}%)
      </div>
    </div>
  );
}

interface SkillCategoryTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      category: SkillCategory;
      count: number;
      share: number;
      dependable: number;
      practicing: number;
      learning: number;
    };
  }>;
}

function SkillCategoryTooltip({ active, payload }: SkillCategoryTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="bg-[#0B0F0D] border border-[#34493E] rounded-lg px-3 py-2 text-xs space-y-1">
      <div className="font-semibold text-[#EEF4F0]">{item.category}</div>
      <div className="text-emerald-400 font-mono tabular-nums">
        {item.count} {item.count === 1 ? 'skill' : 'skills'} ({item.share}%)
      </div>
      <div className="text-[#9FB0A6] font-mono tabular-nums text-[11px]">
        {item.dependable} dependable · {item.practicing} practicing · {item.learning} learning
      </div>
    </div>
  );
}

interface SkillProficiencyTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      stage: SkillStage;
      description: string;
      count: number;
      share: number;
      categoriesLabel: string;
    };
  }>;
}

function SkillProficiencyTooltip({ active, payload }: SkillProficiencyTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="bg-[#0B0F0D] border border-[#34493E] rounded-lg px-3 py-2 text-xs space-y-1 max-w-[240px]">
      <div className="font-semibold text-[#EEF4F0]">
        {item.stage} · {item.description}
      </div>
      <div className="text-emerald-400 font-mono tabular-nums">
        {item.count} {item.count === 1 ? 'skill' : 'skills'} ({item.share}%)
      </div>
      {item.categoriesLabel && (
        <div className="text-[#9FB0A6] text-[11px] leading-snug">
          {item.categoriesLabel}
        </div>
      )}
    </div>
  );
}

export function ProjectStatisticsWidget({
  projects,
  skills,
  onNavigate,
}: ProjectStatisticsWidgetProps) {
  const [viewMode, setViewMode] = useState<StatsViewMode>('all');
  const [skillMetricMode, setSkillMetricMode] =
    useState<SkillMetricMode>('proficiency');

  const statusData = useMemo(() => {
    const total = projects.length;
    return STATUS_META.map(({ status, color }) => {
      const count = projects.filter((project) => project.status === status).length;
      const share = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        status,
        count,
        share,
        color,
      };
    });
  }, [projects]);

  const nonZeroStatusData = useMemo(
    () => statusData.filter((item) => item.count > 0),
    [statusData],
  );

  const skillCategoryData = useMemo(() => {
    const total = skills.length;
    return SKILL_CATEGORY_META.map(({ category, shortLabel, color }) => {
      const matches = skills.filter((skill) => skill.category === category);
      const count = matches.length;
      return {
        category,
        shortLabel,
        count,
        share: total > 0 ? Math.round((count / total) * 100) : 0,
        dependable: matches.filter((s) => s.stage === 'Dependable').length,
        practicing: matches.filter((s) => s.stage === 'Practicing').length,
        learning: matches.filter((s) => s.stage === 'Learning').length,
        color,
      };
    });
  }, [skills]);

  const skillProficiencyData = useMemo(() => {
    const total = skills.length;
    return SKILL_PROFICIENCY_META.map(({ stage, description, color }) => {
      const matches = skills.filter((skill) => skill.stage === stage);
      const count = matches.length;
      const categoryCounts = matches.reduce<Record<string, number>>((acc, item) => {
        acc[item.category] = (acc[item.category] ?? 0) + 1;
        return acc;
      }, {});
      const categoriesLabel = Object.entries(categoryCounts)
        .map(([cat, n]) => `${cat}: ${n}`)
        .join(' · ');

      return {
        stage,
        description,
        count,
        share: total > 0 ? Math.round((count / total) * 100) : 0,
        categoriesLabel,
        color,
      };
    });
  }, [skills]);

  const showProjectsPanel = viewMode === 'all' || viewMode === 'projects';
  const showSkillsPanel = viewMode === 'all' || viewMode === 'skills';

  return (
    <section
      aria-labelledby="project-statistics-heading"
      className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#233029]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2
              id="project-statistics-heading"
              className="text-base font-bold text-[#EEF4F0]"
            >
              Project Statistics
            </h2>
          </div>
          <p className="text-xs text-[#9FB0A6]">
            Live overview of project statuses and technical skill proficiency levels stored locally
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Project Statistics view filter"
          className="inline-flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'all'}
            onClick={() => setViewMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'all'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Combined
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'projects'}
            onClick={() => setViewMode('projects')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'projects'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Project Statuses
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'skills'}
            onClick={() => setViewMode('skills')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'skills'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Skill Proficiency
          </button>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-8 ${
          viewMode === 'all' ? 'lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-[#233029]' : ''
        }`}
      >
        {showProjectsPanel && (
          <div className={viewMode === 'all' ? 'lg:pr-6 space-y-4' : 'space-y-4'}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#EEF4F0]">
                  Project Status Distribution
                </h3>
                <p className="text-xs text-[#9FB0A6] tabular-nums">
                  {projects.length} total tracked {projects.length === 1 ? 'project' : 'projects'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-semibold text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Projects
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#9FB0A6]">
                  No projects recorded yet to chart status distribution.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Add First Project
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-6 h-52 relative">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={nonZeroStatusData}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={nonZeroStatusData.length > 1 ? 3 : 0}
                        stroke="#121815"
                        strokeWidth={2}
                        animationDuration={250}
                      >
                        {nonZeroStatusData.map((entry) => (
                          <Cell key={entry.status} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<StatusChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold font-mono text-[#EEF4F0] tabular-nums">
                      {projects.length}
                    </span>
                    <span className="text-[11px] text-[#9FB0A6]">Projects</span>
                  </div>
                </div>

                <div className="sm:col-span-6 divide-y divide-[#233029]">
                  {statusData.map((item) => (
                    <div
                      key={item.status}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[#EEF4F0] truncate">
                          {item.status}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-[#D1DCD5] shrink-0">
                        <span className="font-semibold text-[#EEF4F0]">{item.count}</span>
                        <span className="text-[#9FB0A6] ml-2">({item.share}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {showSkillsPanel && (
          <div className={viewMode === 'all' ? 'lg:pl-6 space-y-4' : 'space-y-4'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#EEF4F0]">
                  {skillMetricMode === 'categories'
                    ? 'Skill Category Distribution'
                    : 'Skill Proficiency Levels'}
                </h3>
                <p className="text-xs text-[#9FB0A6] tabular-nums">
                  {skills.length} tracked {skills.length === 1 ? 'skill' : 'skills'} ·{' '}
                  {skillMetricMode === 'categories' ? '4 technical domains' : '3 stages'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#0B0F0D] border border-[#233029] rounded-md">
                  <button
                    type="button"
                    onClick={() => setSkillMetricMode('categories')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      skillMetricMode === 'categories'
                        ? 'bg-[#18201B] text-emerald-400'
                        : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                    }`}
                  >
                    Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkillMetricMode('proficiency')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      skillMetricMode === 'proficiency'
                        ? 'bg-[#18201B] text-emerald-400'
                        : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                    }`}
                  >
                    Proficiency
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('skills')}
                  className="text-xs font-semibold text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Skills
                </button>
              </div>
            </div>

            {skills.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#9FB0A6]">
                  No technical skills logged yet to display statistics.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('skills')}
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Log First Skill
                </button>
              </div>
            ) : skillMetricMode === 'categories' ? (
              <div className="space-y-3">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={skillCategoryData}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#233029"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        stroke="#9FB0A6"
                        tick={{ fill: '#9FB0A6', fontSize: 11 }}
                        axisLine={{ stroke: '#233029' }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortLabel"
                        width={82}
                        stroke="#9FB0A6"
                        tick={{ fill: '#D1DCD5', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(16, 185, 129, 0.08)' }}
                        content={<SkillCategoryTooltip />}
                      />
                      <Bar
                        dataKey="count"
                        radius={[0, 6, 6, 0]}
                        barSize={20}
                        animationDuration={250}
                      >
                        {skillCategoryData.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#233029]">
                  {skillCategoryData.map((item) => (
                    <div key={item.category} className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9FB0A6]">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.shortLabel}</span>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#EEF4F0] mt-0.5">
                        {item.count} ({item.share}%)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={skillProficiencyData}
                      margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#233029"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="stage"
                        stroke="#9FB0A6"
                        tick={{ fill: '#D1DCD5', fontSize: 12 }}
                        axisLine={{ stroke: '#233029' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        stroke="#9FB0A6"
                        tick={{ fill: '#9FB0A6', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(16, 185, 129, 0.08)' }}
                        content={<SkillProficiencyTooltip />}
                      />
                      <Bar
                        dataKey="count"
                        radius={[6, 6, 0, 0]}
                        barSize={44}
                        animationDuration={250}
                      >
                        {skillProficiencyData.map((entry) => (
                          <Cell key={entry.stage} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#233029]">
                  {skillProficiencyData.map((item) => (
                    <div key={item.stage} className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9FB0A6]">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.stage}</span>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#EEF4F0] mt-0.5">
                        {item.count} ({item.share}%)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
