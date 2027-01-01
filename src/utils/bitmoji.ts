export type BitmojiSkin =
  | '#F9D5B8'
  | '#F1C29B'
  | '#D89B6E'
  | '#B9794E'
  | '#8D5524'
  | '#61381B';

export type BitmojiHairStyle =
  | 'shortFade'
  | 'curlyAfro'
  | 'longWaves'
  | 'bobCut'
  | 'spiky'
  | 'topKnot'
  | 'sidePart'
  | 'cap';

export type BitmojiHairColor =
  | '#1B1B22'
  | '#4A2C1D'
  | '#8C3B2B'
  | '#D6A246'
  | '#71717A'
  | '#65A30D';

export type BitmojiEyes = 'smile' | 'wink' | 'focused' | 'happy';

export type BitmojiMouth = 'grin' | 'smile' | 'smirk' | 'openLaugh';

export type BitmojiAccessory = 'none' | 'roundGlasses' | 'techFrames' | 'headphones';

export type BitmojiOutfit =
  | 'violetHoodie'
  | 'cyanTee'
  | 'limeJacket'
  | 'noirCrew'
  | 'emeraldCollar';

export type BitmojiBackdrop =
  | 'violetCyan'
  | 'limeEclipse'
  | 'sunsetCoral'
  | 'emeraldGrid'
  | 'midnightSlate'
  | 'skyPastel';

export interface BitmojiConfig {
  bg: BitmojiBackdrop;
  skin: BitmojiSkin;
  hairStyle: BitmojiHairStyle;
  hairColor: BitmojiHairColor;
  eyes: BitmojiEyes;
  mouth: BitmojiMouth;
  accessory: BitmojiAccessory;
  outfit: BitmojiOutfit;
}

export const BITMOJI_SKIN_OPTIONS: Array<{ value: BitmojiSkin; label: string }> = [
  { value: '#F9D5B8', label: 'Porcelain' },
  { value: '#F1C29B', label: 'Peach' },
  { value: '#D89B6E', label: 'Warm Tan' },
  { value: '#B9794E', label: 'Caramel' },
  { value: '#8D5524', label: 'Chestnut' },
  { value: '#61381B', label: 'Espresso' },
];

export const BITMOJI_HAIR_STYLES: Array<{ value: BitmojiHairStyle; label: string }> = [
  { value: 'shortFade', label: 'Short Fade' },
  { value: 'sidePart', label: 'Side Part' },
  { value: 'spiky', label: 'Spiky' },
  { value: 'curlyAfro', label: 'Curly' },
  { value: 'bobCut', label: 'Bob Cut' },
  { value: 'longWaves', label: 'Long Waves' },
  { value: 'topKnot', label: 'Top Knot' },
  { value: 'cap', label: 'Tech Cap' },
];

export const BITMOJI_HAIR_COLORS: Array<{ value: BitmojiHairColor; label: string }> = [
  { value: '#1B1B22', label: 'Jet Black' },
  { value: '#4A2C1D', label: 'Dark Brown' },
  { value: '#8C3B2B', label: 'Auburn' },
  { value: '#D6A246', label: 'Honey Blonde' },
  { value: '#71717A', label: 'Silver Ash' },
  { value: '#65A30D', label: 'Electric Lime' },
];

export const BITMOJI_EYE_OPTIONS: Array<{ value: BitmojiEyes; label: string }> = [
  { value: 'smile', label: 'Bright' },
  { value: 'happy', label: 'Cheerful' },
  { value: 'wink', label: 'Wink' },
  { value: 'focused', label: 'Focused' },
];

export const BITMOJI_MOUTH_OPTIONS: Array<{ value: BitmojiMouth; label: string }> = [
  { value: 'grin', label: 'Big Grin' },
  { value: 'smile', label: 'Warm Smile' },
  { value: 'openLaugh', label: 'Laugh' },
  { value: 'smirk', label: 'Confident' },
];

