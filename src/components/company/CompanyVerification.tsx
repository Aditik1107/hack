import React, { useRef, useState } from 'react';
import {
  Clock,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { COMPANY_DOCUMENT_TYPES } from '@/data/options';
import {
  deleteCompanyDocument,
  getAuthorizedCompanyDocUrl,
  uploadCompanyDocument,
} from '@/services/companyService';
import { validateCompanyDocFile } from '@/services/storageService';
import type { CompanyDocument, CompanyProfile } from '@/types/company';
import { cn } from '@/utils/cn';

interface CompanyVerificationProps {
  mode: 'persisted' | 'draft';
  userId?: string;
  company?: CompanyProfile;
  documents: CompanyDocument[];
  onDocumentsChange?: (docs: CompanyDocument[]) => void;
  draftDoc?: { file: File; documentType: string } | null;
  onDraftDocChange?: (doc: { file: File; documentType: string } | null) => void;
}

export const CompanyVerification: React.FC<CompanyVerificationProps> = ({
  mode,
  userId,
  company,
  documents,
  onDocumentsChange,
  draftDoc,
  onDraftDocChange,
}) => {
  const { pushToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [docType, setDocType] = useState(COMPANY_DOCUMENT_TYPES[0]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);

  const status = company?.verification_status ?? 'pending';

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const err = validateCompanyDocFile(file);
    if (err) {
      pushToast({ title: 'Invalid File', description: err, variant: 'warning' });
      return;
    }

    if (mode === 'draft' || !userId || !company) {
      onDraftDocChange?.({ file, documentType: docType });
      pushToast({
        title: 'Document Attached',
        description: `${file.name} will be stored privately after verification.`,
        variant: 'info',
      });
      return;
    }

    setBusy(true);
    setProgress(15);
    const res = await uploadCompanyDocument({
      userId,
      companyId: company.id,
      documentType: docType,
      file,
      onProgress: setProgress,
    });
    setBusy(false);

    if (res.ok && res.data) {
      onDocumentsChange?.([res.data, ...documents]);
      pushToast({ title: 'Document Uploaded', description: res.message, variant: 'success' });
    } else {
      setProgress(0);
      pushToast({ title: 'Upload Failed', description: res.message, variant: 'warning' });
    }
  };

  const handleDelete = async (doc: CompanyDocument) => {
    if (!company) return;
    setBusy(true);
    const res = await deleteCompanyDocument(doc, company.id);
    setBusy(false);
    if (res.ok) {
      onDocumentsChange?.(documents.filter((d) => d.id !== doc.id));
      pushToast({ title: 'Document Deleted', variant: 'info' });
    } else {
      pushToast({ title: 'Delete Failed', description: res.message, variant: 'warning' });
    }
  };

  const handleView = async (doc: CompanyDocument) => {
    const res = await getAuthorizedCompanyDocUrl(doc.storage_path);
    if (res.ok && res.data) {
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } else {
      pushToast({ title: 'Unable to Open Document', description: res.message, variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Verification Status Banner */}
      <div className="glass-panel gradient-border-box rounded-3xl p-6 shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
                status === 'verified'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:bg-[#A8FFCB]/15 dark:text-[#A8FFCB]'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              )}
            >
              {status === 'verified' ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <Clock className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-text-main">
                Company Verification Status:{' '}
                <span className="capitalize">
                  {status === 'under_review' ? 'Under Review' : status}
                </span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">
                {status === 'verified'
                  ? 'Verified to publish live hiring campaigns.'
                  : 'Accounts start Pending Verification until reviewed.'}
              </p>
            </div>
          </div>

          <span
            className={cn(
              'rounded-full border px-3 py-1 font-mono text-xs font-semibold uppercase',
              status === 'verified'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-[#A8FFCB]'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-200'
            )}
          >
            {status === 'pending' ? 'Pending Verification' : status}
          </span>
        </div>
      </div>

      {/* Private Document Upload */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass">
        <h3 className="font-display text-base font-bold text-text-main">
          Optional Verification Document (Private)
        </h3>
        <p className="mt-1 text-xs text-text-muted">
          Stored privately for verification review only.
        </p>

        <div className="mt-4">
          <label htmlFor="company-doc-type" className="block text-xs font-semibold text-text-soft">
            Document Type
          </label>
          <select
            id="company-doc-type"
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-sm text-text-main focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
          >
            {COMPANY_DOCUMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div
          onClick={() => !busy && fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !busy) {
              e.preventDefault();
              fileRef.current?.click();
            }
          }}
          className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line-subtle/25 bg-bg-inset px-4 py-7 text-center transition hover:border-lime-600/60 dark:hover:border-[#C8FF2E]/60"
        >
          {busy ? (
            <Loader2 className="h-7 w-7 animate-spin text-lime-700 dark:text-[#C8FF2E]" />
          ) : (
            <UploadCloud className="h-7 w-7 text-lime-700 dark:text-[#C8FF2E]" />
          )}
          <p className="mt-2 text-sm font-medium text-text-main">
            {busy ? `Uploading (${progress}%)...` : 'Upload verification document (optional)'}
          </p>
          <p className="mt-1 text-xs text-text-muted">PDF, PNG, JPG, or DOCX • Max 10 MB</p>
        </div>

        {mode === 'draft' && draftDoc && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-bg-inset p-3.5">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-lime-700 dark:text-[#C8FF2E]" />
              <div>
                <p className="text-xs font-bold text-text-main">{draftDoc.file.name}</p>
                <p className="text-[11px] text-text-muted">{draftDoc.documentType}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDraftDocChange?.(null)}
              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}

        {documents.length > 0 && (
          <div className="mt-5 space-y-2.5">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset p-4"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-lime-700 dark:text-[#C8FF2E]" />
                  <div>
                    <p className="text-xs font-bold text-text-main">
                      {doc.original_filename || doc.document_type}
                    </p>
                    <p className="text-[11px] text-text-muted">
                      {doc.document_type} • Review: {doc.review_status}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleView(doc)}
                    className="inline-flex items-center gap-1 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1.5 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(doc)}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
