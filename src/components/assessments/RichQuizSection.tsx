import {
  ArrowDown,
  ArrowUp,
  Bug,
  Check,
  CheckCircle2,
  CheckSquare,
  GitBranch,
  HelpCircle,
  ListOrdered,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { BhashiniVoiceButton } from '@/components/ui/BhashiniVoiceButton';
import type { BhashiniTransportMode, SupportedLanguage } from '@/services/bhashiniService';
import type {
  RichQuizAnswerValue,
  RichQuizQuestion,
  RichQuizQuestionType,
} from '@/types/assessment';

interface RichQuizSectionProps {
  questions: RichQuizQuestion[];
  answers: Record<string, RichQuizAnswerValue>;
  onChange: (questionId: string, value: RichQuizAnswerValue) => void;
  language?: SupportedLanguage;
  bhashiniMode?: BhashiniTransportMode;
}

const TYPE_META: Record<
  RichQuizQuestionType,
  { label: string; hint: string; Icon: typeof HelpCircle }
> = {
  mcq: {
    label: 'Scenario Decision',
    hint: 'Choose the single best engineering decision',
    Icon: HelpCircle,
  },
  multi_select: {
    label: 'Multi-Select Audit',
    hint: 'Select ALL valid items (wrong choices carry partial penalty)',
    Icon: CheckSquare,
  },
  code_trace: {
    label: 'Deterministic Code Trace',
    hint: 'Mentally trace execution and enter exact output',
    Icon: Terminal,
  },
  bug_spotter: {
    label: 'Interactive Bug Spotter',
    hint: 'Click the defective line & explain the fix concisely',
    Icon: Bug,
  },
  ordering: {
    label: 'Execution Pipeline Ordering',
    hint: 'Sequence steps from first (top) to last (bottom)',
    Icon: ListOrdered,
  },
  tradeoff_matrix: {
    label: 'Engineering Diagnostic Matrix',
    hint: 'Structured 3-part breakdown extracting concrete technical signal',
    Icon: GitBranch,
  },
  short_answer: {
    label: 'Short Answer (Voice / Text)',
    hint: 'Concise 2–3 sentence technical explanation (EN / HI / MR voice supported)',
    Icon: MessageSquareText,
  },
};

export function isRichQuestionAnswered(
  q: RichQuizQuestion,
  ans: RichQuizAnswerValue | undefined
): boolean {
  if (!ans) return false;
  switch (q.type) {
    case 'mcq':
      return typeof ans.selected_index === 'number';
    case 'multi_select':
      return Array.isArray(ans.selected_indices) && ans.selected_indices.length > 0;
    case 'code_trace':
      return Boolean(ans.trace_output?.trim());
    case 'bug_spotter':
      return (
        typeof ans.selected_line === 'number' &&
        (ans.fix_explanation?.trim().length ?? 0) >= 15
      );
    case 'ordering':
      return Array.isArray(ans.ordered_steps) && ans.ordered_steps.length > 0;
    case 'tradeoff_matrix': {
      const vals = Object.values(ans.matrix_values ?? {});
      return vals.filter((v) => v.trim().length > 0).length >= 2;
    }
    case 'short_answer':
      return (ans.short_answer_text?.trim().length ?? 0) >= 20;
    default:
      return false;
  }
}

function parseCodeLines(snippet: string): Array<{ lineNo: number; text: string }> {
  return snippet.split('\n').map((raw, idx) => {
    const match = raw.match(/^\s*(\d+)\s*:\s?(.*)$/);
    if (match) {
      return { lineNo: Number(match[1]), text: match[2] };
    }
    return { lineNo: idx + 1, text: raw };
  });
}

export function RichQuizSection({
  questions,
  answers,
  onChange,
  language = 'en',
  bhashiniMode = 'cached',
}: RichQuizSectionProps) {
  const answeredCount = questions.filter((q) => isRichQuestionAnswered(q, answers[q.id])).length;
  const hasShortAnswerMix = questions.some((q) => q.type === 'short_answer');

  return (
    <div className="space-y-5">
      {/* Intelligence Extraction Banner */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-lime-600/25 p-4 dark:border-[#C8FF2E]/25">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-text-main">
              Multi-Format Engineering Verification Suite
            </p>
            <p className="text-[11px] text-text-muted">
              {hasShortAnswerMix
                ? '30% MCQ • 40% Match-Order • 30% Short Answer (with optional Bhashini EN / हिन्दी / मराठी Voice-to-Text).'
                : 'Combines multi-select auditing, interactive bug spotting, execution sequencing, code tracing & structured trade-off diagnostics.'}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-line-subtle/20 bg-bg-inset px-3 py-1 font-mono text-[11px] font-bold text-text-main">
          {answeredCount}/{questions.length} Completed
        </span>
      </div>

      {questions.map((q, idx) => {
        const ans = answers[q.id] ?? {};
        const meta = TYPE_META[q.type] ?? TYPE_META.mcq;
        const TypeIcon = meta.Icon;
        const done = isRichQuestionAnswered(q, ans);

        return (
          <div
            key={q.id}
            className={`glass-panel rounded-3xl border p-5 shadow-glass space-y-4 transition ${
              done
                ? 'border-emerald-500/35 dark:border-[#C8FF2E]/35'
                : 'border-line-subtle/15'
            }`}
          >
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/35 bg-lime-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-lime-800 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E]">
                  <TypeIcon className="h-3 w-3" />
                  {meta.label}
                </span>
                <span className="font-mono text-[11px] font-semibold text-text-muted">
                  Q{idx + 1} • {q.topic}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-full border border-line-subtle/15 bg-bg-inset px-2.5 py-0.5 font-mono text-[10px] uppercase text-text-muted">
                  Signal: {q.signal_dimension} • {q.points} pts
                </span>
                {done && <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-[#C8FF2E]" />}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold leading-relaxed text-text-main">{q.prompt}</p>
              <p className="mt-1 text-[11px] text-text-muted">
                {q.context_hint || meta.hint}
              </p>
            </div>

            {/* 1. SINGLE-CHOICE SCENARIO MCQ */}
            {q.type === 'mcq' && Array.isArray(q.options) && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const active = ans.selected_index === optIdx;
                  return (
                    <button
                      key={`${q.id}-opt-${optIdx}`}
                      type="button"
                      onClick={() => onChange(q.id, { ...ans, selected_index: optIdx })}
                      className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-left text-xs transition ${
                        active
                          ? 'border-lime-600/70 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/70 dark:bg-[#C8FF2E]/15'
                          : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:border-line-subtle/35 hover:text-text-main'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold ${
                          active
                            ? 'border-lime-600 bg-lime-600 text-white dark:border-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-black'
                            : 'border-line-subtle/25 text-text-muted'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 2. MULTI-SELECT CHECKLIST */}
            {q.type === 'multi_select' && Array.isArray(q.options) && (
              <div className="space-y-2.5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selectedSet = new Set(ans.selected_indices ?? []);
                    const checked = selectedSet.has(optIdx);
                    const toggle = () => {
                      const next = new Set(selectedSet);
                      if (next.has(optIdx)) next.delete(optIdx);
                      else next.add(optIdx);
                      onChange(q.id, {
                        ...ans,
                        selected_indices: Array.from(next).sort((a, b) => a - b),
                      });
                    };

                    return (
                      <button
                        key={`${q.id}-ms-${optIdx}`}
                        type="button"
                        onClick={toggle}
                        className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left text-xs transition ${
                          checked
                            ? 'border-lime-600/70 bg-lime-500/15 text-text-main dark:border-[#C8FF2E]/70 dark:bg-[#C8FF2E]/15'
                            : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:border-line-subtle/35 hover:text-text-main'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            checked
                              ? 'border-lime-600 bg-lime-600 text-white dark:border-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-black'
                              : 'border-line-subtle/35 bg-bg-card'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className="leading-relaxed">{opt}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="font-mono text-[11px] text-text-muted">
                  Selected: {(ans.selected_indices ?? []).length} of {q.options.length} options
                </p>
              </div>
            )}

            {/* 3. INTERACTIVE BUG SPOTTER (CLICKABLE CODE LINES + 1-SENTENCE FIX) */}
            {q.type === 'bug_spotter' && q.code_snippet && (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-2xl border border-line-subtle/20 bg-zinc-950">
                  <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/90 px-3.5 py-2 text-[11px]">
                    <span className="font-mono text-zinc-400">
                      Click the defective line ({q.code_language || 'code'})
                    </span>
                    {ans.selected_line ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#C8FF2E]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#C8FF2E]">
                        <Bug className="h-3 w-3" />
                        Flagged Line {ans.selected_line}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-amber-400">
                        No line flagged yet
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-zinc-900 py-1 font-mono text-xs">
                    {parseCodeLines(q.code_snippet).map((line) => {
                      const flagged = ans.selected_line === line.lineNo;
                      return (
                        <button
                          key={`${q.id}-line-${line.lineNo}`}
                          type="button"
                          onClick={() =>
                            onChange(q.id, { ...ans, selected_line: line.lineNo })
                          }
                          className={`flex w-full items-start gap-3 px-3.5 py-1.5 text-left transition ${
                            flagged
                              ? 'border-l-4 border-[#C8FF2E] bg-[#C8FF2E]/15 text-white'
                              : 'border-l-4 border-transparent text-zinc-200 hover:bg-zinc-900'
                          }`}
                        >
                          <span
                            className={`w-6 shrink-0 select-none text-right text-[11px] ${
                              flagged ? 'font-bold text-[#C8FF2E]' : 'text-zinc-500'
                            }`}
                          >
                            {line.lineNo}
                          </span>
                          <code className="whitespace-pre-wrap break-all">{line.text}</code>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-text-main">
                      Concise 1-Sentence Fix {ans.selected_line ? `(for Line ${ans.selected_line})` : ''}
                    </label>
                    <BhashiniVoiceButton
                      language={language}
                      mode={bhashiniMode}
                      onTranscript={(spoken) =>
                        onChange(q.id, {
                          ...ans,
                          fix_explanation: ans.fix_explanation
                            ? `${ans.fix_explanation.trim()} ${spoken}`
                            : spoken,
                        })
                      }
                    />
                  </div>
                  <input
                    type="text"
                    value={ans.fix_explanation ?? ''}
                    onChange={(e) =>
                      onChange(q.id, { ...ans, fix_explanation: e.target.value })
                    }
                    placeholder="e.g., Use parameterized query placeholders ($1, $2) instead of string interpolation..."
                    className="w-full select-text rounded-2xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2.5 text-xs text-text-main placeholder:text-text-muted focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
                  />
                  <p className="text-[10px] text-text-muted">
                    Step 1: Flag the exact defective line • Step 2: Explain the concrete fix (15+ chars for full credit).
                  </p>
                </div>
              </div>
            )}

            {/* 4. EXECUTION PIPELINE / ALGORITHM ORDERING */}
            {q.type === 'ordering' && Array.isArray(q.steps) && (
              <div className="space-y-2.5">
                {(() => {
                  const ordered =
                    Array.isArray(ans.ordered_steps) && ans.ordered_steps.length === q.steps.length
                      ? ans.ordered_steps
                      : q.steps;

                  const moveStep = (fromIdx: number, delta: -1 | 1) => {
                    const toIdx = fromIdx + delta;
                    if (toIdx < 0 || toIdx >= ordered.length) return;
                    const next = [...ordered];
                    const [moved] = next.splice(fromIdx, 1);
                    next.splice(toIdx, 0, moved);
                    onChange(q.id, { ...ans, ordered_steps: next });
                  };

                  return (
                    <>
                      <div className="space-y-2">
                        {ordered.map((stepText, stepIdx) => (
                          <div
                            key={`${q.id}-step-${stepText}`}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-line-subtle/15 bg-bg-inset px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-3">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-lime-500/15 font-mono text-xs font-bold text-lime-800 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                                {stepIdx + 1}
                              </span>
                              <span className="text-xs font-medium text-text-main">{stepText}</span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={stepIdx === 0}
                                onClick={() => moveStep(stepIdx, -1)}
                                aria-label="Move step up"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-card text-text-main transition hover:border-lime-600/60 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:border-[#C8FF2E]/60"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={stepIdx === ordered.length - 1}
                                onClick={() => moveStep(stepIdx, 1)}
                                aria-label="Move step down"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line-subtle/20 bg-bg-card text-text-main transition hover:border-lime-600/60 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:border-[#C8FF2E]/60"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onChange(q.id, { ...ans, ordered_steps: [...q.steps!] })}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-text-main"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset Order
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* 5. DETERMINISTIC CODE OUTPUT TRACE */}
            {q.type === 'code_trace' && q.code_snippet && (
              <div className="space-y-3">
                <pre className="overflow-x-auto rounded-2xl border border-line-subtle/20 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                  {q.code_snippet}
                </pre>
                <div className="flex items-center gap-2 rounded-2xl border border-line-subtle/20 bg-bg-inset px-3.5 py-2 focus-within:border-lime-600 dark:focus-within:border-[#C8FF2E]">
                  <span className="font-mono text-xs font-bold text-lime-700 dark:text-[#C8FF2E]">
                    stdout &gt;
                  </span>
                  <input
                    type="text"
                    value={ans.trace_output ?? ''}
                    onChange={(e) =>
                      onChange(q.id, { ...ans, trace_output: e.target.value })
                    }
                    placeholder="Type exact console output..."
                    className="w-full select-text bg-transparent font-mono text-xs text-text-main placeholder:text-text-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 6. STRUCTURED 3-FIELD ENGINEERING TRADE-OFF MATRIX */}
            {q.type === 'tradeoff_matrix' && Array.isArray(q.matrix_fields) && (
              <div className="grid gap-3">
                {q.matrix_fields.map((field) => {
                  const val = ans.matrix_values?.[field.key] ?? '';
                  return (
                    <div
                      key={`${q.id}-field-${field.key}`}
                      className="rounded-2xl border border-line-subtle/15 bg-bg-inset/70 p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-text-main">
                          {field.label}
                        </label>
                        <div className="flex items-center gap-2">
                          <BhashiniVoiceButton
                            language={language}
                            mode={bhashiniMode}
                            onTranscript={(spoken) =>
                              onChange(q.id, {
                                ...ans,
                                matrix_values: {
                                  ...(ans.matrix_values ?? {}),
                                  [field.key]: val ? `${val.trim()} ${spoken}` : spoken,
                                },
                              })
                            }
                          />
                          <span className="font-mono text-[10px] text-text-muted">
                            {val.trim().length} chars
                          </span>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) =>
                          onChange(q.id, {
                            ...ans,
                            matrix_values: {
                              ...(ans.matrix_values ?? {}),
                              [field.key]: e.target.value,
                            },
                          })
                        }
                        placeholder={field.placeholder}
                        className="w-full select-text rounded-xl border border-line-subtle/15 bg-bg-card p-2.5 text-xs leading-relaxed text-text-main placeholder:text-text-muted focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* 7. SHORT ANSWER WITH BHASHINI VOICE-TO-TEXT */}
            {q.type === 'short_answer' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                    Technical Concepts Evaluated • Never English Fluency
                  </span>
                  <div className="flex items-center gap-2">
                    <BhashiniVoiceButton
                      language={language}
                      mode={bhashiniMode}
                      onTranscript={(spoken) =>
                        onChange(q.id, {
                          ...ans,
                          short_answer_text: ans.short_answer_text
                            ? `${ans.short_answer_text.trim()} ${spoken}`
                            : spoken,
                        })
                      }
                    />
                    <span className="font-mono text-[10px] text-text-muted">
                      {(ans.short_answer_text ?? '').trim().length} chars
                    </span>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={ans.short_answer_text ?? ''}
                  onChange={(e) =>
                    onChange(q.id, { ...ans, short_answer_text: e.target.value })
                  }
                  placeholder="Write a concise technical explanation (or use Voice EN / HI / MR)..."
                  className="w-full select-text rounded-2xl border border-line-subtle/20 bg-bg-inset p-3 text-xs leading-relaxed text-text-main placeholder:text-text-muted focus:border-lime-600 focus:outline-none dark:focus:border-[#C8FF2E]"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
