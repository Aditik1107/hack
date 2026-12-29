import React from 'react';
import { Globe, Radio } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  saveBhashiniMode,
  saveLanguagePreference,
  type BhashiniTransportMode,
  type SupportedLanguage,
} from '@/services/bhashiniService';
import { cn } from '@/utils/cn';

interface BhashiniBarProps {
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  mode: BhashiniTransportMode;
  onModeChange: (mode: BhashiniTransportMode) => void;
  className?: string;
}

export const BhashiniBar: React.FC<BhashiniBarProps> = ({
  language,
  onLanguageChange,
  mode,
  onModeChange,
  className,
}) => {
  const handleLang = (next: SupportedLanguage) => {
    saveLanguagePreference(next);
    onLanguageChange(next);
  };

  const handleModeToggle = () => {
    const next: BhashiniTransportMode = mode === 'live' ? 'cached' : 'live';
    saveBhashiniMode(next);
    onModeChange(next);
  };

  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line-subtle/20 bg-bg-card/80 px-2 py-1 backdrop-blur-md',
        className
      )}
      aria-label="MeitY Bhashini multilingual controls"
    >
      <span className="inline-flex items-center gap-1 pl-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">
        <Globe className="h-3 w-3 text-lime-700 dark:text-[#C8FF2E]" />
        <span className="hidden sm:inline">Bhashini</span>
      </span>

      <div className="inline-flex items-center gap-0.5 rounded-full bg-bg-inset p-0.5">
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = language === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => handleLang(opt.code)}
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition',
                active
                  ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                  : 'text-text-muted hover:text-text-main'
              )}
            >
              {opt.nativeLabel}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleModeToggle}
        title="Toggle Bhashini Live API vs Cached Fallback so judging never stalls"
        className={cn(
          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition',
          mode === 'live'
            ? 'border-lime-600/45 bg-lime-500/12 text-lime-700 dark:border-[#C8FF2E]/45 dark:bg-[#C8FF2E]/12 dark:text-[#C8FF2E]'
            : 'border-line-subtle/20 bg-bg-inset text-text-muted hover:text-text-main'
        )}
      >
        <Radio className="h-2.5 w-2.5" />
        <span>{mode === 'live' ? 'Live API' : 'Cached'}</span>
      </button>
    </div>
  );
};
