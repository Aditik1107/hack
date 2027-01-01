import React, { useMemo, useState } from 'react';
import { Dices, Smile, Trash2, User } from 'lucide-react';
import {
  BITMOJI_ACCESSORIES,
  BITMOJI_BACKDROPS,
  BITMOJI_EYE_OPTIONS,
  BITMOJI_HAIR_COLORS,
  BITMOJI_HAIR_STYLES,
  BITMOJI_MOUTH_OPTIONS,
  BITMOJI_OUTFITS,
  BITMOJI_PRESETS,
  BITMOJI_SKIN_OPTIONS,
  buildBitmojiDataUrl,
  DEFAULT_BITMOJI_CONFIG,
  parseBitmojiConfig,
  randomizeBitmojiConfig,
  type BitmojiConfig,
} from '@/utils/bitmoji';
import { cn } from '@/utils/cn';

type BitmojiTab = 'face' | 'hair' | 'outfit' | 'backdrop';

interface BitmojiCreatorProps {
  value?: string | null;
  onChange: (nextAvatarUrl: string) => void;
  title?: string;
}

export const BitmojiCreator: React.FC<BitmojiCreatorProps> = ({
  value,
  onChange,
  title = 'Create Your Blind-Safe Bitmoji',
}) => {
  const [activeTab, setActiveTab] = useState<BitmojiTab>('face');
  const parsed = useMemo(() => parseBitmojiConfig(value), [value]);
  const [draftConfig, setDraftConfig] = useState<BitmojiConfig>(
    parsed ?? DEFAULT_BITMOJI_CONFIG
  );

  const activeConfig = parsed ?? draftConfig;
  const hasBitmoji = Boolean((value ?? '').trim());

  const applyConfig = (next: BitmojiConfig) => {
    setDraftConfig(next);
    onChange(buildBitmojiDataUrl(next));
  };

  const handleRandomize = () => {
    applyConfig(randomizeBitmojiConfig());
  };

  return (
    <div className="rounded-2xl border border-line-subtle/15 bg-bg-inset/75 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {hasBitmoji ? (
            <img
              src={value ?? ''}
              alt="Applicant Bitmoji preview"
              className="h-16 w-16 shrink-0 rounded-full border-2 border-lime-600/50 bg-bg-card object-cover shadow-glow-lime dark:border-[#C8FF2E]/50"
            />
          ) : (
            <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-[#C8FF2E] ring-1 ring-lime-600/35 dark:bg-zinc-800 dark:ring-[#C8FF2E]/35">
              <User className="h-7 w-7" />
            </span>
          )}
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-main">
              <Smile className="h-3.5 w-3.5 text-lime-700 dark:text-[#C8FF2E]" />
              <span>{title}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Displayed as your dashboard profile icon while keeping your real identity blind during hiring.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            className="inline-flex items-center gap-1.5 rounded-xl border border-lime-600/40 bg-lime-500/15 px-3 py-1.5 text-xs font-semibold text-lime-800 transition hover:bg-lime-500/25 dark:border-[#C8FF2E]/40 dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]"
          >
            <Dices className="h-3.5 w-3.5" />
            <span>{hasBitmoji ? 'Randomize' : 'Generate Bitmoji'}</span>
          </button>
          {hasBitmoji && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Presets */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line-subtle/10 pt-3">
        <span className="text-[11px] font-medium text-text-muted">Quick Presets:</span>
        {BITMOJI_PRESETS.map((preset, idx) => {
          const url = buildBitmojiDataUrl(preset);
          const isSelected = hasBitmoji && value === url;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => applyConfig(preset)}
              aria-label={`Select Bitmoji preset ${idx + 1}`}
              className={cn(
                'rounded-full p-0.5 transition hover:scale-105',
                isSelected
                  ? 'ring-2 ring-lime-600 dark:ring-[#C8FF2E]'
                  : 'opacity-80 hover:opacity-100'
              )}
            >
              <img src={url} alt={`Preset ${idx + 1}`} className="h-8 w-8 rounded-full" />
            </button>
          );
        })}
      </div>

      {/* Feature Category Tabs */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'face', label: 'Skin & Expression' },
            { id: 'hair', label: 'Hair & Color' },
            { id: 'outfit', label: 'Outfit & Gear' },
            { id: 'backdrop', label: 'Backdrop' },
          ] as Array<{ id: BitmojiTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
              activeTab === tab.id
                ? 'bg-zinc-950 text-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B]'
                : 'border border-line-subtle/15 bg-bg-card text-text-muted hover:text-text-main'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Customization Controls */}
      <div className="mt-3 space-y-2.5 rounded-xl border border-line-subtle/10 bg-bg-card/65 p-3">
        {activeTab === 'face' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-[11px] font-medium text-text-muted">Skin</span>
              {BITMOJI_SKIN_OPTIONS.map((skin) => (
                <button
                  key={skin.value}
                  type="button"
                  title={skin.label}
                  onClick={() => applyConfig({ ...activeConfig, skin: skin.value })}
                  style={{ backgroundColor: skin.value }}
                  className={cn(
                    'h-6 w-6 rounded-full border border-black/15 transition hover:scale-110',
                    activeConfig.skin === skin.value &&
                      'ring-2 ring-lime-600 ring-offset-2 ring-offset-bg-card dark:ring-[#C8FF2E]'
                  )}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-[11px] font-medium text-text-muted">Eyes</span>
              {BITMOJI_EYE_OPTIONS.map((eye) => (
                <button
                  key={eye.value}
                  type="button"
                  onClick={() => applyConfig({ ...activeConfig, eyes: eye.value })}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                    activeConfig.eyes === eye.value
                      ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                  )}
                >
                  {eye.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-[11px] font-medium text-text-muted">Smile</span>
              {BITMOJI_MOUTH_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => applyConfig({ ...activeConfig, mouth: m.value })}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                    activeConfig.mouth === m.value
                      ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </>
        )}

        {activeTab === 'hair' && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-[11px] font-medium text-text-muted">Style</span>
              {BITMOJI_HAIR_STYLES.map((h) => (
                <button
                  key={h.value}
                  type="button"
                  onClick={() => applyConfig({ ...activeConfig, hairStyle: h.value })}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                    activeConfig.hairStyle === h.value
                      ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                  )}
                >
                  {h.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-[11px] font-medium text-text-muted">Color</span>
              {BITMOJI_HAIR_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => applyConfig({ ...activeConfig, hairColor: c.value })}
                  style={{ backgroundColor: c.value }}
                  className={cn(
                    'h-6 w-6 rounded-full border border-white/20 transition hover:scale-110',
                    activeConfig.hairColor === c.value &&
                      'ring-2 ring-lime-600 ring-offset-2 ring-offset-bg-card dark:ring-[#C8FF2E]'
                  )}
                />
              ))}
            </div>
          </>
        )}

        {activeTab === 'outfit' && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-[11px] font-medium text-text-muted">Outfit</span>
              {BITMOJI_OUTFITS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => applyConfig({ ...activeConfig, outfit: o.value })}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                    activeConfig.outfit === o.value
                      ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: o.color }}
                  />
                  <span>{o.label}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-[11px] font-medium text-text-muted">Gear</span>
              {BITMOJI_ACCESSORIES.map((acc) => (
                <button
                  key={acc.value}
                  type="button"
                  onClick={() => applyConfig({ ...activeConfig, accessory: acc.value })}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                    activeConfig.accessory === acc.value
                      ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                      : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                  )}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </>
        )}

        {activeTab === 'backdrop' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-[11px] font-medium text-text-muted">Aura</span>
            {BITMOJI_BACKDROPS.map((bg) => (
              <button
                key={bg.value}
                type="button"
                onClick={() => applyConfig({ ...activeConfig, bg: bg.value })}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                  activeConfig.bg === bg.value
                    ? 'border-lime-600 bg-lime-500/15 text-lime-800 dark:border-[#C8FF2E] dark:bg-[#C8FF2E]/15 dark:text-[#C8FF2E]'
                    : 'border-line-subtle/15 bg-bg-inset text-text-muted hover:text-text-main'
                )}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{
                    background: `linear-gradient(135deg, ${bg.start}, ${bg.end})`,
                  }}
                />
                <span>{bg.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