export const BITMOJI_ACCESSORIES: Array<{ value: BitmojiAccessory; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'roundGlasses', label: 'Round Glasses' },
  { value: 'techFrames', label: 'Tech Frames' },
  { value: 'headphones', label: 'Headphones' },
];

export const BITMOJI_OUTFITS: Array<{ value: BitmojiOutfit; label: string; color: string }> = [
  { value: 'violetHoodie', label: 'Graphite Hoodie', color: '#3F3F46' },
  { value: 'cyanTee', label: 'Silver Tee', color: '#A1A1AA' },
  { value: 'limeJacket', label: 'Lime Jacket', color: '#9EF01A' },
  { value: 'noirCrew', label: 'Noir Crewneck', color: '#27272A' },
  { value: 'emeraldCollar', label: 'Emerald', color: '#10B981' },
];

export const BITMOJI_BACKDROPS: Array<{
  value: BitmojiBackdrop;
  label: string;
  start: string;
  end: string;
}> = [
  { value: 'limeEclipse', label: 'Lime Eclipse', start: '#18181B', end: '#65A30D' },
  { value: 'violetCyan', label: 'Silver Mist', start: '#27272A', end: '#71717A' },
  { value: 'sunsetCoral', label: 'Warm Amber', start: '#B45309', end: '#F59E0B' },
  { value: 'emeraldGrid', label: 'Mint Aura', start: '#059669', end: '#34D399' },
  { value: 'midnightSlate', label: 'Obsidian', start: '#090A0B', end: '#3F3F46' },
  { value: 'skyPastel', label: 'Brushed Chrome', start: '#52525B', end: '#D4D4D8' },
];

export const DEFAULT_BITMOJI_CONFIG: BitmojiConfig = {
  bg: 'limeEclipse',
  skin: '#D89B6E',
  hairStyle: 'shortFade',
  hairColor: '#1B1B22',
  eyes: 'smile',
  mouth: 'grin',
  accessory: 'none',
  outfit: 'noirCrew',
};

export const BITMOJI_PRESETS: BitmojiConfig[] = [
  DEFAULT_BITMOJI_CONFIG,
  {
    bg: 'limeEclipse',
    skin: '#F1C29B',
    hairStyle: 'longWaves',
    hairColor: '#4A2C1D',
    eyes: 'happy',
    mouth: 'openLaugh',
    accessory: 'roundGlasses',
    outfit: 'noirCrew',
  },
  {
    bg: 'skyPastel',
    skin: '#8D5524',
    hairStyle: 'curlyAfro',
    hairColor: '#1B1B22',
    eyes: 'wink',
    mouth: 'grin',
    accessory: 'headphones',
    outfit: 'cyanTee',
  },
  {
    bg: 'sunsetCoral',
    skin: '#F9D5B8',
    hairStyle: 'bobCut',
    hairColor: '#8C3B2B',
    eyes: 'smile',
    mouth: 'smile',
    accessory: 'techFrames',
    outfit: 'emeraldCollar',
  },
  {
    bg: 'midnightSlate',
    skin: '#B9794E',
    hairStyle: 'cap',
    hairColor: '#1B1B22',
    eyes: 'focused',
    mouth: 'smirk',
    accessory: 'none',
    outfit: 'limeJacket',
  },
  {
    bg: 'emeraldGrid',
    skin: '#61381B',
    hairStyle: 'topKnot',
    hairColor: '#71717A',
    eyes: 'happy',
    mouth: 'grin',
    accessory: 'roundGlasses',
    outfit: 'violetHoodie',
  },
];

function pickRandom<T>(arr: Array<{ value: T }>): T {
  return arr[Math.floor(Math.random() * arr.length)].value;
}

export function randomizeBitmojiConfig(): BitmojiConfig {
  return {
    bg: pickRandom(BITMOJI_BACKDROPS),
    skin: pickRandom(BITMOJI_SKIN_OPTIONS),
    hairStyle: pickRandom(BITMOJI_HAIR_STYLES),
    hairColor: pickRandom(BITMOJI_HAIR_COLORS),
    eyes: pickRandom(BITMOJI_EYE_OPTIONS),
    mouth: pickRandom(BITMOJI_MOUTH_OPTIONS),
    accessory: pickRandom(BITMOJI_ACCESSORIES),
    outfit: pickRandom(BITMOJI_OUTFITS),
  };
}

