import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Code2, EyeOff, FileCode2, ShieldCheck, X } from 'lucide-react';
import { RP4ReceiptPill } from '@/components/ui/RP4ReceiptPill';
import type { RubricCitationItem } from '@/data/judgeDemoData';
import { cn } from '@/utils/cn';

export interface CodeEvidencePayload {
  blindId: string;
  roleTitle?: string;
  fileName: string;
  language: string;
  code: string;
  overallScore?: number | null;
  citations: RubricCitationItem[];
  rp4Hash?: string;
  rp4Timestamp?: string;
  rp4Event?: string;
}

interface CodeEvidenceDrawerProps {
  open: boolean;
  evidence: CodeEvidencePayload | null;
  onClose: () => void;
}

export const CodeEvidenceDrawer: React.FC<CodeEvidenceDrawerProps> = ({
  open,
  evidence,
  onClose,
}) => {
  const [selectedCitationId, setSelectedCitationId] = useState<string | null>(null);
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!open || !evidence) return;
    // Default to Edge cases citation if present so judges immediately see lines 14–19 highlighted
    const edgeItem = evidence.citations.find((c) => c.criterion === 'Edge cases');
    setSelectedCitationId((edgeItem ?? evidence.citations[0])?.id ?? null);
  }, [open, evidence]);

  const activeCitation =
    evidence?.citations.find((c) => c.id === selectedCitationId) ?? evidence?.citations[0] ?? null;

  useEffect(() => {
    if (!activeCitation) return;
    const node = lineRefs.current[activeCitation.lineStart];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeCitation]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !evidence || typeof document === 'undefined') return null;

  const lines = evidence.code.split('\n');

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Code evidence for ${evidence.blindId}`}
      className="fixed inset-0 z-[100] flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface flex h-full w-full max-w-5xl flex-col overflow-hidden border-l border-line-subtle/20 shadow-2xl"
      >
        {/* Top Drawer Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle/15 bg-bg-secondary/75 px-5 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle/20 bg-bg-card px-2.5 py-0.5 font-mono text-xs font-bold text-text-main">
                <EyeOff className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
                {evidence.blindId}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-text-muted">
                Line-Level Rubric Citations • Zero PII
              </span>
              {evidence.rp4Hash && (
                <RP4ReceiptPill
                  hash={evidence.rp4Hash}
                  anonymousId={evidence.blindId}
                  timestamp={evidence.rp4Timestamp}
                  eventType={evidence.rp4Event}
                  compact
                />
              )}
            </div>
            <h3 className="font-display text-base font-bold text-text-main sm:text-lg">
              {evidence.roleTitle || 'Blind Code Evidence & Rubric Mapping'}
            </h3>
          </div>

          <div className="flex items-center gap-3">
            {evidence.overallScore !== null && evidence.overallScore !== undefined && (
              <div className="rounded-xl border border-lime-600/35 bg-lime-500/10 px-3 py-1.5 text-right font-mono dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10">
                <p className="text-[10px] uppercase text-text-muted">Blind Score</p>
                <p className="text-sm font-bold text-lime-700 dark:text-[#C8FF2E]">
                  {evidence.overallScore}%
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close code evidence drawer"
              className="rounded-xl border border-line-subtle/20 bg-bg-card p-2 text-text-muted hover:text-text-main"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Additive Split-Pane Body: Left Rubric Criteria | Right Line-Highlighted Code */}
        <div className="grid flex-1 overflow-y-auto divide-y divide-line-subtle/15 lg:grid-cols-12 lg:divide-x lg:divide-y-0 lg:overflow-hidden">
          {/* Left: Clickable Rubric Criteria */}
          <div className="space-y-3 overflow-y-auto p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Click Criterion to Cite Lines
              </p>
              <span className="font-mono text-[10px] text-text-muted">Total 100 pts</span>
            </div>

            {evidence.citations.map((item) => {
              const selected = activeCitation?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedCitationId(item.id)}
                  className={cn(
                    'w-full rounded-xl border p-3.5 text-left transition-all',
                    selected
                      ? 'border-lime-600/70 bg-lime-500/10 shadow-sm dark:border-[#C8FF2E]/65 dark:bg-[#C8FF2E]/10'
                      : 'border-line-subtle/15 bg-bg-card/70 hover:border-line-subtle/35'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.status === 'contradiction' ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      ) : item.status === 'gap' ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-lime-700 dark:text-[#C8FF2E]" />
                      )}
                      <span className="font-display text-sm font-bold text-text-main">
                        {item.criterion}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-text-main">
                      {item.earnedPoints}/{item.maxPoints}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 font-semibold',
                        item.status === 'contradiction'
                          ? 'border-amber-500/45 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : item.status === 'gap'
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                            : 'border-line-subtle/20 bg-bg-inset text-text-soft'
                      )}
                    >
                      {item.badgeText}
                    </span>
                    <span className="font-semibold text-lime-700 dark:text-[#C8FF2E]">
                      Lines {item.lineStart}–{item.lineEnd}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-text-muted">{item.finding}</p>
                </button>
              );
            })}
          </div>

          {/* Right: Numbered Code Viewer with Active Line-Range Highlight */}
          <div className="flex flex-col overflow-hidden bg-[#0B0D11] text-zinc-100 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950 px-4 py-2.5 font-mono text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-2">
                <FileCode2 className="h-3.5 w-3.5 text-[#C8FF2E]" />
                <span>{evidence.fileName}</span>
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase text-zinc-300">
                  {evidence.language}
                </span>
              </span>
              {activeCitation && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8FF2E]/45 bg-[#C8FF2E]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#C8FF2E]">
                  <Code2 className="h-3 w-3" />
                  <span>
                    {activeCitation.criterion} | {activeCitation.badgeText} → Lines{' '}
                    {activeCitation.lineStart}–{activeCitation.lineEnd}
                  </span>
                </span>
              )}
            </div>

            {activeCitation && (
              <div className="border-b border-zinc-800/80 bg-zinc-900/75 px-4 py-2.5 text-xs text-zinc-300">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C8FF2E]">
                  Citation Note:{' '}
                </span>
                {activeCitation.finding}
              </div>
            )}

            <div className="flex-1 overflow-auto p-3 font-mono text-xs leading-6">
              {lines.map((lineText, idx) => {
                const lineNo = idx + 1;
                const isHighlighted =
                  activeCitation !== null &&
                  lineNo >= activeCitation.lineStart &&
                  lineNo <= activeCitation.lineEnd;

                return (
                  <div
                    key={lineNo}
                    ref={(el) => {
                      lineRefs.current[lineNo] = el;
                    }}
                    className={cn(
                      'flex items-start gap-4 rounded px-2.5 py-0.5 transition-colors',
                      isHighlighted
                        ? activeCitation?.status === 'contradiction'
                          ? 'border-l-2 border-amber-400 bg-amber-500/15 text-white'
                          : 'border-l-2 border-[#C8FF2E] bg-[#C8FF2E]/14 text-white'
                        : 'border-l-2 border-transparent text-zinc-400 hover:bg-white/[0.03]'
                    )}
                  >
                    <span
                      className={cn(
                        'w-7 shrink-0 select-none text-right text-[11px]',
                        isHighlighted
                          ? activeCitation?.status === 'contradiction'
                            ? 'font-bold text-amber-300'
                            : 'font-bold text-[#C8FF2E]'
                          : 'text-zinc-600'
                      )}
                    >
                      {lineNo}
                    </span>
                    <pre className="whitespace-pre-wrap break-all font-mono">
                      {lineText || ' '}
                    </pre>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950 px-4 py-2 font-mono text-[10px] text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C8FF2E]" />
                Blind Shield Enforced — Candidate Identity &amp; College Sealed
              </span>
              <span>{lines.length} lines</span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
