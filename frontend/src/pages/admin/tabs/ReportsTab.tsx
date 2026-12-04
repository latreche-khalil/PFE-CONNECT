import React from 'react';
import { Download, Upload } from 'lucide-react';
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

export const ReportsTab: React.FC<Props> = ({
  reportsSubTab, importKind, importPreview, previewingImport, confirmingImport,
  deptDocs, docFilterCat, newDocTitle, newDocCat, newDocYear, newDocVis,
  docInputKey, uploadingDeptDoc, acadYear, projects, professors,
  onSubTabChange, onImportKindChange, onPreviewImportFile, onConfirmImport, onCancelImport,
  onUploadDeptDoc, onChangeDeptDocVis, onDeleteDeptDoc, onDocFilterCatChange,
  onNewDocTitleChange, onNewDocCatChange, onNewDocYearChange, onNewDocVisChange,
  onNewDocFileChange, onDownloadCsv,
}) => {
  const filteredDocs = deptDocs.filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat);

  return (
    <div className="space-y-5">
      {/* Sub-tab switcher */}
      <div className="flex flex-wrap gap-2 border-b border-[#D8DEE6] pb-3">
        {[
          { id: 'exports' as const, label: 'Exports' },
          { id: 'import' as const, label: 'Import Excel / CSV' },
          { id: 'documents' as const, label: `Documents & Archives (${deptDocs.length})` },
        ].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onSubTabChange(st.id)}
            className={`rounded-[5px] px-3.5 py-2 text-xs font-semibold transition-colors ${
              reportsSubTab === st.id
                ? 'bg-[#374A67] text-white shadow-sm'
                : 'border border-[#D8DEE6] bg-white text-[#374A67] hover:bg-slate-50'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* Exports */}
      {reportsSubTab === 'exports' && (
        <div className="space-y-5">
          <Card title="📊 Exports et Rapports">
            <div className="space-y-4">
              {/* Main Export Card */}
              <div className="rounded-lg border-2 border-[#B6D4FE] bg-gradient-to-br from-[#EFF6FF] via-white to-[#EFF6FF]/30 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="rounded-md bg-[#0D6EFD]/10 p-2">
                        <svg className="h-5 w-5 text-[#0D6EFD]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-bold text-base text-[#2C4B7C]">État Complet des Projets PFE</h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Projets, encadrements, étudiants et charge des enseignants
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <Badge variant="navy" className="font-semibold">
                        {projects.length} Projets
                      </Badge>
                      <Badge variant="green" className="font-semibold">
                        {professors.length} Enseignants
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button 
                    onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=ALL', 'etat_projets_pfe_complet_L3_M2.xlsx')}
                    className="shadow-md"
                  >
                    <Download className="h-4 w-4" /> 
                    <span>Export Complet (L3 + M2)</span>
                  </Button>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=L3', 'etat_projets_pfe_L3.xlsx')}
                  >
                    <Download className="h-3.5 w-3.5" /> 
                    <span>Licence 3 uniquement</span>
                  </Button>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=M2', 'etat_projets_pfe_M2.xlsx')}
                  >
                    <Download className="h-3.5 w-3.5" /> 
                    <span>Master 2 uniquement</span>
                  </Button>
                </div>
              </div>

              {/* Additional Reports Grid */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Planning Export */}
                <div className="group rounded-lg border border-[#D8DEE6] bg-white p-4 hover:border-[#0D6EFD] hover:shadow-md transition-all">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="rounded-md bg-purple-100 p-2 group-hover:bg-purple-200 transition-colors">
                      <svg className="h-5 w-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-[#2C4B7C] mb-1">Planning des Soutenances</h4>
                      <p className="text-xs text-slate-600">Dates, salles, projets et jurys</p>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}
                    className="w-full"
                  >
                    <Download className="h-3.5 w-3.5" /> Télécharger Excel
                  </Button>
                </div>

                {/* PV Notes Export */}
                <div className="group rounded-lg border border-[#D8DEE6] bg-white p-4 hover:border-[#0D6EFD] hover:shadow-md transition-all">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="rounded-md bg-green-100 p-2 group-hover:bg-green-200 transition-colors">
                      <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-[#2C4B7C] mb-1">Procès-Verbal des Notes</h4>
                      <p className="text-xs text-slate-600">Notes finales, mentions et validation</p>
                    </div>
                  </div>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}
                    className="w-full"
                  >
                    <Download className="h-3.5 w-3.5" /> Télécharger Excel
                  </Button>
                </div>

                {/* Year Info Card */}
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-blue-100 p-2">
                      <svg className="h-5 w-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-blue-900 mb-1">Année académique</h4>
                      <p className="text-xs text-blue-700 mb-2">{acadYear || '2026/2027'}</p>
                      <p className="text-xs text-blue-600">
                        Les exports incluent toutes les données de l'année en cours
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Import */}
      {reportsSubTab === 'import' && (
        <div className="space-y-5">
          <Card title="Importer des données en masse">
            <div className="space-y-5">
              {/* Type Selection */}
              <div>
                <label className="label-field mb-2">Type de données à importer</label>
                <select
                  value={importKind}
                  onChange={(e) => { onImportKindChange(e.target.value as ImportKind); }}
                  className="input-field max-w-md"
                >
                  <option value="groups_topics">📋 Groupes, Projets &amp; Encadrants</option>
                  <option value="students">🎓 Étudiants (L3 / M2)</option>
                  <option value="professors">👨‍🏫 Enseignants</option>
                  <option value="topics">💡 Sujets PFE</option>
                  <option value="rooms">🏢 Salles de soutenance</option>
                </select>
              </div>

              {/* Import Area */}
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Upload Section */}
                <div className="rounded-lg border-2 border-dashed border-[#B6D4FE] bg-gradient-to-br from-[#EFF6FF] to-white p-6">
                  <div className="flex flex-col items-center justify-center gap-4 text-center">
                    <div className="rounded-full bg-[#0D6EFD]/10 p-4">
                      <Upload className="h-8 w-8 text-[#0D6EFD]" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-[#2C4B7C] mb-1">
                        Importer un fichier Excel ou CSV
                      </h3>
                      <p className="text-xs text-slate-600">
                        Formats acceptés : .xlsx, .xlsm, .csv
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#0B5ED7] transition-colors">
                      <Upload className="h-4 w-4" />
                      {previewingImport ? 'Analyse en cours...' : 'Sélectionner un fichier'}
                      <input
                        type="file"
                        accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        disabled={previewingImport}
                        onChange={onPreviewImportFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Templates Section */}
                <div className="rounded-lg border border-[#D8DEE6] bg-white p-6">
                  <div className="flex flex-col h-full">
                    <div className="mb-4">
                      <h3 className="font-bold text-sm text-[#2C4B7C] mb-1">
                        📥 Télécharger un modèle
                      </h3>
                      <p className="text-xs text-slate-600">
                        Utilisez nos modèles pré-formatés pour préparer vos données
                      </p>
                    </div>
                    <div className="flex-1 flex flex-col justify-center space-y-3">
                      <Button 
                        size="sm" 
                        variant="secondary" 
                        onClick={() => onDownloadCsv(`/reporting/templates/${importKind}.xlsx`, `modele_import_${importKind}.xlsx`)}
                        className="w-full justify-center"
                      >
                        <Download className="h-4 w-4" /> 
                        <span>Modèle Excel (.xlsx)</span>
                      </Button>
                      <Button 
                        size="sm" 
                        variant="secondary" 
                        onClick={() => onDownloadCsv(`/reporting/templates/${importKind}.csv`, `modele_import_${importKind}.csv`)}
                        className="w-full justify-center"
                      >
                        <Download className="h-4 w-4" /> 
                        <span>Modèle CSV (.csv)</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Info Box */}
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
                <div className="flex gap-3">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="text-xs text-blue-800">
                    <p className="font-semibold mb-1">💡 Conseils pour l'import</p>
                    <ul className="list-disc list-inside space-y-0.5 text-blue-700">
                      <li>Téléchargez d'abord le modèle pour voir le format attendu</li>
                      <li>Respectez les noms de colonnes et l'ordre indiqué</li>
                      <li>Les doublons seront automatiquement détectés et ignorés</li>
                      <li>Vous pourrez prévisualiser les données avant confirmation</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {importPreview && (
            <Card
              title={
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-green-100 p-2">
                    <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  </div>
                  <div>
                    <span className="font-bold text-sm">Aperçu avant import</span>
                    <span className="text-xs text-slate-600 ml-2">· {importPreview.filename}</span>
                  </div>
                </div>
              }
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="green" className="text-sm font-semibold">
                    ✓ {importPreview.valid_count} Valides
                  </Badge>
                  {importPreview.duplicate_count > 0 && (
                    <Badge variant="amber" className="text-sm font-semibold">
                      ⚠ {importPreview.duplicate_count} Doublons
                    </Badge>
                  )}
                  {importPreview.error_count > 0 && (
                    <Badge variant="red" className="text-sm font-semibold">
                      ✗ {importPreview.error_count} Erreurs
                    </Badge>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                {/* Summary Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-center">
                    <div className="text-2xl font-bold text-green-700">{importPreview.valid_count}</div>
                    <div className="text-xs text-green-600 font-medium">Enregistrements valides</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-center">
                    <div className="text-2xl font-bold text-amber-700">{importPreview.duplicate_count}</div>
                    <div className="text-xs text-amber-600 font-medium">Doublons ignorés</div>
                  </div>
                  <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-center">
                    <div className="text-2xl font-bold text-red-700">{importPreview.error_count}</div>
                    <div className="text-xs text-red-600 font-medium">Erreurs détectées</div>
                  </div>
                </div>

                {/* Data Table */}
                <div className="overflow-x-auto rounded-lg border border-[#D8DEE6] shadow-sm">
                  <table className="w-full border-collapse text-left text-xs">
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
                            row.status === 'ERROR' ? 'bg-red-50/50 hover:bg-red-50'
                            : row.status === 'DUPLICATE' ? 'bg-amber-50/50 hover:bg-amber-50'
                            : 'bg-white hover:bg-slate-50'
                          }
                        >
                          <td className="p-2.5 font-mono text-slate-500">#{row.row_number}</td>
                          <td className="p-2.5">
                            <Badge variant={row.status === 'VALID' ? 'green' : row.status === 'DUPLICATE' ? 'amber' : 'red'}>
                              {row.status === 'VALID' ? '✓ Valide' : row.status === 'DUPLICATE' ? '⚠ Doublon' : '✗ Erreur'}
                            </Badge>
                          </td>
                          <td className="p-2.5 text-[#223247]">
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
                                {row.normalized.professor_email && (
                                  <span> · {row.normalized.professor_email}</span>
                                )}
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
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-slate-600">
                    {importPreview.rows.length > 60 && (
                      <span>Affichage des 60 premières lignes sur {importPreview.rows.length} total</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      variant="secondary" 
                      disabled={confirmingImport} 
                      onClick={onCancelImport}
                      className="min-w-[100px]"
                    >
                      Annuler
                    </Button>
                    <Button 
                      disabled={confirmingImport || importPreview.valid_count === 0} 
                      onClick={onConfirmImport}
                      className="min-w-[180px] shadow-md"
                    >
                      {confirmingImport ? (
                        <>
                          <svg className="animate-spin h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Importation en cours...
                        </>
                      ) : (
                        <>✓ Confirmer l'import ({importPreview.valid_count})</>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Documents */}
      {reportsSubTab === 'documents' && (
        <div className="space-y-5">
          <Card title="Publier un document ou une archive">
            <form onSubmit={onUploadDeptDoc} className="grid gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-4">
                <label className="label-field">Titre *</label>
                <input required minLength={3} value={newDocTitle}
                  onChange={(e) => onNewDocTitleChange(e.target.value)}
                  placeholder="Ex. Guide PFE 2026/2027" className="input-field" />
              </div>
              <div className="sm:col-span-3">
                <label className="label-field">Catégorie</label>
                <select value={newDocCat} onChange={(e) => onNewDocCatChange(e.target.value)} className="input-field">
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
                <input value={newDocYear} onChange={(e) => onNewDocYearChange(e.target.value)}
                  placeholder="2026/2027" className="input-field" />
              </div>
              <div className="sm:col-span-3">
                <label className="label-field">Accès</label>
                <select value={newDocVis} onChange={(e) => onNewDocVisChange(e.target.value as any)} className="input-field">
                  <option value="ALL_USERS">Étudiants &amp; Enseignants</option>
                  <option value="PROFESSORS_ONLY">Enseignants &amp; Admin</option>
                  <option value="ADMIN_ONLY">Administration uniquement</option>
                </select>
              </div>
              <div className="sm:col-span-9">
                <label className="label-field">Fichier (PDF, DOCX, XLSX, CSV) *</label>
                <input
                  key={docInputKey} type="file" required
                  accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.pptx,.txt"
                  onChange={(e) => onNewDocFileChange(e.target.files?.[0] || null)}
                  className="input-field py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-[#EFF6FF] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#0D6EFD]"
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={uploadingDeptDoc} className="w-full">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingDeptDoc ? 'Envoi...' : 'Publier'}
                </Button>
              </div>
            </form>
          </Card>

          <Card
            title={`Bibliothèque & Archives (${filteredDocs.length})`}
            actions={
              <select aria-label="Filtrer par catégorie" value={docFilterCat}
                onChange={(e) => onDocFilterCatChange(e.target.value)}
                className="input-field w-auto text-xs py-1.5">
                <option value="ALL">Toutes les catégories</option>
                <option value="ACADEMIC_GUIDE">Guide PFE</option>
                <option value="REGULATION">Règlement</option>
                <option value="TEMPLATE">Modèle officiel</option>
                <option value="DEFENSE_DOC">Soutenance</option>
                <option value="EVALUATION_FORM">Grille / PV</option>
                <option value="ARCHIVE">Archive académique</option>
              </select>
            }
          >
            {filteredDocs.length === 0 ? (
              <EmptyState title="Aucun document dans cette catégorie" description="Publiez un guide, modèle ou document d'archive ci-dessus." />
            ) : (
              <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                <table className="w-full border-collapse text-left text-xs">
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
                            <span className="font-semibold text-[#2C4B7C]">{doc.title}</span>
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
                              <span className="text-red-600 text-xs">✕</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
