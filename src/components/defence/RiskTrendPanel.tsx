import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AssessmentRun, SecurityFinding } from '../../types/defence';

interface RiskTrendPanelProps {
  runs: AssessmentRun[];
  findings: SecurityFinding[];
  onSelectRun?: (runId: string) => void;
}

type TrendMode = 'risk' | 'severity';

interface TrendDatum {
  id: string;
  label: string;
  fullDate: string;
  target: string;
  mode: string;
  riskScore: number;
  riskTier: string;
  Critical: number;
  High: number;
  Medium: number;
  Low: number;
  Info: number;
  totalFindings: number;
  vulnMatches: number;
}

const SEVERITY_SERIES = [
  { key: 'Critical', color: '#f87171', swatch: 'bg-red-400', label: 'Critical' },
  { key: 'High', color: '#fbbf24', swatch: 'bg-amber-400', label: 'High' },
  { key: 'Medium', color: '#fde68a', swatch: 'bg-amber-200', label: 'Medium' },
  { key: 'Low', color: '#34d399', swatch: 'bg-emerald-400', label: 'Low' },
  { key: 'Info', color: '#6e8377', swatch: 'bg-[#6E8377]', label: 'Info' },
] as const;

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TrendDatum }>;
  trendMode: TrendMode;
}

function TrendTooltip({ active, payload, trendMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg px-3 py-2.5 text-xs space-y-1.5 shadow-lg">
      <div className="space-y-0.5">
        <div className="font-mono font-semibold text-[#EEF4F0]">{d.target}</div>
        <div className="text-[11px] font-mono text-[#9FB0A6] tabular-nums">
          {d.fullDate} · {d.mode}
        </div>
      </div>
      {trendMode === 'risk' ? (
        <div className="pt-1 border-t border-[#233029] space-y-0.5 font-mono tabular-nums text-[11px]">
          <div className="text-[#EEF4F0]">
            Risk Score: <span className="font-bold text-emerald-400">{d.riskScore}</span>/100 ({d.riskTier})
          </div>
          <div className="text-[#C4D3CA]">
            Findings: {d.totalFindings} · Vuln matches: {d.vulnMatches}
          </div>
        </div>
      ) : (
        <div className="pt-1 border-t border-[#233029] space-y-0.5 font-mono tabular-nums text-[11px]">
          <div className="text-[#EEF4F0] pb-0.5">
            Total: {d.totalFindings} · Vuln matches: {d.vulnMatches}
          </div>
          <div className="text-red-400">Critical: {d.Critical}</div>
          <div className="text-amber-300">High: {d.High}</div>
          <div className="text-amber-200">Medium: {d.Medium}</div>
          <div className="text-emerald-300">Low: {d.Low}</div>
          <div className="text-[#9FB0A6]">Info: {d.Info}</div>
        </div>
      )}
    </div>
  );
}

