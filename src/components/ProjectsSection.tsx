import { useState, useEffect } from 'react';
import { ArrowUpRight, CheckCircle2, ExternalLink, X } from 'lucide-react';
import {
  PROJECT_CASE_STUDIES,
  ProjectCaseStudy,
} from '../data/portfolioData';
import { ResilientImage } from './ResilientImage';

const PROJECT_CATEGORIES = [
  'All',
  'Windows & Hardware',
  'Termux & Android',
  'Web & Lab',
] as const;

type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export function ProjectsSection() {
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory>('All');
  const [activeProject, setActiveProject] = useState<ProjectCaseStudy | null>(null);

  const visibleProjects = PROJECT_CASE_STUDIES.filter(
    (item) => selectedCategory === 'All' || item.category === selectedCategory
  );

  useEffect(() => {
    if (!activeProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveProject(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject]);

  return (
    <section
      id="projects"
      className="py-10 sm:py-12 border border-[#233029] rounded-2xl bg-[#121815]"
    >
      <div className="px-5 sm:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-400 tracking-wide">
              DRACO10101 · Public Case Studies
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#EEF4F0] tracking-tight mt-2 text-balance">
              Lightweight builds tuned for legacy PCs, Android Termux, and static web
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0B0F0D] border border-[#233029] rounded-lg overflow-x-auto max-w-full shrink-0">
            {PROJECT_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#9FB0A6] hover:text-[#EEF4F0]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleProjects.map((project) => (
            <article
              key={project.id}
              className="group flex flex-col bg-[#0B0F0D] border border-[#233029] rounded-2xl overflow-hidden transition-colors hover:border-emerald-500/40"
            >
              {project.image && (
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#18201B] border-b border-[#233029]">
                  <ResilientImage
                    src={project.image}
                    alt={project.imageAlt || project.title}
                    fallbackTitle={project.title}
                    fallbackSubtitle={project.platformLabel}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#9FB0A6] mb-2">
                    <span className="font-medium text-emerald-400">
                      {project.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{project.platformLabel}</span>
                  </div>

                  <h3 className="text-lg font-bold text-[#EEF4F0] tracking-tight">
                    {project.title}
                  </h3>

                  <p className="text-sm text-[#9FB0A6] mt-2 leading-relaxed">
                    {project.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#233029]">
                  <span className="text-xs text-[#6E8377] truncate">
                    {project.tools.join(' · ')}
                  </span>

                  <button
                    type="button"
                    onClick={() => setActiveProject(project)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#EEF4F0] bg-[#18201B] border border-[#233029] hover:border-emerald-500/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Inspect Notes</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {activeProject && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setActiveProject(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
        >
          <div
            className="bg-[#121815] border border-[#233029] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-emerald-400 mb-1.5">
                  {activeProject.category} · {activeProject.environment}
                </div>
                <h3
                  id="project-modal-title"
                  className="text-xl sm:text-2xl font-bold text-[#EEF4F0] tracking-tight"
                >
                  {activeProject.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveProject(null)}
                aria-label="Close project notes"
                className="p-2 text-[#9FB0A6] hover:text-[#EEF4F0] rounded-lg border border-[#233029] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {activeProject.image && (
              <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[#233029]">
                <ResilientImage
                  src={activeProject.image}
                  alt={activeProject.imageAlt || activeProject.title}
                  fallbackTitle={activeProject.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-4 text-sm text-[#C4D3CA] leading-relaxed">
              <div>
                <h4 className="font-semibold text-[#EEF4F0] mb-1">
                  Field Problem
                </h4>
                <p>{activeProject.problem}</p>
              </div>

              <div>
                <h4 className="font-semibold text-[#EEF4F0] mb-1">
                  Practical Approach
                </h4>
                <p>{activeProject.approach}</p>
              </div>

              <div>
                <h4 className="font-semibold text-[#EEF4F0] mb-2">
                  Reversible Safeguards
                </h4>
                <ul className="space-y-2">
                  {activeProject.safeguards.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-[#233029]">
                <h4 className="font-semibold text-[#EEF4F0] mb-1">Outcome</h4>
                <p>{activeProject.outcome}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#9FB0A6]">
                <span>Stack: {activeProject.tools.join(' · ')}</span>
                {activeProject.externalUrl && (
                  <a
                    href={activeProject.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold hover:underline"
                  >
                    <span>Visit Published Site</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
