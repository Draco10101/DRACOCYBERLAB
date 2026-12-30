import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Download,
  LayoutDashboard,
  Menu,
  MessageSquare,
  NotebookPen,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import { AssistantSection } from './components/cyberlab/AssistantSection';
import { LabModulesSection } from './components/cyberlab/LabModulesSection';
import { MovementCheckerSection } from './components/cyberlab/MovementCheckerSection';
import { OverviewSection } from './components/cyberlab/OverviewSection';
import { SafetyRulesSection } from './components/cyberlab/SafetyRulesSection';
import { ScopeLedgerSection } from './components/cyberlab/ScopeLedgerSection';
import { SessionLogSection } from './components/cyberlab/SessionLogSection';
import { TasksSection } from './components/cyberlab/TasksSection';
import {
  DEFAULT_LAB_MODULES,
  DEFAULT_LAB_PROJECTS,
  DEFAULT_LAB_TASKS,
  DEFAULT_SCOPE_LEDGER,
  DEFAULT_SESSION_LOGS,
  SAFETY_RULES,
} from './data/cyberlabDefaults';
import type {
  AssistantMessage,
  LabModule,
  LabProject,
  LabSectionId,
  LabTask,
  MovementReading,
  ProjectStatus,
  ScopeLedgerEntry,
  SessionLogEntry,
} from './types/cyberlab';
import {
  buildBackupPayload,
  downloadJsonBackup,
  parseAndValidateBackupJson,
} from './utils/cyberlabBackup';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatToday(): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());
}

function formatTimeNow(): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

interface Notice {
  kind: 'success' | 'error';
  message: string;
}