function encodeBase64Utf8(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

function decodeBase64Utf8(b64: string): string {
  return decodeURIComponent(escape(atob(b64)));
}

function renderHairBack(style: BitmojiHairStyle, color: string): string {
  switch (style) {
    case 'longWaves':
      return `<path d="M40 72 C36 96, 40 124, 52 132 L108 132 C120 124, 124 96, 120 72 C116 40, 44 40, 40 72 Z" fill="${color}"/>`;
    case 'bobCut':
      return `<path d="M41 72 C38 92, 43 112, 54 115 L106 115 C117 112, 122 92, 119 72 C115 39, 45 39, 41 72 Z" fill="${color}"/>`;
    case 'curlyAfro':
      return `<circle cx="52" cy="54" r="20" fill="${color}"/><circle cx="80" cy="43" r="22" fill="${color}"/><circle cx="108" cy="54" r="20" fill="${color}"/><circle cx="44" cy="76" r="14" fill="${color}"/><circle cx="116" cy="76" r="14" fill="${color}"/>`;
    default:
      return '';
  }
}

function renderHairFront(style: BitmojiHairStyle, color: string): string {
  switch (style) {
    case 'shortFade':
      return `<path d="M44 74 C44 42, 116 42, 116 74 C112 58, 98 54, 80 54 C62 54, 48 58, 44 74 Z" fill="${color}"/>`;
    case 'sidePart':
      return `<path d="M43 75 C42 40, 118 39, 117 75 C112 58, 95 50, 72 56 C58 59, 48 64, 43 75 Z" fill="${color}"/>`;
    case 'spiky':
      return `<path d="M44 74 L48 52 L60 58 L68 36 L80 52 L92 35 L101 56 L112 49 L116 74 C106 59, 54 59, 44 74 Z" fill="${color}"/>`;
    case 'curlyAfro':
      return `<path d="M46 68 C52 54, 68 50, 80 53 C92 50, 108 54, 114 68 C102 58, 58 58, 46 68 Z" fill="${color}"/>`;
    case 'bobCut':
      return `<path d="M44 72 C47 46, 113 46, 116 72 C104 56, 86 53, 76 58 C62 54, 52 59, 44 72 Z" fill="${color}"/>`;
    case 'longWaves':
      return `<path d="M44 74 C46 44, 114 44, 116 74 C103 56, 88 53, 80 60 C72 53, 57 56, 44 74 Z" fill="${color}"/>`;
    case 'topKnot':
      return `<circle cx="80" cy="34" r="14" fill="${color}"/><path d="M45 73 C46 45, 114 45, 115 73 C103 58, 57 58, 45 73 Z" fill="${color}"/>`;
    case 'cap':
      return `<path d="M43 68 C44 40, 116 40, 117 68 Z" fill="#18181B"/><path d="M40 66 L124 66 C126 71, 119 74, 105 73 L43 70 Z" fill="#3F3F46"/><circle cx="80" cy="41" r="3" fill="#C8FF2E"/>`;
  }
}

function renderEyes(eyes: BitmojiEyes): string {
  switch (eyes) {
    case 'happy':
      return `<path d="M58 83 Q65 76 72 83" fill="none" stroke="#1E1B2E" stroke-width="3.2" stroke-linecap="round"/><path d="M88 83 Q95 76 102 83" fill="none" stroke="#1E1B2E" stroke-width="3.2" stroke-linecap="round"/>`;
    case 'wink':
      return `<circle cx="65" cy="82" r="4.2" fill="#1E1B2E"/><circle cx="66.4" cy="80.5" r="1.4" fill="#FFFFFF"/><path d="M88 83 Q95 78 102 83" fill="none" stroke="#1E1B2E" stroke-width="3.2" stroke-linecap="round"/>`;
    case 'focused':
      return `<path d="M57 74 L72 76" stroke="#1E1B2E" stroke-width="2.6" stroke-linecap="round"/><path d="M103 74 L88 76" stroke="#1E1B2E" stroke-width="2.6" stroke-linecap="round"/><circle cx="65" cy="83" r="4" fill="#1E1B2E"/><circle cx="95" cy="83" r="4" fill="#1E1B2E"/><circle cx="66.2" cy="81.6" r="1.3" fill="#FFFFFF"/><circle cx="96.2" cy="81.6" r="1.3" fill="#FFFFFF"/>`;
    case 'smile':
    default:
      return `<path d="M57 74 Q65 70 72 74" fill="none" stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round"/><path d="M88 74 Q95 70 103 74" fill="none" stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round"/><circle cx="65" cy="83" r="4.2" fill="#1E1B2E"/><circle cx="95" cy="83" r="4.2" fill="#1E1B2E"/><circle cx="66.4" cy="81.5" r="1.4" fill="#FFFFFF"/><circle cx="96.4" cy="81.5" r="1.4" fill="#FFFFFF"/>`;
  }
}

function renderMouth(mouth: BitmojiMouth): string {
  switch (mouth) {
    case 'grin':
      return `<path d="M66 101 Q80 115 94 101 Z" fill="#FFFFFF" stroke="#1E1B2E" stroke-width="2.2" stroke-linejoin="round"/>`;
    case 'openLaugh':
      return `<path d="M66 100 Q80 117 94 100 Z" fill="#991B1B" stroke="#1E1B2E" stroke-width="2.2" stroke-linejoin="round"/><path d="M69 101 Q80 105 91 101" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>`;
    case 'smirk':
      return `<path d="M70 103 Q82 108 93 99" fill="none" stroke="#1E1B2E" stroke-width="3" stroke-linecap="round"/>`;
    case 'smile':
    default:
      return `<path d="M68 101 Q80 111 92 101" fill="none" stroke="#1E1B2E" stroke-width="3" stroke-linecap="round"/>`;
  }
}

function renderAccessory(acc: BitmojiAccessory): string {
  switch (acc) {
    case 'roundGlasses':
      return `<circle cx="65" cy="83" r="11" fill="rgba(255,255,255,0.12)" stroke="#18181B" stroke-width="2.6"/><circle cx="95" cy="83" r="11" fill="rgba(255,255,255,0.12)" stroke="#18181B" stroke-width="2.6"/><line x1="76" y1="83" x2="84" y2="83" stroke="#18181B" stroke-width="2.6"/>`;
    case 'techFrames':
      return `<rect x="52" y="74" width="25" height="17" rx="5" fill="rgba(200,255,46,0.14)" stroke="#18181B" stroke-width="2.6"/><rect x="83" y="74" width="25" height="17" rx="5" fill="rgba(200,255,46,0.14)" stroke="#18181B" stroke-width="2.6"/><line x1="77" y1="81" x2="83" y2="81" stroke="#18181B" stroke-width="2.6"/>`;
    case 'headphones':
      return `<path d="M40 82 C40 44, 120 44, 120 82" fill="none" stroke="#18181B" stroke-width="6" stroke-linecap="round"/><rect x="33" y="73" width="11" height="24" rx="5" fill="#C8FF2E" stroke="#18181B" stroke-width="2"/><rect x="116" y="73" width="11" height="24" rx="5" fill="#C8FF2E" stroke="#18181B" stroke-width="2"/>`;
    default:
      return '';
  }
}

export function buildBitmojiDataUrl(config: BitmojiConfig): string {
  const backdrop =
    BITMOJI_BACKDROPS.find((b) => b.value === config.bg) ?? BITMOJI_BACKDROPS[0];
  const outfit = BITMOJI_OUTFITS.find((o) => o.value === config.outfit) ?? BITMOJI_OUTFITS[0];
  const encodedCfg = encodeBase64Utf8(JSON.stringify(config));

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" data-meritiq-bitmoji="${encodedCfg}">`,
    `<defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${backdrop.start}"/><stop offset="100%" stop-color="${backdrop.end}"/></linearGradient></defs>`,
    `<rect width="160" height="160" rx="80" fill="url(#bg)"/>`,
    `<circle cx="80" cy="80" r="76" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>`,
    renderHairBack(config.hairStyle, config.hairColor),
    `<path d="M30 160 C33 128, 55 119, 80 119 C105 119, 127 128, 130 160 Z" fill="${outfit.color}"/>`,
    `<path d="M68 119 L80 132 L92 119" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<rect x="70" y="106" width="20" height="20" rx="9" fill="${config.skin}"/>`,
    `<circle cx="46" cy="85" r="7" fill="${config.skin}"/>`,
    `<circle cx="114" cy="85" r="7" fill="${config.skin}"/>`,
    `<rect x="46" y="49" width="68" height="68" rx="34" fill="${config.skin}"/>`,
    `<ellipse cx="56" cy="95" rx="5.5" ry="3" fill="rgba(244,63,94,0.25)"/>`,
    `<ellipse cx="104" cy="95" rx="5.5" ry="3" fill="rgba(244,63,94,0.25)"/>`,
    renderEyes(config.eyes),
    `<path d="M78 88 Q80 94 83 92" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="2" stroke-linecap="round"/>`,
    renderMouth(config.mouth),
    renderHairFront(config.hairStyle, config.hairColor),
    renderAccessory(config.accessory),
    `</svg>`,
  ].join('');

  return `data:image/svg+xml;base64,${encodeBase64Utf8(svg)}`;
}

