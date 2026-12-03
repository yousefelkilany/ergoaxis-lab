export type ThemeMode = 'dark' | 'light' | 'system';

export type DarkPaletteId =
  | 'charcoal'
  | 'slate_electric'
  | 'muted_pastel'
  | 'warm_earthy'
  | 'jewel';

export interface ThemePrefs {
  mode: ThemeMode;
  darkPalette: DarkPaletteId;
}

export interface ThemeTokens {
  isDark: boolean;
  paletteId: 'light' | DarkPaletteId;
  // DOM semantic colors
  bgApp: string;
  bgSurface: string;
  bgSurfaceMuted: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentFg: string;
  accentSoft: string;
  accentBorder: string;
  ok: string;
  okSoft: string;
  okBorder: string;
  warn: string;
  warnSoft: string;
  err: string;
  // Canvas & SVG specific tokens
  canvasBg: string;
  gridMinor: string;
  gridMajor: string;
  corridorOuter: string;
  corridorInner: string;
  corridorCenter: string;
  previewStroke: string;
  previewFill: string;
  trailOkRgba: string;
  trailWarnRgba: string;
  trailErrRgba: string;
  accentSoftRgba: string;
  okSoftRgba: string;
  warnSoftRgba: string;
  overlayScrim: string;
  swatchColors: [string, string, string];
}

export interface DarkPaletteOption {
  id: DarkPaletteId;
  label: string;
  description: string;
  swatches: [string, string, string];
}

export const THEME_STORAGE_KEY = 'ergoaxis_theme_v1';

export const DARK_PALETTE_OPTIONS: DarkPaletteOption[] = [
  {
    id: 'charcoal',
    label: 'Charcoal',
    description: 'Monochromatic charcoal & off-white for clean low-glare reading',
    swatches: ['#121212', '#1A1A1A', '#E0E0E0'],
  },
  {
    id: 'slate_electric',
    label: 'Slate Electric',
    description: 'Deep navy-slate surfaces with electric cyan & mint accents',
    swatches: ['#0B132B', '#38BDF8', '#39FF88'],
  },
  {
    id: 'muted_pastel',
    label: 'Muted Pastel',
    description: 'Dark charcoal paired with desaturated aqua, rose & lavender',
    swatches: ['#2C2C2C', '#A8DADC', '#B39CD0'],
  },
  {
    id: 'warm_earthy',
    label: 'Warm Earth',
    description: 'Warm off-black with sand cream text & coral/amber accents',
    swatches: ['#1C1C1C', '#F5E8D8', '#FF6F61'],
  },
  {
    id: 'jewel',
    label: 'Jewel Tones',
    description: 'Deep charcoal with rich teal, emerald & plum highlights',
    swatches: ['#1A1A1A', '#2DD4BF', '#C084FC'],
  },
];

export const LIGHT_TOKENS: ThemeTokens = {
  isDark: false,
  paletteId: 'light',
  bgApp: '#F8FAFC',
  bgSurface: '#FFFFFF',
  bgSurfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  accent: '#2563EB',
  accentHover: '#1D4ED8',
  accentFg: '#FFFFFF',
  accentSoft: '#EFF6FF',
  accentBorder: '#BFDBFE',
  ok: '#059669',
  okSoft: '#ECFDF5',
  okBorder: '#A7F3D0',
  warn: '#D97706',
  warnSoft: '#FFFBEB',
  err: '#DC2626',
  canvasBg: '#FFFFFF',
  gridMinor: '#F1F5F9',
  gridMajor: '#E2E8F0',
  corridorOuter: '#E2E8F0',
  corridorInner: '#F8FAFC',
  corridorCenter: '#94A3B8',
  previewStroke: '#94A3B8',
  previewFill: 'rgba(148, 163, 184, 0.16)',
  trailOkRgba: '37, 99, 235',
  trailWarnRgba: '217, 119, 6',
  trailErrRgba: '220, 38, 38',
  accentSoftRgba: 'rgba(37, 99, 235, 0.14)',
  okSoftRgba: 'rgba(5, 150, 105, 0.14)',
  warnSoftRgba: 'rgba(217, 119, 6, 0.14)',
  overlayScrim: 'rgba(255, 255, 255, 0.84)',
  swatchColors: ['#F8FAFC', '#FFFFFF', '#2563EB'],
};

