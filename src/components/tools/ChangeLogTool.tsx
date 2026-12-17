import { useState, useRef } from 'react';
import {
  Check,
  Download,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ChangeLogEntry,
  ChangeStatus,
  DeviceTarget,
  RiskLevel,
} from '../../data/portfolioData';

interface ChangeLogToolProps {
  entries: ChangeLogEntry[];
  onAddEntry: (entry: Omit<ChangeLogEntry, 'id' | 'updatedAt'>) => void;
  onUpdateStatus: (id: string, status: ChangeStatus) => void;
  onDeleteEntry: (id: string) => void;
  onImportEntries: (entries: ChangeLogEntry[]) => void;
  onResetDefaults: () => void;
}

const DEVICES: Array<'All' | DeviceTarget> = [
  'All',
  'Toshiba Tecra A9 (PC)',
  'Mobicel P12 (Termux)',
  'Network & LAN',
];

const STATUSES: Array<'All' | ChangeStatus> = [
  'All',
  'Planned',
  'Applied',
  'Rolled Back',
];

export function ChangeLogTool({
  entries,
  onAddEntry,
  onUpdateStatus,
  onDeleteEntry,
  onImportEntries,
  onResetDefaults,
}: ChangeLogToolProps) {
  const [deviceFilter, setDeviceFilter] = useState<'All' | DeviceTarget>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ChangeStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [device, setDevice] = useState<DeviceTarget>('Toshiba Tecra A9 (PC)');
  const [risk, setRisk] = useState<RiskLevel>('Low');
  const [backupLocation, setBackupLocation] = useState('');
  const [commandOrAction, setCommandOrAction] = useState('');
  const [rollbackCommand, setRollbackCommand] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredEntries = entries.filter((item) => {
    const matchesDevice = deviceFilter === 'All' || item.device === deviceFilter;
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.commandOrAction.toLowerCase().includes(q) ||
      item.backupLocation.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q);
    return matchesDevice && matchesStatus && matchesSearch;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rollbackCommand.trim()) {
      setFormError(
        'Please provide both a change title and a rollback step so every change stays reversible.'
      );
      return;
    }
    setFormError(null);
    onAddEntry({
      title: title.trim(),
      device,
      status: 'Planned',
      risk,
      backupLocation:
        backupLocation.trim() || 'Pre-change backup / restore checkpoint verified',
      commandOrAction: commandOrAction.trim() || 'Manual configuration change',
      rollbackCommand: rollbackCommand.trim(),
      notes: notes.trim(),
    });
    setTitle('');
    setBackupLocation('');
    setCommandOrAction('');
    setRollbackCommand('');
    setNotes('');
    setIsFormOpen(false);
  };

  const exportMarkdown = () => {
    const lines = [
      '# DRACO10101 · Draco10101 Cyber Lab — Reversible Change Log',
      `Exported: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
      '',
      ...entries.map(
        (entry, idx) =>
          `## ${idx + 1}. ${entry.title}\n` +
          `- Device: ${entry.device}\n` +
          `- Status: ${entry.status} | Risk: ${entry.risk}\n` +
          `- Updated: ${entry.updatedAt}\n` +
          `- Backup Location: ${entry.backupLocation}\n` +
          `- Action / Command: \`${entry.commandOrAction}\`\n` +
          `- Undo / Rollback: \`${entry.rollbackCommand}\`\n` +
          (entry.notes ? `- Notes: ${entry.notes}\n` : '')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'draco10101-changelog.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'draco10101-changelog.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) {
          setImportNotice('Invalid backup file: expected a JSON list of change entries.');
          return;
        }
        const valid = parsed.filter(
          (row): row is ChangeLogEntry =>
            typeof row?.id === 'string' &&
            typeof row?.title === 'string' &&
            typeof row?.rollbackCommand === 'string'
        );
        if (valid.length === 0) {
          setImportNotice('No valid change-log entries found in the selected file.');
          return;
        }
        onImportEntries(valid);
        setImportNotice(`Imported ${valid.length} entries into local browser storage.`);
      } catch {
        setImportNotice('Could not parse JSON file. Please select a valid backup export.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const statusTone = (status: ChangeStatus) => {
    if (status === 'Applied') return 'text-emerald-400';
    if (status === 'Rolled Back') return 'text-amber-300';
    return 'text-[#9FB0A6]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#233029]">
        <div>
          <h3 className="text-xl font-semibold text-[#EEF4F0] tracking-tight">
            Reversible Change Log & Rollback Ledger
          </h3>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Record backups and exact undo steps before modifying Windows 8.1, Termux/Shizuku, or router settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFormOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isFormOpen ? 'Close Form' : 'New Entry'}</span>
          </button>

          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export .md</span>
          </button>

          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Backup .json</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import .json</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>
      </div>

      {importNotice && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-[#0B0F0D] border border-[#233029] rounded-lg text-sm text-[#D1DCD5]">
          <span>{importNotice}</span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="text-xs font-medium text-[#9FB0A6] hover:text-[#EEF4F0] px-2 py-1 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Change Title (Required)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Pause WSearch during Coding profile"
                className="w-full px-3.5 py-2.5 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                  Target Device
                </label>
                <select
                  value={device}
                  onChange={(e) => setDevice(e.target.value as DeviceTarget)}
                  className="w-full px-3 py-2.5 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                >
                  <option value="Toshiba Tecra A9 (PC)">Toshiba Tecra A9 (PC)</option>
                  <option value="Mobicel P12 (Termux)">Mobicel P12 (Termux)</option>
                  <option value="Network & LAN">Network & LAN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                  Risk Level
                </label>
                <select
                  value={risk}
                  onChange={(e) => setRisk(e.target.value as RiskLevel)}
                  className="w-full px-3 py-2.5 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                >
                  <option value="Low">Low</option>
                  <option value="Moderate">Moderate</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Command or Action
              </label>
              <input
                type="text"
                value={commandOrAction}
                onChange={(e) => setCommandOrAction(e.target.value)}
                placeholder="e.g., net stop WSearch"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Undo / Rollback Command (Required)
              </label>
              <input
                type="text"
                value={rollbackCommand}
                onChange={(e) => setRollbackCommand(e.target.value)}
                placeholder="e.g., net start WSearch"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Backup / Restore Point Location
              </label>
              <input
                type="text"
                value={backupLocation}
                onChange={(e) => setBackupLocation(e.target.value)}
                placeholder="e.g., C:\DracoLab\services-baseline.csv"
                className="w-full px-3.5 py-2.5 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Context Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Why this change is needed and what to verify afterward"
                className="w-full px-3.5 py-2.5 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {formError && (
            <p className="text-sm text-red-400 font-medium">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setFormError(null);
              }}
              className="px-4 py-2 text-sm font-medium text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
            >
              Save to Change Log
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full">
            {DEVICES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDeviceFilter(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  deviceFilter === item
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full">
            {STATUSES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setStatusFilter(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === item
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full md:w-64">
          <Search
            className="w-4 h-4 text-[#6E8377] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter logs or commands..."
            aria-label="Filter change log entries"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="border border-dashed border-[#233029] rounded-xl p-10 text-center bg-[#0B0F0D]">
          <p className="text-sm font-medium text-[#EEF4F0]">
            No change-log entries match your current filter.
          </p>
          <p className="text-xs text-[#9FB0A6] mt-1">
            Add a new entry above or clear your active filters to view saved records.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setDeviceFilter('All');
                setStatusFilter('All');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] rounded-lg cursor-pointer"
            >
              Clear Filters
            </button>
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 cursor-pointer"
            >
              Add First Entry
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#233029] border border-[#233029] rounded-xl bg-[#0B0F0D]">
          {filteredEntries.map((entry) => (
            <div key={entry.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#9FB0A6] mb-1">
                    <span className="font-medium text-[#EEF4F0]">{entry.device}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${statusTone(entry.status)}`}>
                      {entry.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.risk} Risk</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{entry.updatedAt}</span>
                  </div>
                  <h4 className="text-base font-semibold text-[#EEF4F0]">
                    {entry.title}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {entry.status !== 'Applied' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(entry.id, 'Applied')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark Applied</span>
                    </button>
                  )}
                  {entry.status !== 'Rolled Back' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(entry.id, 'Rolled Back')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 bg-[#18201B] border border-[#233029] hover:border-amber-500/40 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Log Rollback</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete ${entry.title}`}
                    className="inline-flex items-center justify-center p-2 text-[#6E8377] hover:text-red-400 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#121815] border border-[#233029] rounded-lg p-3">
                  <div className="font-medium text-[#9FB0A6] mb-1">Action / Command</div>
                  <code className="font-mono text-emerald-200 break-all">
                    {entry.commandOrAction}
                  </code>
                </div>
                <div className="bg-[#121815] border border-[#233029] rounded-lg p-3">
                  <div className="font-medium text-[#9FB0A6] mb-1">Undo / Rollback Step</div>
                  <code className="font-mono text-[#EEF4F0] break-all">
                    {entry.rollbackCommand}
                  </code>
                </div>
              </div>

              <div className="text-xs text-[#9FB0A6] space-y-1">
                <p>
                  <span className="font-medium text-[#EEF4F0]">Backup:</span>{' '}
                  {entry.backupLocation}
                </p>
                {entry.notes && <p>{entry.notes}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#9FB0A6]">
        <span className="tabular-nums">
          Showing {filteredEntries.length} of {entries.length} local records
        </span>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-[#9FB0A6] hover:text-[#EEF4F0] underline underline-offset-4 cursor-pointer"
          >
            Restore sample lab records
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-[#EEF4F0] font-medium">
              Replace current log with starter samples?
            </span>
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setConfirmReset(false);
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
  );
}
