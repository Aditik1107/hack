import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthServiceResponse } from '../types/auth';
import type { CampaignOAConfig } from '../types/assessment';
import type {
  CampaignAssignment,
  CampaignDraftInput,
  CampaignEvaluationCriteria,
  CampaignSkill,
  CampaignSkillCategory,
  CampaignStats,
  CampaignStatus,
  CompanyCampaignBundle,
  HiringCampaign,
  PublishedOpportunity,
} from '../types/campaign';
import { isCampaignApplicationClosed } from '../utils/campaignDeadline';

export const CAMPAIGN_REFS_BUCKET = 'campaign-references';
const MAX_REF_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_REF_EXTENSIONS = ['.pdf', '.zip', '.txt', '.md', '.csv', '.png', '.jpg', '.jpeg', '.docx'];

function mapErrorMessage(error: { message?: string; code?: string } | null, fallback: string): string {
  if (!error?.message) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'You do not have permission to access or modify this campaign.';
  }
  if (msg.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205') {
    return 'Week 3 campaign database tables are not installed yet. Run supabase/migrations/003_meritiq_week3_campaigns.sql in Supabase SQL Editor.';
  }
  return error.message;
}

export function validateCampaignRefFile(file: File): string | null {
  if (file.size > MAX_REF_FILE_BYTES) {
    return 'Reference file must be 10 MB or smaller.';
  }
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_REF_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return 'Unsupported file type. Allowed: PDF, DOCX, ZIP, TXT, MD, CSV, PNG, JPG.';
  }
  return null;
}

export async function uploadCampaignReferenceFile(
  userId: string,
  file: File
): Promise<AuthServiceResponse<{ storagePath: string; fileName: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      code: 'supabase_unconfigured',
      message: 'Supabase is not configured.',
    };
  }

  const validationError = validateCampaignRefFile(file);
  if (validationError) {
    return { ok: false, code: 'validation_error', message: validationError };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(CAMPAIGN_REFS_BUCKET).upload(storagePath, file, {
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(error, 'Failed to upload assignment reference file.'),
    };
  }

  return {
    ok: true,
    message: 'Reference file uploaded privately.',
    data: { storagePath, fileName: file.name },
  };
}

export async function getCampaignReferenceUrl(
  storagePath: string
): Promise<AuthServiceResponse<string>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.storage
    .from(CAMPAIGN_REFS_BUCKET)
    .createSignedUrl(storagePath, 300);

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      code: 'auth_error',
      message: mapErrorMessage(error, 'Could not generate authorized download link.'),
    };
  }

  return { ok: true, message: 'Authorized link ready.', data: data.signedUrl };
}

export async function deleteCampaignReferenceFile(storagePath: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !storagePath) return;
  await supabase.storage.from(CAMPAIGN_REFS_BUCKET).remove([storagePath]);
}