export function parseBitmojiConfig(url?: string | null): BitmojiConfig | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith('data:image/svg+xml;base64,')) return null;
  try {
    const svgB64 = trimmed.slice('data:image/svg+xml;base64,'.length);
    const svg = decodeBase64Utf8(svgB64);
    const match = svg.match(/data-meritiq-bitmoji="([A-Za-z0-9+/=]+)"/);
    if (!match) return null;
    const raw = JSON.parse(decodeBase64Utf8(match[1])) as Partial<BitmojiConfig>;
    return {
      bg: BITMOJI_BACKDROPS.some((b) => b.value === raw.bg) ? raw.bg! : DEFAULT_BITMOJI_CONFIG.bg,
      skin: BITMOJI_SKIN_OPTIONS.some((s) => s.value === raw.skin)
        ? raw.skin!
        : DEFAULT_BITMOJI_CONFIG.skin,
      hairStyle: BITMOJI_HAIR_STYLES.some((h) => h.value === raw.hairStyle)
        ? raw.hairStyle!
        : DEFAULT_BITMOJI_CONFIG.hairStyle,
      hairColor: BITMOJI_HAIR_COLORS.some((c) => c.value === raw.hairColor)
        ? raw.hairColor!
        : DEFAULT_BITMOJI_CONFIG.hairColor,
      eyes: BITMOJI_EYE_OPTIONS.some((e) => e.value === raw.eyes)
        ? raw.eyes!
        : DEFAULT_BITMOJI_CONFIG.eyes,
      mouth: BITMOJI_MOUTH_OPTIONS.some((m) => m.value === raw.mouth)
        ? raw.mouth!
        : DEFAULT_BITMOJI_CONFIG.mouth,
      accessory: BITMOJI_ACCESSORIES.some((a) => a.value === raw.accessory)
        ? raw.accessory!
        : DEFAULT_BITMOJI_CONFIG.accessory,
      outfit: BITMOJI_OUTFITS.some((o) => o.value === raw.outfit)
        ? raw.outfit!
        : DEFAULT_BITMOJI_CONFIG.outfit,
    };
  } catch {
    return null;
  }
}

export function isSafeApplicantAvatarSource(val: string): boolean {
  if (!val) return true;
  if (parseBitmojiConfig(val) !== null) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
