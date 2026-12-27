import React, { useRef, useState } from 'react';
import { Download, FileText, Loader2, RefreshCw, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import {
  deleteApplicantResume,
  getAuthorizedResumeDownloadUrl,
  uploadAndSaveApplicantResume,
} from '@/services/applicantService';
import { validateResumeFile } from '@/services/storageService';
import type { ApplicantResume } from '@/types/applicant';

interface ResumeUploaderProps {
  mode: 'persisted' | 'draft';
  userId?: string;
  applicantId?: string;
  resume: ApplicantResume | null;
  draftFile?: File | null;
  onDraftFileChange?: (file: File | null) => void;
  onResumeChange?: (resume: ApplicantResume | null) => void;
}

export const ResumeUploader: React.FC<ResumeUploaderProps> = ({
  mode,
  userId,
  applicantId,
  resume,
  draftFile,
  onDraftFileChange,
  onResumeChange,
}) => {
  const { pushToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;

    const validationError = validateResumeFile(file);
    if (validationError) {
      pushToast({ title: 'Invalid Resume File', description: validationError, variant: 'warning' });
      return;
    }

    if (mode === 'draft' || !userId || !applicantId) {
      onDraftFileChange?.(file);
      pushToast({
        title: 'Resume Ready',
        description: `${file.name} will be uploaded securely once your account session is active.`,
        variant: 'info',
      });
      return;
    }

    setBusy(true);
    setProgress(10);
    const res = await uploadAndSaveApplicantResume({
      userId,
      applicantId,
      file,
      existingResume: resume,
      onProgress: setProgress,
    });
    setBusy(false);

    if (res.ok && res.data) {
      onResumeChange?.(res.data);
      pushToast({ title: 'Resume Uploaded', description: res.message, variant: 'success' });
    } else {
      setProgress(0);
      pushToast({ title: 'Upload Failed', description: res.message, variant: 'warning' });
    }
  };

  const handleDelete = async () => {
    if (mode === 'draft' || !applicantId || !resume) {
      onDraftFileChange?.(null);
      return;
    }

    setBusy(true);
    const res = await deleteApplicantResume(resume, applicantId);
    setBusy(false);

    if (res.ok) {
      setProgress(0);
      onResumeChange?.(null);
      pushToast({ title: 'Resume Removed', variant: 'info' });
    } else {
      pushToast({ title: 'Delete Failed', description: res.message, variant: 'warning' });
    }
  };

  const handleDownload = async () => {
    if (!resume) return;
    setDownloading(true);
    const res = await getAuthorizedResumeDownloadUrl(resume.storage_path);
    setDownloading(false);

    if (res.ok && res.data) {
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } else {
      pushToast({ title: 'Download Unavailable', description: res.message, variant: 'warning' });
    }
  };

  const activeName = resume?.original_filename ?? draftFile?.name ?? null;
  const activeSize = resume?.file_size_bytes ?? draftFile?.size ?? 0;

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs dark:border-[#A8FFCB]/25 dark:bg-[#A8FFCB]/5">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-[#A8FFCB]" />
        <div className="leading-relaxed text-text-soft">
          <p className="font-semibold text-text-main">Private Storage</p>
          <p className="mt-0.5 text-text-muted">
            Resumes stay private and are never exposed via public links.
          </p>
        </div>
      </div>

      {activeName ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#00D4FF]/35 bg-bg-inset p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-[#A8FFCB]/15 dark:text-[#A8FFCB]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-text-main">{activeName}</p>
              <p className="text-xs text-text-muted">
                {(activeSize / 1024).toFixed(1)} KB •{' '}
                {resume ? 'Stored privately' : 'Ready to upload'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {resume && (
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownload()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-[#00D4FF]/20 dark:text-[#00D4FF]"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>View (Signed Link)</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-card px-3 py-2 text-xs font-semibold text-text-main hover:border-[#7C5CFF]/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => !busy && inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) void handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !busy) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line-subtle/25 bg-bg-inset px-4 py-9 text-center transition hover:border-[#00D4FF]/60"
        >
          {busy ? (
            <Loader2 className="h-8 w-8 animate-spin text-sky-600 dark:text-[#00D4FF]" />
          ) : (
            <UploadCloud className="h-8 w-8 text-sky-600 dark:text-[#00D4FF]" />
          )}
          <p className="mt-3 text-sm font-semibold text-text-main">
            {busy ? 'Uploading securely...' : 'Click to upload or drag & drop your resume'}
          </p>
          <p className="mt-1 text-xs text-text-muted">PDF or DOCX • Maximum 5 MB</p>
        </div>
      )}

      {busy && progress > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[11px] text-text-muted">
            <span>Uploading to private storage...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line-subtle/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#00D4FF] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