function dedupeSkills(
  campaignId: string,
  required: string[],
  preferred: string[],
  soft: string[]
): { campaign_id: string; skill_name: string; skill_category: CampaignSkillCategory }[] {
  const rows: { campaign_id: string; skill_name: string; skill_category: CampaignSkillCategory }[] = [];
  const seen = new Set<string>();

  const pushGroup = (items: string[], category: CampaignSkillCategory) => {
    for (const raw of items) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = `${category}:${cleaned.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        campaign_id: campaignId,
        skill_name: cleaned,
        skill_category: category,
      });
    }
  };

  pushGroup(required, 'required_technical');
  pushGroup(preferred, 'preferred_technical');
  pushGroup(soft, 'soft_skill');

  return rows;
}

export async function fetchCompanyCampaigns(
  companyId: string
): Promise<AuthServiceResponse<CompanyCampaignBundle[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: campaigns, error: campError } = await supabase
    .from('hiring_campaigns')
    .select('*')
    .eq('company_id', companyId)
    .order('updated_at', { ascending: false });

  if (campError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(campError, 'Failed to load hiring campaigns.'),
    };
  }

  const typedCampaigns = (campaigns ?? []) as HiringCampaign[];
  if (typedCampaigns.length === 0) {
    return { ok: true, message: 'No campaigns found.', data: [] };
  }

  const campaignIds = typedCampaigns.map((c) => c.id);

  const [skillsRes, assignmentsRes, criteriaRes, oaRes] = await Promise.all([
    supabase
      .from('campaign_skills')
      .select('*')
      .in('campaign_id', campaignIds)
      .order('created_at', { ascending: true }),
    supabase.from('campaign_assignments').select('*').in('campaign_id', campaignIds),
    supabase.from('campaign_evaluation_criteria').select('*').in('campaign_id', campaignIds),
    supabase.from('campaign_oa_configs').select('*').in('campaign_id', campaignIds),
  ]);

  if (skillsRes.error || assignmentsRes.error || criteriaRes.error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(
        skillsRes.error || assignmentsRes.error || criteriaRes.error,
        'Failed to load full campaign details.'
      ),
    };
  }

  const allSkills = (skillsRes.data ?? []) as CampaignSkill[];
  const allAssignments = (assignmentsRes.data ?? []) as CampaignAssignment[];
  const allCriteria = (criteriaRes.data ?? []) as CampaignEvaluationCriteria[];
  const allOAs = (!oaRes.error && oaRes.data ? oaRes.data : []) as CampaignOAConfig[];

  const bundles: CompanyCampaignBundle[] = typedCampaigns.map((campaign) => ({
    campaign,
    skills: allSkills.filter((s) => s.campaign_id === campaign.id),
    assignment: allAssignments.find((a) => a.campaign_id === campaign.id) ?? null,
    evaluationCriteria: allCriteria.find((e) => e.campaign_id === campaign.id) ?? null,
    oaConfig: allOAs.find((o) => o.campaign_id === campaign.id) ?? null,
  }));

  return { ok: true, message: 'Campaigns loaded.', data: bundles };
}

export async function fetchCampaignById(
  campaignId: string
): Promise<AuthServiceResponse<CompanyCampaignBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: campaign, error: campError } = await supabase
    .from('hiring_campaigns')
    .select('*')
    .eq('id', campaignId)
    .maybeSingle();

  if (campError || !campaign) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(campError, 'Hiring campaign not found or access denied.'),
    };
  }

  const [skillsRes, assignmentRes, criteriaRes, oaRes] = await Promise.all([
    supabase
      .from('campaign_skills')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true }),
    supabase.from('campaign_assignments').select('*').eq('campaign_id', campaignId).maybeSingle(),
    supabase
      .from('campaign_evaluation_criteria')
      .select('*')
      .eq('campaign_id', campaignId)
      .maybeSingle(),
    supabase.from('campaign_oa_configs').select('*').eq('campaign_id', campaignId).maybeSingle(),
  ]);

  if (skillsRes.error || assignmentRes.error || criteriaRes.error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(
        skillsRes.error || assignmentRes.error || criteriaRes.error,
        'Failed to load campaign configuration.'
      ),
    };
  }

  return {
    ok: true,
    message: 'Campaign loaded.',
    data: {
      campaign: campaign as HiringCampaign,
      skills: (skillsRes.data ?? []) as CampaignSkill[],
      assignment: (assignmentRes.data as CampaignAssignment | null) ?? null,
      evaluationCriteria: (criteriaRes.data as CampaignEvaluationCriteria | null) ?? null,
      oaConfig: (!oaRes.error ? (oaRes.data as CampaignOAConfig | null) : null) ?? null,
    },
  };
}

export async function saveCampaign(
  companyId: string,
  companyName: string,
  input: CampaignDraftInput,
  status: CampaignStatus = 'draft'
): Promise<AuthServiceResponse<CompanyCampaignBundle>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const campaignPayload = {
    company_id: companyId,
    company_name_snapshot: companyName.trim() || 'Company',
    job_title: input.job_title.trim() || 'Untitled Campaign',
    job_description: input.job_description.trim(),
    department: input.department.trim(),
    job_type: input.job_type,
    work_mode: input.work_mode,
    job_location: input.job_location.trim(),
    vacancies: Math.max(1, Math.min(500, Math.round(Number(input.vacancies) || 1))),
    application_deadline: input.application_deadline?.trim() ? input.application_deadline.trim() : null,
    min_experience_years: Math.max(0, Math.min(50, Number(input.min_experience_years) || 0)),
    education_requirement: input.education_requirement?.trim()
      ? input.education_requirement.trim()
      : null,
    max_shortlist_size: Math.max(1, Math.min(500, Math.round(Number(input.max_shortlist_size) || 10))),
    min_qualifying_score: Math.max(0, Math.min(100, Number(input.min_qualifying_score) || 70)),
    require_technical_questions: Boolean(input.require_technical_questions),
    status,
  };

  let savedCampaignId: string;

  if (input.id) {
    const { data, error } = await supabase
      .from('hiring_campaigns')
      .update(campaignPayload)
      .eq('id', input.id)
      .eq('company_id', companyId)
      .select('id')
      .single();

    if (error || !data) {
      return {
        ok: false,
        code: 'network_error',
        message: mapErrorMessage(error, 'Failed to update hiring campaign.'),
      };
    }
    savedCampaignId = data.id;
  } else {
    const { data, error } = await supabase
      .from('hiring_campaigns')
      .insert(campaignPayload)
      .select('id')
      .single();

    if (error || !data) {
      return {
        ok: false,
        code: 'network_error',
        message: mapErrorMessage(error, 'Failed to create hiring campaign.'),
      };
    }
    savedCampaignId = data.id;
  }

  // Sync skills cleanly
  const { error: deleteSkillsError } = await supabase
    .from('campaign_skills')
    .delete()
    .eq('campaign_id', savedCampaignId);

  if (deleteSkillsError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(deleteSkillsError, 'Failed to update campaign skills.'),
    };
  }

  const skillRows = dedupeSkills(
    savedCampaignId,
    input.required_technical_skills,
    input.preferred_technical_skills,
    input.soft_skills
  );

  if (skillRows.length > 0) {
    const { error: insertSkillsError } = await supabase
      .from('campaign_skills')
      .insert(skillRows);
    if (insertSkillsError) {
      return {
        ok: false,
        code: 'network_error',
        message: mapErrorMessage(insertSkillsError, 'Failed to save campaign skills.'),
      };
    }
  }

  // Upsert practical assignment
  const assignmentPayload = {
    campaign_id: savedCampaignId,
    assignment_source: input.assignment_source ?? 'company_provided',
    assignment_title: input.assignment_title.trim(),
    instructions: input.instructions.trim(),
    submission_deadline: input.submission_deadline?.trim()
      ? new Date(input.submission_deadline).toISOString()
      : null,
    accepted_formats:
      input.accepted_formats.length > 0 ? input.accepted_formats : ['GitHub Repository'],
    evaluation_rubric: input.evaluation_rubric.trim(),
    reference_file_path: input.reference_file_path ?? null,
    reference_file_name: input.reference_file_name ?? null,
  };

  const { error: assignmentError } = await supabase
    .from('campaign_assignments')
    .upsert(assignmentPayload, { onConflict: 'campaign_id' });

  if (assignmentError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(assignmentError, 'Failed to save practical assignment.'),
    };
  }

  // Upsert confidential evaluation criteria
  const criteriaPayload = {
    campaign_id: savedCampaignId,
    required_capabilities: input.required_capabilities.trim(),
    problem_solving_expectations: input.problem_solving_expectations.trim(),
    project_requirements: input.project_requirements.trim(),
    evaluation_parameters: input.evaluation_parameters,
    submission_format: input.submission_format.trim(),
    internal_reviewer_notes: input.internal_reviewer_notes.trim(),
  };

  const { error: criteriaError } = await supabase
    .from('campaign_evaluation_criteria')
    .upsert(criteriaPayload, { onConflict: 'campaign_id' });

  if (criteriaError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(criteriaError, 'Failed to save candidate evaluation criteria.'),
    };
  }

  const bundleRes = await fetchCampaignById(savedCampaignId);
  if (!bundleRes.ok || !bundleRes.data) {
    return {
      ok: false,
      code: 'network_error',
      message: bundleRes.message,
    };
  }

  return {
    ok: true,
    message:
      status === 'published'
        ? 'Hiring campaign published and visible to applicants.'
        : status === 'closed'
          ? 'Hiring campaign closed.'
          : 'Campaign draft saved.',
    data: bundleRes.data,
  };
}

export async function updateCampaignStatus(
  campaignId: string,
  status: CampaignStatus
): Promise<AuthServiceResponse<HiringCampaign>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase
    .from('hiring_campaigns')
    .update({ status })
    .eq('id', campaignId)
    .select('*')
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(error, `Failed to mark campaign as ${status}.`),
    };
  }

  return {
    ok: true,
    message: `Campaign updated to ${status}.`,
    data: data as HiringCampaign,
  };
}

export async function deleteCampaignDraft(campaignId: string): Promise<AuthServiceResponse> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { error } = await supabase
    .from('hiring_campaigns')
    .delete()
    .eq('id', campaignId)
    .eq('status', 'draft');

  if (error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(error, 'Failed to delete draft campaign.'),
    };
  }

  return { ok: true, message: 'Draft campaign deleted.' };
}

export function computeCampaignStats(bundles: CompanyCampaignBundle[]): CampaignStats {
  let published = 0;
  let draft = 0;
  let closed = 0;
  let totalVacanciesOpen = 0;

  for (const item of bundles) {
    if (item.campaign.status === 'published') {
      published += 1;
      totalVacanciesOpen += item.campaign.vacancies || 0;
    } else if (item.campaign.status === 'draft') {
      draft += 1;
    } else if (item.campaign.status === 'closed') {
      closed += 1;
    }
  }

  return {
    total: bundles.length,
    published,
    draft,
    closed,
    totalVacanciesOpen,
  };
}

/**
 * Applicant-facing opportunity query.
 * Strictly reads published open campaigns, skills, and practical assignments.
 * Confidential campaign_evaluation_criteria is NEVER queried here.
 */
export async function fetchPublishedOpportunities(): Promise<
  AuthServiceResponse<PublishedOpportunity[]>
> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'supabase_unconfigured', message: 'Supabase is not configured.' };
  }

  const { data: campaigns, error: campError } = await supabase
    .from('hiring_campaigns')
    .select('*')
    .eq('status', 'published')
    .order('published_at', { ascending: false });

  if (campError) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(campError, 'Failed to load published opportunities.'),
    };
  }

  const openCampaigns = ((campaigns ?? []) as HiringCampaign[]).filter(
    (c) => !isCampaignApplicationClosed(c)
  );

  if (openCampaigns.length === 0) {
    return { ok: true, message: 'No published opportunities right now.', data: [] };
  }

  const campaignIds = openCampaigns.map((c) => c.id);

  const [skillsRes, assignmentsRes] = await Promise.all([
    supabase
      .from('campaign_skills')
      .select('*')
      .in('campaign_id', campaignIds)
      .order('created_at', { ascending: true }),
    supabase.from('campaign_assignments').select('*').in('campaign_id', campaignIds),
  ]);

  if (skillsRes.error || assignmentsRes.error) {
    return {
      ok: false,
      code: 'network_error',
      message: mapErrorMessage(
        skillsRes.error || assignmentsRes.error,
        'Failed to load opportunity details.'
      ),
    };
  }

  const allSkills = (skillsRes.data ?? []) as CampaignSkill[];
  const allAssignments = (assignmentsRes.data ?? []) as CampaignAssignment[];

  const opportunities: PublishedOpportunity[] = openCampaigns
    .map((campaign) => ({
      campaign,
      skills: allSkills.filter((s) => s.campaign_id === campaign.id),
      assignment: allAssignments.find((a) => a.campaign_id === campaign.id) ?? null,
    }))
    .filter((opp) => !isCampaignApplicationClosed(opp.campaign, opp.assignment));

  return { ok: true, message: 'Opportunities loaded.', data: opportunities };
}
