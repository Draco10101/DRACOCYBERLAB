import { useRef, useState, useEffect } from 'react';
import {
  Download,
  FileCode2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { ROCKS_STORAGE_KEYS } from '../../data/rocksDefaults';
import { LocalNote, SoftwareProject, TechnicalSkill } from '../../types/dashboard';
import {
  downloadTextFile,
  readLocalJson,
  todayIsoDate,
  writeLocalJson,
} from '../../utils/browserHelpers';
import {
  applyDefenceBackupSnapshot,
  DefenceBackupSnapshot,
  readDefenceBackupSnapshot,
} from '../../utils/localBridge';
import { generateStandaloneVanillaHtml } from '../../utils/standaloneHtmlExport';

interface RocksComputersBackupSnapshot {
  tasks?: unknown;
  triage?: unknown;
  diagnostics?: unknown;
  quotes?: unknown;
  pageCopy?: unknown;
}

function readRocksBackupSnapshot(): RocksComputersBackupSnapshot {
  return {
    tasks: readLocalJson(ROCKS_STORAGE_KEYS.tasks, null),
    triage: readLocalJson(ROCKS_STORAGE_KEYS.triage, null),
    diagnostics: readLocalJson(ROCKS_STORAGE_KEYS.diagnostics, null),
    quotes: readLocalJson(ROCKS_STORAGE_KEYS.quotes, null),
    pageCopy: readLocalJson(ROCKS_STORAGE_KEYS.pageCopy, null),
  };
}

function applyRocksBackupSnapshot(snap: RocksComputersBackupSnapshot): boolean {
  let applied = false;
  if (Array.isArray(snap.tasks)) {
    writeLocalJson(ROCKS_STORAGE_KEYS.tasks, snap.tasks);
    applied = true;
  }
  if (snap.triage !== undefined && snap.triage !== null && typeof snap.triage === 'object') {
    writeLocalJson(ROCKS_STORAGE_KEYS.triage, snap.triage);
    applied = true;
  }
  if (Array.isArray(snap.diagnostics)) {
    writeLocalJson(ROCKS_STORAGE_KEYS.diagnostics, snap.diagnostics);
    applied = true;
  }
  if (Array.isArray(snap.quotes)) {
    writeLocalJson(ROCKS_STORAGE_KEYS.quotes, snap.quotes);
    applied = true;
  }
  if (snap.pageCopy && typeof snap.pageCopy === 'object' && !Array.isArray(snap.pageCopy)) {
    writeLocalJson(ROCKS_STORAGE_KEYS.pageCopy, snap.pageCopy);
    applied = true;
  }
  return applied;
}

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: SoftwareProject[];
  skills: TechnicalSkill[];
  notes: LocalNote[];
  onImportSnapshot: (snapshot: {
    projects: SoftwareProject[];
    skills: TechnicalSkill[];
    notes: LocalNote[];
  }) => void;
  onDefenceRestored?: () => void;
  onRocksRestored?: () => void;
  onResetDefaults: () => void;
}

