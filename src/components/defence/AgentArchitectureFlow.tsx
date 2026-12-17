import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ARCHITECTURE_NODES } from '../../data/defenceDefaults';
import { AgentNodeId, NodeRunStatus } from '../../types/defence';

interface AgentArchitectureFlowProps {
  nodeStatuses: Record<AgentNodeId, NodeRunStatus>;
  findingCountsByAgent?: Partial<Record<AgentNodeId, number>>;
}

const STATUS_META: Record<
  NodeRunStatus,
  { label: string; colorClass: string; Icon: typeof ShieldCheck }
> = {
  idle: { label: 'Ready', colorClass: 'text-[#6E8377]', Icon: Clock },
  running: { label: 'Running', colorClass: 'text-emerald-300', Icon: Clock },
  complete: { label: 'Complete', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  blocked: { label: 'Blocked', colorClass: 'text-red-400', Icon: XCircle },
  awaiting: {
    label: 'Awaiting approval',
    colorClass: 'text-amber-300',
    Icon: AlertTriangle,
  },
};

function getNode(id: AgentNodeId) {
  return ARCHITECTURE_NODES.find((n) => n.id === id)!;
}

export function AgentArchitectureFlow({
  nodeStatuses,
  findingCountsByAgent = {},
}: AgentArchitectureFlowProps) {
  const [selectedId, setSelectedId] = useState<AgentNodeId>('scope');
  const selected = getNode(selectedId);

  const renderNode = (id: AgentNodeId, wide = false) => {
    const node = getNode(id);
    const status = nodeStatuses[id] ?? 'idle';
    const meta = STATUS_META[status];
    const StatusIcon = meta.Icon;
    const isSelected = selectedId === id;
    const count = findingCountsByAgent[id];

    const borderClass = isSelected
      ? 'border-emerald-500 bg-[#18201B]'
      : status === 'blocked'
        ? 'border-red-500/50 bg-[#0B0F0D]'
        : status === 'awaiting'
          ? 'border-amber-500/50 bg-[#0B0F0D]'
          : status === 'complete' || status === 'running'
            ? 'border-emerald-500/35 bg-[#0B0F0D]'
            : 'border-[#233029] bg-[#0B0F0D] hover:border-[#34493E]';

    return (
      <button
        key={id}
        type="button"
        onClick={() => setSelectedId(id)}
        aria-pressed={isSelected}
        className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${borderClass} ${
          wide ? 'w-full sm:w-80 mx-auto' : 'w-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-mono text-[#9FB0A6]">
            {node.code} · {node.tier}
          </span>
          <span className={`inline-flex items-center gap-1 font-medium ${meta.colorClass}`}>
            <StatusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{meta.label}</span>
          </span>
        </div>
        <div className="text-sm font-semibold text-[#EEF4F0] mt-0.5 leading-snug">
          {node.name}
        </div>
        {typeof count === 'number' && (
          <div className="text-[11px] font-mono text-[#9FB0A6] tabular-nums mt-0.5">
            {count} {count === 1 ? 'finding' : 'findings'}
          </div>
        )}
      </button>
    );
  };

  const connector = (label?: string) => (
    <div className="flex flex-col items-center justify-center py-1 text-[#6E8377]" aria-hidden="true">
      <div className="w-px h-3 bg-[#233029]" />
      {label && <span className="text-[11px] text-[#6E8377] my-0.5">{label}</span>}
      <ArrowDown className="w-3.5 h-3.5" />
    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6">
        <div className="pb-4 border-b border-[#233029] mb-5">
          <h2 className="text-base font-bold text-[#EEF4F0]">
            01. Multi-Agent Defensive Pipeline
          </h2>
          <p className="text-xs text-[#9FB0A6] mt-1">
            Select any stage to inspect its role, inputs, outputs, and safety boundary. Every run passes through the Scope Controller first and stops at the Human Approval Gate before any change is made.
          </p>
        </div>

        <div className="flex flex-col">
          {renderNode('dashboard', true)}
          {connector('Task request')}
          {renderNode('coordinator', true)}
          {connector('Authorisation check')}
          {renderNode('scope', true)}
          {connector('Allowed targets only')}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 py-1">
            {renderNode('assets')}
            {renderNode('logs')}
            {renderNode('vuln')}
            {renderNode('config')}
          </div>

          {connector('Consolidated findings')}
          {renderNode('kb', true)}
          {connector()}
          {renderNode('risk', true)}
          {connector('Mandatory operator stop')}
          {renderNode('approval', true)}
          {connector('Approved or queued')}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl w-full mx-auto py-1">
            {renderNode('recommendations')}
            {renderNode('report')}
          </div>

          <p className="text-center text-[11px] text-[#6E8377] mt-3">
            Reports return directly to the DRACO10101 Dashboard for offline review and export.
          </p>
        </div>
      </div>

      <aside className="xl:col-span-4 bg-[#121815] border border-[#233029] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-[#233029]">
          <div className="text-xs font-mono text-emerald-400">
            Node {selected.code} · {selected.tier}
          </div>
          <h3 className="text-lg font-bold text-[#EEF4F0] mt-1">
            {selected.name}
          </h3>
        </div>

        <div className="space-y-3 text-xs sm:text-sm">
          <div>
            <div className="text-xs font-semibold text-[#9FB0A6]">Responsibility</div>
            <p className="text-[#EEF4F0] mt-1 leading-relaxed">
              {selected.responsibility}
            </p>
          </div>

          <div className="pt-3 border-t border-[#233029]">
            <div className="text-xs font-semibold text-[#9FB0A6]">Inputs</div>
            <p className="text-[#C4D3CA] mt-1 leading-relaxed">{selected.inputs}</p>
          </div>

          <div className="pt-3 border-t border-[#233029]">
            <div className="text-xs font-semibold text-[#9FB0A6]">Outputs</div>
            <p className="text-[#C4D3CA] mt-1 leading-relaxed">{selected.outputs}</p>
          </div>

          <div className="pt-3 border-t border-[#233029]">
            <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Safety Boundary</span>
            </div>
            <p className="text-[#D1DCD5] mt-1 leading-relaxed">
              {selected.boundary}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
