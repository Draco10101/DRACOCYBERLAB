import { useEffect, useState } from 'react';
import { CalendarCheck, Plus, Search, Trash2, X } from 'lucide-react';
import {
  SKILL_CATEGORIES,
  SkillCategory,
  SkillStage,
  TechnicalSkill,
} from '../../types/dashboard';
import { todayIsoDate } from '../../utils/browserHelpers';
import { HighlightMatch } from '../HighlightMatch';
import { matchesSkillQuery } from './HeaderGlobalSearch';

interface SkillsViewProps {
  skills: TechnicalSkill[];
  globalSearchQuery?: string;
  onGlobalSearchChange?: (query: string) => void;
  focusedSkillId?: string | null;
  focusedNonce?: number;
  onAddSkill: (skill: Omit<TechnicalSkill, 'id' | 'lastPracticed'>) => void;
  onUpdateSkill: (id: string, patch: Partial<TechnicalSkill>) => void;
  onDeleteSkill: (id: string) => void;
}

const CATEGORIES: Array<'All' | SkillCategory> = ['All', ...SKILL_CATEGORIES];

const STAGES: SkillStage[] = ['Learning', 'Practicing', 'Dependable'];

export function SkillsView({
  skills,
  globalSearchQuery,
  onGlobalSearchChange,
  focusedSkillId,
  focusedNonce,
  onAddSkill,
  onUpdateSkill,
  onDeleteSkill,
}: SkillsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | SkillCategory>('All');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery =
    globalSearchQuery !== undefined ? globalSearchQuery : localSearchQuery;
  const setSearchQuery = onGlobalSearchChange ?? setLocalSearchQuery;

  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [activeFocusedId, setActiveFocusedId] = useState<string | null>(
    focusedSkillId ?? null
  );
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (focusedSkillId) {
      setCategoryFilter('All');
      setActiveFocusedId(focusedSkillId);
    }
  }, [focusedSkillId, focusedNonce]);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Windows & Hardware');
  const [stage, setStage] = useState<SkillStage>('Practicing');
  const [notes, setNotes] = useState('');

  const filtered = skills.filter((item) => {
    const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesCat && matchesSkillQuery(item, searchQuery);
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddSkill({
      name: name.trim(),
      category,
      stage,
      notes: notes.trim() || 'Logged in Draco10101 Cyber Lab skills tracker.',
    });
    setName('');
    setNotes('');
    setIsAdding(false);
  };

  const todayStr = todayIsoDate;

  const stageTextColor = (st: SkillStage) => {
    if (st === 'Dependable') return 'text-emerald-400';
    if (st === 'Practicing') return 'text-sky-300';
    return 'text-amber-300';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EEF4F0] tracking-tight">
            Technical Skills Tracker
          </h1>
          <p className="text-sm text-[#9FB0A6] mt-1">
            Track defensive security, PC repair, Windows 8.1 tuning, Termux/Shizuku scripting, and web build skills locally.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isAdding ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Skill</span>
            </>
          )}
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAdd}
          className="bg-[#121815] border border-[#233029] rounded-2xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Skill Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., antiX 26.1 Rescue Booting"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SkillCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              >
                {SKILL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
                Current Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as SkillStage)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#9FB0A6] mb-1.5">
              Practical Evidence & Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Specific tasks, tools, or fixes practiced with this skill"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 text-sm font-medium text-[#9FB0A6] hover:text-[#EEF4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              Save Skill
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#121815] border border-[#233029] rounded-lg overflow-x-auto max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
              }`}
            >
              {cat}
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
            placeholder="Search skills..."
            aria-label="Search technical skills"
            className="w-full pl-9 pr-8 py-2 text-sm bg-[#121815] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear skill search"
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
            No skills match your active filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              setSearchQuery('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] rounded-lg cursor-pointer"
          >
            Show All Skills
          </button>
        </div>
      ) : (
        <div className="bg-[#121815] border border-[#233029] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#233029] bg-[#0B0F0D] text-xs font-semibold text-[#9FB0A6]">
                  <th className="py-3 px-4">Skill & Evidence</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Stage</th>
                  <th className="py-3 px-4 whitespace-nowrap">Last Practiced</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#233029] text-sm">
                {filtered.map((skill) => {
                  const isFocused = activeFocusedId === skill.id;
                  const isEditingNote = editingNotesId === skill.id;
                  return (
                    <tr
                      key={skill.id}
                      onClick={() => setActiveFocusedId(skill.id)}
                      className={`transition-colors ${
                        isFocused
                          ? 'bg-emerald-950/30 ring-1 ring-inset ring-emerald-500/35'
                          : 'hover:bg-[#161E19]'
                      }`}
                    >
                      <td className="py-3.5 px-4 min-w-[260px]">
                        <div className="font-semibold text-[#EEF4F0]">
                          <HighlightMatch text={skill.name} query={searchQuery} />
                        </div>
                        {isEditingNote ? (
                          <input
                            type="text"
                            autoFocus
                            value={skill.notes}
                            aria-label={`Notes for ${skill.name}`}
                            onBlur={() => setEditingNotesId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') {
                                setEditingNotesId(null);
                              }
                            }}
                            onChange={(e) =>
                              onUpdateSkill(skill.id, { notes: e.target.value })
                            }
                            className="w-full mt-1 text-xs text-[#EEF4F0] bg-[#0B0F0D] border-b border-emerald-500 focus:outline-none py-0.5 px-1 rounded-xs"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingNotesId(skill.id)}
                            title="Click to edit notes"
                            className="w-full text-left mt-1 text-xs text-[#9FB0A6] hover:text-[#D1DCD5] border-b border-transparent hover:border-[#233029] py-0.5 cursor-text"
                          >
                            <HighlightMatch
                              text={skill.notes || 'Click to add skill notes...'}
                              query={searchQuery}
                            />
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#9FB0A6] whitespace-nowrap">
                        <HighlightMatch text={skill.category} query={searchQuery} />
                      </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Stage for ${skill.name}`}
                        value={skill.stage}
                        onChange={(e) =>
                          onUpdateSkill(skill.id, {
                            stage: e.target.value as SkillStage,
                          })
                        }
                        className={`text-xs font-semibold bg-[#0B0F0D] border border-[#233029] rounded-md px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 ${stageTextColor(
                          skill.stage
                        )}`}
                      >
                        {STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#D1DCD5] tabular-nums whitespace-nowrap">
                      {skill.lastPracticed}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSkill(skill.id, {
                              lastPracticed: todayStr(),
                            })
                          }
                          title="Log practiced today"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded-md transition-colors cursor-pointer"
                        >
                          <CalendarCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Practiced</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSkill(skill.id)}
                          aria-label={`Delete ${skill.name}`}
                          className="p-1.5 text-[#6E8377] hover:text-red-400 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
