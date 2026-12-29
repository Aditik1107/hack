import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, ShieldCheck, X } from 'lucide-react';
import { cn } from '@/utils/cn';

interface RP4ReceiptPillProps {
  hash: string;
  eventType?: string;
  timestamp?: string;
  version?: string;
  anonymousId?: string;
  className?: string;
  compact?: boolean;
}

export const RP4ReceiptPill: React.FC<RP4ReceiptPillProps> = ({
  hash,
  eventType = 'quiz_verified',
  timestamp,
  version = 'RP-4.v1',
  anonymousId,
  className,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const shortHash = hash ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : 'pending';

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard?.writeText(hash).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title="Inspect Rings RP-4 Hash-Only Proof-of-Work Receipt (Zero PII)"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-lime-600/35 bg-lime-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-lime-700 transition hover:border-lime-600/70 dark:border-[#C8FF2E]/35 dark:bg-[#C8FF2E]/10 dark:text-[#C8FF2E] dark:hover:border-[#C8FF2E]/70',
          className
        )}
      >
        <ShieldCheck className="h-3 w-3 shrink-0" />
        <span>RP-4 Verified</span>
        {!compact && <span className="opacity-75">• {shortHash}</span>}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-surface w-full max-w-md rounded-2xl p-5 text-left space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lime-500/15 text-lime-700 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-lime-700 dark:text-[#C8FF2E]">
                    Rings RP-4 Tamper-Evident Receipt
                  </p>
                  <h3 className="font-display text-base font-bold text-text-main">
                    Hash-Only Proof-of-Work (Zero PII)
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close RP-4 receipt"
                className="rounded-lg border border-line-subtle/20 p-1.5 text-text-muted hover:text-text-main"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 rounded-xl border border-line-subtle/15 bg-bg-inset/80 p-3.5 font-mono text-[11px]">
              {anonymousId && (
                <div className="flex justify-between gap-3">
                  <span className="text-text-muted">Blind ID</span>
                  <span className="font-bold text-text-main">{anonymousId}</span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-text-muted">Event</span>
                <span className="text-text-main">{eventType}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-text-muted">Schema Version</span>
                <span className="text-text-main">{version}</span>
              </div>
              {timestamp && (
                <div className="flex justify-between gap-3">
                  <span className="text-text-muted">Timestamp</span>
                  <span className="text-text-main">{new Date(timestamp).toLocaleString()}</span>
                </div>
              )}
              <div className="border-t border-line-subtle/15 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">SHA-256 Digest</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-lime-700 hover:underline dark:text-[#C8FF2E]"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="mt-1 break-all rounded-lg bg-bg-card p-2 text-[10px] text-text-soft">
                  {hash}
                </p>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-text-muted">
              Blind Shield Guarantee: No <code className="font-mono">full_name</code>,{' '}
              <code className="font-mono">college_name</code>, or <code className="font-mono">marks</code>{' '}
              are ever hashed or stored in Rings RP-4.
            </p>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