export function App() {
  const [activeSection, setActiveSection] = useState<LabSectionId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Session-only state (Export JSON / Import JSON handles backup and restore)
  const [projects, setProjects] = useState<LabProject[]>(DEFAULT_LAB_PROJECTS);
  const [modules, setModules] = useState<LabModule[]>(DEFAULT_LAB_MODULES);
  const [tasks, setTasks] = useState<LabTask[]>(DEFAULT_LAB_TASKS);
  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>(DEFAULT_SESSION_LOGS);
  const [movementReadings, setMovementReadings] = useState<MovementReading[]>([]);
  const [scopeLedger, setScopeLedger] = useState<ScopeLedgerEntry[]>(DEFAULT_SCOPE_LEDGER);
  const [checkedRuleIds, setCheckedRuleIds] = useState<string[]>([]);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([]);

  const [taskProjectFilter, setTaskProjectFilter] = useState<string>('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayLabel = useMemo(() => formatToday(), []);

  const pendingTasksCount = useMemo(
    () => tasks.filter((t) => t.status !== 'Done').length,
    [tasks]
  );

  const navItems: {
    id: LabSectionId;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      badge: String(projects.length),
    },
    {
      id: 'modules',
      label: 'Lab Modules',
      icon: BookOpen,
      badge: String(modules.length),
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: CheckSquare,
      badge: String(pendingTasksCount),
    },
    {
      id: 'sessions',
      label: 'Session Log',
      icon: NotebookPen,
      badge: String(sessionLogs.length),
    },
    {
      id: 'movement',
      label: 'Movement Checker',
      icon: Timer,
      badge: String(movementReadings.length),
    },
    {
      id: 'scope',
      label: 'Scope Ledger',
      icon: ShieldAlert,
      badge: String(scopeLedger.length),
    },
    {
      id: 'safety',
      label: 'Safety Rules',
      icon: ShieldCheck,
      badge: `${checkedRuleIds.length}/${SAFETY_RULES.length}`,
    },
    {
      id: 'assistant',
      label: 'Assistant',
      icon: MessageSquare,
    },
  ];

  // Handlers
  const handleSelectProjectFromOverview = (projectName: string) => {
    setTaskProjectFilter(projectName);
    setActiveSection('tasks');
    setMobileNavOpen(false);
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectStatus) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, status } : p))
    );
  };

  const handleAddModule = (mod: Omit<LabModule, 'id'>) => {
    setModules((prev) => [{ ...mod, id: createId('mod') }, ...prev]);
  };

  const handleUpdateModule = (updated: LabModule) => {
    setModules((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleDeleteModule = (id: string) => {
    setModules((prev) => prev.filter((m) => m.id !== id));
  };

  const handleAddTask = (task: Omit<LabTask, 'id'>) => {
    setTasks((prev) => [{ ...task, id: createId('task') }, ...prev]);
  };

  const handleUpdateTask = (updated: LabTask) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddLog = (entry: Omit<SessionLogEntry, 'id'>) => {
    setSessionLogs((prev) => [{ ...entry, id: createId('log') }, ...prev]);
  };

  const handleUpdateLog = (updated: SessionLogEntry) => {
    setSessionLogs((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  const handleDeleteLog = (id: string) => {
    setSessionLogs((prev) => prev.filter((l) => l.id !== id));
  };

  const handleAddMovementReading = (reading: Omit<MovementReading, 'id'>) => {
    setMovementReadings((prev) => [...prev, { ...reading, id: createId('mv') }]);
  };

  const handleDeleteMovementReading = (id: string) => {
    setMovementReadings((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearMovementReadings = () => {
    setMovementReadings([]);
  };

  const handleAddScopeEntry = (entry: Omit<ScopeLedgerEntry, 'id'>) => {
    setScopeLedger((prev) => [{ ...entry, id: createId('scope') }, ...prev]);
  };

  const handleUpdateScopeEntry = (updated: ScopeLedgerEntry) => {
    setScopeLedger((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const handleDeleteScopeEntry = (id: string) => {
    setScopeLedger((prev) => prev.filter((e) => e.id !== id));
  };

  const handleReplaceScopeEntries = (entries: ScopeLedgerEntry[]) => {
    setScopeLedger(entries);
  };

  const handleToggleRule = (ruleId: string) => {
    setCheckedRuleIds((prev) =>
      prev.includes(ruleId) ? prev.filter((id) => id !== ruleId) : [...prev, ruleId]
    );
  };

  const handleResetRules = () => {
    setCheckedRuleIds([]);
  };

  const handleAddAssistantMessage = (role: 'user' | 'assistant', content: string) => {
    setAssistantMessages((prev) => [
      ...prev,
      {
        id: createId('msg'),
        role,
        content,
        timestamp: formatTimeNow(),
      },
    ]);
  };

  const handleClearChat = () => {
    setAssistantMessages([]);
  };

  const handleExportJson = () => {
    try {
      const payload = buildBackupPayload({
        projects,
        modules,
        tasks,
        sessionLogs,
        movementReadings,
        scopeLedger,
      });
      downloadJsonBackup(payload);
      setNotice({
        kind: 'success',
        message: `Exported ${modules.length} modules, ${tasks.length} tasks, ${sessionLogs.length} session logs, ${movementReadings.length} movement readings, and ${scopeLedger.length} scope entries to JSON.`,
      });
    } catch {
      setNotice({
        kind: 'error',
        message: 'Could not generate the JSON backup file.',
      });
    }
  };

  const handleTriggerImport = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so the same file can be re-selected later
    event.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setNotice({
        kind: 'error',
        message: 'Import failed: backup file must be smaller than 5 MB.',
      });
      return;
    }

    try {
      const rawText = await file.text();
      const result = parseAndValidateBackupJson(rawText);
      if (result.ok === false) {
        setNotice({ kind: 'error', message: result.error });
        return;
      }

      if (result.data.projects && result.data.projects.length > 0) {
        setProjects(result.data.projects);
      }
      setModules(result.data.modules);
      setTasks(result.data.tasks);
      setSessionLogs(result.data.sessionLogs);
      if (result.data.movementReadings !== undefined) {
        setMovementReadings(result.data.movementReadings);
      }
      if (result.data.scopeLedger !== undefined) {
        setScopeLedger(result.data.scopeLedger);
      }
      setTaskProjectFilter('');
      setNotice({
        kind: 'success',
        message: `Imported ${result.data.modules.length} modules, ${result.data.tasks.length} tasks, ${result.data.sessionLogs.length} session logs${
          result.data.movementReadings
            ? `, ${result.data.movementReadings.length} movement readings`
            : ''
        }${
          result.data.scopeLedger
            ? `, and ${result.data.scopeLedger.length} scope entries`
            : ''
        }.`,
      });
    } catch {
      setNotice({
        kind: 'error',
        message: 'Import failed: could not read the selected file.',
      });
    }
  };

  const handleNavigate = (section: LabSectionId) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0f0d] text-[#eef4f0]">
      {/* Hidden file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="sr-only"
        aria-label="Import backup JSON file"
      />

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#233029] bg-[#0b0f0d]/95 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              className="rounded-lg border border-[#233029] bg-[#121815] p-2 text-[#c4d3ca] transition hover:text-[#eef4f0] lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-[#eef4f0] sm:text-base">
                DRACO10101 Cyber Lab Dashboard
              </h1>
              <p className="truncate font-mono text-[11px] text-[#9fb0a6] tabular-nums">
                {todayLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleTriggerImport}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#233029] bg-[#121815] px-3 py-1.5 text-xs font-medium text-[#c4d3ca] transition hover:border-cyan-500/40 hover:text-[#eef4f0] sm:text-sm"
            >
              <Upload className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:text-sm"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body Layout */}
      <div className="relative flex flex-1">
        {/* Mobile sidebar backdrop */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/60 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Left Sidebar */}
        <aside
          aria-label="Dashboard sections"
          className={`fixed inset-y-16 left-0 z-20 flex w-64 flex-col border-r border-[#233029] bg-[#0e1411] transition-transform duration-200 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav className="flex-1 space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-transparent text-[#9fb0a6] hover:bg-[#151d19] hover:text-[#eef4f0]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${isActive ? 'text-emerald-400' : 'text-[#6e8377]'}`}
                      aria-hidden="true"
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isActive ? 'text-emerald-300' : 'text-[#6e8377]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[#233029] p-4 text-[11px] leading-relaxed text-[#6e8377]">
            Data stays in session state. Use{' '}
            <strong className="font-medium text-[#9fb0a6]">Export JSON</strong> before
            closing to keep a backup.
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-5">
            {notice && (
              <div
                role={notice.kind === 'error' ? 'alert' : 'status'}
                className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                  notice.kind === 'error'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <span>{notice.message}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss message"
                  className="shrink-0 rounded p-0.5 opacity-80 transition hover:opacity-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {activeSection === 'overview' && (
              <OverviewSection
                projects={projects}
                tasks={tasks}
                onSelectProject={handleSelectProjectFromOverview}
                onUpdateProjectStatus={handleUpdateProjectStatus}
                onGoToTasks={() => handleNavigate('tasks')}
              />
            )}

            {activeSection === 'modules' && (
              <LabModulesSection
                modules={modules}
                onAddModule={handleAddModule}
                onUpdateModule={handleUpdateModule}
                onDeleteModule={handleDeleteModule}
              />
            )}

            {activeSection === 'tasks' && (
              <TasksSection
                projects={projects}
                tasks={tasks}
                projectFilter={taskProjectFilter}
                onChangeProjectFilter={setTaskProjectFilter}
                onAddTask={handleAddTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
              />
            )}

            {activeSection === 'sessions' && (
              <SessionLogSection
                logs={sessionLogs}
                modules={modules}
                onAddLog={handleAddLog}
                onUpdateLog={handleUpdateLog}
                onDeleteLog={handleDeleteLog}
              />
            )}

            {activeSection === 'movement' && (
              <MovementCheckerSection
                readings={movementReadings}
                onAddReading={handleAddMovementReading}
                onDeleteReading={handleDeleteMovementReading}
                onClearReadings={handleClearMovementReadings}
              />
            )}

            {activeSection === 'scope' && (
              <ScopeLedgerSection
                entries={scopeLedger}
                onAddEntry={handleAddScopeEntry}
                onUpdateEntry={handleUpdateScopeEntry}
                onDeleteEntry={handleDeleteScopeEntry}
                onReplaceEntries={handleReplaceScopeEntries}
              />
            )}

            {activeSection === 'safety' && (
              <SafetyRulesSection
                checkedRuleIds={checkedRuleIds}
                onToggleRule={handleToggleRule}
                onResetRules={handleResetRules}
              />
            )}

            {activeSection === 'assistant' && (
              <AssistantSection
                messages={assistantMessages}
                onAddMessage={handleAddAssistantMessage}
                onClearChat={handleClearChat}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
