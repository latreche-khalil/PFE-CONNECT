import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileText } from 'lucide-react';
import { api } from '../api/client';
import { Button, Card } from './ui';

export interface DepartmentDocItem {
  id: number;
  title: string;
  category: string;
  category_label: string;
  academic_year: string;
  visibility: 'ALL_USERS' | 'PROFESSORS_ONLY' | 'ADMIN_ONLY';
  visibility_label: string;
  version_number: number;
  file_name: string;
  file_size_bytes: number;
  notes: string;
  uploaded_by_name: string;
  created_at: string;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export async function downloadDepartmentDoc(doc: DepartmentDocItem): Promise<void> {
  const res = await api.get(`/documents/${doc.id}/download`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  try {
    link.href = url;
    link.setAttribute('download', doc.file_name || `document_${doc.id}`);
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }
}

export const DepartmentDocumentsCard: React.FC<{ defaultExpanded?: boolean }> = ({
  defaultExpanded = false,
}) => {
  const [docs, setDocs] = useState<DepartmentDocItem[]>([]);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);

  useEffect(() => {
    let active = true;
    api
      .get<DepartmentDocItem[]>('/documents')
      .then((res) => {
        if (active) setDocs(res.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (docs.length === 0) return null;

  const handleDownload = async (doc: DepartmentDocItem) => {
    setDownloadingId(doc.id);
    try {
      await downloadDepartmentDoc(doc);
    } catch {
      // Handled gracefully without crashing UI
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Card
      title={`Documents officiels & Modèles (${docs.length})`}
      actions={
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-[5px] border border-[#D8DEE6] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#21385C] hover:bg-slate-100 transition-colors"
        >
          {expanded ? (
            <>
              Masquer <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Afficher ({docs.length}) <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      }
    >
      {!expanded ? (
        <p className="text-xs text-slate-500">
          Guides PFE, modèles de mémoire et documents officiels du département disponibles au téléchargement.
        </p>
      ) : (
      <div className="divide-y divide-slate-200">
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#1E75AD]" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#21385C]">{doc.title}</span>
                  <span className="text-[11px] text-slate-500">
                    · {doc.category_label} · v{doc.version_number} ({doc.academic_year})
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {doc.file_name} · {formatBytes(doc.file_size_bytes)}
                </div>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={downloadingId === doc.id}
              onClick={() => handleDownload(doc)}
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingId === doc.id ? '...' : 'Télécharger'}
            </Button>
          </div>
        ))}
      </div>
      )}
    </Card>
  );
};
