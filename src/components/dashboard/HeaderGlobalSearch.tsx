import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownLeft,
  FileText,
  FolderGit2,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { LocalNote, SoftwareProject, TechnicalSkill } from '../../types/dashboard';
import { extractMatchSnippet, HighlightMatch } from '../HighlightMatch';

type SearchResultItem =
  | {
      kind: 'project';
      id: string;
      title: string;
      meta: string;
      snippet: string;
      item: SoftwareProject;
    }
  | {
      kind: 'skill';
      id: string;
      title: string;
      meta: string;
      snippet: string;
      item: TechnicalSkill;
    }
  | {
      kind: 'note';
      id: string;
      title: string;
      meta: string;
      snippet: string;
      item: LocalNote;
    };

interface HeaderGlobalSearchProps {
  projects: SoftwareProject[];
  skills: TechnicalSkill[];
  notes: LocalNote[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelectProject: (id: string) => void;
  onSelectSkill: (id: string) => void;
  onSelectNote: (id: string) => void;
  onNavigateSection: (section: 'projects' | 'skills' | 'notes') => void;
}

export function matchesProjectQuery(
  proj: SoftwareProject,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    proj.name.toLowerCase().includes(q) ||
    proj.summary.toLowerCase().includes(q) ||
    proj.platform.toLowerCase().includes(q) ||
    proj.status.toLowerCase().includes(q) ||
    proj.localPath.toLowerCase().includes(q) ||
    proj.backupPath.toLowerCase().includes(q) ||
    proj.documentation.toLowerCase().includes(q)
  );
}

export function matchesSkillQuery(
  skill: TechnicalSkill,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    skill.name.toLowerCase().includes(q) ||
    skill.category.toLowerCase().includes(q) ||
    skill.stage.toLowerCase().includes(q) ||
    skill.notes.toLowerCase().includes(q)
  );
}

export function matchesNoteQuery(note: LocalNote, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    note.title.toLowerCase().includes(q) ||
    note.topic.toLowerCase().includes(q) ||
    note.mode.toLowerCase().includes(q) ||
    note.body.toLowerCase().includes(q)
  );
}

