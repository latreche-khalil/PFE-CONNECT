import React, { useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../../components/ui';
import {
  DepartmentDocItem,
  downloadDepartmentDoc,
  formatBytes,
} from '../../../../components/DepartmentDocumentsCard';

interface Props {
  deptDocs: DepartmentDocItem[];
  docFilterCat: string;
  newDocTitle: string;
  newDocCat: string;
  newDocYear: string;
  newDocVis: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY';
  docInputKey: number;
  uploadingDeptDoc: boolean;
  onUploadDeptDoc: (e: React.FormEvent) => void;
  onChangeDeptDocVis: (id: number, vis: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY') => void;
  onDeleteDeptDoc: (id: number) => void;
  onDocFilterCatChange: (v: string) => void;
  onNewDocTitleChange: (v: string) => void;
  onNewDocCatChange: (v: string) => void;
  onNewDocYearChange: (v: string) => void;
  onNewDocVisChange: (v: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY') => void;
  onNewDocFileChange: (f: File | null) => void;
}

export const DocumentsSection: React.FC<Props> = ({
  deptDocs,
  docFilterCat,
  newDocTitle,
  newDocCat,
  newDocYear,
  newDocVis,
  docInputKey,
  uploadingDeptDoc,
  onUploadDeptDoc,
  onChangeDeptDocVis,
  onDeleteDeptDoc,
  onDocFilterCatChange,
  onNewDocTitleChange,
  onNewDocCatChange,
  onNewDocYearChange,
  onNewDocVisChange,
  onNewDocFileChange,
}) => {
  const [showPublishDocForm, setShowPublishDocForm] = useState(false);
  const filteredDocs = deptDocs.filter((d) => docFilterCat === 'ALL' || d.category === docFilterCat);

  return (
    <Card
      title={`Documents officiels & Archives (${filteredDocs.length})`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrer par catégorie"
            value={docFilterCat}
            onChange={(e) => onDocFilterCatChange(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="ALL">Toutes catégories</option>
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
              <label className="label-field">
                Titre <span className="text-red-600">*</span>
              </label>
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
              <label className="label-field">
                Fichier (PDF, DOCX, XLSX, CSV) <span className="text-red-600">*</span>
              </label>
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
            description="Cliquez sur « Publier un document » pour ajouter un guide, modèle ou archive."
          />
        ) : (
          <>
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

            <div className="hidden md:block overflow-x-auto rounded-[4px] border border-[#CFD9E6]">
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
  );
};
