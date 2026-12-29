export type SupportedLanguage = 'en' | 'hi' | 'mr';
export type BhashiniTransportMode = 'live' | 'cached';

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  nativeLabel: string;
  speechLocale: string;
}> = [
  { code: 'en', nativeLabel: 'EN', speechLocale: 'en-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'mr', nativeLabel: 'मराठी', speechLocale: 'mr-IN' },
];

export interface WorkspaceCopyPack {
  workspaceTitle: string;
  blindBadge: string;
  draftSavedOffline: string;
  retrySync: string;
  saveDraft: string;
  submitFinal: string;
  voicePromptHint: string;
  quizBannerTitle: string;
  quizBannerSubtitle: string;
  shortAnswerHint: string;
  timeRemaining: string;
  voiceListening: string;
  voiceFallbackNotice: string;
  bhashiniLiveLabel: string;
  bhashiniCachedLabel: string;
}

const CACHED_UI_PACKS: Record<SupportedLanguage, WorkspaceCopyPack> = {
  en: {
    workspaceTitle: 'Practical Assignment Workspace',
    blindBadge: 'Blind ID Protected • Zero College/Name Leakage',
    draftSavedOffline: 'Saved Offline (IndexedDB)',
    retrySync: 'Retry Sync',
    saveDraft: 'Save Draft',
    submitFinal: 'Submit Final Assignment',
    voicePromptHint: 'Speak in EN / HI / MR via Bhashini Voice-to-Text or type directly.',
    quizBannerTitle: 'Multi-Format Engineering Verification Suite (30% MCQ / 40% Match-Order / 30% Short Answer)',
    quizBannerSubtitle:
      'Answers are verified under Blind Shield — speak or type in English, हिन्दी, or मराठी.',
    shortAnswerHint: 'Explain your reasoning concisely (or use the Bhashini mic button).',
    timeRemaining: 'Time Remaining',
    voiceListening: 'Listening via Bhashini ASR...',
    voiceFallbackNotice: 'Voice capture unavailable or timed out — continue typing seamlessly.',
    bhashiniLiveLabel: 'Live API',
    bhashiniCachedLabel: 'Cached Fallback',
  },
  hi: {
    workspaceTitle: 'प्रैक्टिकल असाइनमेंट कार्यक्षेत्र (Assignment Workspace)',
    blindBadge: 'ब्लाइंड आईडी सुरक्षित • कॉलेज या नाम गोपनीय',
    draftSavedOffline: 'ऑफ़लाइन सहेजा गया (Saved Offline)',
    retrySync: 'पुनः सिंक करें',
    saveDraft: 'ड्राफ्ट सहेजें',
    submitFinal: 'अंतिम असाइनमेंट सबमिट करें',
    voicePromptHint: 'भाषिणी वॉइस-टू-टेक्स्ट (EN / हिन्दी / मराठी) से बोलें या सीधे टाइप करें।',
    quizBannerTitle: 'मल्टी-फ़ॉर्मेट सत्यापन क्विज़ (30% MCQ / 40% क्रम-मिलान / 30% संक्षिप्त उत्तर)',
    quizBannerSubtitle:
      'ब्लाइंड शील्ड के अंतर्गत मूल्यांकन — अंग्रेज़ी, हिन्दी या मराठी में बोलकर या लिखकर उत्तर दें।',
    shortAnswerHint: 'अपना तकनीकी तर्क संक्षेप में लिखें या भाषिणी माइक से बोलें।',
    timeRemaining: 'शेष समय',
    voiceListening: 'भाषिणी वॉइस कैप्चर चालू है...',
    voiceFallbackNotice: 'वॉइस कैप्चर उपलब्ध नहीं या समय समाप्त — सीधे टाइप करना जारी रखें।',
    bhashiniLiveLabel: 'लाइव API',
    bhashiniCachedLabel: 'कैश्ड फ़ॉलबैक',
  },
  mr: {
    workspaceTitle: 'प्रात्यक्षिक असाइनमेंट कार्यक्षेत्र (Assignment Workspace)',
    blindBadge: 'ब्लाईंड आयडी सुरक्षित • कॉलेज किंवा नाव गोपनीय',
    draftSavedOffline: 'ऑफलाइन जतन केले (Saved Offline)',
    retrySync: 'पुन्हा सिंक करा',
    saveDraft: 'मसुदा जतन करा',
    submitFinal: 'अंतिम असाइनमेंट सबमिट करा',
    voicePromptHint: 'भाषिणी व्हॉइस-टू-टेक्स्ट (EN / हिन्दी / मराठी) ने बोला किंवा थेट टाइप करा.',
    quizBannerTitle: 'मल्टी-फॉरमॅट पडताळणी क्विझ (30% MCQ / 40% क्रम-जुळणी / 30% लघु उत्तर)',
    quizBannerSubtitle:
      'ब्लाईंड शील्ड अंतर्गत मूल्यमापन — इंग्रजी, हिन्दी किंवा मराठीत बोलून किंवा लिहून उत्तर द्या.',
    shortAnswerHint: 'तुमचा तांत्रिक युक्तिवाद थोडक्यात लिहा किंवा भाषिणी माइक वापरा.',
    timeRemaining: 'उर्वरित वेळ',
    voiceListening: 'भाषिणी व्हॉइस कॅप्चर सुरू आहे...',
    voiceFallbackNotice: 'व्हॉइस उपलब्ध नाही किंवा वेळ संपली — थेट टाइप करणे सुरू ठेवा.',
    bhashiniLiveLabel: 'लाइव्ह API',
    bhashiniCachedLabel: 'कॅश्ड फॉलबॅक',
  },
};

const CACHED_GLOSSARY: Record<SupportedLanguage, Array<[RegExp, string]>> = {
  en: [],
  hi: [
    [/time complexity/gi, 'समय जटिलता (Time Complexity)'],
    [/edge case/gi, 'एज केस (Edge Case)'],
    [/duplicate/gi, 'डुप्लीकेट (Duplicate)'],
    [/explain/gi, 'व्याख्या करें'],
    [/submit/gi, 'सबमिट करें'],
  ],
  mr: [
    [/time complexity/gi, 'वेळ जटिलता (Time Complexity)'],
    [/edge case/gi, 'एज केस (Edge Case)'],
    [/duplicate/gi, 'डुप्लिकेट (Duplicate)'],
    [/explain/gi, 'स्पष्ट करा'],
    [/submit/gi, 'सबमिट करा'],
  ],
};

const LANG_STORAGE_KEY = 'meritiq-bhashini-lang';
const MODE_STORAGE_KEY = 'meritiq-bhashini-mode';

export function getSavedLanguage(): SupportedLanguage {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'en' || val === 'hi' || val === 'mr') return val;
  } catch {
    // ignore
  }
  return 'en';
}

