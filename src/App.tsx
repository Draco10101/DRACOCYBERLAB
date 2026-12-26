import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  AudioWaveform,
  BookOpen,
  Briefcase,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code2,
  Download,
  FileText,
  FolderGit2,
  Gamepad2,
  HardDrive,
  History,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Monitor,
  Network,
  Shield,
  Sliders,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import {
  OfflineBannerAndUpdater,
  PWAInstallButton,
} from './components/PWAControls';
import { ResilientImage } from './components/ResilientImage';
import { HeaderGlobalSearch } from './components/dashboard/HeaderGlobalSearch';
import type { DashboardSection } from './components/dashboard/OverviewView';
import { DefenceFrameworkView } from './components/defence/DefenceFrameworkView';

const ContactModal = lazy(() =>
  import('./components/ContactModal').then((m) => ({ default: m.ContactModal }))
);
const PortfolioPortalView = lazy(() =>
  import('./components/PortfolioPortalView').then((m) => ({ default: m.PortfolioPortalView }))
);
const RocksComputersView = lazy(() =>
  import('./components/rocks/RocksComputersView').then((m) => ({ default: m.RocksComputersView }))
);
const GoogleDriveView = lazy(() =>
  import('./components/drive/GoogleDriveView').then((m) => ({ default: m.GoogleDriveView }))
);
const IntroStudioView = lazy(() =>
  import('./components/audio/IntroStudioView').then((m) => ({ default: m.IntroStudioView }))
);
const BackupRestoreModal = lazy(() =>
  import('./components/dashboard/BackupRestoreModal').then((m) => ({ default: m.BackupRestoreModal }))
);
const NotesView = lazy(() =>
  import('./components/dashboard/NotesView').then((m) => ({ default: m.NotesView }))
);
const OverviewView = lazy(() =>
  import('./components/dashboard/OverviewView').then((m) => ({ default: m.OverviewView }))
);
const ProjectsView = lazy(() =>
  import('./components/dashboard/ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const SkillsView = lazy(() =>
  import('./components/dashboard/SkillsView').then((m) => ({ default: m.SkillsView }))
);
const BastionGateGame = lazy(() =>
  import('./game/BastionGateGame').then((m) => ({ default: m.BastionGateGame }))
);
const ChangeLogTool = lazy(() =>
  import('./components/tools/ChangeLogTool').then((m) => ({ default: m.ChangeLogTool }))
);
const CodexSandboxTool = lazy(() =>
  import('./components/tools/CodexSandboxTool').then((m) => ({ default: m.CodexSandboxTool }))
);
const CommandBuilderTool = lazy(() =>
  import('./components/tools/CommandBuilderTool').then((m) => ({ default: m.CommandBuilderTool }))
);
const EvidenceLogTool = lazy(() =>
  import('./components/tools/EvidenceLogTool').then((m) => ({ default: m.EvidenceLogTool }))
);
const GuidesCatalogTool = lazy(() =>
  import('./components/tools/GuidesCatalogTool').then((m) => ({ default: m.GuidesCatalogTool }))
);
const SubnetCalcTool = lazy(() =>
  import('./components/tools/SubnetCalcTool').then((m) => ({ default: m.SubnetCalcTool }))
);
const TriageChecklistTool = lazy(() =>
  import('./components/tools/TriageChecklistTool').then((m) => ({ default: m.TriageChecklistTool }))
);
const WindowsProfilesTool = lazy(() =>
  import('./components/tools/WindowsProfilesTool').then((m) => ({ default: m.WindowsProfilesTool }))
);
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  DEFAULT_NOTES,
  DEFAULT_PROJECTS,
  DEFAULT_SKILLS,
} from './data/dashboardDefaults';
import {
  ChangeLogEntry,
  ChangeStatus,
  DEFAULT_CHANGE_LOG,
  DRACO_LOGO_IMAGE,
} from './data/portfolioData';
import {
  LocalNote,
  SoftwareProject,
  TechnicalSkill,
  WorkingMode,
} from './types/dashboard';
import {
  readLocalJson,
  todayIsoDate,
  writeLocalJson,
} from './utils/browserHelpers';

