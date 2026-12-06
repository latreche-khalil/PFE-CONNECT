import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  Info,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../components/ui';
import {
  DepartmentDocItem,
  downloadDepartmentDoc,
  formatBytes,
} from '../../../components/DepartmentDocumentsCard';

type ReportsSubTab = 'exports' | 'import' | 'documents';
type ImportKind = 'students' | 'professors' | 'topics' | 'rooms' | 'groups_topics';

interface Props {
  reportsSubTab: ReportsSubTab;
  importKind: ImportKind;
  importPreview: any;
  previewingImport: boolean;
  confirmingImport: boolean;
  deptDocs: DepartmentDocItem[];
  docFilterCat: string;
  newDocTitle: string;
  newDocCat: string;
  newDocYear: string;
  newDocVis: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY';
  newDocFile: File | null;
  docInputKey: number;
  uploadingDeptDoc: boolean;
  acadYear: string;
  projects: any[];
  professors: any[];
  onSubTabChange: (tab: ReportsSubTab) => void;
  onImportKindChange: (kind: ImportKind) => void;
  onPreviewImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onConfirmImport: () => void;
  onCancelImport: () => void;
  onUploadDeptDoc: (e: React.FormEvent) => void;
  onChangeDeptDocVis: (id: number, vis: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY') => void;
  onDeleteDeptDoc: (id: number) => void;
  onDocFilterCatChange: (v: string) => void;
  onNewDocTitleChange: (v: string) => void;
  onNewDocCatChange: (v: string) => void;
  onNewDocYearChange: (v: string) => void;
  onNewDocVisChange: (v: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY') => void;
  onNewDocFileChange: (f: File | null) => void;
  onDownloadCsv: (path: string, filename: string) => void;
}

const IMPORT_OPTIONS: { id: ImportKind; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    id: 'groups_topics',
    label: 'Groupes, Projets & Encadrants',
    desc: 'Affectations complètes en un fichier',
    icon: <FolderKanban className="h-4 w-4" />,
  },
  {
    id: 'students',
    label: 'Étudiants (L3 / M2)',
    desc: 'Matricules, noms, parcours',
    icon: <GraduationCap className="h-4 w-4" />,
  },
  {
    id: 'professors',
    label: 'Enseignants',
    desc: 'Spécialités et capacités',
    icon: <Users className="h-4 w-4" />,
  },
  {
    id: 'topics',
    label: 'Sujets PFE',
    desc: 'Catalogue des propositions',
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    id: 'rooms',
    label: 'Salles de soutenance',
    desc: 'Locaux et capacités',
    icon: <Building2 className="h-4 w-4" />,
  },
];

export const ReportsTab: React.FC<Props> = ({
  reportsSubTab, importKind, importPreview, previewingImport, confirmingImport,
  deptDocs, docFilterCat, newDocTitle, newDocCat, newDocYear, newDocVis,
  docInputKey, uploadingDeptDoc, acadYear, projects, professors,
  onSubTabChange, onImportKindChange, onPreviewImportFile, onConfirmImport, onCancelImport,
  onUploadDeptDoc, onChangeDeptDocVis, onDeleteDeptDoc, onDocFilterCatChange,
  onNewDocTitleChange, onNewDocCatChange, onNewDocYearChange, onNewDocVisChange,
  onNewDocFileChange, onDownloadCsv,
}) => {
  const [showPublishDocForm, setShowPublishDocForm] = useState(false);
  const filteredDocs = deptDocs.filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat);
  const selectedImportMeta = IMPORT_OPTIONS.find((o) => o.id === importKind) || IMPORT_OPTIONS[0];

