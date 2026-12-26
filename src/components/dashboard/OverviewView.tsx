import { ArrowRight, ExternalLink, FileText, FolderGit2, Pin, Shield, Sliders, Wrench } from 'lucide-react';
import { DRACO_LOGO_IMAGE, PUBLIC_LINKS } from '../../data/portfolioData';
import {
  LocalNote,
  SoftwareProject,
  TechnicalSkill,
  WorkingMode,
} from '../../types/dashboard';
import { ResilientImage } from '../ResilientImage';
import { ProjectStatisticsWidget } from './ProjectStatisticsWidget';
import { ProjectTimelineWidget } from './ProjectTimelineWidget';

export type DashboardSection =
  | 'overview'
  | 'defence'
  | 'rocks'
  | 'drive'
  | 'projects'
  | 'skills'
  | 'notes'
  | 'profiles'
  | 'changelog'
  | 'commands'
  | 'subnet'
  | 'checklist'
  | 'evidence'
  | 'sandbox'
  | 'guides'
  | 'portfolio'
  | 'intro';

interface OverviewViewProps {
  activeMode: WorkingMode;
  onChangeMode: (mode: WorkingMode) => void;
  projects: SoftwareProject[];
  skills: TechnicalSkill[];
  notes: LocalNote[];
  changeLogCount: number;
  onNavigate: (section: DashboardSection) => void;
  onOpenBackup: () => void;
  onOpenProject?: (projectId: string) => void;
  onToggleMilestone?: (projectId: string, milestoneId: string) => void;
}

const WORKING_MODES: WorkingMode[] = ['ENGINEER', 'RESEARCH', 'BUILDER', 'ADMIN'];