const STORAGE_KEYS = {
  projects: 'draco_workspace_projects_v2',
  skills: 'draco_workspace_skills_v2',
  notes: 'draco_workspace_notes_v2',
  changelog: 'draco_lab_changelog_v2',
  mode: 'draco_workspace_mode_v1',
  toolsOpen: 'draco_sidebar_tools_open_v1',
};

const TOOL_SECTIONS = new Set<DashboardSection>([
  'profiles',
  'changelog',
  'commands',
  'subnet',
  'checklist',
  'evidence',
  'sandbox',
  'guides',
]);

const CATALOG_MERGE_KEY = 'draco_catalog_merged_v3';

function currentTimestamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${todayIsoDate()} ${hh}:${mm}`;
}

function mergeMissingById<T extends { id: string }>(
  existing: T[],
  defaults: T[]
): T[] {
  const seen = new Set(existing.map((item) => item.id));
  const additions = defaults.filter((item) => !seen.has(item.id));
  return additions.length > 0 ? [...additions, ...existing] : existing;
}

const SECTION_META: Record<
  DashboardSection,
  { group: string; label: string }
> = {
  overview: { group: 'Workspace', label: 'Overview' },
  defence: { group: 'Workspace', label: 'Cyber Defence' },
  rocks: { group: 'Workspace', label: 'Rocks Computers' },
  drive: { group: 'Workspace', label: 'Google Drive' },
  projects: { group: 'Workspace', label: 'Software Projects' },
  skills: { group: 'Workspace', label: 'Technical Skills' },
  notes: { group: 'Workspace', label: 'Local Notes' },
  profiles: { group: 'Field Tools', label: 'Windows Profiles' },
  changelog: { group: 'Field Tools', label: 'Change Log' },
  commands: { group: 'Field Tools', label: 'Command Builder' },
  subnet: { group: 'Field Tools', label: 'Subnet Calculator' },
  checklist: { group: 'Field Tools', label: 'Triage Checklist' },
  evidence: { group: 'Field Tools', label: 'Evidence Terminal' },
  sandbox: { group: 'Field Tools', label: 'Codex Sandbox' },
  guides: { group: 'Field Tools', label: 'Guides & Macros' },
  portfolio: { group: 'Portfolio', label: 'Public Showcase' },
  intro: { group: 'Showcase', label: 'Lab Intro Music' },
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeSection, setActiveSection] =
    useState<DashboardSection>('defence');
  const [activeMode, setActiveMode] = useState<WorkingMode>(() =>
    readLocalJson(STORAGE_KEYS.mode, 'ENGINEER')
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [defenceKey, setDefenceKey] = useState(0);
  const [rocksKey, setRocksKey] = useState(0);
  const [toolsExpanded, setToolsExpanded] = useState(() =>
    readLocalJson(STORAGE_KEYS.toolsOpen, false)
  );
  const handleCloseGame = useCallback(() => setGameOpen(false), []);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [focusedItem, setFocusedItem] = useState<{
    section: 'projects' | 'skills' | 'notes';
    id: string;
    nonce: number;
  } | null>(null);

  const [projects, setProjects] = useState<SoftwareProject[]>(() =>
    readLocalJson(STORAGE_KEYS.projects, DEFAULT_PROJECTS)
  );
  const [skills, setSkills] = useState<TechnicalSkill[]>(() =>
    readLocalJson(STORAGE_KEYS.skills, DEFAULT_SKILLS)
  );
  const [notes, setNotes] = useState<LocalNote[]>(() =>
    readLocalJson(STORAGE_KEYS.notes, DEFAULT_NOTES)
  );
  const [changeLog, setChangeLog] = useState<ChangeLogEntry[]>(() =>
    readLocalJson(STORAGE_KEYS.changelog, DEFAULT_CHANGE_LOG)
  );

  // Merge newly added starter records once for returning browsers without overwriting edits.
  useEffect(() => {
    try {
      if (localStorage.getItem(CATALOG_MERGE_KEY) === '1') return;
      setProjects((prev) => mergeMissingById(prev, DEFAULT_PROJECTS));
      setSkills((prev) => mergeMissingById(prev, DEFAULT_SKILLS));
      setNotes((prev) => mergeMissingById(prev, DEFAULT_NOTES));
      localStorage.setItem(CATALOG_MERGE_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => writeLocalJson(STORAGE_KEYS.mode, activeMode), [activeMode]);
  useEffect(() => writeLocalJson(STORAGE_KEYS.projects, projects), [projects]);
  useEffect(() => writeLocalJson(STORAGE_KEYS.skills, skills), [skills]);
  useEffect(() => writeLocalJson(STORAGE_KEYS.notes, notes), [notes]);
  useEffect(() => writeLocalJson(STORAGE_KEYS.changelog, changeLog), [changeLog]);
  useEffect(() => writeLocalJson(STORAGE_KEYS.toolsOpen, toolsExpanded), [toolsExpanded]);

  const handleAddProject = (
    draft: Omit<SoftwareProject, 'id' | 'updatedAt'>
  ): SoftwareProject => {
    const item: SoftwareProject = {
      ...draft,
      id: `prj-${Date.now()}`,
      updatedAt: todayIsoDate(),
    };
    setProjects((prev) => [item, ...prev]);
    return item;
  };

  const handleUpdateProject = (
    id: string,
    patch: Partial<SoftwareProject>
  ) => {
    setProjects((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: todayIsoDate() } : item
      )
    );
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddSkill = (
    draft: Omit<TechnicalSkill, 'id' | 'lastPracticed'>
  ) => {
    const item: TechnicalSkill = {
      ...draft,
      id: `skl-${Date.now()}`,
      lastPracticed: todayIsoDate(),
    };
    setSkills((prev) => [item, ...prev]);
  };

  const handleUpdateSkill = (id: string, patch: Partial<TechnicalSkill>) => {
    setSkills((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleDeleteSkill = (id: string) => {
    setSkills((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddNote = (
    draft: Omit<LocalNote, 'id' | 'updatedAt'>
  ): LocalNote => {
    const item: LocalNote = {
      ...draft,
      id: `note-${Date.now()}`,
      updatedAt: todayIsoDate(),
    };
    setNotes((prev) => [item, ...prev]);
    return item;
  };

  const handleUpdateNote = (id: string, patch: Partial<LocalNote>) => {
    setNotes((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: todayIsoDate() } : item
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddChangeEntry = (
    draft: Omit<ChangeLogEntry, 'id' | 'updatedAt'>
  ) => {
    const entry: ChangeLogEntry = {
      ...draft,
      id: `chg-${Date.now()}`,
      updatedAt: currentTimestamp(),
    };
    setChangeLog((prev) => [entry, ...prev]);
  };

  const handleUpdateChangeStatus = (id: string, status: ChangeStatus) => {
    setChangeLog((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status, updatedAt: currentTimestamp() }
          : item
      )
    );
  };

  const handleDeleteChangeEntry = (id: string) => {
    setChangeLog((prev) => prev.filter((item) => item.id !== id));
  };

  const navigateTo = (section: DashboardSection) => {
    setActiveSection(section);
    if (TOOL_SECTIONS.has(section)) setToolsExpanded(true);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const workspaceNav: Array<{
    id: DashboardSection;
    label: string;
    count?: number;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'defence', label: 'Cyber Defence', icon: Shield },
    { id: 'rocks', label: 'Rocks Computers', icon: Monitor },
    { id: 'drive', label: 'Google Drive', icon: HardDrive },
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'projects',
      label: 'Software Projects',
      count: projects.length,
      icon: FolderGit2,
    },
    {
      id: 'skills',
      label: 'Technical Skills',
      count: skills.length,
      icon: Wrench,
    },
    { id: 'notes', label: 'Local Notes', count: notes.length, icon: FileText },
  ];

  const toolsNav: Array<{
    id: DashboardSection;
    label: string;
    icon: typeof History;
  }> = [
    { id: 'profiles', label: 'Windows Profiles', icon: Sliders },
    { id: 'changelog', label: 'Change Log', icon: History },
    { id: 'commands', label: 'Command Builder', icon: Terminal },
    { id: 'subnet', label: 'Subnet Calculator', icon: Network },
    { id: 'checklist', label: 'Triage Checklist', icon: CheckSquare },
    { id: 'evidence', label: 'Evidence Terminal', icon: LockKeyhole },
    { id: 'sandbox', label: 'Codex Sandbox', icon: Code2 },
    { id: 'guides', label: 'Guides & Macros', icon: BookOpen },
  ];

  const currentMeta = SECTION_META[activeSection];

  const sidebarBody = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="px-2 pt-1 pb-3 border-b border-[#233029] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-emerald-500/40 bg-[#0B0F0D] shrink-0">
              <ResilientImage
                src={DRACO_LOGO_IMAGE}
                alt="DRACO10101 dragon logo"
                fallbackTitle="DRACO"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-[#EEF4F0] truncate">
                DRACO10101
              </div>
              <div className="text-xs text-emerald-400 truncate">
                Draco10101 Cyber Lab
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 text-[#9FB0A6] hover:text-[#EEF4F0] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-2 pb-1 text-xs font-semibold text-[#6E8377]">
            Workspace
          </div>
          {workspaceNav.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#C4D3CA] hover:bg-[#18201B] hover:text-[#EEF4F0]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-emerald-100' : 'text-[#6E8377]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <button
            type="button"
            aria-expanded={toolsExpanded || TOOL_SECTIONS.has(activeSection)}
            onClick={() => setToolsExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 px-2 py-1 text-xs font-semibold text-[#9FB0A6] hover:text-[#EEF4F0] rounded-md transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              {toolsExpanded || TOOL_SECTIONS.has(activeSection) ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Field Utilities</span>
            </span>
            <span className="font-mono text-[#6E8377] tabular-nums">{toolsNav.length}</span>
          </button>
          {(toolsExpanded || TOOL_SECTIONS.has(activeSection)) &&
            toolsNav.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#C4D3CA] hover:bg-[#18201B] hover:text-[#EEF4F0]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </div>

        <div className="space-y-1">
          <div className="px-2 pb-1 text-xs font-semibold text-[#6E8377]">
            Showcase &amp; Training
          </div>
          <button
            type="button"
            onClick={() => navigateTo('portfolio')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSection === 'portfolio'
                ? 'bg-emerald-600 text-white'
                : 'text-[#C4D3CA] hover:bg-[#18201B] hover:text-[#EEF4F0]'
            }`}
          >
            <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Portfolio & Guides</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('intro')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSection === 'intro'
                ? 'bg-emerald-600 text-white'
                : 'text-[#C4D3CA] hover:bg-[#18201B] hover:text-[#EEF4F0]'
            }`}
          >
            <AudioWaveform className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="truncate">Lab Intro Music</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setGameOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer text-[#C4D3CA] hover:bg-[#18201B] hover:text-[#EEF4F0]"
          >
            <Gamepad2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="truncate">Bastion Gate</span>
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-[#233029] space-y-2.5">
        <div className="px-2 text-xs text-[#9FB0A6] leading-relaxed">
          <div className="font-mono font-semibold text-emerald-400">
            MODE: {activeMode}
          </div>
          <div>
            Tecra A9 · Mobicel P12 · {isOnline ? 'Online + PWA Cache' : 'Offline Ready'}
          </div>
        </div>

        <PWAInstallButton />

        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            setBackupOpen(true);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          <span>Export Offline .html / JSON</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0F0D] text-[#EEF4F0] flex">
      <aside className="hidden lg:block w-64 shrink-0 bg-[#121815] border-r border-[#233029] sticky top-0 h-screen overflow-y-auto">
        {sidebarBody}
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[#121815] border-r border-[#233029] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarBody}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#0B0F0D] border-b border-[#233029] px-4 sm:px-8 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-2 -ml-1 text-[#EEF4F0] bg-[#121815] border border-[#233029] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex items-center gap-2 text-xs sm:text-sm text-[#9FB0A6] min-w-0 truncate"
            >
              <span className="hidden xl:inline font-semibold text-emerald-400 whitespace-nowrap">
                Draco10101 Cyber Lab
              </span>
              <span className="hidden xl:inline text-[#6E8377]" aria-hidden="true">
                /
              </span>
              <span className="hidden xl:inline whitespace-nowrap">
                {currentMeta.group}
              </span>
              <span className="hidden xl:inline text-[#6E8377]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#EEF4F0] truncate">
                {currentMeta.label}
              </span>
            </nav>
          </div>

          <HeaderGlobalSearch
            projects={projects}
            skills={skills}
            notes={notes}
            query={globalSearchQuery}
            onQueryChange={setGlobalSearchQuery}
            onSelectProject={(id) => {
              setFocusedItem({
                section: 'projects',
                id,
                nonce: Date.now(),
              });
              navigateTo('projects');
            }}
            onSelectSkill={(id) => {
              setFocusedItem({
                section: 'skills',
                id,
                nonce: Date.now(),
              });
              navigateTo('skills');
            }}
            onSelectNote={(id) => {
              setFocusedItem({
                section: 'notes',
                id,
                nonce: Date.now(),
              });
              navigateTo('notes');
            }}
            onNavigateSection={(section) => navigateTo(section)}
          />

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[#EEF4F0] bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="hidden sm:inline">Backup & Export</span>
              <span className="sm:hidden">Backup</span>
            </button>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lab Links
            </button>
          </div>
        </header>

        <OfflineBannerAndUpdater />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {activeSection === 'defence' && (
            <DefenceFrameworkView
              key={defenceKey}
              onLaunchGame={() => setGameOpen(true)}
            />
          )}

          {activeSection !== 'defence' && (
            <Suspense
              fallback={
                <div
                  className="bg-[#121815] border border-[#233029] rounded-xl p-8 min-h-[360px] flex items-center justify-center text-xs text-[#9FB0A6]"
                  role="status"
                >
                  Loading {currentMeta.label}...
                </div>
              }
            >
              {activeSection === 'rocks' && <RocksComputersView key={rocksKey} />}

              {activeSection === 'drive' && <GoogleDriveView />}

              {activeSection === 'overview' && (
            <OverviewView
              activeMode={activeMode}
              onChangeMode={setActiveMode}
              projects={projects}
              skills={skills}
              notes={notes}
              changeLogCount={changeLog.length}
              onNavigate={navigateTo}
              onOpenBackup={() => setBackupOpen(true)}
              onOpenProject={(projectId) => {
                setFocusedItem({
                  section: 'projects',
                  id: projectId,
                  nonce: Date.now(),
                });
                navigateTo('projects');
              }}
              onToggleMilestone={(projectId, milestoneId) => {
                const target = projects.find((p) => p.id === projectId);
                if (!target) return;
                const existing =
                  target.milestones && target.milestones.length > 0
                    ? target.milestones
                    : [
                        {
                          id: `${target.id}-ms-default-1`,
                          title: 'Initial local setup & baseline backup',
                          targetDate:
                            target.updatedAt ||
                            new Date().toISOString().slice(0, 10),
                          completed: target.status !== 'Paused',
                        },
                        {
                          id: `${target.id}-ms-default-2`,
                          title: 'Target deliverable verification',
                          targetDate:
                            target.deadline ||
                            target.updatedAt ||
                            new Date().toISOString().slice(0, 10),
                          completed: target.status === 'Archived',
                        },
                      ];
                const nextList = existing.map((ms) =>
                  ms.id === milestoneId ? { ...ms, completed: !ms.completed } : ms
                );
                const doneCount = nextList.filter((ms) => ms.completed).length;
                handleUpdateProject(projectId, {
                  milestones: nextList,
                  progress:
                    nextList.length > 0
                      ? Math.round((doneCount / nextList.length) * 100)
                      : target.progress,
                });
              }}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsView
              projects={projects}
              activeMode={activeMode}
              globalSearchQuery={globalSearchQuery}
              onGlobalSearchChange={setGlobalSearchQuery}
              focusedProjectId={
                focusedItem?.section === 'projects' ? focusedItem.id : null
              }
              focusedNonce={
                focusedItem?.section === 'projects' ? focusedItem.nonce : undefined
              }
              onAddProject={handleAddProject}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {activeSection === 'skills' && (
            <SkillsView
              skills={skills}
              globalSearchQuery={globalSearchQuery}
              onGlobalSearchChange={setGlobalSearchQuery}
              focusedSkillId={
                focusedItem?.section === 'skills' ? focusedItem.id : null
              }
              focusedNonce={
                focusedItem?.section === 'skills' ? focusedItem.nonce : undefined
              }
              onAddSkill={handleAddSkill}
              onUpdateSkill={handleUpdateSkill}
              onDeleteSkill={handleDeleteSkill}
            />
          )}

          {activeSection === 'notes' && (
            <NotesView
              notes={notes}
              activeMode={activeMode}
              globalSearchQuery={globalSearchQuery}
              onGlobalSearchChange={setGlobalSearchQuery}
              focusedNoteId={
                focusedItem?.section === 'notes' ? focusedItem.id : null
              }
              focusedNonce={
                focusedItem?.section === 'notes' ? focusedItem.nonce : undefined
              }
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {activeSection === 'profiles' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <WindowsProfilesTool
                onSendToChangeLog={(draft) => {
                  handleAddChangeEntry(draft);
                }}
              />
            </div>
          )}

          {activeSection === 'changelog' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <ChangeLogTool
                entries={changeLog}
                onAddEntry={handleAddChangeEntry}
                onUpdateStatus={handleUpdateChangeStatus}
                onDeleteEntry={handleDeleteChangeEntry}
                onImportEntries={setChangeLog}
                onResetDefaults={() => setChangeLog(DEFAULT_CHANGE_LOG)}
              />
            </div>
          )}

          {activeSection === 'commands' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <CommandBuilderTool
                onSendToChangeLog={(draft) => {
                  handleAddChangeEntry(draft);
                }}
              />
            </div>
          )}

          {activeSection === 'subnet' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <SubnetCalcTool />
            </div>
          )}

          {activeSection === 'checklist' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <TriageChecklistTool />
            </div>
          )}

          {activeSection === 'evidence' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <EvidenceLogTool />
            </div>
          )}

          {activeSection === 'sandbox' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <CodexSandboxTool />
            </div>
          )}

          {activeSection === 'guides' && (
            <div className="bg-[#121815] border border-[#233029] rounded-2xl p-5 sm:p-8">
              <GuidesCatalogTool />
            </div>
          )}

              {activeSection === 'portfolio' && (
                <PortfolioPortalView onOpenContact={() => setContactOpen(true)} />
              )}

              {activeSection === 'intro' && <IntroStudioView />}
            </Suspense>
          )}
        </main>

        <footer className="border-t border-[#233029] px-4 sm:px-6 py-4 text-xs text-[#6E8377] flex flex-col sm:flex-row sm:items-center justify-between gap-2 max-w-6xl w-full mx-auto">
          <span>DRACO10101 · Draco10101 Cyber Lab</span>
          <span>Offline-capable PWA &amp; LocalStorage · Manual backup &amp; export</span>
        </footer>
      </div>

      {backupOpen && (
        <Suspense fallback={null}>
          <BackupRestoreModal
            isOpen={backupOpen}
            onClose={() => setBackupOpen(false)}
            projects={projects}
            skills={skills}
            notes={notes}
            onImportSnapshot={(snap) => {
              setProjects(snap.projects);
              setSkills(snap.skills);
              setNotes(snap.notes);
            }}
            onDefenceRestored={() => setDefenceKey((k) => k + 1)}
            onRocksRestored={() => setRocksKey((k) => k + 1)}
            onResetDefaults={() => {
              setProjects(DEFAULT_PROJECTS);
              setSkills(DEFAULT_SKILLS);
              setNotes(DEFAULT_NOTES);
            }}
          />
        </Suspense>
      )}

      {contactOpen && (
        <Suspense fallback={null}>
          <ContactModal
            isOpen={contactOpen}
            onClose={() => setContactOpen(false)}
          />
        </Suspense>
      )}

      {gameOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#080c0a] flex items-center justify-center text-xs font-mono text-[#9FB0A6]">
              Loading Bastion Gate...
            </div>
          }
        >
          <BastionGateGame onExit={handleCloseGame} />
        </Suspense>
      )}
    </div>
  );
}
