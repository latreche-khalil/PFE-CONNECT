import React from 'react';
import { Lock } from 'lucide-react';
import { Badge, Button, EmptyState } from '../../../components/ui';
import { ProfessorProfile, ProjectItem, ProjectTopicItem } from '../../../types';

interface Props {
  professors: ProfessorProfile[];
  topics: ProjectTopicItem[];
  supervisedProject: ProjectItem | null;
  profSearch: string;
  profDomainFilter: string;
  profAvailOnly: boolean;
  profPage: number;
  PROFS_PER_PAGE: number;
  onSearchChange: (v: string) => void;
  onDomainFilterChange: (v: string) => void;
  onAvailOnlyChange: (v: boolean) => void;
  onPageChange: (p: number) => void;
  onSelectProfProfile: (prof: ProfessorProfile) => void;
  onNavigate: (tab: string) => void;
}

export const ProfessorsTab: React.FC<Props> = ({
  professors, topics, supervisedProject, profSearch, profDomainFilter, profAvailOnly, profPage, PROFS_PER_PAGE,
  onSearchChange, onDomainFilterChange, onAvailOnlyChange, onPageChange, onSelectProfProfile, onNavigate,
}) => {
  const profDomains = Array.from(new Set(professors.flatMap((p) => p.domains || []))).sort();

  const filteredProfessors = professors.filter((p) => {
    if (profAvailOnly && (!p.availability || p.remaining_capacity <= 0)) return false;
    if (profDomainFilter && !(p.domains || []).includes(profDomainFilter)) return false;
    if (profSearch.trim()) {
      const q = profSearch.toLowerCase().trim();
      const hay = [p.full_name, p.academic_grade, p.academic_specialization, p.previous_experience,
        ...(p.domains || []), ...(p.technical_skills || []), ...(p.programming_languages || []),
        ...(p.frameworks || []), ...(p.research_interests || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalProfPages = Math.max(1, Math.ceil(filteredProfessors.length / PROFS_PER_PAGE));
  const safeProfPage = Math.min(profPage, totalProfPages);
  const paginatedProfessors = filteredProfessors.slice((safeProfPage - 1) * PROFS_PER_PAGE, safeProfPage * PROFS_PER_PAGE);
  const profPageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, safeProfPage - 2);
    const end = Math.min(totalProfPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  })();

  return (
    <div className="space-y-5">
      {supervisedProject && (
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#1E2D44]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#2E8BC0] shrink-0" />
            <span>
              Votre projet <strong>« {supervisedProject.title} »</strong> est déjà encadré par{' '}
              <strong>{supervisedProject.supervisor_name}</strong> : annuaire en consultation uniquement.
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onNavigate('supervisor')}>
            Mon suivi &amp; soutenance
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        <input value={profSearch} onChange={(e) => { onSearchChange(e.target.value); onPageChange(1); }}
          placeholder="Rechercher un enseignant (nom, spécialité, compétence, recherche)..."
          className="rounded border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 shadow-sm focus:border-[#34A4DF] focus:outline-none min-w-[270px]" />
        <select aria-label="Filtrer les enseignants par domaine" value={profDomainFilter}
          onChange={(e) => { onDomainFilterChange(e.target.value); onPageChange(1); }}
          className="rounded border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm focus:border-[#34A4DF] focus:outline-none min-w-[220px]">
          <option value="">tous les domaines ({profDomains.length})</option>
          {profDomains.map((dom) => <option key={dom} value={dom}>{dom}</option>)}
        </select>
        <label className="flex items-center gap-2 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#21385C] shadow-sm cursor-pointer">
          <input type="checkbox" checked={profAvailOnly}
            onChange={(e) => { onAvailOnlyChange(e.target.checked); onPageChange(1); }}
            className="h-4 w-4 accent-[#3D4D6B]" />
          Places d&apos;encadrement libres uniquement
        </label>
      </div>

      {totalProfPages > 1 && (
        <div className="flex justify-center">
          <div className="inline-flex overflow-hidden rounded border border-slate-300 bg-white shadow-sm text-sm">
            <button disabled={safeProfPage <= 1} onClick={() => onPageChange(Math.max(1, safeProfPage - 1))}
              className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40">‹</button>
            {profPageNumbers.map((num) => (
              <button key={num} onClick={() => onPageChange(num)}
                className={`border-l border-slate-200 px-3.5 py-1.5 font-medium ${num === safeProfPage ? 'bg-[#2E8BC0] text-white' : 'text-[#21385C] hover:bg-[#EBF5FB]'}`}>
                {num}
              </button>
            ))}
            <button disabled={safeProfPage >= totalProfPages} onClick={() => onPageChange(Math.min(totalProfPages, safeProfPage + 1))}
              className="border-l border-slate-200 px-3.5 py-1.5 text-[#21385C] hover:bg-[#EBF6FC] disabled:opacity-40">›</button>
          </div>
        </div>
      )}

      {filteredProfessors.length === 0 ? (
        <EmptyState title="Aucun enseignant trouvé" description="Essayez d'élargir vos filtres de recherche." />
      ) : (
        <>
          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {paginatedProfessors.map((prof) => {
              const profTopicsCount = topics.filter((tp) => tp.professor_id === prof.id).length;
              const isOpen = prof.availability && prof.remaining_capacity > 0;
              const allSk = Array.from(
                new Set([
                  ...(prof.technical_skills || []),
                  ...(prof.programming_languages || []),
                  ...(prof.frameworks || []),
                ])
              );
              return (
                <div key={prof.id} className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#21385C] leading-snug">
                        {prof.full_name}
                        {supervisedProject?.supervisor_id === prof.id && (
                          <Badge variant="green" className="ml-1.5">Votre encadrant</Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {prof.academic_grade} · {prof.academic_specialization}
                      </div>
                    </div>
                    <Badge variant={isOpen ? 'green' : 'red'}>
                      {isOpen ? `${prof.remaining_capacity} libre(s)` : 'Complet'}
                    </Badge>
                  </div>
                  {(prof.domains || []).length > 0 && (
                    <div className="text-[11px] text-slate-600">
                      <strong>Domaines :</strong> {(prof.domains || []).join(' · ')}
                    </div>
                  )}
                  {allSk.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      <strong>Compétences :</strong> {allSk.slice(0, 8).join(' · ')}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-[11px] text-slate-500">
                      {prof.current_supervision_count}/{prof.maximum_supervision_capacity} encad. · {profTopicsCount} sujet(s)
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => onSelectProfProfile(prof)}>
                      Voir la fiche
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block mx-auto max-w-5xl overflow-x-auto rounded border border-slate-300 bg-white shadow-sm">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="univ-table-head text-white">
                  <th className="w-56 border-r border-white/20 px-4 py-3 text-center text-sm font-bold">Enseignant &amp; Capacité</th>
                  <th className="px-5 py-3 text-center text-sm font-bold">Aperçu du Profil, Expérience &amp; Domaines</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {paginatedProfessors.map((prof, idx) => {
                  const profTopicsCount = topics.filter((tp) => tp.professor_id === prof.id).length;
                  const isOpen = prof.availability && prof.remaining_capacity > 0;
                  return (
                    <tr key={prof.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}>
                      <td className="border-r border-slate-300 px-4 py-4 align-top text-center">
                        <div className="text-sm font-bold text-[#21385C]">{prof.full_name}</div>
                        {supervisedProject?.supervisor_id === prof.id && (
                          <div className="mt-1">
                            <Badge variant="green">Votre encadrant</Badge>
                          </div>
                        )}
                        <div className="mt-0.5 text-[11px] italic text-slate-600">{prof.academic_grade}</div>
                        <div className="mt-2.5 flex flex-col items-center gap-1.5">
                          <Badge variant={isOpen ? 'green' : 'red'}>
                            {isOpen ? `${prof.remaining_capacity} place(s) libre(s) (${prof.current_supervision_count}/${prof.maximum_supervision_capacity})` : `Complet (${prof.current_supervision_count}/${prof.maximum_supervision_capacity})`}
                          </Badge>
                          <span className="text-[11px] text-slate-500">{profTopicsCount} sujet(s) proposé(s)</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="text-[15px] font-semibold text-[#21385C]">{prof.academic_specialization}</div>
                        {(prof.domains || []).length > 0 && (
                          <div className="mt-1 text-xs text-slate-600">
                            <strong className="text-slate-700">Domaines :</strong> {(prof.domains || []).join(' · ')}
                          </div>
                        )}
                        {prof.previous_experience && (
                          <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{prof.previous_experience}</p>
                        )}
                        {(() => {
                          const allSk = Array.from(
                            new Set([
                              ...(prof.technical_skills || []),
                              ...(prof.programming_languages || []),
                              ...(prof.frameworks || []),
                            ])
                          );
                          if (allSk.length === 0) return null;
                          return (
                            <div className="mt-2 text-xs text-slate-500">
                              <strong className="text-slate-600">Compétences :</strong> {allSk.slice(0, 10).join(' · ')}
                            </div>
                          );
                        })()}
                        {prof.research_interests?.length > 0 && (
                          <div className="mt-1.5 text-xs text-slate-600">
                            <strong>Axes de recherche :</strong> {prof.research_interests.join(' · ')}
                          </div>
                        )}
                        <div className="mt-3 flex justify-end border-t border-slate-300/70 pt-2.5">
                          <Button size="sm" variant="secondary" onClick={() => onSelectProfProfile(prof)}>
                            Voir la fiche complète &amp; ses sujets ({profTopicsCount})
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
