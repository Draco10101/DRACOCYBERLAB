import { useEffect, useState } from 'react';
import { Download, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { LocalNote, NoteTopic, WorkingMode } from '../../types/dashboard';
import {
  countMatches,
  extractMatchSnippet,
  HighlightMatch,
} from '../HighlightMatch';
import { matchesNoteQuery } from './HeaderGlobalSearch';

interface NotesViewProps {
  notes: LocalNote[];
  activeMode: WorkingMode;
  globalSearchQuery?: string;
  onGlobalSearchChange?: (query: string) => void;
  focusedNoteId?: string | null;
  focusedNonce?: number;
  onAddNote: (note: Omit<LocalNote, 'id' | 'updatedAt'>) => LocalNote;
  onUpdateNote: (id: string, patch: Partial<LocalNote>) => void;
  onDeleteNote: (id: string) => void;
}

const TOPICS: Array<'All' | NoteTopic> = [
  'All',
  'Project Note',
  'Termux & Shizuku',
  'PowerShell & PC',
  'Operations',
];

export function NotesView({
  notes,
  activeMode,
  globalSearchQuery,
  onGlobalSearchChange,
  focusedNoteId,
  focusedNonce,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: NotesViewProps) {
  const [topicFilter, setTopicFilter] = useState<'All' | NoteTopic>('All');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery =
    globalSearchQuery !== undefined ? globalSearchQuery : localSearchQuery;
  const setSearchQuery = onGlobalSearchChange ?? setLocalSearchQuery;

  const [selectedId, setSelectedId] = useState<string | null>(
    focusedNoteId ?? notes[0]?.id ?? null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (focusedNoteId) {
      setSelectedId(focusedNoteId);
      setTopicFilter('All');
      setConfirmDeleteId(null);
    }
  }, [focusedNoteId, focusedNonce]);

  const sortedNotes = [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const filtered = sortedNotes.filter((n) => {
    const matchesTopic = topicFilter === 'All' || n.topic === topicFilter;
    return matchesTopic && matchesNoteQuery(n, searchQuery);
  });

  const activeNote =
    notes.find((n) => n.id === selectedId) || filtered[0] || null;

  const handleCreateBlankNote = () => {
    const created = onAddNote({
      title: 'Untitled Field Note',
      topic: topicFilter === 'All' ? 'Operations' : topicFilter,
      mode: activeMode,
      body: '',
      pinned: false,
    });
    setSelectedId(created.id);
    setConfirmDeleteId(null);
  };

  const exportNoteTxt = (note: LocalNote) => {
    const content = `# ${note.title}\nTopic: ${note.topic} | Mode: ${note.mode} | Updated: ${note.updatedAt}\n\n${note.body}\n`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EEF4F0] tracking-tight">
            Local Notes & Runbook Scratchpad
          </h1>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Store Termux snippets, PowerShell checks, and project notes offline in browser storage.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateBlankNote}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Note</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg overflow-x-auto max-w-full">
          {TOPICS.map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setTopicFilter(tp)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                topicFilter === tp
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {tp}
            </button>
          ))}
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
            placeholder="Search notes..."
            aria-label="Search local notes"
            className="w-full pl-9 pr-8 py-2 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear note search"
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
            No local notes match your current filter.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTopicFilter('All');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={handleCreateBlankNote}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              Create First Note
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 divide-y divide-[#233029] bg-[#121815] border border-[#233029] rounded-2xl overflow-hidden">
            {filtered.map((note) => {
              const isSelected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(note.id);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#18201B] text-[#EEF4F0]'
                      : 'hover:bg-[#151D18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9FB0A6]">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isSelected ? 'text-emerald-400' : ''
                      }`}
                    >
                      {note.pinned && <Pin className="w-3 h-3" aria-hidden="true" />}
                      <span>
                        <HighlightMatch text={note.topic} query={searchQuery} /> ·{' '}
                        <HighlightMatch text={note.mode} query={searchQuery} />
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">{note.updatedAt}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#EEF4F0] mt-1 truncate">
                    <HighlightMatch
                      text={note.title || 'Untitled Note'}
                      query={searchQuery}
                    />
                  </div>
                  <p className="text-xs text-[#9FB0A6] mt-1 line-clamp-2">
                    <HighlightMatch
                      text={
                        note.body
                          ? extractMatchSnippet(note.body, searchQuery, 120)
                          : 'Empty note — click to start writing.'
                      }
                      query={searchQuery}
                    />
                  </p>
                </button>
              );
            })}
          </div>

          {activeNote && (
            <div className="lg:col-span-8 bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#233029]">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Note topic"
                    value={activeNote.topic}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, {
                        topic: e.target.value as NoteTopic,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Project Note">Project Note</option>
                    <option value="Termux & Shizuku">Termux & Shizuku</option>
                    <option value="PowerShell & PC">PowerShell & PC</option>
                    <option value="Operations">Operations</option>
                  </select>

                  <select
                    aria-label="Working mode"
                    value={activeNote.mode}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, {
                        mode: e.target.value as WorkingMode,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-mono font-semibold bg-[#0B0F0D] text-emerald-400 border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ENGINEER">ENGINEER</option>
                    <option value="RESEARCH">RESEARCH</option>
                    <option value="BUILDER">BUILDER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      activeNote.pinned
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#0B0F0D] text-[#9FB0A6] border-[#233029] hover:text-[#EEF4F0]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeNote.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportNoteTxt(activeNote)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export .md</span>
                  </button>

                  {confirmDeleteId === activeNote.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteNote(activeNote.id);
                          setConfirmDeleteId(null);
                        }}
                        className="text-red-400 font-semibold hover:underline cursor-pointer"
                      >
                        Confirm Delete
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
                      onClick={() => setConfirmDeleteId(activeNote.id)}
                      aria-label={`Delete ${activeNote.title}`}
                      className="p-2 text-[#6E8377] hover:text-red-400 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <input
                type="text"
                value={activeNote.title}
                onChange={(e) =>
                  onUpdateNote(activeNote.id, { title: e.target.value })
                }
                placeholder="Note title..."
                aria-label="Note title"
                className="w-full text-xl font-bold text-[#EEF4F0] bg-transparent border-b border-[#233029] pb-2 focus:outline-none focus:border-emerald-500"
              />

              {searchQuery.trim() &&
                countMatches(
                  `${activeNote.title} ${activeNote.topic} ${activeNote.body}`,
                  searchQuery
                ) > 0 && (
                  <div className="bg-[#0B0F0D] border border-emerald-500/30 rounded-lg px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between text-emerald-400 font-medium tabular-nums">
                      <span>
                        {countMatches(
                          `${activeNote.title} ${activeNote.topic} ${activeNote.body}`,
                          searchQuery
                        )}{' '}
                        matching occurrence(s) in this note
                      </span>
                      <span className="text-[#6E8377] font-mono">
                        "{searchQuery.trim()}"
                      </span>
                    </div>
                    {countMatches(activeNote.body, searchQuery) > 0 && (
                      <p className="text-[#D1DCD5] font-mono leading-relaxed">
                        <HighlightMatch
                          text={extractMatchSnippet(
                            activeNote.body,
                            searchQuery,
                            180
                          )}
                          query={searchQuery}
                        />
                      </p>
                    )}
                  </div>
                )}

              <textarea
                rows={13}
                value={activeNote.body}
                onChange={(e) =>
                  onUpdateNote(activeNote.id, { body: e.target.value })
                }
                placeholder="Write commands, steps, or reminders here..."
                aria-label="Note content"
                className="w-full px-4 py-3 text-sm font-mono leading-relaxed bg-[#0B0F0D] text-[#D1DCD5] border border-[#233029] rounded-xl focus:outline-none focus:border-emerald-500"
              />

              <div className="flex items-center justify-between text-xs text-[#9FB0A6] tabular-nums">
                <span>
                  {activeNote.body.length} characters ·{' '}
                  {activeNote.body.trim()
                    ? activeNote.body.trim().split(/\s+/).length
                    : 0}{' '}
                  words
                </span>
                <span>Auto-saved locally · {activeNote.updatedAt}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
