import React from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Users,
} from 'lucide-react';
import { Button } from '../../../../components/ui';

interface Props {
  acadYear: string;
  onDownloadCsv: (path: string, filename: string) => void;
}

export const ExportsSection: React.FC<Props> = ({ acadYear, onDownloadCsv }) => (
  <div className="space-y-4">
    {/* Primary Institutional Export Bar */}
    <div className="rounded-[6px] border border-[#DCE3EC] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <FileSpreadsheet className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-bold text-[#21385C]">
              État Complet des Projets PFE ({acadYear || '2026/2027'})
            </h3>
            <p className="text-xs text-[#2E415B]">
              Projets, groupes d&apos;étudiants, encadrants et répartition de charge (.xlsx)
            </p>
          </div>
        </div>
        <div className="flex w-full sm:w-auto flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() =>
              onDownloadCsv(
                '/reporting/all-projects-complete.xlsx?level=ALL',
                'etat_projets_pfe_complet_L3_M2.xlsx'
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> Complet (L3 + M2)
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              onDownloadCsv('/reporting/all-projects-complete.xlsx?level=L3', 'etat_projets_pfe_L3.xlsx')
            }
          >
            <Download className="h-3.5 w-3.5" /> L3
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              onDownloadCsv('/reporting/all-projects-complete.xlsx?level=M2', 'etat_projets_pfe_M2.xlsx')
            }
          >
            <Download className="h-3.5 w-3.5" /> M2
          </Button>
        </div>
      </div>
    </div>

    {/* 5 Compact Official Export Cards */}
    <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
      {/* Students */}
      <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <GraduationCap className="h-4 w-4" />
          </span>
          <div>
            <h4 className="font-heading text-sm font-bold text-[#21385C]">Liste des Étudiants</h4>
            <p className="mt-0.5 text-[11.5px] text-[#2E415B]">
              Matricules, parcours, statut d&apos;encadrement et projets.
            </p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onDownloadCsv('/reporting/students.xlsx', 'liste_etudiants_pfe.xlsx')}
            className="w-full justify-center"
          >
            <Download className="h-3.5 w-3.5" /> Tous (.xlsx)
          </Button>
          <div className="grid grid-cols-3 gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="justify-center border border-[#CFD9E6] text-[11px]"
              onClick={() => onDownloadCsv('/reporting/students.xlsx?level=L3', 'liste_etudiants_pfe_l3.xlsx')}
            >
              L3
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="justify-center border border-[#CFD9E6] text-[11px]"
              onClick={() => onDownloadCsv('/reporting/students.xlsx?level=M2', 'liste_etudiants_pfe_m2.xlsx')}
            >
              M2
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="justify-center border border-[#CFD9E6] text-[11px]"
              onClick={() =>
                onDownloadCsv(
                  '/reporting/students.xlsx?supervision=UNSUPERVISED',
                  'liste_etudiants_sans_encadrant.xlsx'
                )
              }
            >
              Sans enc.
            </Button>
          </div>
        </div>
      </div>

      {/* Professors */}
      <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h4 className="font-heading text-sm font-bold text-[#21385C]">Enseignants &amp; Capacités</h4>
            <p className="mt-0.5 text-[11.5px] text-[#2E415B]">
              Spécialités, sujets, encadrements, places libres et jurys.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onDownloadCsv('/reporting/professors.xlsx', 'liste_enseignants_pfe.xlsx')}
          className="mt-3 w-full justify-center"
        >
          <Download className="h-3.5 w-3.5" /> Enseignants (.xlsx)
        </Button>
      </div>

      {/* Proposed Topics */}
      <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h4 className="font-heading text-sm font-bold text-[#21385C]">Catalogue des Sujets</h4>
            <p className="mt-0.5 text-[11.5px] text-[#2E415B]">
              Codes, titres, domaines, enseignants et statuts.
            </p>
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onDownloadCsv('/reporting/topics.xlsx', 'catalogue_sujets_pfe.xlsx')}
            className="w-full justify-center"
          >
            <Download className="h-3.5 w-3.5" /> Tous les sujets (.xlsx)
          </Button>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="justify-center border border-[#CFD9E6] text-[11px]"
              onClick={() => onDownloadCsv('/reporting/topics.xlsx?status=OPEN', 'catalogue_sujets_ouverts.xlsx')}
            >
              Ouverts
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="justify-center border border-[#CFD9E6] text-[11px]"
              onClick={() => onDownloadCsv('/reporting/topics.xlsx?status=FILLED', 'catalogue_sujets_pourvus.xlsx')}
            >
              Pourvus
            </Button>
          </div>
        </div>
      </div>

      {/* Defense Schedule */}
      <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <Calendar className="h-4 w-4" />
          </span>
          <div>
            <h4 className="font-heading text-sm font-bold text-[#21385C]">Planning des Soutenances</h4>
            <p className="mt-0.5 text-[11.5px] text-[#2E415B]">
              Dates, créneaux, salles et membres des jurys.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}
          className="mt-3 w-full justify-center"
        >
          <Download className="h-3.5 w-3.5" /> Planning (.xlsx)
        </Button>
      </div>

      {/* PV Grades */}
      <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#DCE3EC] bg-white p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#3D4D6B]">
            <Award className="h-4 w-4" />
          </span>
          <div>
            <h4 className="font-heading text-sm font-bold text-[#21385C]">Procès-Verbal des Notes</h4>
            <p className="mt-0.5 text-[11.5px] text-[#2E415B]">
              Moyennes pondérées, mentions et validation.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}
          className="mt-3 w-full justify-center"
        >
          <Download className="h-3.5 w-3.5" /> PV des notes (.xlsx)
        </Button>
      </div>
    </div>
  </div>
);
