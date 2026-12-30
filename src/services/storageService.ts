import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AuthServiceResponse } from '@/types/auth';

export const RESUME_BUCKET = 'applicant-resumes';
export const COMPANY_DOCS_BUCKET = 'company-documents';
export const COMPANY_LOGOS_BUCKET = 'company-logos';

const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const COMPANY_DOC_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const COMPANY_LOGO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB input

const LOGO_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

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

export function validateCompanyLogoFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasValidExt =
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp');
  const hasValidMime = !file.type || LOGO_MIME_TYPES.has(file.type);

  if (!hasValidExt || !hasValidMime) {
    return 'Please select a PNG, JPG, or WEBP logo image.';
  }
  if (file.size <= 0) {
    return 'The selected image file is empty.';
  }
  if (file.size > COMPANY_LOGO_MAX_BYTES) {
    return 'Logo image exceeds the 5 MB upload limit.';
  }
  return null;
}

async function optimizeLogoImageBlob(file: File): Promise<{ blob: Blob; mime: string; dataUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = 'image/webp';
    const dataUrl = canvas.toDataURL(outMime, 0.9);
    const finalDataUrl = dataUrl.startsWith('data:image/webp')
      ? dataUrl
      : canvas.toDataURL('image/png');
    const finalMime = finalDataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/png';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Unable to encode optimized logo image.'))),
        finalMime,
        0.9
      );
    });

    return { blob, mime: finalMime, dataUrl: finalDataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadCompanyLogoImage(params: {
  userId: string;
  file: File;
}): Promise<AuthServiceResponse<{ logoUrl: string; storedInBucket: boolean }>> {
  const validationError = validateCompanyLogoFile(params.file);
  if (validationError) {
    return { ok: false, code: 'validation_error', message: validationError };
  }

  try {
    const optimized = await optimizeLogoImageBlob(params.file);

    if (isSupabaseConfigured && supabase) {
      const ext = optimized.mime === 'image/webp' ? 'webp' : 'png';
      const storagePath = `${params.userId}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from(COMPANY_LOGOS_BUCKET)
        .upload(storagePath, optimized.blob, {
          cacheControl: '3600',
          upsert: true,
          contentType: optimized.mime,
        });

      if (!error) {
        const { data: pubData } = supabase.storage
          .from(COMPANY_LOGOS_BUCKET)
          .getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          return {
            ok: true,
            data: { logoUrl: pubData.publicUrl, storedInBucket: true },
            message: 'Company logo uploaded to storage.',
          };
        }
      }
    }

    return {
      ok: true,
      data: { logoUrl: optimized.dataUrl, storedInBucket: false },
      message: 'Company logo processed and ready to save.',
    };
  } catch (err) {
    return {
      ok: false,
      code: 'validation_error',
      message: err instanceof Error ? err.message : 'Unable to process logo image.',
    };
  }
}
