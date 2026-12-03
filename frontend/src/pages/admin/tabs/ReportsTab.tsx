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
  newDocFile, docInputKey, uploadingDeptDoc, acadYear, projects, professors,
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
        <Card title="Exports du département">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[#B6D4FE] bg-[#EFF6FF]/60 p-4">
              <div>
                <div className="font-bold text-sm text-[#2C4B7C]">Projets PFE (L3 &amp; M2) + Charge enseignants</div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {projects.length} projets · {professors.length} enseignants
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=ALL', 'etat_projets_pfe_complet_L3_M2.xlsx')}>
                  <Download className="h-4 w-4" /> Tout exporter (L3 + M2)
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=L3', 'etat_projets_pfe_L3.xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Licence 3
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onDownloadCsv('/reporting/all-projects-complete.xlsx?level=M2', 'etat_projets_pfe_M2.xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Master 2
                </Button>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#2C4B7C]">Planning des soutenances</div>
                  <div className="mt-0.5 text-xs text-slate-600">Dates, salles, projets et jurys</div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onDownloadCsv('/reporting/schedule.xlsx', 'planning_soutenances_pfe.xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Télécharger
                </Button>
              </div>
              <div className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#2C4B7C]">Procès-verbal des notes</div>
                  <div className="mt-0.5 text-xs text-slate-600">Notes finales, mentions et validation</div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onDownloadCsv('/reporting/grades.xlsx', 'pv_notes_soutenances_pfe.xlsx')}>
                  <Download className="h-3.5 w-3.5" /> Télécharger
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Import */}
      {reportsSubTab === 'import' && (
        <div className="space-y-5">
          <Card title="Importer un fichier Excel ou CSV">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px]">
                <label className="label-field">Type de données</label>
                <select
                  value={importKind}
                  onChange={(e) => { onImportKindChange(e.target.value as ImportKind); }}
                  className="input-field"
                >
                  <option value="groups_topics">Groupes, Projets &amp; Encadrants</option>
                  <option value="students">Étudiants (L3 / M2)</option>
                  <option value="professors">Enseignants</option>
                  <option value="topics">Sujets PFE</option>
                  <option value="rooms">Salles de soutenance</option>
                </select>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]">
                <Upload className="h-3.5 w-3.5" />
                {previewingImport ? 'Analyse...' : 'Choisir un fichier (.xlsx / .csv)'}
                <input
                  type="file"
                  accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  disabled={previewingImport}
                  onChange={onPreviewImportFile}
                  className="hidden"
                />
              </label>
              <Button size="sm" variant="secondary" onClick={() => onDownloadCsv(`/reporting/templates/${importKind}.csv`, `modele_import_${importKind}.csv`)}>
                <Download className="h-3.5 w-3.5" /> Modèle CSV
              </Button>
              <Button size="sm" variant="secondary" onClick={() => onDownloadCsv(`/reporting/templates/${importKind}.xlsx`, `modele_import_${importKind}.xlsx`)}>
                <Download className="h-3.5 w-3.5" /> Modèle Excel
              </Button>
            </div>
          </Card>

          {importPreview && (
            <Card
              title={`Aperçu avant import — ${importPreview.filename}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="green">Valides : {importPreview.valid_count}</Badge>
                  <Badge variant="amber">Doublons : {importPreview.duplicate_count}</Badge>
                  {importPreview.error_count > 0 && (
                    <Badge variant="red">Erreurs : {importPreview.error_count}</Badge>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                <div className="overflow-x-auto rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-16">Ligne</th>
                        <th className="p-2.5 w-28">État</th>
                        <th className="p-2.5">Données détectées</th>
                        <th className="p-2.5">Diagnostic</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {importPreview.rows.slice(0, 60).map((row: any) => (
                        <tr
                          key={row.row_number}
                          className={
                            row.status === 'ERROR' ? 'bg-red-50/50'
                            : row.status === 'DUPLICATE' ? 'bg-amber-50/50'
                            : 'bg-white'
                          }
                        >
                          <td className="p-2.5 font-mono text-slate-500">#{row.row_number}</td>
                          <td className="p-2.5">
                            <Badge variant={row.status === 'VALID' ? 'green' : row.status === 'DUPLICATE' ? 'amber' : 'red'}>
                              {row.status === 'VALID' ? 'Valide' : row.status === 'DUPLICATE' ? 'Doublon' : 'Erreur'}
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
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button size="sm" variant="secondary" disabled={confirmingImport} onClick={onCancelImport}>
                    Annuler
                  </Button>
                  <Button disabled={confirmingImport || importPreview.valid_count === 0} onClick={onConfirmImport}>
                    {confirmingImport ? 'Importation...' : `Confirmer l'import (${importPreview.valid_count})`}
                  </Button>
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
