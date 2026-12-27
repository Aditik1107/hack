import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';

export const RESUME_BUCKET = 'applicant-resumes';
export const COMPANY_DOCS_BUCKET = 'company-documents';

const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const COMPANY_DOC_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

const COMPANY_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
}

export function validateResumeFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt = lower.endsWith('.pdf') || lower.endsWith('.docx') || lower.endsWith('.doc');
  const hasValidMime = !file.type || RESUME_MIME_TYPES.has(file.type);

  if (!hasValidExt || !hasValidMime) {
    return 'Invalid file type. Please upload a PDF or DOCX resume.';
  }
  if (file.size <= 0) {
    return 'The selected file appears to be empty.';
  }
  if (file.size > RESUME_MAX_BYTES) {
    return 'Resume file exceeds the 5 MB size limit.';
  }
  return null;
}

export function validateCompanyDocFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt =
    lower.endsWith('.pdf') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.docx');
  const hasValidMime = !file.type || COMPANY_DOC_MIME_TYPES.has(file.type);

  if (!hasValidExt || !hasValidMime) {
    return 'Invalid file type. Allowed formats: PDF, PNG, JPG, DOCX.';
  }
  if (file.size <= 0) {
    return 'The selected file appears to be empty.';
  }
  if (file.size > COMPANY_DOC_MAX_BYTES) {
    return 'Document exceeds the 10 MB size limit.';
  }
  return null;
}

export async function uploadPrivateFile(params: {
  bucket: typeof RESUME_BUCKET | typeof COMPANY_DOCS_BUCKET;
  userId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<AuthServiceResponse<{ storagePath: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase Storage is not configured.',
    };
  }

  const validationError =
    params.bucket === RESUME_BUCKET
      ? validateResumeFile(params.file)
      : validateCompanyDocFile(params.file);

  if (validationError) {
    return { ok: false, code: 'validation_error', message: validationError };
  }

  const cleanName = sanitizeFilename(params.file.name);
  const storagePath = `${params.userId}/${Date.now()}-${cleanName}`;

  let progress = 15;
  params.onProgress?.(progress);
  const timer = window.setInterval(() => {
    progress = Math.min(85, progress + 15);
    params.onProgress?.(progress);
  }, 160);

  try {
    const { error } = await supabase.storage
      .from(params.bucket)
      .upload(storagePath, params.file, {
        cacheControl: '3600',
        upsert: false,
        contentType: params.file.type || undefined,
      });

    window.clearInterval(timer);

    if (error) {
      params.onProgress?.(0);
      return {
        ok: false,
        code: 'auth_error',
        message: 'Could not upload file to private storage. Please check permissions and retry.',
      };
    }

    params.onProgress?.(100);
    return {
      ok: true,
      data: { storagePath },
      message: 'File uploaded securely.',
    };
  } catch {
    window.clearInterval(timer);
    params.onProgress?.(0);
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error during upload. Please try again.',
    };
  }
}

export async function createAuthorizedSignedUrl(
  bucket: typeof RESUME_BUCKET | typeof COMPANY_DOCS_BUCKET,
  storagePath: string,
  expiresInSeconds = 120
): Promise<AuthServiceResponse<{ signedUrl: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase Storage is not configured.',
    };
  }

  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Unable to generate an authorized download link for this document.',
      };
    }

    return {
      ok: true,
      data: { signedUrl: data.signedUrl },
      message: 'Signed URL ready.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while requesting document link.',
    };
  }
}

export async function deletePrivateFile(
  bucket: typeof RESUME_BUCKET | typeof COMPANY_DOCS_BUCKET,
  storagePath: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase Storage is not configured.',
    };
  }

  try {
    const { error } = await supabase.storage.from(bucket).remove([storagePath]);
    if (error) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Unable to delete file from private storage.',
      };
    }
    return { ok: true, message: 'File removed from private storage.' };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while removing file.',
    };
  }
}
