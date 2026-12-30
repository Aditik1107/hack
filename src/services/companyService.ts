import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  COMPANY_DOCS_BUCKET,
  createAuthorizedSignedUrl,
  deletePrivateFile,
  uploadPrivateFile,
} from '@/services/storageService';
import type { AuthServiceResponse } from '@/types/auth';
import type { CompanyBundle, CompanyDocument, CompanyProfile } from '@/types/company';
import { calculateCompanyCompletion } from '@/utils/profileCompletion';

const COMPANY_LOGO_FALLBACK_PREFIX = 'meritiq_company_logo_';

function readFallbackLogo(companyId: string): string {
  try {
    return window.localStorage.getItem(`${COMPANY_LOGO_FALLBACK_PREFIX}${companyId}`) ?? '';
  } catch {
    return '';
  }
}

function writeFallbackLogo(companyId: string, logoUrl: string): void {
  try {
    if (logoUrl) {
      window.localStorage.setItem(`${COMPANY_LOGO_FALLBACK_PREFIX}${companyId}`, logoUrl);
    } else {
      window.localStorage.removeItem(`${COMPANY_LOGO_FALLBACK_PREFIX}${companyId}`);
    }
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export async function fetchCompanyBundle(
  userId: string
): Promise<AuthServiceResponse<CompanyBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    let { data: company, error: companyErr } = await supabase
      .from('companies')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (companyErr) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Unable to load your company profile.',
      };
    }

    if (!company) {
      await supabase
        .from('profiles')
        .upsert({ id: userId, full_name: '' }, { onConflict: 'id', ignoreDuplicates: true });

      const { data: inserted, error: insertErr } = await supabase
        .from('companies')
        .insert({ user_id: userId, verification_status: 'pending' })
        .select('*')
        .single();

      if (insertErr || !inserted) {
        return {
          ok: false,
          code: 'auth_error',
          message: 'Unable to initialize company profile.',
        };
      }
      company = inserted;
    }

    const typedCompany = company as CompanyProfile;
    const resolvedLogoUrl =
      typeof typedCompany.logo_url === 'string'
        ? typedCompany.logo_url || readFallbackLogo(typedCompany.id)
        : readFallbackLogo(typedCompany.id);

    const { data: docs } = await supabase
      .from('company_documents')
      .select('*')
      .eq('company_id', typedCompany.id)
      .order('uploaded_at', { ascending: false });

    return {
      ok: true,
      data: {
        company: { ...typedCompany, logo_url: resolvedLogoUrl },
        documents: (docs ?? []) as CompanyDocument[],
      },
      message: 'Company profile loaded.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while loading company profile.',
    };
  }
}

export async function syncCompanyCompletion(companyId: string): Promise<number> {
  if (!isSupabaseConfigured || !supabase) return 0;

  const [companyRes, docsRes] = await Promise.all([
    supabase.from('companies').select('*').eq('id', companyId).single(),
    supabase.from('company_documents').select('*').eq('company_id', companyId),
  ]);

  if (!companyRes.data) return 0;

  const completion = calculateCompanyCompletion(
    companyRes.data as CompanyProfile,
    (docsRes.data ?? []) as CompanyDocument[]
  );

  await supabase
    .from('companies')
    .update({ profile_completion: completion.percentage })
    .eq('id', companyId);

  return completion.percentage;
}

export async function updateCompanyProfile(
  companyId: string,
  updates: Partial<
    Pick<
      CompanyProfile,
      | 'company_name'
      | 'industry'
      | 'company_website'
      | 'company_description'
      | 'recruiter_name'
      | 'recruiter_designation'
      | 'official_email'
      | 'contact_number'
      | 'company_size'
      | 'location'
      | 'logo_url'
    >
  >
): Promise<AuthServiceResponse<CompanyProfile>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    let { data, error } = await supabase
      .from('companies')
      .update(updates)
      .eq('id', companyId)
      .select('*')
      .single();

    let savedInFallbackOnly = false;
    if (error && updates.logo_url !== undefined) {
      const errMsg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
      if (errMsg.includes('logo_url') || error.code === 'PGRST204') {
        const { logo_url, ...restUpdates } = updates;
        writeFallbackLogo(companyId, logo_url ?? '');
        savedInFallbackOnly = true;

        if (Object.keys(restUpdates).length > 0) {
          const retry = await supabase
            .from('companies')
            .update(restUpdates)
            .eq('id', companyId)
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        } else {
          const refetch = await supabase
            .from('companies')
            .select('*')
            .eq('id', companyId)
            .single();
          data = refetch.data;
          error = refetch.error;
        }
      }
    }

    if (error || !data) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Could not save company profile changes.',
      };
    }

    if (!savedInFallbackOnly && updates.logo_url !== undefined) {
      writeFallbackLogo(companyId, updates.logo_url ?? '');
    }

    const savedCompany = data as CompanyProfile;
    const effectiveLogoUrl =
      updates.logo_url !== undefined
        ? updates.logo_url
        : savedCompany.logo_url || readFallbackLogo(companyId);

    if (updates.recruiter_name?.trim() && savedCompany.user_id) {
      await supabase
        .from('profiles')
        .update({ full_name: updates.recruiter_name.trim() })
        .eq('id', savedCompany.user_id);
    }

    const percentage = await syncCompanyCompletion(companyId);

    return {
      ok: true,
      data: {
        ...savedCompany,
        logo_url: effectiveLogoUrl,
        profile_completion: percentage,
      },
      message: 'Company profile updated.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while saving company profile.',
    };
  }
}

export async function uploadCompanyDocument(params: {
  userId: string;
  companyId: string;
  documentType: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<AuthServiceResponse<CompanyDocument>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const uploadRes = await uploadPrivateFile({
    bucket: COMPANY_DOCS_BUCKET,
    userId: params.userId,
    file: params.file,
    onProgress: params.onProgress,
  });

  if (!uploadRes.ok || !uploadRes.data) {
    return { ok: false, code: uploadRes.code, message: uploadRes.message };
  }

  try {
    const { data, error } = await supabase
      .from('company_documents')
      .insert({
        company_id: params.companyId,
        document_name: params.file.name,
        file_path: uploadRes.data.storagePath,
        document_type: params.documentType,
        verification_status: 'pending',
        storage_path: uploadRes.data.storagePath,
        original_filename: params.file.name,
        file_size_bytes: params.file.size,
        review_status: 'pending',
      })
      .select('*')
      .single();

    if (error || !data) {
      await deletePrivateFile(COMPANY_DOCS_BUCKET, uploadRes.data.storagePath);
      return { ok: false, code: 'auth_error', message: 'Could not save document record.' };
    }

    await syncCompanyCompletion(params.companyId);

    return {
      ok: true,
      data: data as CompanyDocument,
      message: 'Verification document uploaded privately and marked pending review.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error uploading verification document.',
    };
  }
}

export async function deleteCompanyDocument(
  doc: CompanyDocument,
  companyId: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('company_documents')
      .delete()
      .eq('id', doc.id)
      .eq('company_id', companyId);

    if (error) {
      return { ok: false, code: 'auth_error', message: 'Could not delete document record.' };
    }

    await deletePrivateFile(COMPANY_DOCS_BUCKET, doc.storage_path);
    await syncCompanyCompletion(companyId);

    return { ok: true, message: 'Document deleted.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error deleting document.' };
  }
}

export async function getAuthorizedCompanyDocUrl(storagePath: string) {
  return createAuthorizedSignedUrl(COMPANY_DOCS_BUCKET, storagePath, 180);
}