  const sectionTabs: {
    id: ReportsSubTab;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'exports',
      label: 'Exports & Rapports',
      badge: acadYear || '2026/2027',
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
    {
      id: 'import',
      label: 'Import Excel / CSV',
      badge: '5 formats',
      icon: <Upload className="h-4 w-4" />,
    },
    {
      id: 'documents',
      label: 'Documents & Archives',
      badge: `${deptDocs.length}`,
      icon: <FolderOpen className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Unified Top Sub-Tabs Bar */}
      <div className="flex flex-col gap-2.5 rounded-[6px] border border-[#D8DEE6] bg-white p-2.5 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="admin-subtabs"
          role="tablist"
          aria-label="Sections documents et données"
        >
          {sectionTabs.map((tab) => {
            const isActive = reportsSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSubTabChange(tab.id)}
                className={`admin-subtab-btn ${
                  isActive
                    ? 'bg-[#3D4D6B] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#3D4D6B] hover:bg-[#E2E8F0]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="shrink-0">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white text-[#21385C]'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600 sm:justify-start lg:justify-end lg:border-0 lg:pt-0">
          <span className="text-[11px] font-medium text-slate-400 sm:hidden">Périmètre actuel</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="navy">{projects.length} projets</Badge>
            <Badge variant="teal">{professors.length} enseignants</Badge>
          </div>
        </div>
      </div>

      {/* Section 1: Exports & Rapports */}
      {reportsSubTab === 'exports' && (
        <div className="space-y-4">
          {/* Primary Institutional Export Card */}
          <div className="rounded-[6px] border border-[#D8DEE6] border-l-4 border-l-[#3D4D6B] bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(34,50,71,0.05)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#3D4D6B] text-white">
                    <FileSpreadsheet className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#1E2D44]">
                      État Complet des Projets PFE ({acadYear || '2026/2027'})
                    </h3>
                    <p className="text-xs text-slate-600">
                      Classeur Excel officiel : projets, groupes d&apos;étudiants, encadrants et répartition de charge.
                    </p>
                  </div>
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
                  <Download className="h-3.5 w-3.5" /> Export Complet (L3 + M2)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadCsv('/reporting/all-projects-complete.xlsx?level=L3', 'etat_projets_pfe_L3.xlsx')
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Licence 3
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadCsv('/reporting/all-projects-complete.xlsx?level=M2', 'etat_projets_pfe_M2.xlsx')
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Master 2
                </Button>
              </div>
            </div>
          </div>

          {/* Secondary Official Exports Grid (6 Cards in 2 balanced rows of 3) */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Students Export */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-[#34A4DF] bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#EBF6FC] text-[#1E75AD]">
                  <GraduationCap className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Liste des Étudiants</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Matricules, parcours, statut d&apos;encadrement, projets et encadrants.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onDownloadCsv('/reporting/students.xlsx', 'liste_etudiants_pfe.xlsx')}
                  className="w-full justify-center"
                >
                  <Download className="h-3.5 w-3.5" /> Tous les étudiants (.xlsx)
                </Button>
                <div className="grid grid-cols-3 gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-center border border-[#D8DEE6] text-[11px]"
                    onClick={() => onDownloadCsv('/reporting/students.xlsx?level=L3', 'liste_etudiants_pfe_l3.xlsx')}
                  >
                    L3
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-center border border-[#D8DEE6] text-[11px]"
                    onClick={() => onDownloadCsv('/reporting/students.xlsx?level=M2', 'liste_etudiants_pfe_m2.xlsx')}
                  >
                    M2
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-center border border-[#D8DEE6] text-[11px]"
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

            {/* Professors Export */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-[#3D4D6B] bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#21385C]">
                  <Users className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Enseignants &amp; Capacités</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Spécialités, sujets proposés, encadrements actuels, places libres et jurys.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDownloadCsv('/reporting/professors.xlsx', 'liste_enseignants_pfe.xlsx')}
                className="mt-4 w-full justify-center"
              >
                <Download className="h-3.5 w-3.5" /> Télécharger les enseignants (.xlsx)
              </Button>
            </div>

            {/* Proposed Topics Export */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-amber-500 bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-amber-50 text-amber-700">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Catalogue des Sujets Proposés</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Codes (projet-1..N), titres, domaines, enseignants, parcours ciblés et statut.
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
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
                    className="justify-center border border-[#D8DEE6] text-[11px]"
                    onClick={() => onDownloadCsv('/reporting/topics.xlsx?status=OPEN', 'catalogue_sujets_ouverts.xlsx')}
                  >
                    Ouverts
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-center border border-[#D8DEE6] text-[11px]"
                    onClick={() => onDownloadCsv('/reporting/topics.xlsx?status=FILLED', 'catalogue_sujets_pourvus.xlsx')}
                  >
                    Pourvus
                  </Button>
                </div>
              </div>
            </div>

            {/* Planning Export */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-[#3D4D6B] bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-[#F1F5F9] text-[#21385C]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Planning des Soutenances</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Dates, créneaux horaires, salles affectées et membres des jurys.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}
                className="mt-4 w-full justify-center"
              >
                <Download className="h-3.5 w-3.5" /> Télécharger le planning (.xlsx)
              </Button>
            </div>

            {/* PV Grades Export */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-emerald-600 bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-emerald-50 text-emerald-700">
                  <Award className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Procès-Verbal des Notes</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Moyennes pondérées, mentions officielles et statut de validation.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}
                className="mt-4 w-full justify-center"
              >
                <Download className="h-3.5 w-3.5" /> Télécharger le PV (.xlsx)
              </Button>
            </div>

            {/* Scope & Import Shortcut */}
            <div className="univ-card-hover flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] border-t-[3px] border-t-slate-500 bg-white p-4 shadow-[0_1px_3px_rgba(34,50,71,0.04)]">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-slate-100 text-[#3D4D6B]">
                  <Info className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[#1E2D44]">Périmètre &amp; Import en masse</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Année <strong>{acadYear || '2026/2027'}</strong> · Tous les exports sont générés en direct au format Excel (.xlsx).
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onSubTabChange('import')}
                className="mt-4 w-full justify-center border border-[#D8DEE6]"
              >
                <Upload className="h-3.5 w-3.5" /> Aller vers l&apos;Import Excel / CSV
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Import Excel / CSV */}
      {reportsSubTab === 'import' && (
        <div className="space-y-4">
          <Card title="Importer des données en masse (Excel / CSV)">
            <div className="space-y-5">
              {/* Visual Import Type Selector */}
              <div>
                <div className="label-field mb-2">1. Choisissez le type de données à importer</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                  {IMPORT_OPTIONS.map((opt) => {
                    const selected = importKind === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onImportKindChange(opt.id)}
                        className={`flex flex-col items-start gap-1 rounded-[5px] border p-3 text-left transition-all ${
                          selected
                            ? 'border-[#2C4B7C] bg-[#3D4D6B] text-white shadow-sm'
                            : 'border-[#D8DEE6] bg-[#F8FAFC] text-[#1E2D44] hover:border-[#2C4B7C]/50 hover:bg-white'
                        }`}
                      >
                        <span className={selected ? 'text-[#F5C518]' : 'text-[#21385C]'}>{opt.icon}</span>
                        <span className="text-xs font-bold leading-snug">{opt.label}</span>
                        <span className={`text-[11px] ${selected ? 'text-slate-200' : 'text-slate-500'}`}>
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Upload & Templates Row */}
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 flex flex-col items-center justify-center rounded-[6px] border-2 border-dashed border-[#3D4D6B]/35 bg-[#F8FAFC] p-6 text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#3D4D6B] text-white mb-3">
                    <Upload className="h-5 w-5" />
                  </span>
                  <h4 className="text-sm font-bold text-[#1E2D44]">
                    2. Charger le fichier — {selectedImportMeta.label}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">
                    Formats pris en charge : <strong>.xlsx</strong>, <strong>.xlsm</strong>, <strong>.csv</strong> · Aperçu avant validation.
                  </p>
                  <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-[5px] bg-[#3D4D6B] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#24344D] transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    {previewingImport ? 'Analyse du fichier...' : 'Sélectionner un fichier'}
                    <input
                      type="file"
                      accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                      disabled={previewingImport}
                      onChange={onPreviewImportFile}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between rounded-[6px] border border-[#D8DEE6] bg-white p-5">
                  <div>
                    <h4 className="text-sm font-bold text-[#1E2D44]">Modèles officiels</h4>
                    <p className="mt-1 text-xs text-slate-600">
                      Téléchargez le gabarit correspondant à <strong>{selectedImportMeta.label}</strong> pour garantir la conformité des colonnes.
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onDownloadCsv(`/reporting/templates/${importKind}.xlsx`, `modele_import_${importKind}.xlsx`)
                        }
                        className="w-full justify-center"
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle Excel (.xlsx)
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onDownloadCsv(`/reporting/templates/${importKind}.csv`, `modele_import_${importKind}.csv`)
                        }
                        className="w-full justify-center"
                      >
                        <Download className="h-3.5 w-3.5" /> Modèle CSV (.csv)
                      </Button>
                    </div>
                  </div>
                  <div className="mt-4 rounded-[4px] border-l-4 border-l-[#3D4D6B] bg-[#F8FAFC] px-3 py-2 text-[11px] text-slate-600">
                    Les doublons sont détectés automatiquement et aucune écriture n&apos;est effectuée avant votre confirmation.
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {importPreview && (
            <Card
              title={`Aperçu avant import · ${importPreview.filename}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="green">{importPreview.valid_count} Valide(s)</Badge>
                  {importPreview.duplicate_count > 0 && (
                    <Badge variant="amber">{importPreview.duplicate_count} Doublon(s)</Badge>
                  )}
                  {importPreview.error_count > 0 && (
                    <Badge variant="red">{importPreview.error_count} Erreur(s)</Badge>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-[5px] border border-[#D8DEE6] border-t-[3px] border-t-emerald-600 bg-white p-3 text-center">
                    <div className="text-xl font-extrabold text-emerald-700">{importPreview.valid_count}</div>
                    <div className="text-[11px] font-semibold text-slate-600">Valides à importer</div>
                  </div>
                  <div className="rounded-[5px] border border-[#D8DEE6] border-t-[3px] border-t-amber-500 bg-white p-3 text-center">
                    <div className="text-xl font-extrabold text-amber-700">{importPreview.duplicate_count}</div>
                    <div className="text-[11px] font-semibold text-slate-600">Doublons ignorés</div>
                  </div>
                  <div className="rounded-[5px] border border-[#D8DEE6] border-t-[3px] border-t-red-600 bg-white p-3 text-center">
                    <div className="text-xl font-extrabold text-red-700">{importPreview.error_count}</div>
                    <div className="text-[11px] font-semibold text-slate-600">Erreurs détectées</div>
                  </div>
                </div>

                {/* Mobile Card View (< md) */}
                <div className="space-y-2 md:hidden">
                  {importPreview.rows.slice(0, 60).map((row: any) => (
                    <div
                      key={row.row_number}
                      className={`rounded-[6px] border border-[#D8DEE6] p-3 text-xs space-y-1.5 ${
                        row.status === 'ERROR'
                          ? 'bg-red-50/60 border-red-200'
                          : row.status === 'DUPLICATE'
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          Ligne #{row.row_number}
                        </span>
                        <Badge variant={row.status === 'VALID' ? 'green' : row.status === 'DUPLICATE' ? 'amber' : 'red'}>
                          {row.status === 'VALID' ? 'Valide' : row.status === 'DUPLICATE' ? 'Doublon' : 'Erreur'}
                        </Badge>
                      </div>
                      <div className="text-[#1E2D44] leading-snug">
                        {importPreview.kind === 'groups_topics' && (
                          <span>
                            <strong>{row.normalized.project_title || '—'}</strong> ·{' '}
                            {row.normalized.students || `${row.normalized.student1_name || ''}${row.normalized.student2_name ? ` & ${row.normalized.student2_name}` : ''}`}{' '}
                            · <span className="text-slate-500">{row.normalized.domain}</span>
                          </span>
                        )}
                        {importPreview.kind === 'students' && (
                          <span>
                            <strong>{row.normalized.full_name || '—'}</strong> · {row.normalized.student_number || '—'} · {row.normalized.email || '—'}
                          </span>
                        )}
                        {importPreview.kind === 'professors' && (
                          <span>
                            <strong>{row.normalized.full_name || '—'}</strong> · {row.normalized.email || '—'} · {row.normalized.academic_specialization}
                          </span>
                        )}
                        {importPreview.kind === 'topics' && (
                          <span>
                            <strong>{row.normalized.title || '—'}</strong> ·{' '}
                            <span className="text-slate-500">{row.normalized.domain || 'Informatique'}</span>
                          </span>
                        )}
                        {importPreview.kind === 'rooms' && (
                          <span>
                            <strong>{row.normalized.name || '—'}</strong> · Capacité {row.normalized.capacity}
                          </span>
                        )}
                      </div>
                      {row.message && (
                        <div className="text-[11px] text-slate-600 border-t border-slate-200/60 pt-1">
                          {row.message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-[5px] border border-[#D8DEE6]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-16 font-semibold">Ligne</th>
                        <th className="p-2.5 w-28 font-semibold">État</th>
                        <th className="p-2.5 font-semibold">Données détectées</th>
                        <th className="p-2.5 font-semibold">Diagnostic</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {importPreview.rows.slice(0, 60).map((row: any) => (
                        <tr
                          key={row.row_number}
                          className={
                            row.status === 'ERROR'
                              ? 'bg-red-50/50 hover:bg-red-50'
                              : row.status === 'DUPLICATE'
                              ? 'bg-amber-50/50 hover:bg-amber-50'
                              : 'bg-white hover:bg-[#F8FAFC]'
                          }
                        >
                          <td className="p-2.5 font-mono text-slate-500">#{row.row_number}</td>
                          <td className="p-2.5">
                            <Badge variant={row.status === 'VALID' ? 'green' : row.status === 'DUPLICATE' ? 'amber' : 'red'}>
                              {row.status === 'VALID' ? 'Valide' : row.status === 'DUPLICATE' ? 'Doublon' : 'Erreur'}
                            </Badge>
                          </td>
                          <td className="p-2.5 text-[#1E2D44]">
                            {importPreview.kind === 'groups_topics' && (
                              <span>
                                <strong>{row.normalized.project_title || '—'}</strong> ·{' '}
                                {row.normalized.students || `${row.normalized.student1_name || ''}${row.normalized.student2_name ? ` & ${row.normalized.student2_name}` : ''}`}{' '}
                                · <span className="text-slate-500">{row.normalized.domain}</span>
                                {row.normalized.level && (
                                  <Badge variant={row.normalized.level === 'L3' ? 'amber' : 'navy'} className="ml-1.5">
                                    {row.normalized.level}
                                  </Badge>
                                )}
                              </span>
                            )}
                            {importPreview.kind === 'students' && (
                              <span>
                                <strong>{row.normalized.full_name || '—'}</strong> · {row.normalized.student_number || '—'} · {row.normalized.email || '—'}
                              </span>
                            )}
                            {importPreview.kind === 'professors' && (
                              <span>
                                <strong>{row.normalized.full_name || '—'}</strong> · {row.normalized.email || '—'} · {row.normalized.academic_specialization}
                              </span>
                            )}
                            {importPreview.kind === 'topics' && (
                              <span>
                                <strong>{row.normalized.title || '—'}</strong> ·{' '}
                                <span className="text-slate-500">{row.normalized.domain || 'Informatique'}</span>
                                {row.normalized.professor_email && <span> · {row.normalized.professor_email}</span>}
                              </span>
                            )}
                            {importPreview.kind === 'rooms' && (
                              <span>
                                <strong>{row.normalized.name || '—'}</strong> · Capacité {row.normalized.capacity}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-slate-600">{row.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-slate-600">
                    {importPreview.rows.length > 60 && (
                      <span>Affichage des 60 premières lignes sur {importPreview.rows.length} au total</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" disabled={confirmingImport} onClick={onCancelImport}>
                      Annuler
                    </Button>
                    <Button disabled={confirmingImport || importPreview.valid_count === 0} onClick={onConfirmImport}>
                      <CheckCircle2 className="h-4 w-4" />
                      {confirmingImport ? 'Importation...' : `Confirmer l'import (${importPreview.valid_count})`}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Section 3: Documents & Archives */}
      {reportsSubTab === 'documents' && (
        <Card
          title={`Bibliothèque & Archives (${filteredDocs.length})`}
          actions={
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
              <select
                aria-label="Filtrer par catégorie"
                value={docFilterCat}
                onChange={(e) => onDocFilterCatChange(e.target.value)}
                className="input-field w-full sm:w-auto text-xs py-1.5"
              >
                <option value="ALL">Toutes les catégories</option>
                <option value="ACADEMIC_GUIDE">Guide PFE</option>
                <option value="REGULATION">Règlement</option>
                <option value="TEMPLATE">Modèle officiel</option>
                <option value="DEFENSE_DOC">Soutenance</option>
                <option value="EVALUATION_FORM">Grille / PV</option>
                <option value="ARCHIVE">Archive académique</option>
              </select>
              <Button
                size="sm"
                variant={showPublishDocForm ? 'secondary' : 'primary'}
                onClick={() => setShowPublishDocForm((v) => !v)}
              >
                {showPublishDocForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Annuler
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Publier un document
                  </>
                )}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            {showPublishDocForm && (
              <form
                onSubmit={onUploadDeptDoc}
                className="grid gap-3 rounded-[5px] border border-[#BFE4F7] bg-[#F8FAFC] p-4 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="label-field">Titre <span className="text-red-600">*</span></label>
                  <input
                    required
                    minLength={3}
                    value={newDocTitle}
                    onChange={(e) => onNewDocTitleChange(e.target.value)}
                    placeholder="Ex. Guide PFE 2026/2027"
                    className="input-field bg-white text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label-field">Catégorie</label>
                  <select
                    value={newDocCat}
                    onChange={(e) => onNewDocCatChange(e.target.value)}
                    className="input-field bg-white text-xs"
                  >
                    <option value="ACADEMIC_GUIDE">Guide PFE</option>
                    <option value="REGULATION">Règlement</option>
                    <option value="TEMPLATE">Modèle officiel</option>
                    <option value="DEFENSE_DOC">Soutenance</option>
                    <option value="EVALUATION_FORM">Grille / PV</option>
                    <option value="ARCHIVE">Archive académique</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label-field">Année</label>
                  <input
                    value={newDocYear}
                    onChange={(e) => onNewDocYearChange(e.target.value)}
                    placeholder="2026/2027"
                    className="input-field bg-white text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label-field">Accès</label>
                  <select
                    value={newDocVis}
                    onChange={(e) => onNewDocVisChange(e.target.value as any)}
                    className="input-field bg-white text-xs"
                  >
                    <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                    <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                    <option value="ADMIN_ONLY">Administration uniquement</option>
                  </select>
                </div>
                <div className="sm:col-span-9">
                  <label className="label-field">Fichier (PDF, DOCX, XLSX, CSV) <span className="text-red-600">*</span></label>
                  <input
                    key={docInputKey}
                    type="file"
                    required
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.pptx,.txt"
                    onChange={(e) => onNewDocFileChange(e.target.files?.[0] || null)}
                    className="input-field bg-white py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-[#EBF6FC] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#1E75AD]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" disabled={uploadingDeptDoc} className="w-full">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDeptDoc ? 'Envoi...' : 'Publier'}
                  </Button>
                </div>
              </form>
            )}

            {filteredDocs.length === 0 ? (
              <EmptyState
                title="Aucun document dans cette catégorie"
                description="Cliquez sur « Publier un document » pour ajouter un guide, modèle ou document d'archive."
              />
            ) : (
              <>
                {/* Mobile Card View (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {filteredDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="univ-card-hover rounded-[6px] border border-[#CFD9E6] bg-white p-3.5 text-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#21385C] leading-snug">{doc.title}</span>
                            <Badge variant="navy">v{doc.version_number}</Badge>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 break-all">
                            {doc.file_name} · {formatBytes(doc.file_size_bytes)}
                          </div>
                        </div>
                        <Badge variant="teal">{doc.category_label}</Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                        <span>{doc.academic_year}</span>
                        <span>
                          {doc.uploaded_by_name} · {new Date(doc.created_at).toLocaleDateString('fr-FR')}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                        <select
                          aria-label={`Visibilité de ${doc.title}`}
                          value={doc.visibility}
                          onChange={(e) => onChangeDeptDocVis(doc.id, e.target.value as any)}
                          className="input-field py-1.5 text-[11px] flex-1"
                        >
                          <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                          <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                          <option value="ADMIN_ONLY">Admin uniquement</option>
                        </select>
                        <Button size="sm" variant="secondary" onClick={() => downloadDepartmentDoc(doc)}>
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => onDeleteDeptDoc(doc.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5">Document</th>
                        <th className="p-2.5">Catégorie &amp; Année</th>
                        <th className="p-2.5">Accès</th>
                        <th className="p-2.5">Publié par</th>
                        <th className="p-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {filteredDocs.map((doc, idx) => (
                        <tr key={doc.id} className={idx % 2 === 0 ? 'bg-[#EFEFEF]/50' : 'bg-white'}>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#21385C]">{doc.title}</span>
                              <Badge variant="navy">v{doc.version_number}</Badge>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {doc.file_name} · {formatBytes(doc.file_size_bytes)}
                            </div>
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <Badge variant="teal">{doc.category_label}</Badge>
                            <div className="mt-1 text-[11px] text-slate-500">{doc.academic_year}</div>
                          </td>
                          <td className="p-2.5">
                            <select
                              aria-label={`Visibilité de ${doc.title}`}
                              value={doc.visibility}
                              onChange={(e) => onChangeDeptDocVis(doc.id, e.target.value as any)}
                              className="input-field py-1 text-[11px] max-w-[180px]"
                            >
                              <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                              <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                              <option value="ADMIN_ONLY">Admin uniquement</option>
                            </select>
                          </td>
                          <td className="p-2.5 text-slate-600 whitespace-nowrap">
                            <div>{doc.uploaded_by_name}</div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(doc.created_at).toLocaleDateString('fr-FR')}
                            </div>
                          </td>
                          <td className="p-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button size="sm" variant="secondary" onClick={() => downloadDepartmentDoc(doc)}>
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => onDeleteDeptDoc(doc.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-red-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
};
