import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { analyzeJobDescription, isAIAnalyzerConfigured } from '../../services/aiAssistantService';
import type { AIJDAnalysisResult } from '../../types/campaign';

interface AIJobAssistantProps {
  jobTitle: string;
  jobDescription: string;
  onApplyRequiredSkills: (skills: string[]) => void;
  onApplyPreferredSkills: (skills: string[]) => void;
  onApplySoftSkills: (skills: string[]) => void;
  onAppendResponsibilities: (lines: string[]) => void;
  onAppendEvaluationCriteria: (lines: string[]) => void;
}

export function AIJobAssistant({
  jobTitle,
  jobDescription,
  onApplyRequiredSkills,
  onApplyPreferredSkills,
  onApplySoftSkills,
  onAppendResponsibilities,
  onAppendEvaluationCriteria,
}: AIJobAssistantProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AIJDAnalysisResult | null>(null);
  const [selectedReq, setSelectedReq] = useState<string[]>([]);
  const [selectedPref, setSelectedPref] = useState<string[]>([]);
  const [selectedSoft, setSelectedSoft] = useState<string[]>([]);
  const [selectedResp, setSelectedResp] = useState<string[]>([]);
  const [selectedCriteria, setSelectedCriteria] = useState<string[]>([]);

  const handleAnalyze = async () => {
    if (!jobDescription.trim()) return;
    setAnalyzing(true);
    try {
      const result = await analyzeJobDescription(jobTitle, jobDescription);
      setAnalysis(result);
      setSelectedReq(result.extractedRequiredSkills);
      setSelectedPref(result.extractedPreferredSkills);
      setSelectedSoft(result.extractedSoftSkills);
      setSelectedResp([]);
      setSelectedCriteria([]);
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleItem = (list: string[], setList: (next: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  };

  const handleApplyApproved = () => {
    if (selectedReq.length > 0) onApplyRequiredSkills(selectedReq);
    if (selectedPref.length > 0) onApplyPreferredSkills(selectedPref);
    if (selectedSoft.length > 0) onApplySoftSkills(selectedSoft);
    if (selectedResp.length > 0) onAppendResponsibilities(selectedResp);
    if (selectedCriteria.length > 0) onAppendEvaluationCriteria(selectedCriteria);
  };

  const totalSelected =
    selectedReq.length +
    selectedPref.length +
    selectedSoft.length +
    selectedResp.length +
    selectedCriteria.length;

  return (
    <div className="rounded-2xl border border-lime-600/30 dark:border-[#C8FF2E]/30 bg-lime-500/5 dark:bg-[#C8FF2E]/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-lime-700 dark:text-[#C8FF2E]">
              <Cpu className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-semibold text-text-main">
              AI Job Description Assistant
            </h4>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isAIAnalyzerConfigured
                  ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-[#A8FFCB]'
                  : 'border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300'
              }`}
            >
              {isAIAnalyzerConfigured ? 'AI API Connected' : 'Placeholder Mode (No AI API)'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-text-muted">
            Extract skills and flag vague or biased wording. Nothing is added without your approval.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleAnalyze()}
          disabled={analyzing || jobDescription.trim().length < 20}
          className="inline-flex items-center gap-2 rounded-xl border border-lime-600/40 dark:border-[#C8FF2E]/40 bg-lime-500/10 dark:bg-[#C8FF2E]/10 px-4 py-2 text-xs font-semibold text-lime-700 dark:text-[#C8FF2E] transition hover:bg-lime-500/20 dark:hover:bg-[#C8FF2E]/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {analyzing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <SlidersHorizontal className="h-3.5 w-3.5" />
          )}
          {analyzing ? 'Analyzing...' : 'Analyze Job Description'}
        </button>
      </div>

      {analysis && (
        <div className="mt-4 space-y-4 border-t border-line-subtle/15 pt-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-200">
            <p className="font-semibold">{analysis.sourceLabel}</p>
            <p className="mt-0.5 opacity-90">{analysis.disclaimer}</p>
          </div>

          {analysis.biasOrVagueWarnings.length > 0 && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Fairness & Clarity Warnings
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-700 dark:text-rose-200">
                {analysis.biasOrVagueWarnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.missingInformation.length > 0 && (
            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3.5">
              <p className="text-xs font-semibold text-text-main">Missing Information Detected</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-text-muted">
                {analysis.missingInformation.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3">
              <p className="text-xs font-semibold text-text-main">Extracted Required Skills</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {analysis.extractedRequiredSkills.length === 0 ? (
                  <span className="text-xs text-text-muted">None detected</span>
                ) : (
                  analysis.extractedRequiredSkills.map((skill) => {
                    const active = selectedReq.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleItem(selectedReq, setSelectedReq, skill)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-text-main'
                            : 'border border-line-subtle/15 bg-transparent text-text-muted'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3 text-emerald-500 dark:text-[#A8FFCB]" />}
                        {skill}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3">
              <p className="text-xs font-semibold text-text-main">Extracted Preferred Skills</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {analysis.extractedPreferredSkills.length === 0 ? (
                  <span className="text-xs text-text-muted">None detected</span>
                ) : (
                  analysis.extractedPreferredSkills.map((skill) => {
                    const active = selectedPref.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleItem(selectedPref, setSelectedPref, skill)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/20 dark:bg-[#C8FF2E]/20 text-text-main'
                            : 'border border-line-subtle/15 bg-transparent text-text-muted'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3 text-emerald-500 dark:text-[#A8FFCB]" />}
                        {skill}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3">
              <p className="text-xs font-semibold text-text-main">Extracted Soft Skills</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {analysis.extractedSoftSkills.length === 0 ? (
                  <span className="text-xs text-text-muted">None detected</span>
                ) : (
                  analysis.extractedSoftSkills.map((skill) => {
                    const active = selectedSoft.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleItem(selectedSoft, setSelectedSoft, skill)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border border-emerald-500/50 bg-emerald-500/15 text-text-main'
                            : 'border border-line-subtle/15 bg-transparent text-text-muted'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3 text-emerald-500 dark:text-[#A8FFCB]" />}
                        {skill}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3">
              <p className="text-xs font-semibold text-text-main">
                Suggested Responsibilities (Click to Approve)
              </p>
              <div className="mt-2 space-y-1.5">
                {analysis.suggestedResponsibilities.map((line) => {
                  const active = selectedResp.includes(line);
                  return (
                    <button
                      key={line}
                      type="button"
                      onClick={() => toggleItem(selectedResp, setSelectedResp, line)}
                      className={`flex w-full items-start gap-2 rounded-lg border p-2 text-left text-xs transition ${
                        active
                          ? 'border-lime-600/55 dark:border-[#C8FF2E]/55 bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-text-main'
                          : 'border-line-subtle/15 bg-transparent text-text-muted hover:border-line-subtle/30'
                      }`}
                    >
                      <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                      <span>{line}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-line-subtle/15 bg-bg-inset p-3">
              <p className="text-xs font-semibold text-text-main">
                Suggested Evaluation Criteria (Click to Approve)
              </p>
              <div className="mt-2 space-y-1.5">
                {analysis.suggestedEvaluationCriteria.map((line) => {
                  const active = selectedCriteria.includes(line);
                  return (
                    <button
                      key={line}
                      type="button"
                      onClick={() => toggleItem(selectedCriteria, setSelectedCriteria, line)}
                      className={`flex w-full items-start gap-2 rounded-lg border p-2 text-left text-xs transition ${
                        active
                          ? 'border-lime-600/60 dark:border-[#C8FF2E]/60 bg-lime-500/15 dark:bg-[#C8FF2E]/15 text-text-main'
                          : 'border-line-subtle/15 bg-transparent text-text-muted hover:border-line-subtle/30'
                      }`}
                    >
                      <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500 dark:text-[#A8FFCB]" />
                      <span>{line}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-text-muted">
              {totalSelected} approved item{totalSelected === 1 ? '' : 's'} selected to merge into draft.
            </p>
            <button
              type="button"
              onClick={handleApplyApproved}
              disabled={totalSelected === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve & Apply Selected Suggestions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
