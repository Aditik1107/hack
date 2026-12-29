import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import {
  getSpeechLocaleForLanguage,
  getWorkspaceCopy,
  type BhashiniTransportMode,
  type SupportedLanguage,
} from '@/services/bhashiniService';
import { cn } from '@/utils/cn';

interface BhashiniVoiceButtonProps {
  language: SupportedLanguage;
  mode?: BhashiniTransportMode;
  onTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export const BhashiniVoiceButton: React.FC<BhashiniVoiceButtonProps> = ({
  language,
  mode = 'cached',
  onTranscript,
  disabled = false,
  className,
}) => {
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const timeoutRef = useRef<number>(0);
  const copy = getWorkspaceCopy(language);

  useEffect(() => {
    return () => {
      window.clearTimeout(timeoutRef.current);
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const stopCapture = () => {
    window.clearTimeout(timeoutRef.current);
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  const handleToggle = () => {
    if (disabled) return;
    if (listening) {
      stopCapture();
      return;
    }

    setNotice(null);
    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setNotice(copy.voiceFallbackNotice);
      window.setTimeout(() => setNotice(null), 4000);
      return;
    }

    try {
      const rec = new SpeechRecCtor();
      rec.lang = getSpeechLocaleForLanguage(language);
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onresult = (ev) => {
        window.clearTimeout(timeoutRef.current);
        const captured = ev.results?.[0]?.[0]?.transcript?.trim();
        if (captured) {
          onTranscript(captured);
        }
        setListening(false);
      };
      rec.onerror = () => {
        window.clearTimeout(timeoutRef.current);
        setListening(false);
        setNotice(copy.voiceFallbackNotice);
        window.setTimeout(() => setNotice(null), 4000);
      };
      rec.onend = () => {
        window.clearTimeout(timeoutRef.current);
        setListening(false);
      };

      recRef.current = rec;
      setListening(true);
      rec.start();

      // Hard 12-second timeout guard so capture never stalls
      timeoutRef.current = window.setTimeout(() => {
        stopCapture();
        setNotice(copy.voiceFallbackNotice);
        window.setTimeout(() => setNotice(null), 4000);
      }, 12000);
    } catch {
      setListening(false);
      setNotice(copy.voiceFallbackNotice);
      window.setTimeout(() => setNotice(null), 4000);
    }
  };

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        title={`Bhashini Voice-to-Text (${language.toUpperCase()} • ${mode})`}
        aria-label={listening ? 'Stop voice input' : 'Start Bhashini voice input'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold transition disabled:opacity-45',
          listening
            ? 'animate-pulse border-rose-500/70 bg-rose-500/15 text-rose-500'
            : 'border-line-subtle/20 bg-bg-card/85 text-text-soft hover:border-lime-600/60 hover:text-text-main dark:hover:border-[#C8FF2E]/60'
        )}
      >
        {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3 text-lime-700 dark:text-[#C8FF2E]" />}
        <span>{listening ? 'Stop Mic' : `Voice (${language.toUpperCase()})`}</span>
      </button>
      {notice && (
        <span className="text-[10px] text-text-muted">{notice}</span>
      )}
    </div>
  );
};
