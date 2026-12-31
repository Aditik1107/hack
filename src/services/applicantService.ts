import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  RESUME_BUCKET,
  createAuthorizedSignedUrl,
  deletePrivateFile,
  uploadPrivateFile,
} from '@/services/storageService';
import type {
  ApplicantBundle,
  ApplicantProfile,
  ApplicantProject,
  ApplicantResume,
  ApplicantSkill,
  DraftProjectInput,
  DraftSkillInput,
  SkillProficiency,
} from '@/types/applicant';
import type { AuthServiceResponse } from '@/types/auth';
import { calculateApplicantCompletion } from '@/utils/profileCompletion';

const APPLICANT_AVATAR_FALLBACK_PREFIX = 'meritiq_applicant_avatar_';

function readFallbackApplicantAvatar(applicantId: string): string {
  try {
    return window.localStorage.getItem(`${APPLICANT_AVATAR_FALLBACK_PREFIX}${applicantId}`) ?? '';
  } catch {
    return '';
  }
}

function writeFallbackApplicantAvatar(applicantId: string, avatarUrl: string): void {
  try {
    if (avatarUrl) {
      window.localStorage.setItem(`${APPLICANT_AVATAR_FALLBACK_PREFIX}${applicantId}`, avatarUrl);
    } else {
      window.localStorage.removeItem(`${APPLICANT_AVATAR_FALLBACK_PREFIX}${applicantId}`);
    }
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export async function fetchApplicantBundle(
  userId: string
): Promise<AuthServiceResponse<ApplicantBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  try {
    let { data: profile, error: profileErr } = await supabase
      .from('applicant_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (profileErr) {
      return {
        ok: false,
        code: 'auth_error',
        message: 'Unable to load your applicant profile.',
      };
    }

    if (!profile) {
      await supabase
        .from('profiles')
        .upsert({ id: userId, full_name: '' }, { onConflict: 'id', ignoreDuplicates: true });

      const { data: inserted, error: insertErr } = await supabase
        .from('applicant_profiles')
        .insert({ user_id: userId })
        .select('*')
        .single();

      if (insertErr || !inserted) {
        return {
          ok: false,
          code: 'auth_error',
          message: 'Unable to initialize your applicant profile.',
        };
      }
      profile = inserted;
    }

    const typedProfile = profile as ApplicantProfile;
    const resolvedAvatarUrl =
      typeof typedProfile.avatar_url === 'string'
        ? typedProfile.avatar_url || readFallbackApplicantAvatar(typedProfile.id)
        : readFallbackApplicantAvatar(typedProfile.id);

    const [skillsRes, projectsRes, resumeRes] = await Promise.all([
      supabase
        .from('applicant_skills')
        .select('*')
        .eq('applicant_id', typedProfile.id)
        .order('created_at', { ascending: true }),
      supabase
        .from('applicant_projects')
        .select('*')
        .eq('applicant_id', typedProfile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('applicant_resumes')
        .select('*')
        .eq('applicant_id', typedProfile.id)
        .order('uploaded_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const skills = (skillsRes.data ?? []) as ApplicantSkill[];
    const projects = (projectsRes.data ?? []) as ApplicantProject[];
    const resume = (resumeRes.data ?? null) as ApplicantResume | null;

    return {
      ok: true,
      data: {
        profile: { ...typedProfile, avatar_url: resolvedAvatarUrl },
        skills,
        projects,
        resume,
      },
      message: 'Applicant profile loaded.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while loading your profile.',
    };
  }
}

export async function syncApplicantCompletion(applicantId: string): Promise<number> {
  if (!isSupabaseConfigured || !supabase) return 0;

  const [profileRes, skillsRes, projectsRes, resumeRes] = await Promise.all([
    supabase.from('applicant_profiles').select('*').eq('id', applicantId).single(),
    supabase.from('applicant_skills').select('*').eq('applicant_id', applicantId),
    supabase.from('applicant_projects').select('*').eq('applicant_id', applicantId),
    supabase
      .from('applicant_resumes')
      .select('*')
      .eq('applicant_id', applicantId)
      .order('uploaded_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!profileRes.data) return 0;

  const completion = calculateApplicantCompletion(
    profileRes.data as ApplicantProfile,
    (skillsRes.data ?? []) as ApplicantSkill[],
    (projectsRes.data ?? []) as ApplicantProject[],
    (resumeRes.data ?? null) as ApplicantResume | null
  );

  await supabase
    .from('applicant_profiles')
    .update({ profile_completion: completion.percentage })
    .eq('id', applicantId);

  return completion.percentage;
}

export async function updateApplicantProfile(
  applicantId: string,
  updates: Partial<
    Pick<
      ApplicantProfile,
      | 'full_name'
      | 'phone'
      | 'date_of_birth'
      | 'current_location'
      | 'education_level'
      | 'degree'
      | 'specialization'
      | 'college_name'
      | 'graduation_year'
      | 'cgpa'
      | 'bio'
      | 'preferred_job_roles'
      | 'experience_level'
      | 'avatar_url'
    >
  >
): Promise<AuthServiceResponse<ApplicantProfile>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const dbPayload: Record<string, unknown> = { ...updates };
    if (updates.current_location !== undefined) {
      dbPayload.location = updates.current_location;
    }
    if (updates.education_level !== undefined) {
      dbPayload.education = updates.education_level;
    }
    if (updates.preferred_job_roles !== undefined) {
      dbPayload.preferred_role = updates.preferred_job_roles[0] ?? '';
    }

    let { data, error } = await supabase
      .from('applicant_profiles')
      .update(dbPayload)
      .eq('id', applicantId)
      .select('*')
      .single();

    let savedInFallbackOnly = false;
    if (error && updates.avatar_url !== undefined) {
      const errMsg = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
      if (errMsg.includes('avatar_url') || error.code === 'PGRST204') {
        writeFallbackApplicantAvatar(applicantId, updates.avatar_url ?? '');
        savedInFallbackOnly = true;
        delete dbPayload.avatar_url;

        if (Object.keys(dbPayload).length > 0) {
          const retry = await supabase
            .from('applicant_profiles')
            .update(dbPayload)
            .eq('id', applicantId)
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        } else {
          const refetch = await supabase
            .from('applicant_profiles')
            .select('*')
            .eq('id', applicantId)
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
        message: 'Could not save profile changes. Please verify your entries and retry.',
      };
    }

    if (!savedInFallbackOnly && updates.avatar_url !== undefined) {
      writeFallbackApplicantAvatar(applicantId, updates.avatar_url ?? '');
    }

    const savedProfile = data as ApplicantProfile;
    const effectiveAvatarUrl =
      updates.avatar_url !== undefined
        ? updates.avatar_url
        : savedProfile.avatar_url || readFallbackApplicantAvatar(applicantId);

    if (updates.full_name !== undefined && savedProfile.user_id) {
      await supabase
        .from('profiles')
        .update({ full_name: updates.full_name.trim() })
        .eq('id', savedProfile.user_id);
    }

    const percentage = await syncApplicantCompletion(applicantId);

    return {
      ok: true,
      data: {
        ...savedProfile,
        avatar_url: effectiveAvatarUrl,
        profile_completion: percentage,
      },
      message: 'Profile updated successfully.',
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      message: 'Network error while saving profile.',
    };
  }
}

export async function addApplicantSkill(
  applicantId: string,
  skill: DraftSkillInput
): Promise<AuthServiceResponse<ApplicantSkill>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('applicant_skills')
      .insert({
        applicant_id: applicantId,
        skill_name: skill.skill_name.trim(),
        proficiency_level: skill.proficiency_level,
        years_of_experience: skill.years_of_experience,
      })
      .select('*')
      .single();

    if (error || !data) {
      const isDuplicate = error?.code === '23505';
      return {
        ok: false,
        code: isDuplicate ? 'validation_error' : 'auth_error',
        message: isDuplicate
          ? `"${skill.skill_name.trim()}" is already in your skill list.`
          : 'Unable to add skill.',
      };
    }

    await syncApplicantCompletion(applicantId);
    return {
      ok: true,
      data: data as ApplicantSkill,
      message: `Added "${skill.skill_name.trim()}" to your skills.`,
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error while adding skill.' };
  }
}

export async function updateApplicantSkill(
  skillId: string,
  applicantId: string,
  updates: { proficiency_level: SkillProficiency; years_of_experience: number | null }
): Promise<AuthServiceResponse<ApplicantSkill>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('applicant_skills')
      .update(updates)
      .eq('id', skillId)
      .eq('applicant_id', applicantId)
      .select('*')
      .single();

    if (error || !data) {
      return { ok: false, code: 'auth_error', message: 'Unable to update skill.' };
    }

    return {
      ok: true,
      data: data as ApplicantSkill,
      message: 'Skill updated.',
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error updating skill.' };
  }
}

export async function deleteApplicantSkill(
  skillId: string,
  applicantId: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('applicant_skills')
      .delete()
      .eq('id', skillId)
      .eq('applicant_id', applicantId);

    if (error) {
      return { ok: false, code: 'auth_error', message: 'Unable to remove skill.' };
    }

    await syncApplicantCompletion(applicantId);
    return { ok: true, message: 'Skill removed.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error removing skill.' };
  }
}

export async function addApplicantProject(
  applicantId: string,
  project: DraftProjectInput
): Promise<AuthServiceResponse<ApplicantProject>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('applicant_projects')
      .insert({
        applicant_id: applicantId,
        project_title: project.project_title.trim(),
        project_description: project.project_description.trim(),
        technologies: project.technologies,
        project_url: project.project_url.trim() || null,
        github_url: project.github_url.trim() || null,
      })
      .select('*')
      .single();

    if (error || !data) {
      return { ok: false, code: 'auth_error', message: 'Unable to save project.' };
    }

    await syncApplicantCompletion(applicantId);
    return {
      ok: true,
      data: data as ApplicantProject,
      message: 'Project added to your profile.',
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error adding project.' };
  }
}

export async function updateApplicantProject(
  projectId: string,
  applicantId: string,
  project: DraftProjectInput
): Promise<AuthServiceResponse<ApplicantProject>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('applicant_projects')
      .update({
        project_title: project.project_title.trim(),
        project_description: project.project_description.trim(),
        technologies: project.technologies,
        project_url: project.project_url.trim() || null,
        github_url: project.github_url.trim() || null,
      })
      .eq('id', projectId)
      .eq('applicant_id', applicantId)
      .select('*')
      .single();

    if (error || !data) {
      return { ok: false, code: 'auth_error', message: 'Unable to update project.' };
    }

    return {
      ok: true,
      data: data as ApplicantProject,
      message: 'Project updated.',
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error updating project.' };
  }
}

export async function deleteApplicantProject(
  projectId: string,
  applicantId: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('applicant_projects')
      .delete()
      .eq('id', projectId)
      .eq('applicant_id', applicantId);

    if (error) {
      return { ok: false, code: 'auth_error', message: 'Unable to delete project.' };
    }

    await syncApplicantCompletion(applicantId);
    return { ok: true, message: 'Project deleted.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error deleting project.' };
  }
}

export async function uploadAndSaveApplicantResume(params: {
  userId: string;
  applicantId: string;
  file: File;
  existingResume: ApplicantResume | null;
  onProgress?: (percent: number) => void;
}): Promise<AuthServiceResponse<ApplicantResume>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const uploadRes = await uploadPrivateFile({
    bucket: RESUME_BUCKET,
    userId: params.userId,
    file: params.file,
    onProgress: params.onProgress,
  });

  if (!uploadRes.ok || !uploadRes.data) {
    return { ok: false, code: uploadRes.code, message: uploadRes.message };
  }

  try {
    const { data, error } = await supabase
      .from('applicant_resumes')
      .insert({
        applicant_id: params.applicantId,
        file_name: params.file.name,
        file_path: uploadRes.data.storagePath,
        file_type: params.file.type || 'application/octet-stream',
        storage_path: uploadRes.data.storagePath,
        original_filename: params.file.name,
        file_size_bytes: params.file.size,
      })
      .select('*')
      .single();

    if (error || !data) {
      await deletePrivateFile(RESUME_BUCKET, uploadRes.data.storagePath);
      return { ok: false, code: 'auth_error', message: 'Could not save resume metadata.' };
    }

    if (params.existingResume) {
      await supabase.from('applicant_resumes').delete().eq('id', params.existingResume.id);
      await deletePrivateFile(RESUME_BUCKET, params.existingResume.storage_path);
    }

    await syncApplicantCompletion(params.applicantId);
    return {
      ok: true,
      data: data as ApplicantResume,
      message: 'Resume uploaded privately.',
    };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error saving resume.' };
  }
}

export async function deleteApplicantResume(
  resume: ApplicantResume,
  applicantId: string
): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('applicant_resumes')
      .delete()
      .eq('id', resume.id)
      .eq('applicant_id', applicantId);

    if (error) {
      return { ok: false, code: 'auth_error', message: 'Could not remove resume record.' };
    }

    await deletePrivateFile(RESUME_BUCKET, resume.storage_path);
    await syncApplicantCompletion(applicantId);

    return { ok: true, message: 'Resume deleted.' };
  } catch {
    return { ok: false, code: 'network_error', message: 'Network error deleting resume.' };
  }
}

export async function getAuthorizedResumeDownloadUrl(storagePath: string) {
  return createAuthorizedSignedUrl(RESUME_BUCKET, storagePath, 180);
}
