import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Code2,
  Cpu,
  Eye,
  FileCode2,
  FileUp,
  Layers,
  Loader2,
  Lock,
  Plus,
  Rocket,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { MagneticButton } from '@/components/buttons/MagneticButton';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/components/ui/ToastProvider';
import {
  ACCEPTED_ASSIGNMENT_FORMATS,
  CAMPAIGN_SUGGESTED_SKILLS,
  DEFAULT_EVALUATION_PARAMETERS,
  JOB_TYPE_OPTIONS,
  SUBMISSION_FORMAT_PRESETS,
  WORK_MODE_OPTIONS,
} from '@/data/campaignOptions';
import {
  campaignPublishSchema,
  campaignStep1Schema,
  campaignStep2Schema,
  campaignStep3Schema,
  campaignStep4Schema,
  campaignStep5Schema,
} from '@/schemas/campaignSchema';
import {
  deleteCampaignReferenceFile,
  getCampaignReferenceUrl,
  saveCampaign,
  updateCampaignStatus,
  uploadCampaignReferenceFile,
  validateCampaignRefFile,
} from '@/services/campaignService';
import {
  fetchCampaignOAConfig,
  saveCampaignOAConfig,
} from '@/services/assessmentService';
import {
  fetchCampaignRankingConfig,
  saveCampaignRankingConfig,
  validateConfigWeightsClient,
} from '@/services/rankingService';
import type { CampaignOAConfig } from '@/types/assessment';
import type {
  CampaignDraftInput,
  CompanyCampaignBundle,
  EvaluationParameter,
} from '@/types/campaign';
import {
  DEFAULT_RANKING_WEIGHTS,
  type CampaignRankingConfig,
} from '@/types/ranking';
import {
  generateMeritAssignment,
  generateMeritCodingOA,
} from '@/utils/meritAssessmentGenerator';
import { AIJobAssistant } from './AIJobAssistant';
import { CampaignOAConfigStep } from './CampaignOAConfigStep';
import { SocialDispatchModal } from './SocialDispatchModal';
import { SocialSyndicationPanel } from './SocialSyndicationPanel';
import {
  autoSyndicateCampaignToSocials,
  buildDefaultCompanySocialSettings,
  fetchCompanySocialSettings,
  saveCompanySocialSettings,
} from '@/services/socialSyndicationService';
import type { CampaignSocialPost, CompanySocialSettings } from '@/types/social';

const WIZARD_STEPS = [
  { id: 1, title: 'Job Info', icon: Briefcase },
  { id: 2, title: 'Skills', icon: Layers },
  { id: 3, title: 'Criteria', icon: SlidersHorizontal },
  { id: 4, title: 'Assignment', icon: FileCode2 },
  { id: 5, title: 'Coding / OA', icon: Code2 },
  { id: 6, title: 'Shortlisting', icon: ClipboardList },
  { id: 7, title: 'Preview & Publish', icon: Eye },
] as const;

function buildDefaultOAConfig(campaignId = ''): CampaignOAConfig {
  return {
    campaign_id: campaignId,
    enabled: true,
    oa_source: 'meritiq_generated',
    oa_title: '',
    oa_instructions: '',
    oa_mode: 'hybrid',
    duration_minutes: 60,
    passing_score: 65,
    proctoring_level: 'strict',
    require_webcam: true,
    require_fullscreen: true,
    max_violations: 5,
    auto_submit_on_max_violations: true,
    require_post_assignment_quiz: true,
    post_assignment_quiz_duration_minutes: 15,
    require_post_oa_quiz: true,
    post_oa_quiz_duration_minutes: 15,
    coding_problems: [],
    mcq_questions: [],
  };
}

interface CampaignWizardProps {
  userId: string;
  companyId: string;
  companyName: string;
  existingBundle?: CompanyCampaignBundle | null;
  onSaved: (bundle: CompanyCampaignBundle) => void;
  onCancel: () => void;
}

function toInitialValues(bundle?: CompanyCampaignBundle | null): CampaignDraftInput {
  if (!bundle) {
    return {
      job_title: '',
      job_description: '',
      department: '',
      job_type: 'Full-time',
      work_mode: 'Remote',
      job_location: '',
      vacancies: 1,
      application_deadline: '',
      min_experience_years: 0,
      education_requirement: '',
      required_technical_skills: [],
      preferred_technical_skills: [],
      soft_skills: [],
      required_capabilities: '',
      problem_solving_expectations: '',
      project_requirements: '',
      evaluation_parameters: DEFAULT_EVALUATION_PARAMETERS,
      submission_format: SUBMISSION_FORMAT_PRESETS[0],
      internal_reviewer_notes: '',
      assignment_source: 'meritiq_generated',
      assignment_title: '',
      instructions: '',
      submission_deadline: '',
      accepted_formats: ['GitHub Repository', 'PDF Report'],
      evaluation_rubric: '',
      reference_file_path: null,
      reference_file_name: null,
      max_shortlist_size: 10,
      min_qualifying_score: 70,
      require_technical_questions: true,
    };
  }

  const { campaign, skills, assignment, evaluationCriteria } = bundle;
  const subDeadlineLocal = assignment?.submission_deadline
    ? assignment.submission_deadline.slice(0, 16)
    : '';

  return {
    id: campaign.id,
    job_title: campaign.job_title,
    job_description: campaign.job_description,
    department: campaign.department,
    job_type: campaign.job_type,
    work_mode: campaign.work_mode,
    job_location: campaign.job_location,
    vacancies: campaign.vacancies,
    application_deadline: campaign.application_deadline ?? '',
    min_experience_years: Number(campaign.min_experience_years ?? 0),
    education_requirement: campaign.education_requirement ?? '',
    required_technical_skills: skills
      .filter((s) => s.skill_category === 'required_technical')
      .map((s) => s.skill_name),
    preferred_technical_skills: skills
      .filter((s) => s.skill_category === 'preferred_technical')
      .map((s) => s.skill_name),
    soft_skills: skills
      .filter((s) => s.skill_category === 'soft_skill')
      .map((s) => s.skill_name),
    required_capabilities: evaluationCriteria?.required_capabilities ?? '',
    problem_solving_expectations: evaluationCriteria?.problem_solving_expectations ?? '',
    project_requirements: evaluationCriteria?.project_requirements ?? '',
    evaluation_parameters:
      evaluationCriteria?.evaluation_parameters &&
      evaluationCriteria.evaluation_parameters.length > 0
        ? evaluationCriteria.evaluation_parameters
        : DEFAULT_EVALUATION_PARAMETERS,
    submission_format: evaluationCriteria?.submission_format ?? SUBMISSION_FORMAT_PRESETS[0],
    internal_reviewer_notes: evaluationCriteria?.internal_reviewer_notes ?? '',
    assignment_source: assignment?.assignment_source ?? 'company_provided',
    assignment_title: assignment?.assignment_title ?? '',
    instructions: assignment?.instructions ?? '',
    submission_deadline: subDeadlineLocal,
    accepted_formats:
      assignment?.accepted_formats && assignment.accepted_formats.length > 0
        ? assignment.accepted_formats
        : ['GitHub Repository'],
    evaluation_rubric: assignment?.evaluation_rubric ?? '',
    reference_file_path: assignment?.reference_file_path ?? null,
    reference_file_name: assignment?.reference_file_name ?? null,
    max_shortlist_size: campaign.max_shortlist_size,
    min_qualifying_score: Number(campaign.min_qualifying_score ?? 70),
    require_technical_questions: campaign.require_technical_questions,
  };
}

