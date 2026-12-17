import React from 'react';
import { FileSpreadsheet, FolderOpen, Upload } from 'lucide-react';
import { Badge } from '../../../components/ui';
import { DepartmentDocItem } from '../../../components/DepartmentDocumentsCard';
import { ExportsSection } from './reports/ExportsSection';
import { ImportKind, ImportSection } from './reports/ImportSection';
import { DocumentsSection } from './reports/DocumentsSection';

type ReportsSubTab = 'exports' | 'import' | 'documents';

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
  onPreviewImportRawFile?: (file: File) => void;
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
  reportsSubTab,
  importKind,
  importPreview,
  previewingImport,
  confirmingImport,
  deptDocs,
  docFilterCat,
  newDocTitle,
  newDocCat,
  newDocYear,
  newDocVis,
  docInputKey,
  uploadingDeptDoc,
  acadYear,
  projects,
  professors,
  onSubTabChange,
  onImportKindChange,
  onPreviewImportFile,
  onPreviewImportRawFile,
  onConfirmImport,
  onCancelImport,
  onUploadDeptDoc,
  onChangeDeptDocVis,
  onDeleteDeptDoc,
  onDocFilterCatChange,
  onNewDocTitleChange,
  onNewDocCatChange,
  onNewDocYearChange,
  onNewDocVisChange,
  onNewDocFileChange,
  onDownloadCsv,
}) => {
  const sectionTabs: {
    id: ReportsSubTab;
    label: string;
    badge: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'exports',
      label: 'Exports Excel',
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
      <div className="flex flex-col gap-2 rounded-[6px] border border-[#CFD9E6] bg-white p-2 lg:flex-row lg:items-center lg:justify-between">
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
                    ? 'bg-[#2E8BC0] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#2E415B] hover:bg-[#E2E8F0]'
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

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 lg:border-0 lg:pt-0">
          <Badge variant="navy">{projects.length} projets</Badge>
          <Badge variant="teal">{professors.length} enseignants</Badge>
        </div>
      </div>

      {reportsSubTab === 'exports' && (
        <ExportsSection acadYear={acadYear} onDownloadCsv={onDownloadCsv} />
      )}

      {reportsSubTab === 'import' && (
        <ImportSection
          importKind={importKind}
          importPreview={importPreview}
          previewingImport={previewingImport}
          confirmingImport={confirmingImport}
          onImportKindChange={onImportKindChange}
          onPreviewImportFile={onPreviewImportFile}
          onPreviewImportRawFile={onPreviewImportRawFile}
          onConfirmImport={onConfirmImport}
          onCancelImport={onCancelImport}
          onDownloadCsv={onDownloadCsv}
        />
      )}

      {reportsSubTab === 'documents' && (
        <DocumentsSection
          deptDocs={deptDocs}
          docFilterCat={docFilterCat}
          newDocTitle={newDocTitle}
          newDocCat={newDocCat}
          newDocYear={newDocYear}
          newDocVis={newDocVis}
          docInputKey={docInputKey}
          uploadingDeptDoc={uploadingDeptDoc}
          onUploadDeptDoc={onUploadDeptDoc}
          onChangeDeptDocVis={onChangeDeptDocVis}
          onDeleteDeptDoc={onDeleteDeptDoc}
          onDocFilterCatChange={onDocFilterCatChange}
          onNewDocTitleChange={onNewDocTitleChange}
          onNewDocCatChange={onNewDocCatChange}
          onNewDocYearChange={onNewDocYearChange}
          onNewDocVisChange={onNewDocVisChange}
          onNewDocFileChange={onNewDocFileChange}
        />
      )}
    </div>
  );
};