export function RiskTrendPanel({ runs, findings, onSelectRun }: RiskTrendPanelProps) {
  const [chartMode, setChartMode] = useState<TrendMode>('risk');
  const [targetFilter, setTargetFilter] = useState<string>('ALL');
  const [collapsed, setCollapsed] = useState(false);

  const uniqueTargets = useMemo(() => {
    const set = new Set<string>();
    for (const r of runs) set.add(r.target);
    return Array.from(set).sort();
  }, [runs]);

  const effectiveTarget =
    targetFilter === 'ALL' || uniqueTargets.includes(targetFilter)
      ? targetFilter
      : 'ALL';

  const vulnCountsByRun = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of findings) {
      if (f.agent === 'Vulnerability Intelligence') {
        map.set(f.assessmentId, (map.get(f.assessmentId) ?? 0) + 1);
      }
    }
    return map;
  }, [findings]);

  const chartData = useMemo<TrendDatum[]>(() => {
    const filtered =
      effectiveTarget === 'ALL'
        ? runs
        : runs.filter((r) => r.target === effectiveTarget);
    const chronological = [...filtered].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    return chronological.slice(-20).map((run, idx) => {
      const dateShort = run.createdAt.slice(5, 10);
      const timeShort = run.createdAt.slice(11, 16);
      const counts = run.severityCounts;
      const totalFindings =
        counts.Critical + counts.High + counts.Medium + counts.Low + counts.Info;
      return {
        id: run.id,
        label: chronological.length > 1 ? `#${idx + 1} ${dateShort}` : `${dateShort} ${timeShort}`,
        fullDate: `${run.createdAt.slice(0, 10)} ${timeShort}`,
        target: run.target,
        mode: run.mode,
        riskScore: run.riskScore,
        riskTier: run.riskTier,
        Critical: counts.Critical,
        High: counts.High,
        Medium: counts.Medium,
        Low: counts.Low,
        Info: counts.Info,
        totalFindings,
        vulnMatches: vulnCountsByRun.get(run.id) ?? 0,
      };
    });
  }, [runs, effectiveTarget, vulnCountsByRun]);

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return { peak: 0, latest: 0, delta: 0, totalVulns: 0 };
    }
    const peak = Math.max(...chartData.map((d) => d.riskScore));
    const latest = chartData[chartData.length - 1].riskScore;
    const earliest = chartData[0].riskScore;
    const totalVulns = chartData.reduce((acc, d) => acc + d.vulnMatches, 0);
    return { peak, latest, delta: latest - earliest, totalVulns };
  }, [chartData]);

  const handleChartClick = (state: unknown) => {
    if (!onSelectRun || !state || typeof state !== 'object') return;
    const rec = state as { activePayload?: Array<{ payload?: TrendDatum }> };
    const id = rec.activePayload?.[0]?.payload?.id;
    if (id) onSelectRun(id);
  };

  return (
    <section
      className="bg-[#121815] border border-[#233029] rounded-xl p-4 sm:p-5 space-y-4"
      aria-label="Historical risk and vulnerability trends"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#EEF4F0]">
              Historical Risk &amp; Vulnerability Trends
            </h2>
            {chartData.length >= 2 && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                  stats.delta < 0
                    ? 'text-emerald-400'
                    : stats.delta > 0
                      ? 'text-red-400'
                      : 'text-[#9FB0A6]'
                }`}
              >
                {stats.delta < 0 ? (
                  <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                ) : stats.delta > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : null}
                <span>{stats.delta > 0 ? `+${stats.delta}` : stats.delta} pts</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#9FB0A6] font-mono tabular-nums">
            {chartData.length} run(s) · Peak {stats.peak}/100 · Latest {stats.latest}/100 · {stats.totalVulns} vuln match(es)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!collapsed && uniqueTargets.length > 1 && (
            <select
              value={effectiveTarget}
              onChange={(e) => setTargetFilter(e.target.value)}
              aria-label="Filter trend chart by target"
              className="px-2.5 py-1.5 font-mono text-xs bg-[#0B0F0D] border border-[#233029] rounded-lg text-[#EEF4F0] focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All targets</option>
              {uniqueTargets.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}

          {!collapsed && (
            <div
              className="flex items-center gap-1 p-0.5 bg-[#0B0F0D] border border-[#233029] rounded-lg"
              role="tablist"
              aria-label="Trend visualization mode"
            >
              {[
                { id: 'risk' as TrendMode, label: 'Risk Score' },
                { id: 'severity' as TrendMode, label: 'Severity Mix' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={chartMode === opt.id}
                  onClick={() => setChartMode(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === opt.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#C4D3CA] bg-[#0B0F0D] border border-[#233029] hover:text-[#EEF4F0] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-2.5">
          {chartData.length === 0 ? (
            <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-[#233029] bg-[#0B0F0D] px-4 text-center text-xs text-[#9FB0A6]">
              No assessment runs match this filter yet. Run an authorised check to plot risk scores and vulnerability severity trends.
            </div>
          ) : (
            <>
              <div className="h-56 w-full bg-[#0B0F0D] border border-[#233029] rounded-lg pt-3 pr-3 pb-1 pl-0">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'risk' ? (
                    <AreaChart
                      data={chartData}
                      onClick={handleChartClick}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="dracoRiskFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#233029" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#9FB0A6', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={{ stroke: '#233029' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fill: '#9FB0A6', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<TrendTooltip trendMode="risk" />}
                        cursor={{ stroke: '#34d399', strokeWidth: 1, strokeDasharray: '4 4' }}
                      />
                      <ReferenceLine
                        y={70}
                        stroke="#f87171"
                        strokeDasharray="4 4"
                        strokeOpacity={0.55}
                      />
                      <ReferenceLine
                        y={40}
                        stroke="#fbbf24"
                        strokeDasharray="4 4"
                        strokeOpacity={0.45}
                      />
                      <Area
                        type="monotone"
                        dataKey="riskScore"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#dracoRiskFill)"
                        dot={{ r: 4, fill: '#10b981', stroke: '#0B0F0D', strokeWidth: 1.5 }}
                        activeDot={{ r: 6, fill: '#34d399', stroke: '#0B0F0D', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  ) : (
                    <BarChart
                      data={chartData}
                      onClick={handleChartClick}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#233029" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#9FB0A6', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={{ stroke: '#233029' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#9FB0A6', fontSize: 11, fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<TrendTooltip trendMode="severity" />}
                        cursor={{ fill: '#18201B', opacity: 0.7 }}
                      />
                      {SEVERITY_SERIES.map((series, idx) => (
                        <Bar
                          key={series.key}
                          dataKey={series.key}
                          stackId="sev"
                          fill={series.color}
                          radius={idx === SEVERITY_SERIES.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9FB0A6]">
                {chartMode === 'risk' ? (
                  <div className="flex flex-wrap items-center gap-4 font-mono">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" aria-hidden="true" />
                      Risk score (0–100)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-red-400/70 inline-block" aria-hidden="true" />
                      Critical threshold (70)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 bg-amber-300/70 inline-block" aria-hidden="true" />
                      High threshold (40)
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 font-mono">
                    {SEVERITY_SERIES.map((s) => (
                      <span key={s.key} className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-xs inline-block ${s.swatch}`}
                          aria-hidden="true"
                        />
                        {s.label}
                      </span>
                    ))}
                  </div>
                )}
                {onSelectRun && (
                  <span>Click any point or bar to open that run in Reports &amp; Gate.</span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