export function saveLanguagePreference(lang: SupportedLanguage): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function getSavedBhashiniMode(): BhashiniTransportMode {
  try {
    const val = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (val === 'live' || val === 'cached') return val;
  } catch {
    // ignore
  }
  return 'cached';
}

export function saveBhashiniMode(mode: BhashiniTransportMode): void {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function getWorkspaceCopy(lang: SupportedLanguage): WorkspaceCopyPack {
  return CACHED_UI_PACKS[lang] ?? CACHED_UI_PACKS.en;
}

/**
 * Translates dynamic prompt text via server-side Bhashini proxy when in `live` mode
 * (with strict 3.5s timeout guard), or instantly returns cached glossary assistance in `cached` mode.
 */
export async function translateWithBhashini(params: {
  text: string;
  targetLang: SupportedLanguage;
  mode: BhashiniTransportMode;
}): Promise<{ translatedText: string; usedMode: BhashiniTransportMode; notice?: string }> {
  if (params.targetLang === 'en' || !params.text.trim()) {
    return { translatedText: params.text, usedMode: 'cached' };
  }

  if (params.mode === 'live') {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const base = (import.meta.env.VITE_AI_SERVER_URL as string | undefined) || 'http://localhost:8787';
      const resp = await fetch(`${base.replace(/\/$/, '')}/api/bhashini/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          sourceLang: 'en',
          targetLang: params.targetLang,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (resp.ok) {
        const json = (await resp.json()) as {
          ok?: boolean;
          translatedText?: string;
          mode?: BhashiniTransportMode;
        };
        if (json.ok && json.translatedText) {
          return {
            translatedText: json.translatedText,
            usedMode: json.mode ?? 'live',
          };
        }
      }
    } catch {
      window.clearTimeout(timer);
    }
  }

  // Instant deterministic cached fallback so judging never stalls
  let out = params.text;
  for (const [pattern, replacement] of CACHED_GLOSSARY[params.targetLang]) {
    out = out.replace(pattern, replacement);
  }
  return {
    translatedText: out,
    usedMode: 'cached',
    notice:
      params.mode === 'live'
        ? 'Bhashini Live API timed out or unconfigured — switched smoothly to Cached Fallback.'
        : undefined,
  };
}

export function getSpeechLocaleForLanguage(lang: SupportedLanguage): string {
  return LANGUAGE_OPTIONS.find((item) => item.code === lang)?.speechLocale ?? 'en-IN';
}
