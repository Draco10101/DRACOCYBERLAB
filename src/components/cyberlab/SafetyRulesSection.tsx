import React from 'react';
import { Check, RotateCcw, ShieldCheck } from 'lucide-react';
import { SAFETY_RULES } from '../../data/cyberlabDefaults';

interface SafetyRulesSectionProps {
  checkedRuleIds: string[];
  onToggleRule: (ruleId: string) => void;
  onResetRules: () => void;
}

export const SafetyRulesSection: React.FC<SafetyRulesSectionProps> = ({
  checkedRuleIds,
  onToggleRule,
  onResetRules,
}) => {
  const total = SAFETY_RULES.length;
  const checkedCount = SAFETY_RULES.filter((r) => checkedRuleIds.includes(r.id)).length;
  const pct = total === 0 ? 0 : Math.round((checkedCount / total) * 100);
  const allChecked = checkedCount === total && total > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#eef4f0]">
            Safety Rules
          </h2>
          <p className="mt-1 text-sm text-[#9fb0a6]">
            Review and tick off each safeguard before beginning a study session.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetRules}
          disabled={checkedCount === 0}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#233029] bg-[#18201b] px-4 py-2 text-sm font-medium text-[#c4d3ca] transition hover:text-[#eef4f0] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset Checklist
        </button>
      </div>

      {/* Progress summary */}
      <div className="rounded-xl border border-[#233029] bg-[#121815] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                allChecked
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-[#233029] bg-[#18201b] text-[#9fb0a6]'
              }`}
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#eef4f0]">
                {allChecked
                  ? 'Pre-session checklist complete'
                  : 'Pre-session checklist in progress'}
              </p>
              <p className="text-xs text-[#9fb0a6] tabular-nums">
                {checkedCount} of {total} rules confirmed for this session
              </p>
            </div>
          </div>
          <span className="font-mono text-lg font-semibold tabular-nums text-emerald-300">
            {checkedCount}/{total}
          </span>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#18201b]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Static checklist */}
      {SAFETY_RULES.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#233029] bg-[#121815]/60 p-8 text-center text-sm text-[#9fb0a6]">
          No safety rules configured.
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Pre-session safety rules checklist">
          {SAFETY_RULES.map((rule) => {
            const isChecked = checkedRuleIds.includes(rule.id);
            return (
              <li key={rule.id}>
                <label
                  htmlFor={`safety-${rule.id}`}
                  className={`flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition ${
                    isChecked
                      ? 'border-emerald-500/40 bg-emerald-500/5'
                      : 'border-[#233029] bg-[#121815] hover:border-[#34473d]'
                  }`}
                >
                  <input
                    id={`safety-${rule.id}`}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleRule(rule.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                      isChecked
                        ? 'border-emerald-400 bg-emerald-400 text-[#0b0f0d]'
                        : 'border-[#34473d] bg-[#18201b]'
                    }`}
                  >
                    {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                  <span
                    className={`text-sm leading-relaxed sm:text-base ${
                      isChecked ? 'text-[#eef4f0]' : 'text-[#c4d3ca]'
                    }`}
                  >
                    {rule.text}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-xl border border-[#233029] bg-[#121815]/70 p-4 text-xs leading-relaxed text-[#9fb0a6]">
        This dashboard is strictly for defensive cybersecurity education, lab planning, and note-taking. It does not perform network scanning, exploitation, or actions against live systems.
      </div>
    </div>
  );
};