export const DARK_PALETTES: Record<DarkPaletteId, ThemeTokens> = {
  charcoal: {
    isDark: true,
    paletteId: 'charcoal',
    bgApp: '#121212',
    bgSurface: '#1A1A1A',
    bgSurfaceMuted: '#242424',
    border: '#3A3A3A',
    borderSubtle: '#2C2C2C',
    textPrimary: '#E0E0E0',
    textSecondary: '#B0B0B0',
    textMuted: '#8E8E8E',
    accent: '#E0E0E0',
    accentHover: '#FFFFFF',
    accentFg: '#121212',
    accentSoft: '#2A2A2A',
    accentBorder: '#525252',
    ok: '#4ADE80',
    okSoft: 'rgba(74, 222, 128, 0.12)',
    okBorder: 'rgba(74, 222, 128, 0.35)',
    warn: '#FBBF24',
    warnSoft: 'rgba(251, 191, 36, 0.12)',
    err: '#F87171',
    canvasBg: '#161616',
    gridMinor: '#202020',
    gridMajor: '#2E2E2E',
    corridorOuter: '#383838',
    corridorInner: '#1E1E1E',
    corridorCenter: '#757575',
    previewStroke: '#8A8A8A',
    previewFill: 'rgba(176, 176, 176, 0.14)',
    trailOkRgba: '224, 224, 224',
    trailWarnRgba: '251, 191, 36',
    trailErrRgba: '248, 113, 113',
    accentSoftRgba: 'rgba(224, 224, 224, 0.14)',
    okSoftRgba: 'rgba(74, 222, 128, 0.15)',
    warnSoftRgba: 'rgba(251, 191, 36, 0.15)',
    overlayScrim: 'rgba(18, 18, 18, 0.86)',
    swatchColors: ['#121212', '#1A1A1A', '#E0E0E0'],
  },
  slate_electric: {
    isDark: true,
    paletteId: 'slate_electric',
    bgApp: '#0B132B',
    bgSurface: '#131B33',
    bgSurfaceMuted: '#1B2542',
    border: '#2B3A67',
    borderSubtle: '#1E2A4A',
    textPrimary: '#F1F5F9',
    textSecondary: '#B8C5DB',
    textMuted: '#8596B5',
    accent: '#39FF88',
    accentHover: '#6EFFA8',
    accentFg: '#061523',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    accentBorder: 'rgba(56, 189, 248, 0.4)',
    ok: '#39FF88',
    okSoft: 'rgba(57, 255, 136, 0.12)',
    okBorder: 'rgba(57, 255, 136, 0.35)',
    warn: '#FACC15',
    warnSoft: 'rgba(250, 204, 21, 0.12)',
    err: '#FB7185',
    canvasBg: '#0E1730',
    gridMinor: '#15203E',
    gridMajor: '#213059',
    corridorOuter: '#273866',
    corridorInner: '#131D3A',
    corridorCenter: '#64748B',
    previewStroke: '#7DD3FC',
    previewFill: 'rgba(125, 211, 252, 0.15)',
    trailOkRgba: '56, 189, 248',
    trailWarnRgba: '250, 204, 21',
    trailErrRgba: '251, 113, 133',
    accentSoftRgba: 'rgba(57, 255, 136, 0.14)',
    okSoftRgba: 'rgba(57, 255, 136, 0.16)',
    warnSoftRgba: 'rgba(250, 204, 21, 0.16)',
    overlayScrim: 'rgba(11, 19, 43, 0.86)',
    swatchColors: ['#0B132B', '#38BDF8', '#39FF88'],
  },
  muted_pastel: {
    isDark: true,
    paletteId: 'muted_pastel',
    bgApp: '#222222',
    bgSurface: '#2C2C2C',
    bgSurfaceMuted: '#363636',
    border: '#4A4A4A',
    borderSubtle: '#3B3B3B',
    textPrimary: '#EBEBEB',
    textSecondary: '#C2C7CC',
    textMuted: '#99A0A8',
    accent: '#A8DADC',
    accentHover: '#BEE6E8',
    accentFg: '#1B2224',
    accentSoft: 'rgba(168, 218, 220, 0.14)',
    accentBorder: 'rgba(168, 218, 220, 0.42)',
    ok: '#A8DADC',
    okSoft: 'rgba(168, 218, 220, 0.14)',
    okBorder: 'rgba(168, 218, 220, 0.36)',
    warn: '#FFC1CC',
    warnSoft: 'rgba(255, 193, 204, 0.14)',
    err: '#F4A2B0',
    canvasBg: '#262626',
    gridMinor: '#303030',
    gridMajor: '#3E3E3E',
    corridorOuter: '#474747',
    corridorInner: '#2E2E2E',
    corridorCenter: '#8A949E',
    previewStroke: '#B39CD0',
    previewFill: 'rgba(179, 156, 208, 0.18)',
    trailOkRgba: '168, 218, 220',
    trailWarnRgba: '255, 193, 204',
    trailErrRgba: '244, 162, 176',
    accentSoftRgba: 'rgba(168, 218, 220, 0.18)',
    okSoftRgba: 'rgba(179, 156, 208, 0.2)',
    warnSoftRgba: 'rgba(255, 193, 204, 0.18)',
    overlayScrim: 'rgba(34, 34, 34, 0.86)',
    swatchColors: ['#2C2C2C', '#A8DADC', '#B39CD0'],
  },
  warm_earthy: {
    isDark: true,
    paletteId: 'warm_earthy',
    bgApp: '#161413',
    bgSurface: '#1C1C1C',
    bgSurfaceMuted: '#26221F',
    border: '#3E3630',
    borderSubtle: '#2D2722',
    textPrimary: '#F5E8D8',
    textSecondary: '#CDBEAE',
    textMuted: '#9B8C7E',
    accent: '#FF6F61',
    accentHover: '#FF867A',
    accentFg: '#1A110E',
    accentSoft: 'rgba(255, 111, 97, 0.14)',
    accentBorder: 'rgba(255, 111, 97, 0.42)',
    ok: '#DAA520',
    okSoft: 'rgba(218, 165, 32, 0.14)',
    okBorder: 'rgba(218, 165, 32, 0.38)',
    warn: '#F4B942',
    warnSoft: 'rgba(244, 185, 66, 0.14)',
    err: '#FF6F61',
    canvasBg: '#191716',
    gridMinor: '#231F1D',
    gridMajor: '#332D28',
    corridorOuter: '#3C332D',
    corridorInner: '#211D1A',
    corridorCenter: '#8C7B6E',
    previewStroke: '#CDBEAE',
    previewFill: 'rgba(205, 190, 174, 0.14)',
    trailOkRgba: '255, 111, 97',
    trailWarnRgba: '218, 165, 32',
    trailErrRgba: '239, 68, 68',
    accentSoftRgba: 'rgba(255, 111, 97, 0.16)',
    okSoftRgba: 'rgba(218, 165, 32, 0.18)',
    warnSoftRgba: 'rgba(244, 185, 66, 0.16)',
    overlayScrim: 'rgba(22, 20, 19, 0.87)',
    swatchColors: ['#1C1C1C', '#F5E8D8', '#FF6F61'],
  },
  jewel: {
    isDark: true,
    paletteId: 'jewel',
    bgApp: '#121516',
    bgSurface: '#1A1A1A',
    bgSurfaceMuted: '#20292B',
    border: '#2E3D40',
    borderSubtle: '#232D30',
    textPrimary: '#E8F1F2',
    textSecondary: '#AEC0C4',
    textMuted: '#7E9398',
    accent: '#2DD4BF',
    accentHover: '#5EEAD4',
    accentFg: '#071D1B',
    accentSoft: 'rgba(0, 77, 97, 0.45)',
    accentBorder: 'rgba(45, 212, 191, 0.42)',
    ok: '#4ADE80',
    okSoft: 'rgba(62, 86, 65, 0.45)',
    okBorder: 'rgba(74, 222, 128, 0.4)',
    warn: '#E879F9',
    warnSoft: 'rgba(130, 38, 89, 0.42)',
    err: '#FB7185',
    canvasBg: '#151819',
    gridMinor: '#1D2426',
    gridMajor: '#2A3639',
    corridorOuter: '#004D61',
    corridorInner: '#182427',
    corridorCenter: '#6F8E94',
    previewStroke: '#C084FC',
    previewFill: 'rgba(130, 38, 89, 0.28)',
    trailOkRgba: '45, 212, 191',
    trailWarnRgba: '232, 121, 249',
    trailErrRgba: '251, 113, 133',
    accentSoftRgba: 'rgba(45, 212, 191, 0.16)',
    okSoftRgba: 'rgba(74, 222, 128, 0.18)',
    warnSoftRgba: 'rgba(232, 121, 249, 0.18)',
    overlayScrim: 'rgba(18, 21, 22, 0.87)',
    swatchColors: ['#1A1A1A', '#004D61', '#822659'],
  },
};

