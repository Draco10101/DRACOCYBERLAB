import { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  FolderGit2,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import {
  DRACO_REPOSITORIES,
  ROCKS_COMPUTERS_PROFILE,
  SUBPROJECT_INDEX,
} from '../data/labArchivesData';
import { ExperienceSection } from './ExperienceSection';
import { OriginStorySection } from './OriginStorySection';
import { ProjectsSection } from './ProjectsSection';

type PortalTab = 'draco-portfolio' | 'origin' | 'repos-index' | 'rocks-it';

interface PortfolioPortalViewProps {
  onOpenContact: () => void;
}

export function PortfolioPortalView({ onOpenContact }: PortfolioPortalViewProps) {
  const [portalTab, setPortalTab] = useState<PortalTab>('draco-portfolio');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rcName, setRcName] = useState('');
  const [rcEmail, setRcEmail] = useState('');
  const [rcMessage, setRcMessage] = useState('');
  const [rcSubmitted, setRcSubmitted] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleRcSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rcName.trim() || !rcEmail.trim() || !rcMessage.trim()) return;
    setRcSubmitted(
      `Prepared service inquiry draft for ${rcName.trim()} (${rcEmail.trim()}). Email ${ROCKS_COMPUTERS_PROFILE.contact.email} directly when online.`
    );
    setRcName('');
    setRcEmail('');
    setRcMessage('');
  };

  return (
    <div className="space-y-8">
      <div className="bg-[#121815] border border-[#233029] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-400">
            Dual-Site Showcase & Archive Directory
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-[#EEF4F0] tracking-tight">
            Public Showcase & Repository Portal
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full shrink-0">
          <button
            type="button"
            onClick={() => setPortalTab('draco-portfolio')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              portalTab === 'draco-portfolio'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Draco10101 Portfolio
          </button>

          <button
            type="button"
            onClick={() => setPortalTab('origin')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              portalTab === 'origin'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Origin Story
          </button>

          <button
            type="button"
            onClick={() => setPortalTab('repos-index')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              portalTab === 'repos-index'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Repos & Subprojects
          </button>

          <button
            type="button"
            onClick={() => setPortalTab('rocks-it')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              portalTab === 'rocks-it'
                ? 'bg-emerald-600 text-white'
                : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
            }`}
          >
            Rocks Computers IT
          </button>
        </div>
      </div>

      {portalTab === 'draco-portfolio' && (
        <div className="space-y-8">
          <ProjectsSection />
          <ExperienceSection onOpenContact={onOpenContact} />
        </div>
      )}

      {portalTab === 'origin' && <OriginStorySection />}

      {portalTab === 'repos-index' && (
        <div className="space-y-8">
          <section className="bg-[#121815] border border-[#233029] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#233029] pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-400">
                  GitHub Repositories · juanclauded1998100210 & draco10101
                </p>
                <h2 className="text-xl font-bold text-[#EEF4F0] mt-1">
                  Draco Cyber Lab & Versioned Builds
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DRACO_REPOSITORIES.map((repo) => (
                <div
                  key={repo.id}
                  className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-emerald-400">
                        {repo.owner}
                      </span>
                      <span className="text-[#9FB0A6]">{repo.status}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#EEF4F0] flex items-center gap-2">
                      <FolderGit2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>{repo.name}</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#9FB0A6] leading-relaxed">
                      {repo.summary}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#233029]">
                    <div className="flex items-center justify-between gap-2 bg-[#121815] border border-[#233029] rounded-lg px-3 py-2 font-mono text-xs text-emerald-300">
                      <span className="truncate">{repo.cloneCommand}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(repo.id, repo.cloneCommand)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans font-semibold text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/40 rounded shrink-0 cursor-pointer"
                      >
                        {copiedId === repo.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <a
                      href={repo.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:underline"
                    >
                      <span>Open Repository</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#18201B] border-b border-[#233029] flex items-center gap-2 text-xs font-mono text-[#9FB0A6]">
                <Terminal className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>draco-lab — repository index summary</span>
              </div>
              <div className="p-4 font-mono text-xs text-[#C4D3CA] space-y-1">
                <div>
                  <span className="text-emerald-400">draco-lab:~$</span> git remote -v
                </div>
                <div>• juanclauded1998100210/Draco-Cyber-Lab-App [ACTIVE]</div>
                <div>• juanclauded1998100210/Github-Dracos-Version [ACTIVE]</div>
                <div>• juanclauded1998100210/Draco10101-CyberLab [ACTIVE]</div>
                <div>• draco10101/Draco-Website [PUBLISHED]</div>
              </div>
            </div>
          </section>

          <section className="bg-[#121815] border border-[#233029] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="border-b border-[#233029] pb-4">
              <p className="text-xs font-semibold text-emerald-400">
                DRACO1010 Separate Project Index
              </p>
              <h2 className="text-xl font-bold text-[#EEF4F0] mt-1">
                14-Track Subproject Inventory
              </h2>
              <p className="text-xs sm:text-sm text-[#9FB0A6] mt-1">
                Consolidated workflow index with restricted personal and private records intentionally excluded from public content.
              </p>
            </div>

            <div className="divide-y divide-[#233029]">
              {SUBPROJECT_INDEX.map((entry) => (
                <div
                  key={entry.number}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums mt-0.5">
                      {entry.number}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#EEF4F0] flex items-center gap-2">
                        <span>{entry.title}</span>
                        {entry.visibility === 'Restricted' && (
                          <ShieldAlert
                            className="w-3.5 h-3.5 text-amber-400"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="text-xs text-[#9FB0A6] mt-0.5">
                        {entry.note}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-mono text-[#9FB0A6] shrink-0">
                    {entry.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {portalTab === 'rocks-it' && (
        <div className="space-y-6">
          <section className="bg-[#121815] border border-[#233029] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#233029] pb-5">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center font-mono font-bold text-emerald-300 shrink-0">
                  {ROCKS_COMPUTERS_PROFILE.shortMark}
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-400">
                    {ROCKS_COMPUTERS_PROFILE.established}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight">
                    {ROCKS_COMPUTERS_PROFILE.name} —{' '}
                    {ROCKS_COMPUTERS_PROFILE.headline}
                  </h2>
                </div>
              </div>

              <div className="text-xs text-[#9FB0A6] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Commercial IT & Managed Services</span>
              </div>
            </div>

            <p className="text-sm text-[#C4D3CA] leading-relaxed max-w-3xl">
              {ROCKS_COMPUTERS_PROFILE.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ROCKS_COMPUTERS_PROFILE.pillars.map((pillar) => (
                <div
                  key={pillar.title}
                  className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-2"
                >
                  <h3 className="text-sm font-bold text-[#EEF4F0]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs text-[#9FB0A6] leading-relaxed">
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ROCKS_COMPUTERS_PROFILE.serviceGroups.map((group) => (
                <div
                  key={group.title}
                  className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-2"
                >
                  <h3 className="text-sm font-bold text-emerald-400">
                    {group.title}
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#C4D3CA]">
                    {group.items.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="bg-[#0B0F0D] border border-[#233029] rounded-xl p-5 space-y-3">
              <div className="text-xs font-semibold text-[#EEF4F0]">
                Supported Hardware Brands & Commercial Warranty
              </div>
              <p className="text-xs text-[#9FB0A6] leading-relaxed">
                {ROCKS_COMPUTERS_PROFILE.warrantyNote}
              </p>
              <div className="text-xs font-mono text-emerald-300 pt-1">
                {ROCKS_COMPUTERS_PROFILE.brands.join(' · ')}
              </div>
            </div>
          </section>

          <section className="bg-[#121815] border border-[#233029] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <h3 className="text-base font-bold text-[#EEF4F0]">
                Commercial Contact & Support Desk
              </h3>
              <div className="space-y-2 text-xs text-[#C4D3CA]">
                <div>
                  <span className="text-[#6E8377]">Address: </span>
                  {ROCKS_COMPUTERS_PROFILE.contact.address}
                </div>
                <div>
                  <span className="text-[#6E8377]">Phone: </span>
                  {ROCKS_COMPUTERS_PROFILE.contact.phones}
                </div>
                <div>
                  <span className="text-[#6E8377]">Email: </span>
                  {ROCKS_COMPUTERS_PROFILE.contact.email}
                </div>
                <div>
                  <span className="text-[#6E8377]">Web: </span>
                  {ROCKS_COMPUTERS_PROFILE.contact.website}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleRcSubmit}
              className="lg:col-span-7 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={rcName}
                  onChange={(e) => setRcName(e.target.value)}
                  placeholder="Your Name / Organization"
                  aria-label="Organization or contact name"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="email"
                  required
                  value={rcEmail}
                  onChange={(e) => setRcEmail(e.target.value)}
                  placeholder="Email Address"
                  aria-label="Email address"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>

              <textarea
                rows={3}
                required
                value={rcMessage}
                onChange={(e) => setRcMessage(e.target.value)}
                placeholder="How can we help? (Repairs, Managed IT, Hardware Quote, Credit Account)"
                aria-label="Inquiry message"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0B0F0D] text-[#EEF4F0] border border-[#233029] rounded-lg focus:outline-none focus:border-emerald-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
                >
                  Prepare Inquiry Draft
                </button>
                {rcSubmitted && (
                  <p className="text-xs text-emerald-400" role="status">
                    {rcSubmitted}
                  </p>
                )}
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