export function OverviewView({
  activeMode,
  onChangeMode,
  projects,
  skills,
  notes,
  changeLogCount,
  onNavigate,
  onOpenBackup,
  onOpenProject,
  onToggleMilestone,
}: OverviewViewProps) {
  const activeProjects = projects.filter((p) => p.status === 'Active');
  const dependableSkills = skills.filter((s) => s.stage === 'Dependable');
  const pinnedNotes = notes.filter((n) => n.pinned);

  return (
    <div className="space-y-8">
      <div className="bg-[#121815] border border-[#233029] rounded-xl">
        <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-emerald-500/40 bg-[#0B0F0D] shrink-0">
                <ResilientImage
                  src={DRACO_LOGO_IMAGE}
                  alt="DRACO10101 geometric green dragon emblem"
                  fallbackTitle="DRACO10101"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-400 tracking-wide">
                  DRACO10101 · Draco10101 Cyber Lab
                </p>
                <p className="text-xs text-[#9FB0A6]">
                  Offline-First Technical Workspace · Windows 8.1 & Termux Ready
                </p>
              </div>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-[#EEF4F0] tracking-tight text-balance">
              Lightweight cyber lab for project docs, skills, and reversible tools
            </h1>

            <p className="text-sm sm:text-base text-[#C4D3CA] leading-relaxed max-w-2xl">
              Built for older 32-bit Windows hardware (Toshiba Tecra A9) and ARM32 Android Termux workflows (Mobicel P12). Every project record, skill update, and note stays stored locally in your browser.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Manage Projects</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('profiles')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>Windows Profiles</span>
              </button>
              <button
                type="button"
                onClick={onOpenBackup}
                className="px-4 py-2.5 text-sm font-medium text-[#D1DCD5] hover:text-white underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Export Standalone .html
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#0B0F0D]/90 border border-[#233029] rounded-xl p-5 space-y-4">
            <div>
              <div className="text-xs font-semibold text-[#9FB0A6]">
                Active Working Mode
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-2">
                {WORKING_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeMode(mode)}
                    className={`px-3 py-2 text-xs font-mono font-semibold rounded-md border transition-colors cursor-pointer ${
                      activeMode === mode
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[#121815] text-[#9FB0A6] border-[#233029] hover:text-[#EEF4F0]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#233029] space-y-2 text-xs">
              <div className="text-[#9FB0A6] font-semibold">Published Endpoints</div>
              <a
                href={PUBLIC_LINKS.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-[#D1DCD5] hover:text-emerald-400 transition-colors"
              >
                <span className="truncate">draco10101.github.io/Draco-Website</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
              </a>
              <a
                href={PUBLIC_LINKS.domain}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-[#D1DCD5] hover:text-emerald-400 transition-colors"
              >
                <span className="truncate">widahitdigital.ing.ng</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#9FB0A6]">Active Projects</div>
          <div className="text-2xl font-bold font-mono text-[#EEF4F0] tabular-nums mt-1">
            {activeProjects.length}
            <span className="text-sm font-normal text-[#9FB0A6]">
              {' '}
              / {projects.length}
            </span>
          </div>
          <div className="text-xs text-[#9FB0A6] mt-1">Tecra A9, Termux & Web</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('skills')}
          className="text-left bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#9FB0A6]">Tracked Skills</div>
          <div className="text-2xl font-bold font-mono text-[#EEF4F0] tabular-nums mt-1">
            {skills.length}
          </div>
          <div className="text-xs text-emerald-400 mt-1 tabular-nums">
            {dependableSkills.length} dependable
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notes')}
          className="text-left bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#9FB0A6]">Local Notes</div>
          <div className="text-2xl font-bold font-mono text-[#EEF4F0] tabular-nums mt-1">
            {notes.length}
          </div>
          <div className="text-xs text-[#9FB0A6] mt-1 tabular-nums">
            {pinnedNotes.length} pinned runbooks
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('changelog')}
          className="text-left bg-[#121815] border border-[#233029] hover:border-emerald-500/40 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs text-[#9FB0A6]">Logged Changes</div>
          <div className="text-2xl font-bold font-mono text-[#EEF4F0] tabular-nums mt-1">
            {changeLogCount}
          </div>
          <div className="text-xs text-[#9FB0A6] mt-1">Reversible backups ready</div>
        </button>
      </div>

      <div className="bg-[#121815] border border-[#233029] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#EEF4F0]">
              DRACO10101 Multi-Agent Cyber Defence Framework (Core v1.0)
            </div>
            <p className="text-xs text-[#9FB0A6] mt-0.5">
              Authorised scope controller, 8 defensive agents, SHA-256 audit chain, human approval gate, and Termux/Windows Python package.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('defence')}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Open Cyber Defence</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <ProjectStatisticsWidget
        projects={projects}
        skills={skills}
        onNavigate={onNavigate}
      />

      <ProjectTimelineWidget
        projects={projects}
        onNavigate={onNavigate}
        onOpenProject={onOpenProject}
        onToggleMilestone={onToggleMilestone}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#233029]">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Recent Project Documentation
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
            >
              Open All
            </button>
          </div>

          {projects.length === 0 ? (
            <p className="text-sm text-[#9FB0A6] py-4">
              No software projects documented yet.
            </p>
          ) : (
            <div className="divide-y divide-[#233029]">
              {projects.slice(0, 4).map((proj) => (
                <div key={proj.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9FB0A6]">
                    <span>
                      {proj.status} · {proj.platform} · {proj.mode}
                    </span>
                    <span className="font-mono tabular-nums">{proj.updatedAt}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#EEF4F0] mt-0.5">
                    {proj.name}
                  </div>
                  <p className="text-xs text-[#9FB0A6] mt-1 line-clamp-2">
                    {proj.summary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#233029]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#EEF4F0]">
                Pinned Notes & Runbooks
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
            >
              Open Scratchpad
            </button>
          </div>

          {notes.length === 0 ? (
            <p className="text-sm text-[#9FB0A6] py-4">
              No local notes stored yet.
            </p>
          ) : (
            <div className="divide-y divide-[#233029]">
              {(pinnedNotes.length > 0 ? pinnedNotes : notes).slice(0, 3).map((note) => (
                <div key={note.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9FB0A6]">
                    <span className="inline-flex items-center gap-1">
                      {note.pinned && (
                        <Pin className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      )}
                      <span>{note.topic} · {note.mode}</span>
                    </span>
                    <span className="font-mono tabular-nums">{note.updatedAt}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#EEF4F0] mt-0.5">
                    {note.title}
                  </div>
                  <p className="text-xs text-[#9FB0A6] mt-1 whitespace-pre-line line-clamp-2">
                    {note.body}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-[#233029] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#9FB0A6]">
              <Wrench className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Need Termux rish or PowerShell snippets?</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('commands')}
              className="text-xs font-semibold text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              Open Command Builder
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
