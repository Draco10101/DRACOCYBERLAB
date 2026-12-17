import { useState } from 'react';
import { Check, Copy, PlusCircle, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  ChangeLogEntry,
  WINDOWS_PROFILES,
  WindowsProfileSpec,
} from '../../data/portfolioData';

interface WindowsProfilesToolProps {
  onSendToChangeLog: (entry: Omit<ChangeLogEntry, 'id' | 'updatedAt'>) => void;
}

export function WindowsProfilesTool({
  onSendToChangeLog,
}: WindowsProfilesToolProps) {
  const [selectedId, setSelectedId] =
    useState<WindowsProfileSpec['id']>('coding');
  const [copiedKey, setCopiedKey] = useState<'apply' | 'restore' | null>(null);
  const [loggedToast, setLoggedToast] = useState(false);

  const profile =
    WINDOWS_PROFILES.find((p) => p.id === selectedId) || WINDOWS_PROFILES[0];

  const applyScript =
    profile.id === 'normal'
      ? `@echo off\r\nREM DRACO10101 · Normal Baseline Check (Windows 8.1 32-bit)\r\npowershell -Command "Get-Service WSearch,Spooler,wuauserv,BITS | Select-Object Name, Status, StartType"`
      : `@echo off\r\nREM DRACO10101 · ${profile.name} Profile (Toshiba Tecra A9 · 2 GB RAM)\r\nREM Step 1: Backup current service states before modifying\r\npowershell -Command "if (!(Test-Path 'C:\\DracoLab')) { New-Item -ItemType Directory -Path 'C:\\DracoLab' | Out-Null }; Get-Service | Select-Object Name, Status, StartType | Export-Csv 'C:\\DracoLab\\services-baseline.csv' -NoTypeInformation"\r\nREM Step 2: Pause non-essential services for ${profile.name} session (reversible)\r\n${profile.servicesToPause
          .map((svc) => `net stop ${svc} >nul 2>&1`)
          .join('\r\n')}\r\necho ${profile.name} profile active. Run Profile Restoration when finished.`;

  const restoreScript = `@echo off\r\nREM DRACO10101 · Profile Restoration to Normal Baseline\r\npowershell -Command "if (Test-Path 'C:\\DracoLab\\services-baseline.csv') { Import-Csv 'C:\\DracoLab\\services-baseline.csv' | Where-Object { $_.StartType -eq 'Automatic' -and $_.Status -eq 'Running' } | ForEach-Object { Start-Service -Name $_.Name -ErrorAction SilentlyContinue } }"\r\necho Baseline services restored.`;

  const copyScript = async (text: string, key: 'apply' | 'restore') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard fallback handled by selectable pre block
    }
  };

  const handleLogProfile = () => {
    onSendToChangeLog({
      title: `Switch Tecra A9 to ${profile.name} profile`,
      device: 'Toshiba Tecra A9 (PC)',
      status: 'Planned',
      risk: 'Low',
      backupLocation: 'C:\\DracoLab\\services-baseline.csv',
      commandOrAction:
        profile.servicesToPause.length > 0
          ? `net stop ${profile.servicesToPause.join(' && net stop ')}`
          : 'Verify Normal baseline services running',
      rollbackCommand:
        'Import-Csv C:\\DracoLab\\services-baseline.csv | Where-Object { $_.Status -eq "Running" } | ForEach-Object { Start-Service -Name $_.Name }',
      notes: `${profile.purpose} Browser target: ${profile.browserNote}`,
    });
    setLoggedToast(true);
    setTimeout(() => setLoggedToast(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#233029] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold text-[#EEF4F0] tracking-tight">
            Tecra A9 Windows 8.1 Profiles & Restoration
          </h3>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Switch between lean 2 GB RAM task profiles on Windows 8.1 Enterprise N 32-bit, always paired with CSV backup and Profile Restoration.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogProfile}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>{loggedToast ? 'Added to Change Log' : 'Send to Change Log'}</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto">
        {WINDOWS_PROFILES.map((item) => {
          const active = item.id === profile.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setLoggedToast(false);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-4">
          <div>
            <div className="text-xs text-emerald-400 font-medium">
              {profile.name} Profile · 2 GB RAM Target
            </div>
            <h4 className="text-base font-bold text-[#EEF4F0] mt-1">
              {profile.ramGoal}
            </h4>
            <p className="text-xs sm:text-sm text-[#9FB0A6] mt-1.5 leading-relaxed">
              {profile.purpose}
            </p>
          </div>

          <div className="pt-3 border-t border-[#233029] text-xs space-y-2">
            <div className="text-[#EEF4F0] font-semibold">Browser Guidance</div>
            <p className="text-[#9FB0A6]">{profile.browserNote}</p>
          </div>

          <div className="pt-3 border-t border-[#233029] text-xs space-y-2">
            <div className="text-[#EEF4F0] font-semibold">
              Paused Non-Essential Services
            </div>
            <p className="font-mono text-emerald-300">
              {profile.servicesToPause.length > 0
                ? profile.servicesToPause.join(' · ')
                : 'None — full Normal Windows 8.1 baseline'}
            </p>
          </div>

          <div className="pt-3 border-t border-[#233029] text-xs space-y-1.5">
            <div className="text-[#EEF4F0] font-semibold">Pre-Session Notes</div>
            {profile.startupNotes.map((note) => (
              <p key={note} className="text-[#9FB0A6] leading-relaxed">
                • {note}
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#EEF4F0]">
                1. Apply {profile.name} Profile (.bat / CMD on PC)
              </span>
              <button
                type="button"
                onClick={() => copyScript(applyScript, 'apply')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/50 rounded-md cursor-pointer"
              >
                {copiedKey === 'apply' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Script</span>
                  </>
                )}
              </button>
            </div>
            <pre className="text-xs font-mono text-emerald-200 whitespace-pre-wrap break-all leading-relaxed select-all">
              {applyScript}
            </pre>
          </div>

          <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>2. Profile Restoration (Revert to Normal Baseline)</span>
              </span>
              <button
                type="button"
                onClick={() => copyScript(restoreScript, 'restore')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/50 rounded-md cursor-pointer"
              >
                {copiedKey === 'restore' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Restore</span>
                  </>
                )}
              </button>
            </div>
            <pre className="text-xs font-mono text-[#D1DCD5] whitespace-pre-wrap break-all leading-relaxed select-all">
              {restoreScript}
            </pre>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#9FB0A6]">
            <ShieldCheck
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Uses temporary <code className="font-mono text-[#EEF4F0]">net stop</code> rather than permanent registry disabling, and writes a fresh CSV snapshot to <code className="font-mono text-[#EEF4F0]">C:\DracoLab\services-baseline.csv</code> first.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