export function HeaderGlobalSearch({
  projects,
  skills,
  notes,
  query,
  onQueryChange,
  onSelectProject,
  onSelectSkill,
  onSelectNote,
  onNavigateSection,
}: HeaderGlobalSearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = query.trim();

  const groupedResults = useMemo(() => {
    if (!trimmed) {
      return {
        projects: [] as SearchResultItem[],
        skills: [] as SearchResultItem[],
        notes: [] as SearchResultItem[],
        totalCount: 0,
      };
    }

    const qLower = trimmed.toLowerCase();

    const matchedProjects: SearchResultItem[] = projects
      .filter((proj) => matchesProjectQuery(proj, trimmed))
      .map((proj) => {
        const docMatch = proj.documentation.toLowerCase().includes(qLower);
        const pathMatch =
          proj.localPath.toLowerCase().includes(qLower) ||
          proj.backupPath.toLowerCase().includes(qLower);
        const sourceText = docMatch
          ? proj.documentation
          : pathMatch
            ? `${proj.localPath} · ${proj.backupPath}`
            : proj.summary;

        return {
          kind: 'project',
          id: proj.id,
          title: proj.name,
          meta: `${proj.status} · ${proj.platform}`,
          snippet: extractMatchSnippet(sourceText, trimmed, 105),
          item: proj,
        };
      });

    const matchedSkills: SearchResultItem[] = skills
      .filter((skill) => matchesSkillQuery(skill, trimmed))
      .map((skill) => ({
        kind: 'skill',
        id: skill.id,
        title: skill.name,
        meta: `${skill.category} · ${skill.stage}`,
        snippet: extractMatchSnippet(skill.notes, trimmed, 105),
        item: skill,
      }));

    const matchedNotes: SearchResultItem[] = notes
      .filter((note) => matchesNoteQuery(note, trimmed))
      .map((note) => ({
        kind: 'note',
        id: note.id,
        title: note.title || 'Untitled Note',
        meta: `${note.topic} · ${note.mode}`,
        snippet: extractMatchSnippet(
          note.body || 'Empty note scratchpad',
          trimmed,
          105
        ),
        item: note,
      }));

    return {
      projects: matchedProjects,
      skills: matchedSkills,
      notes: matchedNotes,
      totalCount:
        matchedProjects.length + matchedSkills.length + matchedNotes.length,
    };
  }, [projects, skills, notes, trimmed]);

  const flatResults = useMemo(
    () => [
      ...groupedResults.projects.slice(0, 5),
      ...groupedResults.skills.slice(0, 5),
      ...groupedResults.notes.slice(0, 5),
    ],
    [groupedResults]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmed]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
        return;
      }

      if (event.key === '/' && !isEditable && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleSelectResult = (result: SearchResultItem) => {
    if (result.kind === 'project') {
      onSelectProject(result.id);
    } else if (result.kind === 'skill') {
      onSelectSkill(result.id);
    } else {
      onSelectNote(result.id);
    }
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (isOpen) {
        setIsOpen(false);
      } else if (query) {
        onQueryChange('');
      }
      inputRef.current?.blur();
      return;
    }

    if (!trimmed || flatResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => (prev + 1) % flatResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex(
        (prev) => (prev - 1 + flatResults.length) % flatResults.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = flatResults[activeIndex] ?? flatResults[0];
      if (chosen) {
        handleSelectResult(chosen);
      }
    }
  };

  const showPopover = isOpen && trimmed.length > 0;

  let runningFlatIndex = -1;

  const renderGroup = (
    title: string,
    section: 'projects' | 'skills' | 'notes',
    items: SearchResultItem[],
    Icon: typeof FolderGit2
  ) => {
    if (items.length === 0) return null;
    const visible = items.slice(0, 5);
    return (
      <div className="py-2">
        <div className="px-3.5 py-1 flex items-center justify-between text-xs font-semibold text-[#6E8377]">
          <span className="inline-flex items-center gap-1.5">
            <Icon className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>{title}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onNavigateSection(section);
              setIsOpen(false);
            }}
            className="text-emerald-400 hover:text-emerald-300 font-medium tabular-nums cursor-pointer"
          >
            {items.length} {items.length === 1 ? 'match' : 'matches'} · View
          </button>
        </div>

        <div className="mt-0.5">
          {visible.map((res) => {
            runningFlatIndex += 1;
            const itemIndex = runningFlatIndex;
            const isHighlighted = itemIndex === activeIndex;
            return (
              <button
                key={`${res.kind}-${res.id}`}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={() => setActiveIndex(itemIndex)}
                onClick={() => handleSelectResult(res)}
                className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                  isHighlighted
                    ? 'bg-[#18201B] text-[#EEF4F0]'
                    : 'hover:bg-[#161E19] text-[#D1DCD5]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#EEF4F0] truncate">
                    <HighlightMatch text={res.title} query={trimmed} />
                  </div>
                  <div className="text-xs text-emerald-400/90 truncate mt-0.5">
                    <HighlightMatch text={res.meta} query={trimmed} />
                  </div>
                  {res.snippet && (
                    <p className="text-xs text-[#9FB0A6] line-clamp-1 mt-0.5">
                      <HighlightMatch text={res.snippet} query={trimmed} />
                    </p>
                  )}
                </div>
                <CornerDownLeft
                  className={`w-3.5 h-3.5 mt-1 shrink-0 ${
                    isHighlighted ? 'text-emerald-400' : 'text-[#6E8377]'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md min-w-[120px]">
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-[#6E8377] absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search projects, skills, notes..."
          aria-label="Search projects, skills, and notes"
          aria-expanded={showPopover}
          aria-controls={showPopover ? 'header-global-search-results' : undefined}
          role="combobox"
          className="w-full h-9 pl-9 pr-16 text-xs sm:text-sm bg-[#121815] text-[#EEF4F0] placeholder:text-[#6E8377] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500 transition-colors"
        />

        {query ? (
          <div className="absolute right-2 flex items-center gap-1.5">
            {trimmed && (
              <span className="hidden sm:inline text-[11px] font-mono text-emerald-400 tabular-nums">
                {groupedResults.totalCount}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1 text-[#9FB0A6] hover:text-[#EEF4F0] rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <kbd className="hidden md:inline-block absolute right-2.5 text-[11px] font-mono text-[#6E8377] pointer-events-none">
            Ctrl K
          </kbd>
        )}
      </div>

      {showPopover && (
        <div
          id="header-global-search-results"
          role="listbox"
          aria-label="Search results across projects, skills, and notes"
          className="absolute left-0 right-0 mt-2 bg-[#121815] border border-[#34493E] rounded-xl shadow-sm overflow-hidden z-50 max-h-[75vh] overflow-y-auto divide-y divide-[#233029]"
        >
          {groupedResults.totalCount === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-semibold text-[#EEF4F0]">
                No matches for "{trimmed}"
              </p>
              <p className="text-xs text-[#9FB0A6] mt-1">
                Try another keyword across projects, skills, or local notes.
              </p>
            </div>
          ) : (
            <>
              <div className="px-3.5 py-2 bg-[#0B0F0D] flex items-center justify-between text-xs text-[#9FB0A6]">
                <span className="tabular-nums">
                  {groupedResults.totalCount}{' '}
                  {groupedResults.totalCount === 1 ? 'result' : 'results'} across
                  lab
                </span>
                <span className="hidden sm:inline text-[#6E8377]">
                  Enter to open · Esc to close
                </span>
              </div>
              {renderGroup(
                'Projects',
                'projects',
                groupedResults.projects,
                FolderGit2
              )}
              {renderGroup('Skills', 'skills', groupedResults.skills, Wrench)}
              {renderGroup('Notes', 'notes', groupedResults.notes, FileText)}
            </>
          )}
        </div>
      )}
    </div>
  );
}