export function BackupRestoreModal({
  isOpen,
  onClose,
  projects,
  skills,
  notes,
  onImportSnapshot,
  onDefenceRestored,
  onRocksRestored,
  onResetDefaults,
}: BackupRestoreModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [previousSnapshot, setPreviousSnapshot] = useState<{
    projects: SoftwareProject[];
    skills: TechnicalSkill[];
    notes: LocalNote[];
    defence?: DefenceBackupSnapshot;
    rocksComputers?: RocksComputersBackupSnapshot;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defenceSnapshot = readDefenceBackupSnapshot();
  const rocksSnapshot = readRocksBackupSnapshot();
  const rocksTaskCount = Array.isArray(rocksSnapshot.tasks) ? rocksSnapshot.tasks.length : 0;

  const downloadJsonBackup = () => {
    downloadTextFile(
      `draco10101-workspace-backup-${todayIsoDate()}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          projects,
          skills,
          notes,
          defence: defenceSnapshot,
          rocksComputers: rocksSnapshot,
        },
        null,
        2
      ),
      'application/json;charset=utf-8'
    );
    setNotice(
      'Exported complete JSON backup including Cyber Defence runs, scopes, audit logs, and Rocks Computers workspace data.'
    );
  };

  const downloadStandaloneHtml = () => {
    downloadTextFile(
      'draco10101-offline-dashboard.html',
      generateStandaloneVanillaHtml({ projects, skills, notes }),
      'text/html;charset=utf-8'
    );
    setNotice(
      'Downloaded standalone HTML/CSS/vanilla-JS dashboard. Open it directly in Chrome or Firefox offline.'
    );
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (
          !Array.isArray(parsed?.projects) ||
          !Array.isArray(parsed?.skills) ||
          !Array.isArray(parsed?.notes)
        ) {
          setNotice('Invalid workspace JSON: missing projects, skills, or notes arrays.');
          return;
        }
        const prevDefence = readDefenceBackupSnapshot();
        const prevRocks = readRocksBackupSnapshot();
        setPreviousSnapshot({
          projects,
          skills,
          notes,
          defence: prevDefence,
          rocksComputers: prevRocks,
        });
        onImportSnapshot({
          projects: parsed.projects,
          skills: parsed.skills,
          notes: parsed.notes,
        });
        let extraMsg = '';
        if (parsed.defence && typeof parsed.defence === 'object') {
          if (applyDefenceBackupSnapshot(parsed.defence as DefenceBackupSnapshot)) {
            onDefenceRestored?.();
            const runCount = Array.isArray(parsed.defence.runs) ? parsed.defence.runs.length : 0;
            extraMsg += `, plus Cyber Defence data (${runCount} runs)`;
          }
        }
        if (parsed.rocksComputers && typeof parsed.rocksComputers === 'object') {
          if (applyRocksBackupSnapshot(parsed.rocksComputers as RocksComputersBackupSnapshot)) {
            onRocksRestored?.();
            const rcCount = Array.isArray(parsed.rocksComputers.tasks)
              ? parsed.rocksComputers.tasks.length
              : 0;
            extraMsg += `, and Rocks Computers (${rcCount} tasks)`;
          }
        }
        setNotice(
          `Imported ${parsed.projects.length} projects, ${parsed.skills.length} skills, and ${parsed.notes.length} notes${extraMsg}.`
        );
      } catch {
        setNotice('Could not parse JSON file. Please verify the backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUndoImport = () => {
    if (!previousSnapshot) return;
    onImportSnapshot({
      projects: previousSnapshot.projects,
      skills: previousSnapshot.skills,
      notes: previousSnapshot.notes,
    });
    if (previousSnapshot.defence) {
      applyDefenceBackupSnapshot(previousSnapshot.defence);
      onDefenceRestored?.();
    }
    if (previousSnapshot.rocksComputers) {
      applyRocksBackupSnapshot(previousSnapshot.rocksComputers);
      onRocksRestored?.();
    }
    setPreviousSnapshot(null);
    setNotice('Reverted back to your previous workspace state.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div
        className="bg-[#121815] border border-[#233029] rounded-2xl max-w-xl w-full p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-400">
              Reversible Local Storage
            </p>
            <h2
              id="backup-modal-title"
              className="text-xl font-bold text-[#EEF4F0] tracking-tight mt-1"
            >
              Backup, Restore & Standalone Offline Export
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="p-2 text-[#9FB0A6] hover:text-[#EEF4F0] rounded-lg border border-[#233029] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#EEF4F0]">
                Single-File HTML + CSS + Vanilla JS Dashboard
              </div>
              <p className="text-xs text-[#9FB0A6] mt-0.5 leading-relaxed">
                Packages your projects, skills, and notes into one self-contained <code className="font-mono text-[#EEF4F0]">.html</code> file for Chrome/Firefox on Windows 8.1 or Termux/Android.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadStandaloneHtml}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileCode2 className="w-4 h-4" aria-hidden="true" />
              <span>Download .html</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={downloadJsonBackup}
            className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-xl transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span>Import JSON Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        {notice && (
          <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3 text-xs text-[#D1DCD5] flex items-center justify-between gap-3">
            <span>{notice}</span>
            {previousSnapshot && (
              <button
                type="button"
                onClick={handleUndoImport}
                className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Undo Import</span>
              </button>
            )}
          </div>
        )}

        <div className="border-t border-[#233029] pt-4 flex items-center justify-between text-xs text-[#9FB0A6]">
          <span className="tabular-nums">
            {defenceSnapshot.runs?.length ?? 0} runs · {rocksTaskCount} rc tasks · {projects.length} projects · {skills.length} skills · {notes.length} notes
          </span>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-[#9FB0A6] hover:text-red-400 underline underline-offset-4 cursor-pointer"
            >
              Reset to starter sample data
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPreviousSnapshot({
                    projects,
                    skills,
                    notes,
                    defence: defenceSnapshot,
                    rocksComputers: rocksSnapshot,
                  });
                  onResetDefaults();
                  setConfirmReset(false);
                  setNotice('Restored starter sample data. You can still Undo above.');
                }}
                className="text-red-400 font-semibold hover:underline cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[#9FB0A6] hover:underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