export function loadThemePrefs(): ThemePrefs {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return { mode: 'dark', darkPalette: 'charcoal' };
    }
    const parsed = JSON.parse(raw) as Partial<ThemePrefs>;
    const mode: ThemeMode =
      parsed.mode === 'light' || parsed.mode === 'dark' || parsed.mode === 'system'
        ? parsed.mode
        : 'dark';
    const darkPalette: DarkPaletteId =
      parsed.darkPalette && parsed.darkPalette in DARK_PALETTES
        ? parsed.darkPalette
        : 'charcoal';
    return { mode, darkPalette };
  } catch {
    return { mode: 'dark', darkPalette: 'charcoal' };
  }
}

export function saveThemePrefs(prefs: ThemePrefs): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage issues gracefully
  }
}

export function resolveThemeTokens(
  prefs: ThemePrefs,
  systemPrefersDark: boolean
): ThemeTokens {
  const useDark =
    prefs.mode === 'dark' || (prefs.mode === 'system' && systemPrefersDark);
  if (!useDark) return LIGHT_TOKENS;
  return DARK_PALETTES[prefs.darkPalette] ?? DARK_PALETTES.charcoal;
}

export function applyThemeToDocument(tokens: ThemeTokens): void {
  const root = document.documentElement;
  if (tokens.isDark) {
    root.classList.add('dark');
    root.setAttribute('data-dark-palette', tokens.paletteId);
  } else {
    root.classList.remove('dark');
    root.removeAttribute('data-dark-palette');
  }

  root.style.setProperty('--ea-bg', tokens.bgApp);
  root.style.setProperty('--ea-surface', tokens.bgSurface);
  root.style.setProperty('--ea-surface-alt', tokens.bgSurfaceMuted);
  root.style.setProperty('--ea-border', tokens.border);
  root.style.setProperty('--ea-border-subtle', tokens.borderSubtle);
  root.style.setProperty('--ea-text', tokens.textPrimary);
  root.style.setProperty('--ea-text-secondary', tokens.textSecondary);
  root.style.setProperty('--ea-text-muted', tokens.textMuted);
  root.style.setProperty('--ea-accent', tokens.accent);
  root.style.setProperty('--ea-accent-hover', tokens.accentHover);
  root.style.setProperty('--ea-accent-fg', tokens.accentFg);
  root.style.setProperty('--ea-accent-soft', tokens.accentSoft);
  root.style.setProperty('--ea-accent-border', tokens.accentBorder);
  root.style.setProperty('--ea-ok', tokens.ok);
  root.style.setProperty('--ea-ok-soft', tokens.okSoft);
  root.style.setProperty('--ea-ok-border', tokens.okBorder);
  root.style.setProperty('--ea-warn', tokens.warn);
  root.style.setProperty('--ea-warn-soft', tokens.warnSoft);
  root.style.setProperty('--ea-err', tokens.err);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', tokens.bgSurface);
  }
}
