import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ProjectMilestone,
  ProjectPlatform,
  ProjectStatus,
  SoftwareProject,
  WorkingMode,
} from '../../types/dashboard';
import { HighlightMatch } from '../HighlightMatch';
import { matchesProjectQuery } from './HeaderGlobalSearch';

interface ProjectsViewProps {
  projects: SoftwareProject[];
  activeMode: WorkingMode;
  globalSearchQuery?: string;
  onGlobalSearchChange?: (query: string) => void;
  focusedProjectId?: string | null;
  focusedNonce?: number;
  onAddProject: (
    project: Omit<SoftwareProject, 'id' | 'updatedAt'>
  ) => SoftwareProject;
  onUpdateProject: (id: string, patch: Partial<SoftwareProject>) => void;
  onDeleteProject: (id: string) => void;
}

const STATUS_FILTERS: Array<'All' | ProjectStatus> = [
  'All',
  'Active',
  'Paused',
  'Archived',
];

export function ProjectsView({
  projects,
  activeMode,
  globalSearchQuery,
  onGlobalSearchChange,
  focusedProjectId,
  focusedNonce,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery =
    globalSearchQuery !== undefined ? globalSearchQuery : localSearchQuery;
  const setSearchQuery = onGlobalSearchChange ?? setLocalSearchQuery;

  const [selectedId, setSelectedId] = useState<string | null>(
    focusedProjectId ?? projects[0]?.id ?? null
  );
  const [isCreating, setIsCreating] = useState(false);
  const [isEditingDoc, setIsEditingDoc] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedProjectId) {
      setSelectedId(focusedProjectId);
      setStatusFilter('All');
      setIsEditingDoc(false);
      setConfirmDeleteId(null);
    }
  }, [focusedProjectId, focusedNonce]);

  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<ProjectPlatform>(
    'Windows 8.1 (Tecra A9)'
  );
  const [newStatus, setNewStatus] = useState<ProjectStatus>('Active');
  const [newMode, setNewMode] = useState<WorkingMode>(activeMode);
  const [newLocalPath, setNewLocalPath] = useState('');
  const [newBackupPath, setNewBackupPath] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newDocs, setNewDocs] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newProgress, setNewProgress] = useState(25);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');

  const filtered = projects.filter((proj) => {
    const matchesStatus = statusFilter === 'All' || proj.status === statusFilter;
    return matchesStatus && matchesProjectQuery(proj, searchQuery);
  });

  const activeProject =
    projects.find((p) => p.id === selectedId) || filtered[0] || null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSummary.trim()) return;
    const targetDeadline =
      newDeadline ||
      new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const created = onAddProject({
      name: newName.trim(),
      status: newStatus,
      platform: newPlatform,
      mode: newMode,
      localPath: newLocalPath.trim() || '~/Git/new-project',
      backupPath: newBackupPath.trim() || 'C:\\DracoLab\\Backups\\new-project',
      summary: newSummary.trim(),
      documentation:
        newDocs.trim() ||
        '## Overview\nDocument setup steps, backup paths, and rollback notes here.',
      deadline: targetDeadline,
      progress: newProgress,
      milestones: [
        {
          id: `ms-${Date.now()}-1`,
          title: 'Initial baseline & target deliverable',
          targetDate: targetDeadline,
          completed: newProgress >= 100,
        },
      ],
    });
    setSelectedId(created.id);
    setNewName('');
    setNewLocalPath('');
    setNewBackupPath('');
    setNewSummary('');
    setNewDocs('');
    setNewDeadline('');
    setNewProgress(25);
    setIsCreating(false);
    setIsEditingDoc(false);
  };

  const exportProjectMarkdown = (proj: SoftwareProject) => {
    const content = [
      `# ${proj.name}`,
      `Status: ${proj.status} | Platform: ${proj.platform} | Mode: ${proj.mode} | Updated: ${proj.updatedAt}`,
      `Local Path: ${proj.localPath}`,
      `Backup Path: ${proj.backupPath}`,
      '',
      '## Summary',
      proj.summary,
      '',
      proj.documentation,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EEF4F0] tracking-tight">
            Software Projects & Offline Documentation
          </h1>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Document local project folders, backup targets, and reversible guides across PC and Termux.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewMode(activeMode);
            setIsCreating((v) => !v);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isCreating ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Project</span>
            </>
          )}
        </button>
      </div>

      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#EEF4F0]">
            Add Software Project
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Project Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Termux Battery & Wi-Fi Logger"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Platform
              </label>
              <select
                value={newPlatform}
                onChange={(e) =>
                  setNewPlatform(e.target.value as ProjectPlatform)
                }
                className="w-full px-3 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              >
                <option value="Windows 8.1 (Tecra A9)">Windows 8.1 (Tecra A9)</option>
                <option value="Android / Termux (Mobicel P12)">
                  Android / Termux (Mobicel P12)
                </option>
                <option value="Web / Cross-Platform">Web / Cross-Platform</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                  Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as ProjectStatus)}
                  className="w-full px-2.5 py-2.5 text-xs bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                >
                  <option value="Active">Active</option>
                  <option value="Paused">Paused</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                  Mode
                </label>
                <select
                  value={newMode}
                  onChange={(e) => setNewMode(e.target.value as WorkingMode)}
                  className="w-full px-2.5 py-2.5 text-xs font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                >
                  <option value="ENGINEER">ENGINEER</option>
                  <option value="RESEARCH">RESEARCH</option>
                  <option value="BUILDER">BUILDER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Local Folder Path
              </label>
              <input
                type="text"
                value={newLocalPath}
                onChange={(e) => setNewLocalPath(e.target.value)}
                placeholder="~/Git/project-name or C:\DracoLab\project"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Backup Path
              </label>
              <input
                type="text"
                value={newBackupPath}
                onChange={(e) => setNewBackupPath(e.target.value)}
                placeholder="D:\DracoBackups\project-name"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Target Deadline
              </label>
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5 tabular-nums">
                Initial Progress ({newProgress}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={newProgress}
                onChange={(e) => setNewProgress(Number(e.target.value))}
                className="w-full accent-emerald-500 mt-2 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
              One-Line Summary
            </label>
            <input
              type="text"
              required
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="What problem it solves and how it stays reversible"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
              Offline Documentation & Runbook
            </label>
            <textarea
              rows={4}
              value={newDocs}
              onChange={(e) => setNewDocs(e.target.value)}
              placeholder="Commands, memory limits, testing steps, or rollback instructions..."
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 text-sm font-medium text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              Save Project
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg w-fit">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-[#6E8377] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects or paths..."
            aria-label="Search software projects"
            className="w-full pl-9 pr-8 py-2 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear project search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E8377] hover:text-[#EEF4F0] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#121815] border border-dashed border-[#233029] rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-[#EEF4F0]">
            No matching projects found.
          </p>
          <p className="text-xs text-[#9FB0A6] mt-1">
            Create a new project entry or clear your search filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('All');
              setSearchQuery('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 divide-y divide-[#233029] bg-[#121815] border border-[#233029] rounded-2xl overflow-hidden">
            {filtered.map((proj) => {
              const isSelected = activeProject?.id === proj.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(proj.id);
                    setIsEditingDoc(false);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#18201B] text-[#EEF4F0]'
                      : 'hover:bg-[#151D18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9FB0A6]">
                    <span className={isSelected ? 'text-emerald-400' : ''}>
                      <HighlightMatch text={proj.status} query={searchQuery} /> ·{' '}
                      <HighlightMatch text={proj.platform} query={searchQuery} />
                    </span>
                    <span className="font-mono tabular-nums">{proj.updatedAt}</span>
                  </div>
                  <div className="text-sm font-bold text-[#EEF4F0] mt-1">
                    <HighlightMatch text={proj.name} query={searchQuery} />
                  </div>
                  <p className="text-xs text-[#9FB0A6] mt-1 line-clamp-2">
                    <HighlightMatch text={proj.summary} query={searchQuery} />
                  </p>
                </button>
              );
            })}
          </div>

          {activeProject && (
            <div className="lg:col-span-7 bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#233029]">
                <div>
                  <div className="text-xs text-[#9FB0A6]">
                    <HighlightMatch
                      text={activeProject.platform}
                      query={searchQuery}
                    />{' '}
                    · {activeProject.mode} · Updated{' '}
                    <span className="font-mono tabular-nums">
                      {activeProject.updatedAt}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#EEF4F0] tracking-tight mt-1">
                    <HighlightMatch
                      text={activeProject.name}
                      query={searchQuery}
                    />
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Project status"
                    value={activeProject.status}
                    onChange={(e) =>
                      onUpdateProject(activeProject.id, {
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                    <option value="Archived">Archived</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setIsEditingDoc((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEditingDoc ? 'Done Editing' : 'Edit Docs'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportProjectMarkdown(activeProject)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>.md</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3">
                  <div className="flex items-center gap-1.5 text-[#9FB0A6] mb-1">
                    <FolderOpen className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Local Folder</span>
                  </div>
                  <code className="font-mono text-emerald-200 break-all">
                    <HighlightMatch
                      text={activeProject.localPath}
                      query={searchQuery}
                    />
                  </code>
                </div>

                <div className="bg-[#0B0F0D] border border-[#233029] rounded-lg p-3">
                  <div className="text-[#9FB0A6] mb-1">Backup Location</div>
                  <code className="font-mono text-[#EEF4F0] break-all">
                    <HighlightMatch
                      text={activeProject.backupPath}
                      query={searchQuery}
                    />
                  </code>
                </div>
              </div>

              {isEditingDoc ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#9FB0A6] mb-1">
                      Summary
                    </label>
                    <input
                      type="text"
                      value={activeProject.summary}
                      onChange={(e) =>
                        onUpdateProject(activeProject.id, {
                          summary: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#9FB0A6] mb-1">
                        Local Path
                      </label>
                      <input
                        type="text"
                        value={activeProject.localPath}
                        onChange={(e) =>
                          onUpdateProject(activeProject.id, {
                            localPath: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#9FB0A6] mb-1">
                        Backup Path
                      </label>
                      <input
                        type="text"
                        value={activeProject.backupPath}
                        onChange={(e) =>
                          onUpdateProject(activeProject.id, {
                            backupPath: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#9FB0A6] mb-1">
                      Project Documentation (Markdown / Plain Text)
                    </label>
                    <textarea
                      rows={9}
                      value={activeProject.documentation}
                      onChange={(e) =>
                        onUpdateProject(activeProject.id, {
                          documentation: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-xs font-mono leading-relaxed bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-[#D1DCD5] leading-relaxed">
                    <HighlightMatch
                      text={activeProject.summary}
                      query={searchQuery}
                    />
                  </p>

                  <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#EEF4F0]">
                        <CalendarClock
                          className="w-3.5 h-3.5 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>Deadline & Progress Milestones</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="inline-flex items-center gap-1.5 text-[#9FB0A6]">
                          <span>Deadline:</span>
                          <input
                            type="date"
                            value={activeProject.deadline || ''}
                            onChange={(e) =>
                              onUpdateProject(activeProject.id, {
                                deadline: e.target.value,
                              })
                            }
                            className="px-2 py-1 font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-md focus:outline-none focus:border-emerald-500"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[#9FB0A6] tabular-nums">
                          <span>Progress:</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={activeProject.progress ?? 0}
                            onChange={(e) =>
                              onUpdateProject(activeProject.id, {
                                progress: Math.max(
                                  0,
                                  Math.min(100, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            className="w-16 px-2 py-1 font-mono bg-[#121815] text-emerald-400 border border-[#233029] rounded-md focus:outline-none focus:border-emerald-500"
                          />
                          <span>%</span>
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {(activeProject.milestones ?? []).map((ms) => (
                        <div
                          key={ms.id}
                          className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[#18201B] last:border-b-0"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const nextList = (
                                activeProject.milestones ?? []
                              ).map((item) =>
                                item.id === ms.id
                                  ? { ...item, completed: !item.completed }
                                  : item
                              );
                              const doneCount = nextList.filter(
                                (item) => item.completed
                              ).length;
                              onUpdateProject(activeProject.id, {
                                milestones: nextList,
                                progress:
                                  nextList.length > 0
                                    ? Math.round(
                                        (doneCount / nextList.length) * 100
                                      )
                                    : activeProject.progress,
                              });
                            }}
                            className="inline-flex items-center gap-2 text-left min-w-0 cursor-pointer"
                          >
                            {ms.completed ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="w-3.5 h-3.5 text-[#6E8377] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={`truncate ${
                                ms.completed
                                  ? 'text-[#9FB0A6] line-through'
                                  : 'text-[#EEF4F0]'
                              }`}
                            >
                              {ms.title}
                            </span>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] text-[#9FB0A6] tabular-nums">
                              {ms.targetDate}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove milestone ${ms.title}`}
                              onClick={() => {
                                const nextList = (
                                  activeProject.milestones ?? []
                                ).filter((item) => item.id !== ms.id);
                                onUpdateProject(activeProject.id, {
                                  milestones: nextList,
                                });
                              }}
                              className="text-[#6E8377] hover:text-red-400 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={milestoneTitle}
                        onChange={(e) => setMilestoneTitle(e.target.value)}
                        placeholder="Add milestone title..."
                        aria-label="New milestone title"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-md focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="date"
                        value={milestoneDate}
                        onChange={(e) => setMilestoneDate(e.target.value)}
                        aria-label="New milestone target date"
                        className="px-2.5 py-1.5 text-xs font-mono bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-md focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!milestoneTitle.trim()) return;
                          const newMs: ProjectMilestone = {
                            id: `ms-${Date.now()}`,
                            title: milestoneTitle.trim(),
                            targetDate:
                              milestoneDate ||
                              activeProject.deadline ||
                              new Date().toISOString().slice(0, 10),
                            completed: false,
                          };
                          const nextList = [
                            ...(activeProject.milestones ?? []),
                            newMs,
                          ];
                          onUpdateProject(activeProject.id, {
                            milestones: nextList,
                          });
                          setMilestoneTitle('');
                          setMilestoneDate('');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Add Milestone
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-4">
                    <div className="text-xs font-semibold text-[#9FB0A6] mb-2">
                      Offline Documentation & Folder Guide
                    </div>
                    <pre className="text-xs font-mono text-[#D1DCD5] whitespace-pre-wrap leading-relaxed">
                      <HighlightMatch
                        text={activeProject.documentation}
                        query={searchQuery}
                      />
                    </pre>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#233029] flex items-center justify-between text-xs">
                <span className="text-[#9FB0A6]">
                  Saved automatically to browser storage
                </span>

                {confirmDeleteId === activeProject.id ? (
                  <div className="flex items-center gap-3">
                    <span className="text-[#EEF4F0] font-medium">
                      Delete project?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(activeProject.id);
                        setConfirmDeleteId(null);
                      }}
                      className="text-red-400 font-semibold hover:underline cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[#9FB0A6] hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeProject.id)}
                    className="inline-flex items-center gap-1 text-[#9FB0A6] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
