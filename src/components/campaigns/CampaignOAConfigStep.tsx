import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Code2,
  HelpCircle,
  Lock,
  Maximize2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { generateMeritCodingOA } from '@/utils/meritAssessmentGenerator';
import type {
  CampaignOAConfig,
  CodingProblem,
  ContentAuthoringSource,
  OAMcqQuestion,
  OATestMode,
  ProctoringLevel,
  QuizMixPreset,
} from '@/types/assessment';

interface CampaignOAConfigStepProps {
  jobTitle: string;
  requiredSkills: string[];
  config: CampaignOAConfig;
  onChange: (next: CampaignOAConfig) => void;
  onNotify?: (title: string, description: string) => void;
}

export function CampaignOAConfigStep({
  jobTitle,
  requiredSkills,
  config,
  onChange,
  onNotify,
}: CampaignOAConfigStepProps) {
  const [expandedProblemId, setExpandedProblemId] = useState<string | null>(
    config.coding_problems[0]?.id ?? null
  );

  const patch = (partial: Partial<CampaignOAConfig>) => {
    onChange({ ...config, ...partial });
  };

  const handleGenerateWithMeritIQ = (modeOverride?: OATestMode) => {
    const mode = modeOverride ?? config.oa_mode;
    const generated = generateMeritCodingOA({
      jobTitle,
      requiredSkills,
      oaMode: mode,
    });
    onChange({
      ...config,
      oa_source: 'meritiq_generated',
      oa_mode: mode,
      oa_title: generated.oa_title,
      oa_instructions: generated.oa_instructions,
      coding_problems: generated.coding_problems,
      mcq_questions: generated.mcq_questions,
    });
    setExpandedProblemId(generated.coding_problems[0]?.id ?? null);
    onNotify?.(
      'MeritIQ OA Package Generated',
      `Generated ${generated.coding_problems.length} coding problem(s) and ${generated.mcq_questions.length} MCQ(s) tailored to ${jobTitle || 'this role'}.`
    );
  };

  const handleSelectSource = (source: ContentAuthoringSource) => {
    if (
      source === 'meritiq_generated' &&
      config.coding_problems.length === 0 &&
      config.mcq_questions.length === 0
    ) {
      handleGenerateWithMeritIQ();
      return;
    }
    patch({ oa_source: source });
  };

  const addCodingProblem = () => {
    const id = `custom-code-${Date.now()}`;
    const newProb: CodingProblem = {
      id,
      title: 'Custom Coding Challenge',
      difficulty: 'medium',
      function_name: 'solve',
      prompt: 'Describe the problem statement, input format, and expected return value clearly.',
      constraints: 'Specify input bounds and target Big-O complexity.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function solve(input) {\n  // Implement your solution\n  return input;\n}`,
        typescript: `function solve(input: any): any {\n  return input;\n}`,
        python: `def solve(input):\n    return input`,
      },
      visible_test_cases: [
        { input: '[[1, 2, 3]]', expected_output: '[1,2,3]', explanation: 'Sample visible test case' },
      ],
      hidden_test_cases: [{ input: '[[]]', expected_output: '[]' }],
      max_points: 50,
      time_limit_ms: 2000,
    };
    patch({ coding_problems: [...config.coding_problems, newProb] });
    setExpandedProblemId(id);
  };

  const updateCodingProblem = (index: number, partial: Partial<CodingProblem>) => {
    const next = [...config.coding_problems];
    next[index] = { ...next[index], ...partial };
    patch({ coding_problems: next });
  };

  const removeCodingProblem = (index: number) => {
    patch({ coding_problems: config.coding_problems.filter((_, i) => i !== index) });
  };

  const addMcqQuestion = () => {
    const newQ: OAMcqQuestion = {
      id: `custom-mcq-${Date.now()}`,
      topic: requiredSkills[0] || 'Core Engineering',
      difficulty: 'medium',
      question_text: '',
      options: ['', '', '', ''],
      correct_option_index: 0,
      explanation: '',
      points: 10,
    };
    patch({ mcq_questions: [...config.mcq_questions, newQ] });
  };

  const updateMcqQuestion = (index: number, partial: Partial<OAMcqQuestion>) => {
    const next = [...config.mcq_questions];
    next[index] = { ...next[index], ...partial };
    patch({ mcq_questions: next });
  };

  const removeMcqQuestion = (index: number) => {
    patch({ mcq_questions: config.mcq_questions.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-6">
      {/* Header + 4-Stage Pipeline Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-text-main">
            Step 5: Secure Coding Test / OA &amp; Verification Quizzes
          </h2>
          <p className="text-xs text-text-muted">
            Configure the proctored Coding/OA test and Post-Assignment / Post-OA verification quizzes.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-500/35 bg-lime-500/10 px-3 py-1 text-[11px] font-semibold text-lime-700 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          ExamSecure Hardened • Blind-Safe
        </span>
      </div>

      {/* Pipeline Visual Strip */}
      <div className="grid gap-2 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-3.5 sm:grid-cols-4">
        {[
          { num: 'Stage 1', label: 'Practical Assignment', active: true },
          { num: 'Stage 2', label: 'Post-Assignment Quiz', active: config.require_post_assignment_quiz },
          { num: 'Stage 3', label: 'Secure Coding / OA', active: config.enabled },
          { num: 'Stage 4', label: 'Post-OA Quiz', active: config.enabled && config.require_post_oa_quiz },
        ].map((stage) => (
          <div
            key={stage.num}
            className={`rounded-xl border px-3 py-2 text-xs ${
              stage.active
                ? 'border-lime-600/35 bg-lime-500/10 text-text-main dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10'
                : 'border-line-subtle/10 bg-bg-inset text-text-muted opacity-60'
            }`}
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
              {stage.num}
            </p>
            <p className="mt-0.5 font-semibold">{stage.label}</p>
          </div>
        ))}
      </div>

      {/* Stage Quiz Toggles & Enable Coding/OA */}
      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-3.5">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
            checked={config.require_post_assignment_quiz}
            onChange={(e) => patch({ require_post_assignment_quiz: e.target.checked })}
          />
          <div>
            <p className="text-xs font-semibold text-text-main">Stage 2: Post-Assignment Quiz</p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Verifies understanding of submitted assignment ({config.post_assignment_quiz_duration_minutes}m).
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-3.5">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
            checked={config.enabled}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          <div>
            <p className="text-xs font-semibold text-text-main">Stage 3: Coding / OA Test</p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Timed, proctored coding &amp; technical OA ({config.duration_minutes}m).
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-3.5">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
            disabled={!config.enabled}
            checked={config.enabled && config.require_post_oa_quiz}
            onChange={(e) => patch({ require_post_oa_quiz: e.target.checked })}
          />
          <div>
            <p className="text-xs font-semibold text-text-main">Stage 4: Post-OA Verification Quiz</p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Code-grounded complexity &amp; authorship quiz ({config.post_oa_quiz_duration_minutes}m).
            </p>
          </div>
        </label>
      </div>

      {/* Additive FH-4 Controls: Optional Two-Stage Gate + Quiz Format Mix */}
      <div className="grid gap-3 rounded-2xl border border-lime-600/25 bg-lime-500/[0.04] p-4 dark:border-[#C8FF2E]/25 dark:bg-[#C8FF2E]/[0.04] md:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
            checked={config.two_stage_gate_enabled ?? true}
            onChange={(e) => patch({ two_stage_gate_enabled: e.target.checked })}
          />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-xs font-bold text-text-main">
                Two-Stage OA Release Gate
              </p>
              <span className="rounded-full border border-lime-600/35 bg-lime-500/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase text-lime-700 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
                {(config.two_stage_gate_enabled ?? true) ? 'Gated (Recommended)' : 'Immediate'}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
              Stage 1 AI-allowed Assignment + Skill Recheck Quiz → Company manually unlocks Stage 2 Secure OA (tab-switch &amp; copy-paste guardrails + fast post-OA AI-usage quiz).
            </p>
          </div>
        </label>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-text-main">
            Verification Quiz Format Mix
          </label>
          <select
            value={config.quiz_mix_preset ?? 'fh4_30_40_30'}
            onChange={(e) => patch({ quiz_mix_preset: e.target.value as QuizMixPreset })}
            className="w-full rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-2 text-xs font-medium text-text-main"
          >
            <option value="fh4_30_40_30">
              30% MCQ / 40% Match-Order / 30% Short Answer (Bhashini Voice Ready)
            </option>
            <option value="adaptive_6type">
              6-Type Adaptive Suite (Multi-Select, Bug Spotter, Trace, Ordering, Matrix)
            </option>
          </select>
          <p className="text-[11px] text-text-muted">
            Both formats run under sticky server countdown timer and zero-PII blind grading.
          </p>
        </div>
      </div>

      {config.enabled && (
        <>
          {/* Authoring Source Selector: Created by MeritIQ vs Company Provided */}
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-text-main">
              Who Creates the Coding Test / OA? *
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleSelectSource('meritiq_generated')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  config.oa_source === 'meritiq_generated'
                    ? 'border-lime-600/60 bg-lime-500/10 ring-1 ring-lime-600/30 dark:border-[#C8FF2E]/60 dark:bg-[#C8FF2E]/10 dark:ring-[#C8FF2E]/30'
                    : 'border-line-subtle/15 bg-bg-inset/50 hover:border-line-subtle/35'
                }`}
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-text-main">Created by MeritIQ</p>
                    {config.oa_source === 'meritiq_generated' && (
                      <CheckCircle2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    MeritIQ generates role-tailored coding problems, hidden test cases, and technical MCQs automatically. You can review or edit anytime.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectSource('company_provided')}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  config.oa_source === 'company_provided'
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
                    {config.oa_source === 'company_provided' && (
                      <CheckCircle2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    Author your own custom coding challenges, visible &amp; hidden test cases, and proprietary technical MCQs.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Format, Timing, and MeritIQ Generate CTA */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-text-soft">OA Format</label>
              <select
                value={config.oa_mode}
                onChange={(e) => {
                  const nextMode = e.target.value as OATestMode;
                  if (config.oa_source === 'meritiq_generated') {
                    handleGenerateWithMeritIQ(nextMode);
                  } else {
                    patch({ oa_mode: nextMode });
                  }
                }}
                className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2.5 text-xs text-text-main"
              >
                <option value="hybrid">Hybrid (Coding + MCQ)</option>
                <option value="coding">Coding Only</option>
                <option value="mcq">MCQ OA Only</option>
              </select>
            </div>

            <FormInput
              label="OA Duration (mins)"
              type="number"
              min={10}
              max={240}
              value={config.duration_minutes}
              onChange={(e) => patch({ duration_minutes: Number(e.target.value) || 60 })}
            />
            <FormInput
              label="Passing Score (%)"
              type="number"
              min={0}
              max={100}
              value={config.passing_score}
              onChange={(e) => patch({ passing_score: Number(e.target.value) || 65 })}
            />
            <FormInput
              label="Quiz Durations (mins)"
              type="number"
              min={5}
              max={90}
              value={config.post_oa_quiz_duration_minutes}
              onChange={(e) => {
                const v = Number(e.target.value) || 15;
                patch({
                  post_assignment_quiz_duration_minutes: v,
                  post_oa_quiz_duration_minutes: v,
                });
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label="Coding / OA Title"
              value={config.oa_title}
              onChange={(e) => patch({ oa_title: e.target.value })}
              placeholder={`e.g., ${jobTitle || 'Software Engineer'} — Technical OA`}
            />
            <div className="flex items-end">
              {config.oa_source === 'meritiq_generated' && (
                <button
                  type="button"
                  onClick={() => handleGenerateWithMeritIQ()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-lime-600/45 bg-lime-500/15 px-4 py-2.5 text-xs font-semibold text-text-main transition hover:bg-lime-500/25 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate / Refresh OA Pack from JD &amp; Skills
                </button>
              )}
            </div>
          </div>

          <FormTextarea
            label="Candidate OA Instructions"
            rows={3}
            value={config.oa_instructions}
            onChange={(e) => patch({ oa_instructions: e.target.value })}
            placeholder="Instructions shown to candidates during pre-flight security check..."
          />

          {/* ExamSecure Hardened Proctoring Controls */}
          <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                <div>
                  <h3 className="text-sm font-semibold text-text-main">
                    ExamSecure Proctoring &amp; Anti-Cheat Security Policy
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Server-enforced timer, hidden answer keys, single-tab lock, SHA-256 audit chain &amp; blind-safe on-device webcam monitoring.
                  </p>
                </div>
              </div>
              <select
                value={config.proctoring_level}
                onChange={(e) => {
                  const lvl = e.target.value as ProctoringLevel;
                  patch({
                    proctoring_level: lvl,
                    require_fullscreen: lvl === 'strict',
                    require_webcam: lvl === 'strict',
                  });
                }}
                className="rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-1.5 text-xs font-semibold text-text-main"
              >
                <option value="strict">Strict Lockdown (Recommended)</option>
                <option value="standard">Standard Browser Monitoring</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line-subtle/10 bg-bg-card p-3 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
                  checked={config.require_fullscreen}
                  onChange={(e) => patch({ require_fullscreen: e.target.checked })}
                />
                <Maximize2 className="h-3.5 w-3.5 text-text-muted" />
                <span className="font-medium text-text-main">Enforce Fullscreen</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line-subtle/10 bg-bg-card p-3 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
                  checked={config.require_webcam}
                  onChange={(e) => patch({ require_webcam: e.target.checked })}
                />
                <Camera className="h-3.5 w-3.5 text-text-muted" />
                <span className="font-medium text-text-main">On-Device Webcam</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line-subtle/10 bg-bg-card p-3 text-xs">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-lime-600 dark:accent-[#C8FF2E]"
                  checked={config.auto_submit_on_max_violations}
                  onChange={(e) => patch({ auto_submit_on_max_violations: e.target.checked })}
                />
                <Lock className="h-3.5 w-3.5 text-text-muted" />
                <span className="font-medium text-text-main">Auto-Lock on Max Strikes</span>
              </label>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle/10 bg-bg-card px-3 py-2 text-xs">
                <span className="text-text-muted">Max Strikes</span>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={config.max_violations}
                  onChange={(e) => patch({ max_violations: Number(e.target.value) || 5 })}
                  className="w-16 rounded-lg border border-line-subtle/15 bg-transparent px-2 py-1 text-center font-mono text-xs font-bold text-text-main"
                />
              </div>
            </div>
          </div>

          {/* Coding Problems Builder */}
          {config.oa_mode !== 'mcq' && (
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                  <h3 className="text-sm font-semibold text-text-main">
                    Coding Challenges ({config.coding_problems.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={addCodingProblem}
                  className="inline-flex items-center gap-1 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-1.5 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Coding Problem
                </button>
              </div>

              {config.coding_problems.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No coding problems added yet. Click &quot;Generate / Refresh OA Pack&quot; or &quot;Add Coding Problem&quot;.
                </p>
              ) : (
                <div className="space-y-3">
                  {config.coding_problems.map((prob, idx) => {
                    const isOpen = expandedProblemId === prob.id;
                    return (
                      <div
                        key={prob.id}
                        className="rounded-2xl border border-line-subtle/15 bg-bg-card p-3.5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedProblemId(isOpen ? null : prob.id)}
                            className="flex items-center gap-2 text-left"
                          >
                            <span className="rounded-lg bg-bg-inset px-2 py-0.5 font-mono text-[11px] font-bold text-text-main">
                              Q{idx + 1}
                            </span>
                            <span className="text-xs font-bold text-text-main">{prob.title}</span>
                            <span className="rounded-full border border-line-subtle/15 px-2 py-0.5 text-[10px] uppercase text-text-muted">
                              {prob.difficulty} • {prob.max_points} pts •{' '}
                              {prob.visible_test_cases.length} visible /{' '}
                              {prob.hidden_test_cases?.length ?? 0} hidden tests
                            </span>
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedProblemId(isOpen ? null : prob.id)}
                              className="text-xs font-semibold text-text-muted hover:text-text-main"
                            >
                              {isOpen ? 'Collapse' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCodingProblem(idx)}
                              className="rounded-lg p-1 text-text-muted hover:text-rose-400"
                              aria-label="Remove problem"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="space-y-3 border-t border-line-subtle/10 pt-3">
                            <div className="grid gap-3 sm:grid-cols-3">
                              <FormInput
                                label="Problem Title"
                                value={prob.title}
                                onChange={(e) => updateCodingProblem(idx, { title: e.target.value })}
                              />
                              <FormInput
                                label="Function Name"
                                value={prob.function_name}
                                onChange={(e) =>
                                  updateCodingProblem(idx, { function_name: e.target.value })
                                }
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="mb-1 block text-xs font-semibold text-text-soft">
                                    Difficulty
                                  </label>
                                  <select
                                    value={prob.difficulty}
                                    onChange={(e) =>
                                      updateCodingProblem(idx, {
                                        difficulty: e.target.value as CodingProblem['difficulty'],
                                      })
                                    }
                                    className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-2.5 py-2 text-xs text-text-main"
                                  >
                                    <option value="easy">Easy</option>
                                    <option value="medium">Medium</option>
                                    <option value="hard">Hard</option>
                                  </select>
                                </div>
                                <FormInput
                                  label="Points"
                                  type="number"
                                  min={10}
                                  max={200}
                                  value={prob.max_points}
                                  onChange={(e) =>
                                    updateCodingProblem(idx, {
                                      max_points: Number(e.target.value) || 50,
                                    })
                                  }
                                />
                              </div>
                            </div>

                            <FormTextarea
                              label="Problem Statement"
                              rows={4}
                              value={prob.prompt}
                              onChange={(e) => updateCodingProblem(idx, { prompt: e.target.value })}
                            />

                            <div className="grid gap-3 sm:grid-cols-2">
                              <FormInput
                                label="Constraints"
                                value={prob.constraints}
                                onChange={(e) =>
                                  updateCodingProblem(idx, { constraints: e.target.value })
                                }
                              />
                              <FormTextarea
                                label="JavaScript Starter Code"
                                rows={3}
                                value={prob.starter_code.javascript}
                                onChange={(e) =>
                                  updateCodingProblem(idx, {
                                    starter_code: {
                                      ...prob.starter_code,
                                      javascript: e.target.value,
                                    },
                                  })
                                }
                              />
                            </div>

                            {/* Visible Test Cases */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-text-main">
                                  Visible Test Cases (JSON args array → expected JSON)
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCodingProblem(idx, {
                                      visible_test_cases: [
                                        ...prob.visible_test_cases,
                                        { input: '[]', expected_output: '[]', explanation: '' },
                                      ],
                                    })
                                  }
                                  className="text-[11px] font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                                >
                                  + Add Visible Test
                                </button>
                              </div>
                              {prob.visible_test_cases.map((tc, tIdx) => (
                                <div key={`vtc-${tIdx}`} className="grid gap-2 sm:grid-cols-12">
                                  <input
                                    type="text"
                                    value={tc.input}
                                    onChange={(e) => {
                                      const next = [...prob.visible_test_cases];
                                      next[tIdx] = { ...tc, input: e.target.value };
                                      updateCodingProblem(idx, { visible_test_cases: next });
                                    }}
                                    placeholder='Input args JSON e.g. [[1,2], 3]'
                                    className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] text-text-main sm:col-span-5"
                                  />
                                  <input
                                    type="text"
                                    value={tc.expected_output}
                                    onChange={(e) => {
                                      const next = [...prob.visible_test_cases];
                                      next[tIdx] = { ...tc, expected_output: e.target.value };
                                      updateCodingProblem(idx, { visible_test_cases: next });
                                    }}
                                    placeholder="Expected output JSON"
                                    className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1.5 font-mono text-[11px] text-text-main sm:col-span-6"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCodingProblem(idx, {
                                        visible_test_cases: prob.visible_test_cases.filter(
                                          (_, i) => i !== tIdx
                                        ),
                                      })
                                    }
                                    className="flex items-center justify-center text-text-muted hover:text-rose-400 sm:col-span-1"
                                    aria-label="Remove test case"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Hidden Test Cases (never sent to applicant browser) */}
                            <div className="space-y-2 rounded-xl border border-line-subtle/10 bg-bg-inset/50 p-3">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-main">
                                  <Lock className="h-3 w-3 text-lime-600 dark:text-[#C8FF2E]" />
                                  Hidden Server-Only Test Cases ({prob.hidden_test_cases?.length ?? 0})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCodingProblem(idx, {
                                      hidden_test_cases: [
                                        ...(prob.hidden_test_cases ?? []),
                                        { input: '[]', expected_output: '[]' },
                                      ],
                                    })
                                  }
                                  className="text-[11px] font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                                >
                                  + Add Hidden Test
                                </button>
                              </div>
                              {(prob.hidden_test_cases ?? []).map((tc, tIdx) => (
                                <div key={`htc-${tIdx}`} className="grid gap-2 sm:grid-cols-12">
                                  <input
                                    type="text"
                                    value={tc.input}
                                    onChange={(e) => {
                                      const next = [...(prob.hidden_test_cases ?? [])];
                                      next[tIdx] = { ...tc, input: e.target.value };
                                      updateCodingProblem(idx, { hidden_test_cases: next });
                                    }}
                                    placeholder="Hidden input args JSON"
                                    className="rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5 font-mono text-[11px] text-text-main sm:col-span-5"
                                  />
                                  <input
                                    type="text"
                                    value={tc.expected_output}
                                    onChange={(e) => {
                                      const next = [...(prob.hidden_test_cases ?? [])];
                                      next[tIdx] = { ...tc, expected_output: e.target.value };
                                      updateCodingProblem(idx, { hidden_test_cases: next });
                                    }}
                                    placeholder="Hidden expected output JSON"
                                    className="rounded-lg border border-line-subtle/15 bg-bg-card px-2.5 py-1.5 font-mono text-[11px] text-text-main sm:col-span-6"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCodingProblem(idx, {
                                        hidden_test_cases: (prob.hidden_test_cases ?? []).filter(
                                          (_, i) => i !== tIdx
                                        ),
                                      })
                                    }
                                    className="flex items-center justify-center text-text-muted hover:text-rose-400 sm:col-span-1"
                                    aria-label="Remove hidden test case"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Objective Technical MCQs Builder */}
          {config.oa_mode !== 'coding' && (
            <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-lime-600 dark:text-[#C8FF2E]" />
                  <h3 className="text-sm font-semibold text-text-main">
                    Technical OA Multiple-Choice Questions ({config.mcq_questions.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={addMcqQuestion}
                  className="inline-flex items-center gap-1 rounded-xl border border-line-subtle/20 bg-bg-card px-3 py-1.5 text-xs font-semibold text-text-main hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add MCQ
                </button>
              </div>

              {config.mcq_questions.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No MCQs added yet. Click &quot;Generate / Refresh OA Pack&quot; or &quot;Add MCQ&quot;.
                </p>
              ) : (
                <div className="space-y-3">
                  {config.mcq_questions.map((q, qIdx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-line-subtle/15 bg-bg-card p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-text-muted">
                          MCQ #{qIdx + 1} • {q.topic} ({q.points} pts)
                        </span>
                        <button
                          type="button"
                          onClick={() => removeMcqQuestion(qIdx)}
                          className="text-text-muted hover:text-rose-400"
                          aria-label="Remove MCQ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={q.question_text}
                        onChange={(e) =>
                          updateMcqQuestion(qIdx, { question_text: e.target.value })
                        }
                        placeholder="Enter technical multiple-choice question..."
                        className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2 text-xs text-text-main"
                      />
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = (q.correct_option_index ?? 0) === optIdx;
                          return (
                            <div
                              key={`opt-${qIdx}-${optIdx}`}
                              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                                isCorrect
                                  ? 'border-lime-600/50 bg-lime-500/10 dark:border-[#C8FF2E]/50 dark:bg-[#C8FF2E]/10'
                                  : 'border-line-subtle/15 bg-bg-inset'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`correct-mcq-${q.id}`}
                                checked={isCorrect}
                                onChange={() =>
                                  updateMcqQuestion(qIdx, { correct_option_index: optIdx })
                                }
                                title="Mark as correct option (stored server-side only)"
                                className="accent-lime-600 dark:accent-[#C8FF2E]"
                              />
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const nextOpts = [...q.options];
                                  nextOpts[optIdx] = e.target.value;
                                  updateMcqQuestion(qIdx, { options: nextOpts });
                                }}
                                placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                className="w-full bg-transparent text-xs text-text-main focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