export function CampaignWizard({
  userId,
  companyId,
  companyName,
  existingBundle,
  onSaved,
  onCancel,
}: CampaignWizardProps) {
  const reducedMotion = useReducedMotion();
  const { pushToast } = useToast();
  const [step, setStep] = useState(1);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | 'close' | null>(null);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [socialSettings, setSocialSettings] = useState<CompanySocialSettings>(() =>
    buildDefaultCompanySocialSettings(companyId)
  );
  const [socialDispatchOpen, setSocialDispatchOpen] = useState(false);
  const [dispatchedPosts, setDispatchedPosts] = useState<CampaignSocialPost[]>([]);
  const [pendingPublishedBundle, setPendingPublishedBundle] =
    useState<CompanyCampaignBundle | null>(null);

  // Skill draft inputs
  const [reqSkillInput, setReqSkillInput] = useState('');
  const [prefSkillInput, setPrefSkillInput] = useState('');
  const [softSkillInput, setSoftSkillInput] = useState('');
  const [rankingWeights, setRankingWeights] = useState<Omit<CampaignRankingConfig, 'campaign_id'>>(
    () => ({ ...DEFAULT_RANKING_WEIGHTS })
  );
  const [oaConfig, setOaConfig] = useState<CampaignOAConfig>(() =>
    existingBundle?.oaConfig
      ? { ...buildDefaultOAConfig(existingBundle.campaign.id), ...existingBundle.oaConfig }
      : buildDefaultOAConfig(existingBundle?.campaign.id ?? '')
  );

  useEffect(() => {
    let cancelled = false;
    void fetchCompanySocialSettings(companyId).then((loaded) => {
      if (!cancelled) {
        setSocialSettings(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  useEffect(() => {
    const campaignId = existingBundle?.campaign.id;
    if (!campaignId) return;
    void fetchCampaignRankingConfig(campaignId, {
      minScore: existingBundle.campaign.min_qualifying_score,
      maxShortlist: existingBundle.campaign.max_shortlist_size,
    }).then((res) => {
      if (res.ok && res.data) {
        setRankingWeights(res.data);
      }
    });
    void fetchCampaignOAConfig(campaignId).then((res) => {
      if (res.ok && res.data) {
        setOaConfig({ ...buildDefaultOAConfig(campaignId), ...res.data });
      }
    });
  }, [existingBundle]);

  const { register, watch, setValue, getValues, reset } = useForm<CampaignDraftInput>({
    defaultValues: toInitialValues(existingBundle),
  });

  useEffect(() => {
    reset(toInitialValues(existingBundle));
  }, [existingBundle, reset]);

  const values = watch();
  const currentStatus = existingBundle?.campaign.status ?? 'draft';

  const totalParamWeight = values.evaluation_parameters.reduce(
    (sum, item) => sum + Number(item.weight || 0),
    0
  );

  const validateCurrentStep = (targetStep: number): boolean => {
    const current = getValues();
    let schema:
      | typeof campaignStep1Schema
      | typeof campaignStep2Schema
      | typeof campaignStep3Schema
      | typeof campaignStep4Schema
      | typeof campaignStep5Schema
      | null = null;

    if (targetStep === 1) schema = campaignStep1Schema;
    if (targetStep === 2) schema = campaignStep2Schema;
    if (targetStep === 3) schema = campaignStep3Schema;
    if (targetStep === 4) schema = campaignStep4Schema;
    if (targetStep === 6) schema = campaignStep5Schema;

    if (targetStep === 5) {
      if (
        oaConfig.enabled &&
        oaConfig.oa_source === 'meritiq_generated' &&
        oaConfig.coding_problems.length === 0 &&
        oaConfig.mcq_questions.length === 0
      ) {
        const gen = generateMeritCodingOA({
          jobTitle: current.job_title,
          requiredSkills: current.required_technical_skills,
          oaMode: oaConfig.oa_mode,
        });
        setOaConfig((prev) => ({
          ...prev,
          oa_title: prev.oa_title || gen.oa_title,
          oa_instructions: prev.oa_instructions || gen.oa_instructions,
          coding_problems: gen.coding_problems,
          mcq_questions: gen.mcq_questions,
        }));
      }
      setStepErrors({});
      return true;
    }

    if (!schema) {
      setStepErrors({});
      return true;
    }

    const parsed = schema.safeParse(current);
    const nextErrors: Record<string, string> = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (targetStep === 1) {
      if (
        (current.work_mode === 'Hybrid' || current.work_mode === 'On-site') &&
        !current.job_location.trim()
      ) {
        nextErrors.job_location = 'Job location is required for Hybrid or On-site roles';
      }
    }

    if (targetStep === 3 && Math.round(totalParamWeight) !== 100) {
      nextErrors.evaluation_parameters = `Parameter weights must sum to 100% (currently ${totalParamWeight}%).`;
    }

    if (targetStep === 6) {
      const weightCheck = validateConfigWeightsClient(rankingWeights);
      if (!weightCheck.valid) {
        nextErrors.ranking_weights = weightCheck.message ?? 'Ranking weights must sum to 100%.';
      }
    }

    setStepErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateCurrentStep(step)) {
      pushToast({
        title: 'Please check required fields',
        description: 'Resolve the highlighted fields before continuing.',
        variant: 'warning',
      });
      return;
    }
    setStep((prev) => Math.min(7, prev + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setStepErrors({});
    setStep((prev) => Math.max(1, prev - 1));
  };

  const addSkillsToField = (
    field: 'required_technical_skills' | 'preferred_technical_skills' | 'soft_skills',
    incoming: string[]
  ) => {
    const existing = getValues(field);
    const next = [...existing];
    for (const item of incoming) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      if (!next.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
        next.push(cleaned);
      }
    }
    setValue(field, next, { shouldDirty: true });
    setStepErrors((prev) => {
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const removeSkillFromField = (
    field: 'required_technical_skills' | 'preferred_technical_skills' | 'soft_skills',
    skillName: string
  ) => {
    const existing = getValues(field);
    setValue(
      field,
      existing.filter((s) => s !== skillName),
      { shouldDirty: true }
    );
  };

  const handleSaveDraft = async () => {
    const current = getValues();
    if (!current.job_title.trim() || current.job_title.trim().length < 3) {
      setStep(1);
      setStepErrors({ job_title: 'Enter a job title (at least 3 characters) to save a draft.' });
      pushToast({
        title: 'Job title required for draft',
        description: 'Add a job title before saving your campaign draft.',
        variant: 'warning',
      });
      return;
    }

    setSavingMode('draft');
    const res = await saveCampaign(companyId, companyName, current, 'draft');
    setSavingMode(null);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Save failed', description: res.message, variant: 'warning' });
      return;
    }

    setValue('id', res.data.campaign.id);
    if (validateConfigWeightsClient(rankingWeights).valid) {
      await saveCampaignRankingConfig({
        ...rankingWeights,
        campaign_id: res.data.campaign.id,
        minimum_qualifying_score: current.min_qualifying_score,
        maximum_shortlist_size: current.max_shortlist_size,
      });
    }
    let finalOaToSave = { ...oaConfig, campaign_id: res.data.campaign.id };
    if (
      finalOaToSave.enabled &&
      finalOaToSave.oa_source === 'meritiq_generated' &&
      finalOaToSave.coding_problems.length === 0 &&
      finalOaToSave.mcq_questions.length === 0
    ) {
      const gen = generateMeritCodingOA({
        jobTitle: current.job_title,
        requiredSkills: current.required_technical_skills,
        oaMode: finalOaToSave.oa_mode,
      });
      finalOaToSave = {
        ...finalOaToSave,
        oa_title: finalOaToSave.oa_title || gen.oa_title,
        oa_instructions: finalOaToSave.oa_instructions || gen.oa_instructions,
        coding_problems: gen.coding_problems,
        mcq_questions: gen.mcq_questions,
      };
      setOaConfig(finalOaToSave);
    }
    await saveCampaignOAConfig(finalOaToSave);
    pushToast({
      title: 'Draft saved',
      description: 'Campaign draft, Assignment & Coding/OA settings persisted to Supabase.',
      variant: 'success',
    });
    onSaved({ ...res.data, oaConfig: finalOaToSave });
  };

  const handleOpenPublishConfirm = () => {
    const current = getValues();
    const parsed = campaignPublishSchema.safeParse(current);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setStepErrors(nextErrors);
      pushToast({
        title: 'Campaign incomplete for publishing',
        description: parsed.error.issues[0]?.message ?? 'Please review all required steps.',
        variant: 'warning',
      });
      return;
    }
    setStepErrors({});
    setPublishModalOpen(true);
  };

  const handleConfirmPublish = async () => {
    setPublishModalOpen(false);
    setSavingMode('publish');
    const res = await saveCampaign(companyId, companyName, getValues(), 'published');
    setSavingMode(null);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Publish failed', description: res.message, variant: 'warning' });
      return;
    }

    const currentVals = getValues();
    if (validateConfigWeightsClient(rankingWeights).valid) {
      await saveCampaignRankingConfig({
        ...rankingWeights,
        campaign_id: res.data.campaign.id,
        minimum_qualifying_score: currentVals.min_qualifying_score,
        maximum_shortlist_size: currentVals.max_shortlist_size,
      });
    }

    let finalOaToSave = { ...oaConfig, campaign_id: res.data.campaign.id };
    if (
      finalOaToSave.enabled &&
      finalOaToSave.oa_source === 'meritiq_generated' &&
      finalOaToSave.coding_problems.length === 0 &&
      finalOaToSave.mcq_questions.length === 0
    ) {
      const gen = generateMeritCodingOA({
        jobTitle: currentVals.job_title,
        requiredSkills: currentVals.required_technical_skills,
        oaMode: finalOaToSave.oa_mode,
      });
      finalOaToSave = {
        ...finalOaToSave,
        oa_title: finalOaToSave.oa_title || gen.oa_title,
        oa_instructions: finalOaToSave.oa_instructions || gen.oa_instructions,
        coding_problems: gen.coding_problems,
        mcq_questions: gen.mcq_questions,
      };
      setOaConfig(finalOaToSave);
    }
    await saveCampaignOAConfig(finalOaToSave);

    const savedBundle: CompanyCampaignBundle = {
      ...res.data,
      oaConfig: finalOaToSave,
    };

    await saveCompanySocialSettings(socialSettings);

    if (
      socialSettings.auto_post_on_publish &&
      socialSettings.enabled_platforms.length > 0
    ) {
      const socialRes = await autoSyndicateCampaignToSocials({
        bundle: savedBundle,
        companyName,
        settings: socialSettings,
      });

      setDispatchedPosts(socialRes.posts);
      setPendingPublishedBundle(savedBundle);
      setSocialDispatchOpen(true);

      pushToast({
        title: 'Campaign published & auto-posted to socials',
        description: socialRes.summary,
        variant: 'success',
      });
      return;
    }

    pushToast({
      title: 'Campaign published',
      description: 'Applicants can now apply and progress through Assignment, Quizzes & Secure OA.',
      variant: 'success',
    });
    onSaved(savedBundle);
  };

  const handleCloseCampaign = async () => {
    if (!values.id) return;
    setSavingMode('close');
    const res = await updateCampaignStatus(values.id, 'closed');
    setSavingMode(null);

    if (!res.ok || !res.data) {
      pushToast({ title: 'Could not close campaign', description: res.message, variant: 'warning' });
      return;
    }

    pushToast({
      title: 'Campaign closed',
      description: 'This campaign is no longer visible to applicants.',
      variant: 'info',
    });
    if (existingBundle) {
      onSaved({ ...existingBundle, campaign: res.data });
    }
  };

  const handleUploadReferenceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const clientErr = validateCampaignRefFile(file);
    if (clientErr) {
      pushToast({ title: 'Invalid file', description: clientErr, variant: 'warning' });
      return;
    }

    setUploadingRef(true);
    const oldPath = getValues('reference_file_path');
    const uploadRes = await uploadCampaignReferenceFile(userId, file);
    setUploadingRef(false);

    if (!uploadRes.ok || !uploadRes.data) {
      pushToast({ title: 'Upload failed', description: uploadRes.message, variant: 'warning' });
      return;
    }

    if (oldPath) {
      await deleteCampaignReferenceFile(oldPath);
    }

    setValue('reference_file_path', uploadRes.data.storagePath, { shouldDirty: true });
    setValue('reference_file_name', uploadRes.data.fileName, { shouldDirty: true });
    pushToast({
      title: 'Reference attached',
      description: `${uploadRes.data.fileName} uploaded privately.`,
      variant: 'success',
    });
  };

  const handleRemoveReferenceFile = async () => {
    const oldPath = getValues('reference_file_path');
    if (oldPath) {
      await deleteCampaignReferenceFile(oldPath);
    }
    setValue('reference_file_path', null, { shouldDirty: true });
    setValue('reference_file_name', null, { shouldDirty: true });
  };

  const handlePreviewReferenceFile = async () => {
    const path = getValues('reference_file_path');
    if (!path) return;
    const res = await getCampaignReferenceUrl(path);
    if (!res.ok || !res.data) {
      pushToast({ title: 'Preview unavailable', description: res.message, variant: 'warning' });
      return;
    }
    window.open(res.data, '_blank', 'noopener,noreferrer');
  };

  const addEvaluationParam = () => {
    const list = [...getValues('evaluation_parameters')];
    list.push({ name: '', weight: 10, description: '' });
    setValue('evaluation_parameters', list, { shouldDirty: true });
  };

  const updateEvaluationParam = (
    index: number,
    patch: Partial<EvaluationParameter>
  ) => {
    const list = [...getValues('evaluation_parameters')];
    list[index] = { ...list[index], ...patch };
    setValue('evaluation_parameters', list, { shouldDirty: true });
  };

  const removeEvaluationParam = (index: number) => {
    const list = getValues('evaluation_parameters');
    if (list.length <= 1) return;
    setValue(
      'evaluation_parameters',
      list.filter((_, i) => i !== index),
      { shouldDirty: true }
    );
  };

  const toggleAcceptedFormat = (format: string) => {
    const current = getValues('accepted_formats');
    const next = current.includes(format)
      ? current.filter((f) => f !== format)
      : [...current, format];
    setValue('accepted_formats', next, { shouldDirty: true });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 shadow-glass">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-inset text-text-muted transition hover:text-text-main"
            aria-label="Back to campaigns"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-text-main">
                {values.id ? 'Edit Hiring Campaign' : 'Create Hiring Campaign'}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                  currentStatus === 'published'
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 dark:text-[#A8FFCB]'
                    : currentStatus === 'closed'
                      ? 'border border-rose-500/30 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                      : 'border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                }`}
              >
                {currentStatus}
              </span>
            </div>
            <p className="text-xs text-text-muted">
              Step {step} of {WIZARD_STEPS.length} • Identities stay hidden until shortlist lock
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {values.id && currentStatus === 'published' && (
            <button
              type="button"
              onClick={() => void handleCloseCampaign()}
              disabled={savingMode !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              {savingMode === 'close' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Close Campaign
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            disabled={savingMode !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/20 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-main transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 disabled:opacity-50"
          >
            {savingMode === 'draft' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
            )}
            Save Draft
          </button>
        </div>
      </div>

      {/* Multi-step Progress Stepper */}
      <div className="glass-panel rounded-2xl p-3 shadow-glass">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {WIZARD_STEPS.map((item) => {
            const Icon = item.icon;
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step || validateCurrentStep(step)) {
                    setStepErrors({});
                    setStep(item.id);
                  }
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                  isActive
                    ? 'border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main shadow-sm'
                    : isCompleted
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-text-main'
                      : 'border-line-subtle/10 bg-bg-inset/50 text-text-muted hover:text-text-main'
                }`}
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isActive
                      ? 'bg-zinc-950 text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                      : isCompleted
                        ? 'bg-emerald-500/20 text-emerald-500 dark:text-[#A8FFCB]'
                        : 'bg-bg-inset text-text-muted'
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                </span>
                <span className="truncate text-xs font-semibold">{item.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Panels */}
      <div className="glass-panel rounded-3xl p-6 shadow-glass sm:p-8">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Step 1: Job Information
                </h2>
                <p className="text-xs text-text-muted">
                  Core role details visible to applicants once published.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label="Job Title *"
                  placeholder="e.g., Junior Backend Engineer"
                  error={stepErrors.job_title}
                  {...register('job_title')}
                />
                <FormInput
                  label="Department *"
                  placeholder="e.g., Platform Engineering"
                  error={stepErrors.department}
                  {...register('department')}
                />
                <FormSelect
                  label="Job Type *"
                  error={stepErrors.job_type}
                  {...register('job_type')}
                >
                  {JOB_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </FormSelect>
                <FormSelect
                  label="Work Mode *"
                  error={stepErrors.work_mode}
                  {...register('work_mode')}
                >
                  {WORK_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </FormSelect>
                <FormInput
                  label={
                    values.work_mode === 'Remote'
                      ? 'Job Location (Optional for Remote)'
                      : 'Job Location *'
                  }
                  placeholder="e.g., Bengaluru, India or Remote (IST)"
                  error={stepErrors.job_location}
                  {...register('job_location')}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormInput
                    label="Vacancies *"
                    type="number"
                    min={1}
                    max={500}
                    error={stepErrors.vacancies}
                    {...register('vacancies')}
                  />
                  <FormInput
                    label="Application Deadline *"
                    type="date"
                    error={stepErrors.application_deadline}
                    {...register('application_deadline')}
                  />
                </div>
              </div>

              <FormTextarea
                label="Job Description *"
                rows={6}
                placeholder="Describe core deliverables, daily responsibilities, technical environment, and impact of this role..."
                error={stepErrors.job_description}
                {...register('job_description')}
              />

              <AIJobAssistant
                jobTitle={values.job_title}
                jobDescription={values.job_description}
                onApplyRequiredSkills={(skills) => {
                  addSkillsToField('required_technical_skills', skills);
                  pushToast({
                    title: 'Required skills added',
                    description: `Added ${skills.length} skill(s) to Step 2.`,
                    variant: 'success',
                  });
                }}
                onApplyPreferredSkills={(skills) => {
                  addSkillsToField('preferred_technical_skills', skills);
                }}
                onApplySoftSkills={(skills) => {
                  addSkillsToField('soft_skills', skills);
                }}
                onAppendResponsibilities={(lines) => {
                  const existing = getValues('job_description').trim();
                  const block = lines.map((l) => `- ${l}`).join('\n');
                  setValue(
                    'job_description',
                    existing ? `${existing}\n\nKey Responsibilities:\n${block}` : block,
                    { shouldDirty: true }
                  );
                  pushToast({
                    title: 'Responsibilities merged',
                    description: 'Added selected responsibilities into job description.',
                    variant: 'success',
                  });
                }}
                onAppendEvaluationCriteria={(lines) => {
                  const existing = getValues('required_capabilities').trim();
                  const block = lines.map((l) => `- ${l}`).join('\n');
                  setValue(
                    'required_capabilities',
                    existing ? `${existing}\n${block}` : block,
                    { shouldDirty: true }
                  );
                  pushToast({
                    title: 'Evaluation criteria merged',
                    description: 'Added selected criteria into Step 3.',
                    variant: 'success',
                  });
                }}
              />
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Step 2: Required &amp; Preferred Skills
                </h2>
                <p className="text-xs text-text-muted">
                  Focus on required skills rather than pedigree.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label="Minimum Experience (Years)"
                  type="number"
                  step="0.5"
                  min={0}
                  max={50}
                  error={stepErrors.min_experience_years}
                  {...register('min_experience_years')}
                />
                <FormInput
                  label="Education Requirement (Optional)"
                  placeholder="Leave blank for skills-first open eligibility"
                  error={stepErrors.education_requirement}
                  {...register('education_requirement')}
                />
              </div>

              {/* Required Technical Skills */}
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-text-main">
                    Required Technical Skills *
                  </label>
                  <span className="text-xs text-text-muted">
                    {values.required_technical_skills.length} added
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reqSkillInput}
                    onChange={(e) => setReqSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkillsToField('required_technical_skills', [reqSkillInput]);
                        setReqSkillInput('');
                      }
                    }}
                    placeholder="Type a required technical skill and press Enter"
                    className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2 text-sm text-text-main placeholder:text-text-muted focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      addSkillsToField('required_technical_skills', [reqSkillInput]);
                      setReqSkillInput('');
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_SUGGESTED_SKILLS.slice(0, 10).map((s) => (
                    <button
                      key={`quick-req-${s}`}
                      type="button"
                      onClick={() => addSkillsToField('required_technical_skills', [s])}
                      className="rounded-lg border border-line-subtle/15 px-2 py-0.5 text-[11px] text-text-muted hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 hover:text-text-main"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
                {stepErrors.required_technical_skills && (
                  <p className="text-xs text-rose-400">{stepErrors.required_technical_skills}</p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {values.required_technical_skills.map((skill) => (
                    <span
                      key={`req-${skill}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1 text-xs font-medium text-text-main"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeSkillFromField('required_technical_skills', skill)}
                        aria-label={`Remove ${skill}`}
                        className="text-text-muted hover:text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Preferred Technical Skills & Soft Skills */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                  <label className="text-sm font-semibold text-text-main">
                    Preferred Technical Skills (Nice-to-Have)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={prefSkillInput}
                      onChange={(e) => setPrefSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkillsToField('preferred_technical_skills', [prefSkillInput]);
                          setPrefSkillInput('');
                        }
                      }}
                      placeholder="e.g., Docker, GraphQL"
                      className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-sm text-text-main placeholder:text-text-muted focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addSkillsToField('preferred_technical_skills', [prefSkillInput]);
                        setPrefSkillInput('');
                      }}
                      className="rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/15 dark:bg-[#C8FF2E]/15 px-3 py-2 text-xs font-semibold text-lime-800 dark:text-[#C8FF2E]"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {values.preferred_technical_skills.map((skill) => (
                      <span
                        key={`pref-${skill}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-2.5 py-1 text-xs text-text-main"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkillFromField('preferred_technical_skills', skill)}
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                  <label className="text-sm font-semibold text-text-main">
                    Soft Skills
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={softSkillInput}
                      onChange={(e) => setSoftSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkillsToField('soft_skills', [softSkillInput]);
                          setSoftSkillInput('');
                        }
                      }}
                      placeholder="e.g., Technical Writing, Ownership"
                      className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-sm text-text-main placeholder:text-text-muted focus:border-[#A8FFCB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        addSkillsToField('soft_skills', [softSkillInput]);
                        setSoftSkillInput('');
                      }}
                      className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-[#A8FFCB]"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {values.soft_skills.map((skill) => (
                      <span
                        key={`soft-${skill}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-text-main"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkillFromField('soft_skills', skill)}
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-text-main">
                    Step 3: Candidate Evaluation Criteria
                  </h2>
                  <p className="text-xs text-text-muted">
                    Internal only—never visible to applicants.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-3 py-1 text-[11px] font-semibold text-lime-700 dark:text-[#C8FF2E]">
                  <Lock className="h-3 w-3" />
                  Confidential to Company
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <FormTextarea
                  label="Required Capabilities *"
                  rows={4}
                  placeholder="Core engineering, analytical, or domain capabilities expected..."
                  error={stepErrors.required_capabilities}
                  {...register('required_capabilities')}
                />
                <FormTextarea
                  label="Problem-Solving Expectations *"
                  rows={4}
                  placeholder="How should candidates decompose ambiguity, debug issues, or reason about trade-offs?"
                  error={stepErrors.problem_solving_expectations}
                  {...register('problem_solving_expectations')}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <FormTextarea
                  label="Project / Portfolio Expectations"
                  rows={3}
                  placeholder="What signals from past practical projects indicate readiness?"
                  error={stepErrors.project_requirements}
                  {...register('project_requirements')}
                />
                <div className="space-y-2">
                  <FormInput
                    label="Expected Submission Format *"
                    placeholder="e.g., GitHub repository + README walkthrough"
                    error={stepErrors.submission_format}
                    {...register('submission_format')}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SUBMISSION_FORMAT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setValue('submission_format', preset, { shouldDirty: true })
                        }
                        className="rounded-lg border border-line-subtle/15 px-2 py-0.5 text-[11px] text-text-muted hover:text-text-main"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dynamic Weighted Evaluation Parameters */}
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-text-main">
                      Weighted Evaluation Parameters
                    </h3>
                    <p className="text-xs text-text-muted">
                      Weights must add up to 100% before publishing.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                        Math.round(totalParamWeight) === 100
                          ? 'bg-emerald-500/15 text-emerald-500 dark:text-[#A8FFCB]'
                          : 'bg-amber-500/15 text-amber-500 dark:text-amber-300'
                      }`}
                    >
                      Total: {totalParamWeight}%
                    </span>
                    <button
                      type="button"
                      onClick={addEvaluationParam}
                      className="inline-flex items-center gap-1 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3 py-1.5 text-xs font-semibold text-text-main"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Parameter
                    </button>
                  </div>
                </div>

                {stepErrors.evaluation_parameters && (
                  <p className="text-xs text-rose-400">{stepErrors.evaluation_parameters}</p>
                )}

                <div className="space-y-2.5">
                  {values.evaluation_parameters.map((param, idx) => (
                    <div
                      key={`eval-param-${idx}`}
                      className="grid gap-2.5 rounded-xl border border-line-subtle/10 bg-bg-inset p-3 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        value={param.name}
                        onChange={(e) => updateEvaluationParam(idx, { name: e.target.value })}
                        placeholder="Parameter name"
                        className="rounded-lg border border-line-subtle/15 bg-transparent px-3 py-1.5 text-xs text-text-main sm:col-span-4"
                      />
                      <div className="flex items-center gap-1 sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={param.weight}
                          onChange={(e) =>
                            updateEvaluationParam(idx, { weight: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded-lg border border-line-subtle/15 bg-transparent px-2.5 py-1.5 text-xs text-text-main"
                        />
                        <span className="text-xs text-text-muted">%</span>
                      </div>
                      <input
                        type="text"
                        value={param.description ?? ''}
                        onChange={(e) =>
                          updateEvaluationParam(idx, { description: e.target.value })
                        }
                        placeholder="What reviewers look for..."
                        className="rounded-lg border border-line-subtle/15 bg-transparent px-3 py-1.5 text-xs text-text-main sm:col-span-5"
                      />
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() => removeEvaluationParam(idx)}
                          disabled={values.evaluation_parameters.length <= 1}
                          className="rounded-lg p-1.5 text-text-muted hover:text-rose-400 disabled:opacity-30"
                          aria-label="Delete parameter"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <FormTextarea
                label="Internal Reviewer Notes (Confidential)"
                rows={3}
                placeholder="Optional guidance for your internal hiring panel only (never visible to applicants)."
                {...register('internal_reviewer_notes')}
              />
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step-4"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Step 4: Practical Assignment
                </h2>
                <p className="text-xs text-text-muted">
                  Choose whether MeritIQ generates the practical task or your company provides it.
                </p>
              </div>

              {/* Assignment Source Selector: Created by MeritIQ vs Company Provided */}
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setValue('assignment_source', 'meritiq_generated', { shouldDirty: true });
                    if (!getValues('assignment_title').trim() || !getValues('instructions').trim()) {
                      const gen = generateMeritAssignment({
                        jobTitle: getValues('job_title'),
                        jobDescription: getValues('job_description'),
                        requiredSkills: getValues('required_technical_skills'),
                        requiredCapabilities: getValues('required_capabilities'),
                      });
                      setValue('assignment_title', gen.assignment_title, { shouldDirty: true });
                      setValue('instructions', gen.instructions, { shouldDirty: true });
                      setValue('accepted_formats', gen.accepted_formats, { shouldDirty: true });
                      setValue('evaluation_rubric', gen.evaluation_rubric, { shouldDirty: true });
                      pushToast({
                        title: 'MeritIQ Assignment Generated',
                        description: 'Tailored practical assignment drafted from your JD & skills.',
                        variant: 'success',
                      });
                    }
                  }}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    values.assignment_source === 'meritiq_generated'
                      ? 'border-lime-600/60 bg-lime-500/10 ring-1 ring-lime-600/30 dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/10 dark:ring-[#C8FF2E]/30'
                      : 'border-line-subtle/15 bg-bg-inset/50 hover:border-line-subtle/35'
                  }`}
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                    <Cpu className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-text-main">Created by MeritIQ</p>
                      {values.assignment_source === 'meritiq_generated' && (
                        <CheckCircle2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      Auto-draft a role-aligned practical task and rubric from your Job Description &amp; skills.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setValue('assignment_source', 'company_provided', { shouldDirty: true })
                  }
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    values.assignment_source === 'company_provided'
                      ? 'border-lime-600/60 bg-lime-500/10 ring-1 ring-lime-600/30 dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/10 dark:ring-[#C8FF2E]/30'
                      : 'border-line-subtle/15 bg-bg-inset/50 hover:border-line-subtle/35'
                  }`}
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-500/15 text-text-main">
                    <Wrench className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-text-main">Company Provided</p>
                      {values.assignment_source === 'company_provided' && (
                        <CheckCircle2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      Provide your own internal practical brief, custom rubric, and starter files.
                    </p>
                  </div>
                </button>
              </div>

              {values.assignment_source === 'meritiq_generated' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-lime-600/30 bg-lime-500/5 px-4 py-3 text-xs dark:border-[#C8FF2E]/30 dark:bg-[#C8FF2E]/5">
                  <span className="text-text-muted">
                    MeritIQ drafts your brief &amp; rubric from Step 1–3. You can customize any field below.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const gen = generateMeritAssignment({
                        jobTitle: getValues('job_title'),
                        jobDescription: getValues('job_description'),
                        requiredSkills: getValues('required_technical_skills'),
                        requiredCapabilities: getValues('required_capabilities'),
                      });
                      setValue('assignment_title', gen.assignment_title, { shouldDirty: true });
                      setValue('instructions', gen.instructions, { shouldDirty: true });
                      setValue('accepted_formats', gen.accepted_formats, { shouldDirty: true });
                      setValue('evaluation_rubric', gen.evaluation_rubric, { shouldDirty: true });
                      pushToast({
                        title: 'Assignment regenerated',
                        description: 'Updated assignment fields using your latest JD and skills.',
                        variant: 'success',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/45 bg-lime-500/15 px-3 py-1.5 font-semibold text-text-main hover:bg-lime-500/25 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Generate with MeritIQ
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label="Assignment Title *"
                  placeholder="e.g., Build a Rate-Limited Notification API"
                  error={stepErrors.assignment_title}
                  {...register('assignment_title')}
                />
                <FormInput
                  label="Submission Deadline (Optional)"
                  type="datetime-local"
                  error={stepErrors.submission_deadline}
                  {...register('submission_deadline')}
                />
              </div>

              <FormTextarea
                label="Assignment Instructions *"
                rows={6}
                placeholder="Provide clear task requirements, input/output expectations, constraints, and what candidates should include in their README..."
                error={stepErrors.instructions}
                {...register('instructions')}
              />

              <div className="space-y-2">
                <label className="text-sm font-semibold text-text-main">
                  Accepted Submission Formats *
                </label>
                <div className="flex flex-wrap gap-2">
                  {ACCEPTED_ASSIGNMENT_FORMATS.map((fmt) => {
                    const selected = values.accepted_formats.includes(fmt);
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => toggleAcceptedFormat(fmt)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-text-main'
                            : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {fmt}
                      </button>
                    );
                  })}
                </div>
                {stepErrors.accepted_formats && (
                  <p className="text-xs text-rose-400">{stepErrors.accepted_formats}</p>
                )}
              </div>

              <FormTextarea
                label="Assignment Evaluation Rubric *"
                rows={4}
                placeholder="Explain how practical submissions are scored (e.g., correctness, edge cases, clarity, documentation)..."
                error={stepErrors.evaluation_rubric}
                {...register('evaluation_rubric')}
              />

              {/* Private Reference File Upload */}
              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-text-main">
                      Optional Reference Attachment
                    </p>
                    <p className="text-xs text-text-muted">
                      Starter dataset, API spec, or assignment brief (PDF, ZIP, DOCX, MD, CSV, PNG/JPG up to 10 MB).
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-3.5 py-2 text-xs font-semibold text-text-main hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20">
                    {uploadingRef ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                    )}
                    <span>{uploadingRef ? 'Uploading...' : 'Attach Reference File'}</span>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.zip,.txt,.md,.csv,.png,.jpg,.jpeg,.docx"
                      onChange={(e) => void handleUploadReferenceFile(e)}
                      disabled={uploadingRef}
                    />
                  </label>
                </div>

                {values.reference_file_name && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-text-main">
                      <FileUp className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                      {values.reference_file_name}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePreviewReferenceFile()}
                        className="font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                      >
                        Signed Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveReferenceFile()}
                        className="text-rose-400 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 5 && (
            <motion.div
              key="step-5-oa"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <CampaignOAConfigStep
                jobTitle={values.job_title}
                requiredSkills={values.required_technical_skills}
                config={oaConfig}
                onChange={setOaConfig}
                onNotify={(title, description) =>
                  pushToast({ title, description, variant: 'success' })
                }
              />
            </motion.div>
          )}

          {step === 6 && (
            <motion.div
              key="step-6"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Step 6: Blind Shortlisting Settings
                </h2>
                <p className="text-xs text-text-muted">
                  Set shortlist cap and qualifying score. Identities stay hidden until lock.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label="Maximum Shortlist Size *"
                  type="number"
                  min={1}
                  max={500}
                  error={stepErrors.max_shortlist_size}
                  {...register('max_shortlist_size')}
                />
                <FormInput
                  label="Minimum Qualifying Score (0 - 100) *"
                  type="number"
                  min={0}
                  max={100}
                  error={stepErrors.min_qualifying_score}
                  {...register('min_qualifying_score')}
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
                  checked={values.require_technical_questions}
                  onChange={(e) =>
                    setValue('require_technical_questions', e.target.checked, {
                      shouldDirty: true,
                    })
                  }
                />
                <div>
                  <p className="text-sm font-semibold text-text-main">
                    Require Personalized Verification Questions
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Generate tailored follow-up questions from each candidate&apos;s submitted work.
                  </p>
                </div>
              </label>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-text-main">
                      Candidate Ranking Weights (Must Total 100%)
                    </p>
                    <p className="text-xs text-text-muted">
                      Configure before publishing. Defaults: 35% Assignment, 25% Tech Skills, 15% Problem Solving, 15% Questions, 10% Skill Match.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                      validateConfigWeightsClient(rankingWeights).valid
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#A8FFCB]'
                        : 'bg-rose-500/15 text-rose-500 dark:text-rose-300'
                    }`}
                  >
                    Total: {validateConfigWeightsClient(rankingWeights).total}%
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-5">
                  {(
                    [
                      ['assignment_weight', 'Assignment %'],
                      ['technical_skill_weight', 'Tech Skills %'],
                      ['problem_solving_weight', 'Problem Solving %'],
                      ['question_performance_weight', 'Questions %'],
                      ['skill_match_weight', 'Skill Match %'],
                    ] as [keyof typeof rankingWeights, string][]
                  ).map(([field, label]) => (
                    <div key={field} className="rounded-xl border border-line-subtle/15 bg-bg-inset p-2.5">
                      <label className="block text-[11px] font-medium text-text-muted">{label}</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={Number(rankingWeights[field] ?? 0)}
                        onChange={(e) =>
                          setRankingWeights((prev) => ({
                            ...prev,
                            [field]: Number(e.target.value) || 0,
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-line-subtle/15 bg-transparent px-2 py-1 font-mono text-xs font-bold text-text-main"
                      />
                    </div>
                  ))}
                </div>
                {stepErrors.ranking_weights && (
                  <p className="text-xs text-rose-400">{stepErrors.ranking_weights}</p>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-xs text-text-muted">
                <div className="flex items-center gap-2 font-semibold text-emerald-600 dark:text-[#A8FFCB]">
                  <ShieldCheck className="h-4 w-4" />
                  Human-Led Blind Hiring
                </div>
                <p className="mt-1">
                  Scores guide human review—no automatic rejections. Identities unlock only on shortlist lock.
                </p>
              </div>
            </motion.div>
          )}

          {step === 7 && (
            <motion.div
              key="step-7"
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-text-main">
                  Step 7: Preview &amp; Publish
                </h2>
                <p className="text-xs text-text-muted">
                  Review your campaign before saving or publishing.
                </p>
              </div>

              <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle/10 pb-4">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                      {companyName} • {values.department || 'General'}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-text-main">
                      {values.job_title || 'Untitled Role'}
                    </h3>
                    <p className="mt-1 text-xs text-text-muted">
                      {values.job_type} • {values.work_mode}
                      {values.job_location ? ` • ${values.job_location}` : ''} •{' '}
                      {values.vacancies} vacancy(ies)
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="text-text-muted">Deadline</p>
                    <p className="font-semibold text-text-main">
                      {values.application_deadline || 'Not set'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Job Description
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-text-main">
                    {values.job_description || 'No description provided yet.'}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                      Required Technical Skills
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {values.required_technical_skills.length > 0 ? (
                        values.required_technical_skills.map((s) => (
                          <span
                            key={`prev-req-${s}`}
                            className="rounded-lg border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-lime-500/12 dark:bg-[#C8FF2E]/12 px-2.5 py-0.5 text-xs text-text-main"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-amber-400">None added yet</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                      Practical Assignment ({values.assignment_source === 'meritiq_generated' ? 'Created by MeritIQ' : 'Company Provided'})
                    </p>
                    <p className="mt-1 text-sm font-semibold text-text-main">
                      {values.assignment_title || 'Not defined'}
                    </p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      Formats: {values.accepted_formats.join(', ')}
                    </p>
                  </div>
                </div>

                {/* 4-Stage Assessment Pipeline Preview */}
                <div className="rounded-xl border border-line-subtle/15 bg-bg-card p-3.5 text-xs">
                  <p className="font-semibold text-text-main">
                    4-Stage Blind Assessment Pipeline
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-line-subtle/10 bg-bg-inset px-2.5 py-2">
                      <span className="font-mono text-[10px] text-text-muted">STAGE 1</span>
                      <p className="font-semibold text-text-main">Practical Assignment</p>
                      <p className="text-[11px] text-text-muted">
                        {values.assignment_source === 'meritiq_generated' ? 'By MeritIQ' : 'By Company'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line-subtle/10 bg-bg-inset px-2.5 py-2">
                      <span className="font-mono text-[10px] text-text-muted">STAGE 2</span>
                      <p className="font-semibold text-text-main">Post-Assignment Quiz</p>
                      <p className="text-[11px] text-text-muted">
                        {oaConfig.require_post_assignment_quiz
                          ? `${oaConfig.post_assignment_quiz_duration_minutes}m Proctored`
                          : 'Disabled'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line-subtle/10 bg-bg-inset px-2.5 py-2">
                      <span className="font-mono text-[10px] text-text-muted">STAGE 3</span>
                      <p className="font-semibold text-text-main">Secure Coding / OA</p>
                      <p className="text-[11px] text-text-muted">
                        {oaConfig.enabled
                          ? `${oaConfig.oa_source === 'meritiq_generated' ? 'By MeritIQ' : 'By Company'} • ${oaConfig.duration_minutes}m (${oaConfig.proctoring_level})`
                          : 'Disabled'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line-subtle/10 bg-bg-inset px-2.5 py-2">
                      <span className="font-mono text-[10px] text-text-muted">STAGE 4</span>
                      <p className="font-semibold text-text-main">Post-OA Quiz</p>
                      <p className="text-[11px] text-text-muted">
                        {oaConfig.enabled && oaConfig.require_post_oa_quiz
                          ? `${oaConfig.post_oa_quiz_duration_minutes}m Code Authorship`
                          : 'Disabled'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 border-t border-line-subtle/10 pt-4 sm:grid-cols-3 text-xs">
                  <div>
                    <p className="text-text-muted">Max Shortlist Size</p>
                    <p className="mt-0.5 font-semibold text-text-main">
                      {values.max_shortlist_size} candidates
                    </p>
                  </div>
                  <div>
                    <p className="text-text-muted">Min Qualifying Score</p>
                    <p className="mt-0.5 font-semibold text-text-main">
                      {values.min_qualifying_score}%
                    </p>
                  </div>
                  <div>
                    <p className="text-text-muted">Verification Questions</p>
                    <p className="mt-0.5 font-semibold text-text-main">
                      {values.require_technical_questions ? 'Required' : 'Optional'}
                    </p>
                  </div>
                </div>
              </div>

              <SocialSyndicationPanel
                settings={socialSettings}
                onChange={setSocialSettings}
                companyName={companyName}
                campaignId={values.id}
                jobTitle={values.job_title}
                department={values.department}
                jobType={values.job_type}
                workMode={values.work_mode}
                jobLocation={values.job_location}
                vacancies={Number(values.vacancies || 1)}
                applicationDeadline={values.application_deadline || null}
                requiredSkills={values.required_technical_skills}
              />

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  disabled={savingMode !== null}
                  className="inline-flex items-center gap-2 rounded-xl border border-line-subtle/20 bg-bg-inset px-5 py-2.5 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                >
                  <Save className="h-4 w-4 text-lime-700 dark:text-[#C8FF2E]" />
                  Save as Draft
                </button>
                <MagneticButton
                  variant="primary"
                  onClick={handleOpenPublishConfirm}
                  disabled={savingMode !== null}
                >
                  {savingMode === 'publish' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Rocket className="h-4 w-4" />
                  )}
                  <span>
                    {currentStatus === 'published' ? 'Update Published Campaign' : 'Publish Campaign'}
                  </span>
                </MagneticButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Navigation */}
        <div className="mt-8 flex items-center justify-between border-t border-line-subtle/10 pt-5">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 1}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-main transition hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous Step
          </button>

          {step < 7 && (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90"
            >
              Next Step
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Publish Confirmation Modal */}
      {publishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-panel max-w-md rounded-3xl border border-lime-600/40 dark:border-[#C8FF2E]/40 p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-700 dark:text-[#C8FF2E]">
                <AlertCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-text-main">
                  Confirm Campaign Publication
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
                  Publishing <strong>{values.job_title}</strong> makes the role, skills, and task
                  visible to applicants. Internal criteria and notes stay private.
                </p>
                {socialSettings.auto_post_on_publish &&
                  socialSettings.enabled_platforms.length > 0 && (
                    <p className="mt-2 rounded-xl border border-lime-500/30 bg-lime-500/10 px-3 py-2 text-[11px] font-medium text-lime-700 dark:text-[#C8FF2E]">
                      Auto-Post enabled: this job will also be syndicated automatically across{' '}
                      {socialSettings.enabled_platforms.length} social channel
                      {socialSettings.enabled_platforms.length === 1 ? '' : 's'} with a live public
                      apply link.
                    </p>
                  )}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                className="rounded-xl border border-line-subtle/15 bg-bg-inset px-4 py-2 text-xs font-semibold text-text-muted hover:text-text-main"
              >
                Review Again
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmPublish()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]"
              >
                <Rocket className="h-3.5 w-3.5" />
                Confirm &amp; Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Publish Social Distribution Hub */}
      <SocialDispatchModal
        open={socialDispatchOpen}
        onClose={() => {
          setSocialDispatchOpen(false);
          if (pendingPublishedBundle) {
            const toFinish = pendingPublishedBundle;
            setPendingPublishedBundle(null);
            onSaved(toFinish);
          }
        }}
        bundle={pendingPublishedBundle}
        companyName={companyName}
        initialPosts={dispatchedPosts}
        justPublished
        onPostsUpdated={setDispatchedPosts}
      />
    </div>
  );
}
