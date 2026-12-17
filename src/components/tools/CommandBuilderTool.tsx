import { useState } from 'react';
import { Check, Copy, PlusCircle, ShieldCheck } from 'lucide-react';
import {
  ChangeLogEntry,
  DeviceTarget,
  SAFE_COMMAND_TEMPLATES,
  SafeCommandTemplate,
} from '../../data/portfolioData';

interface CommandBuilderToolProps {
  onSendToChangeLog: (entry: Omit<ChangeLogEntry, 'id' | 'updatedAt'>) => void;
}

const CATEGORIES: Array<SafeCommandTemplate['category']> = [
  'PC · PowerShell & CMD',
  'PC · Safe Backup & Disk',
  'Android · Termux & Shizuku',
  'LAN & Connectivity',
];

export function CommandBuilderTool({ onSendToChangeLog }: CommandBuilderToolProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<SafeCommandTemplate['category']>('PC · PowerShell & CMD');

  const templatesInCategory = SAFE_COMMAND_TEMPLATES.filter(
    (item) => item.category === selectedCategory
  );

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templatesInCategory[0].id
  );
  const activeTemplate =
    SAFE_COMMAND_TEMPLATES.find((t) => t.id === selectedTemplateId) ||
    templatesInCategory[0];

  const [paramValue, setParamValue] = useState<string>(activeTemplate.defaultParam);
  const [copiedField, setCopiedField] = useState<'cmd' | 'undo' | null>(null);
  const [loggedToast, setLoggedToast] = useState(false);

  const handleCategoryChange = (cat: SafeCommandTemplate['category']) => {
    setSelectedCategory(cat);
    const first = SAFE_COMMAND_TEMPLATES.find((t) => t.category === cat);
    if (first) {
      setSelectedTemplateId(first.id);
      setParamValue(first.defaultParam);
    }
  };

  const handleTemplateSelect = (template: SafeCommandTemplate) => {
    setSelectedTemplateId(template.id);
    setParamValue(template.defaultParam);
    setLoggedToast(false);
  };

  const generatedCommand = activeTemplate.buildCommand(paramValue);
  const generatedRollback = activeTemplate.buildRollback(paramValue);

  const copyText = async (text: string, field: 'cmd' | 'undo') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard API unavailable in restricted frame; input remains selectable
    }
  };

  const inferDevice = (cat: SafeCommandTemplate['category']): DeviceTarget => {
    if (cat === 'Android · Termux & Shizuku') return 'Mobicel P12 (Termux)';
    if (cat === 'LAN & Connectivity') return 'Network & LAN';
    return 'Toshiba Tecra A9 (PC)';
  };

  const handleLogCommand = () => {
    onSendToChangeLog({
      title: activeTemplate.title,
      device: inferDevice(activeTemplate.category),
      status: 'Planned',
      risk: 'Low',
      backupLocation:
        activeTemplate.mode === 'Read-Only'
          ? 'Read-only inspection; existing files and dotfiles untouched'
          : 'Pre-change backup / restore checkpoint verified',
      commandOrAction: generatedCommand,
      rollbackCommand: generatedRollback,
      notes: activeTemplate.safetyNote,
    });
    setLoggedToast(true);
    setTimeout(() => setLoggedToast(false), 2200);
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#233029]">
        <h3 className="text-xl font-semibold text-[#EEF4F0] tracking-tight">
          Safe Termux & PowerShell Command Builder
        </h3>
        <p className="text-sm text-[#9FB0A6] mt-1">
          Copy-and-paste commands tailored to Android Termux/Shizuku (<code className="font-mono text-[#EEF4F0]">~/...</code>) and PC PowerShell/CMD (<code className="font-mono text-[#EEF4F0]">C:\...</code>). Inspect first; never alters Zsh or Powerlevel10k.
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => handleCategoryChange(cat)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2.5">
          {templatesInCategory.map((tpl) => {
            const active = tpl.id === activeTemplate.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleTemplateSelect(tpl)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#18201B] text-[#EEF4F0] border-emerald-500/60'
                    : 'bg-[#0B0F0D] text-[#EEF4F0] border-[#233029] hover:border-[#34483D]'
                }`}
              >
                <div
                  className={`text-xs mb-1 ${
                    active ? 'text-emerald-400' : 'text-[#9FB0A6]'
                  }`}
                >
                  {tpl.mode}
                </div>
                <div className="text-sm font-semibold leading-snug">
                  {tpl.title}
                </div>
                <p className="text-xs mt-1.5 leading-relaxed text-[#9FB0A6]">
                  {tpl.summary}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#D1DCD5]">
              {activeTemplate.category} · {activeTemplate.mode}
            </span>
            <button
              type="button"
              onClick={handleLogCommand}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{loggedToast ? 'Added to Change Log' : 'Send to Change Log'}</span>
            </button>
          </div>

          <div>
            <label
              htmlFor="cmd-param-input"
              className="block text-xs font-semibold text-[#9FB0A6] mb-1.5"
            >
              {activeTemplate.paramLabel}
            </label>
            <input
              id="cmd-param-input"
              type="text"
              value={paramValue}
              onChange={(e) => setParamValue(e.target.value)}
              placeholder={activeTemplate.paramPlaceholder}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-3">
            <div className="bg-[#121815] border border-[#233029] rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-[#9FB0A6]">
                  Generated Command
                </span>
                <button
                  type="button"
                  onClick={() => copyText(generatedCommand, 'cmd')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/50 rounded-md transition-colors cursor-pointer"
                >
                  {copiedField === 'cmd' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-xs font-mono text-emerald-200 whitespace-pre-wrap break-all leading-relaxed select-all">
                {generatedCommand}
              </pre>
            </div>

            <div className="bg-[#121815] border border-[#233029] rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-[#9FB0A6]">
                  Paired Undo / Cleanup Step
                </span>
                <button
                  type="button"
                  onClick={() => copyText(generatedRollback, 'undo')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/50 rounded-md transition-colors cursor-pointer"
                >
                  {copiedField === 'undo' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-xs font-mono text-[#D1DCD5] whitespace-pre-wrap break-all leading-relaxed select-all">
                {generatedRollback}
              </pre>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#9FB0A6] pt-1">
            <ShieldCheck
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{activeTemplate.safetyNote}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
