import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Download,
  FolderKanban,
  GraduationCap,
  Upload,
  Users,
} from 'lucide-react';
import { Badge, Button, Card } from '../../../../components/ui';

export type ImportKind = 'students' | 'professors' | 'topics' | 'rooms' | 'groups_topics';

const IMPORT_OPTIONS: { id: ImportKind; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    id: 'groups_topics',
    label: 'Groupes, Projets & Encadrants',
    desc: 'Affectations complètes en un fichier',
    icon: <FolderKanban className="h-3.5 w-3.5" />,
  },
  {
    id: 'students',
    label: 'Étudiants (L3 / M2)',
    desc: 'Matricules, noms, parcours',
    icon: <GraduationCap className="h-3.5 w-3.5" />,
  },
  {
    id: 'professors',
    label: 'Enseignants',
    desc: 'Spécialités et capacités',
    icon: <Users className="h-3.5 w-3.5" />,
  },
  {
    id: 'topics',
    label: 'Sujets PFE',
    desc: 'Catalogue des propositions',
    icon: <BookOpen className="h-3.5 w-3.5" />,
  },
  {
    id: 'rooms',
    label: 'Salles de soutenance',
    desc: 'Locaux et capacités',
    icon: <Building2 className="h-3.5 w-3.5" />,
  },
];

interface Props {
  importKind: ImportKind;
  importPreview: any;
  previewingImport: boolean;
  confirmingImport: boolean;
  onImportKindChange: (kind: ImportKind) => void;
  onPreviewImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPreviewImportRawFile?: (file: File) => void;
  onConfirmImport: () => void;
  onCancelImport: () => void;
  onDownloadCsv: (path: string, filename: string) => void;
}

export const ImportSection: React.FC<Props> = ({
  importKind,
  importPreview,
  previewingImport,
  confirmingImport,
  onImportKindChange,
  onPreviewImportFile,
  onPreviewImportRawFile,
  onConfirmImport,
  onCancelImport,
  onDownloadCsv,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VALID' | 'DUPLICATE' | 'ERROR'>('ALL');
  const selectedImportMeta = IMPORT_OPTIONS.find((o) => o.id === importKind) || IMPORT_OPTIONS[0];

  const filteredRows = useMemo(() => {
    const rows = importPreview?.rows || [];
    if (statusFilter === 'ALL') return rows;
    return rows.filter((r: any) => r.status === statusFilter);
  }, [importPreview, statusFilter]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (previewingImport) return;
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && onPreviewImportRawFile) {
      setStatusFilter('ALL');
      onPreviewImportRawFile(droppedFile);
    }
  };

  return (
    <div className="space-y-4">
      <Card title="Importer des données en masse (Excel / CSV)">
        <div className="space-y-4">
          {/* Compact 1-Row Import Type Pills */}
          <div>
            <div className="label-field mb-1.5">1. Type de données à importer</div>
            <div className="flex flex-wrap gap-2">
              {IMPORT_OPTIONS.map((opt) => {
                const selected = importKind === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.desc}
                    onClick={() => onImportKindChange(opt.id)}
                    className={`inline-flex items-center gap-1.5 rounded-[5px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                        : 'border-[#DCE3EC] bg-[#F8FAFC] text-[#21385C] hover:border-[#2E8BC0] hover:bg-white'
                    }`}
                  >
                    <span className={selected ? 'text-white/90' : 'text-[#3D4D6B]'}>{opt.icon}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drag & Drop Upload Zone + Official Templates */}
          <div className="grid gap-3 lg:grid-cols-12">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`lg:col-span-7 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-dashed px-4 py-3.5 transition-colors ${
                isDragging
                  ? 'border-[#3D4D6B] bg-[#F1F5F9]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-white border border-[#DCE3EC] text-[#3D4D6B]">
                  <Upload className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#21385C] truncate">
                    2. Glissez-déposez ou sélectionnez — {selectedImportMeta.label}
                  </div>
                  <div className="text-[11px] text-[#2E415B]">
                    Formats : <strong>.xlsx, .xlsm, .csv</strong> · vérification avant validation
                  </div>
                </div>
              </div>
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] bg-[#2E8BC0] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#2374A3] transition-colors">
                <Upload className="h-3.5 w-3.5" />
                {previewingImport ? 'Analyse...' : 'Parcourir'}
                <input
                  type="file"
                  accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  disabled={previewingImport}
                  onChange={(e) => {
                    setStatusFilter('ALL');
                    onPreviewImportFile(e);
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="lg:col-span-5 flex flex-wrap items-center justify-between gap-2.5 rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3.5">
              <div className="text-xs">
                <div className="font-bold text-[#21385C]">Modèles officiels</div>
                <div className="text-[11px] text-[#2E415B]">Colonnes prêtes à remplir</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadCsv(`/reporting/templates/${importKind}.xlsx`, `modele_import_${importKind}.xlsx`)
                  }
                >
                  <Download className="h-3.5 w-3.5" /> .xlsx
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadCsv(`/reporting/templates/${importKind}.csv`, `modele_import_${importKind}.csv`)
                  }
                >
                  <Download className="h-3.5 w-3.5" /> .csv
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Filterable Import Preview */}
      {importPreview && (
        <Card
          title={`Aperçu avant import · ${importPreview.filename}`}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Tous (${importPreview.rows.length})` },
                  { id: 'VALID', label: `Valides (${importPreview.valid_count})` },
                  { id: 'DUPLICATE', label: `Doublons (${importPreview.duplicate_count})` },
                  { id: 'ERROR', label: `Erreurs (${importPreview.error_count})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`rounded-[4px] border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    statusFilter === f.id
                      ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                      : 'border-[#CFD9E6] bg-[#F8FAFC] text-[#21385C] hover:bg-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-4">
            {/* Mobile Cards */}
            <div className="space-y-2 md:hidden">
              {filteredRows.slice(0, 60).map((row: any) => (
                <div
                  key={row.row_number}
                  className={`rounded-[6px] border border-[#CFD9E6] p-3 text-xs space-y-1.5 ${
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

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-[5px] border border-[#CFD9E6]">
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
                  {filteredRows.slice(0, 60).map((row: any) => (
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
                {filteredRows.length > 60 && (
                  <span>Affichage des 60 premières lignes sur {filteredRows.length}</span>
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
  );
};
