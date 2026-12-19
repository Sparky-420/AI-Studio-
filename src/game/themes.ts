import { BOARD_CLASICO_DATA_URI, BOARD_NAVIDAD_DATA_URI } from './boardImages';
import type {
  Language,
  PalacioPaletteId,
  PalacioTextureId,
  PawnFinishId,
  PlayerColor,
  ThemeSettings,
} from './types';

export interface PalacioPaletteDef {
  id: PalacioPaletteId;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  accentStrong: string;
  accentContrast: string;
  text: string;
  muted: string;
  boardFilter: string;
  boardTint: string;
  spotlightRgba: string;
  gridRgba: string;
  swatches: [string, string, string, string];
}

export interface PalacioTextureDef {
  id: PalacioTextureId;
  nameEs: string;
  nameEn: string;
  descEs: string;
  descEn: string;
  trayBorderHex: string;
  trayBgFrom: string;
  trayBgTo: string;
  trayInnerFrom: string;
  trayInnerTo: string;
  trayInnerBorder: string;
}

export interface ResolvedPalacioTheme {
  boardSkin: string;
  boardSkinUrl: string;
  paletteId: PalacioPaletteId;
  textureId: PalacioTextureId;
  pawnFinish: PawnFinishId;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  accentStrong: string;
  accentContrast: string;
  text: string;
  muted: string;
  boardFilter: string;
  boardTint: string;
  spotlightRgba: string;
  gridRgba: string;
  texture: PalacioTextureDef;
}

export const BOARD_SKINS: Record<string, { url: string; nameEs: string; nameEn: string }> = {
  clasico: { url: BOARD_CLASICO_DATA_URI, nameEs: 'Clásico 1950', nameEn: 'Classic 1950' },
  navidad: { url: BOARD_NAVIDAD_DATA_URI, nameEs: 'Navidad', nameEn: 'Christmas' },
};

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  boardSkin: 'clasico',
  paletteId: 'palacio_noche',
  textureId: 'stone',
  pawnFinish: 'classic',
  customColors: {
    bg: '#0B111A',
    surface: '#111926',
    accent: '#38BDF8',
    boardTintStrength: 35,
  },
};

export const PALACIO_PALETTES: Record<Exclude<PalacioPaletteId, 'custom'>, PalacioPaletteDef> = {
  palacio_noche: {
    id: 'palacio_noche',
    nameEs: 'Noche de Lecumberri',
    nameEn: 'Lecumberri Midnight',
    descEs: 'Obsidiana nocturna, hierro azulado y reflector cenital.',
    descEn: 'Midnight obsidian, cold slate iron and searchlight cyan.',
    bg: '#0B111A',
    surface: '#111926',
    surfaceAlt: '#162336',
    border: '#2C3A4E',
    accent: '#38BDF8',
    accentStrong: '#0284C7',
    accentContrast: '#08121E',
    text: '#F1EDE4',
    muted: '#9AA3B0',
    boardFilter: 'saturate(1.04) contrast(1.02) brightness(1)',
    boardTint: 'rgba(11, 17, 26, 0)',
    spotlightRgba: 'rgba(251, 191, 36, 0.085)',
    gridRgba: 'rgba(56, 189, 248, 1)',
    swatches: ['#0B111A', '#111926', '#38BDF8', '#F1EDE4'],
  },
  crujia_dorada: {
    id: 'crujia_dorada',
    nameEs: 'Crujía de Latón',
    nameEn: 'Brass Cellblock',
    descEs: 'Carbón cálido, bronce forjado y faroles ámbar del patio.',
    descEn: 'Warm charcoal, forged bronze and amber courtyard lanterns.',
    bg: '#120F0B',
    surface: '#1D1812',
    surfaceAlt: '#292118',
    border: '#473928',
    accent: '#F59E0B',
    accentStrong: '#B45309',
    accentContrast: '#140E06',
    text: '#F6EFE4',
    muted: '#B5A895',
    boardFilter: 'sepia(0.28) saturate(1.18) contrast(1.05) brightness(0.98)',
    boardTint: 'rgba(180, 83, 9, 0.14)',
    spotlightRgba: 'rgba(245, 158, 11, 0.12)',
    gridRgba: 'rgba(245, 158, 11, 1)',
    swatches: ['#120F0B', '#1D1812', '#F59E0B', '#F6EFE4'],
  },
  pabellon_carmesi: {
    id: 'pabellon_carmesi',
    nameEs: 'Pabellón Carmesí',
    nameEn: 'Crimson Wing',
    descEs: 'Caoba ahumada, ladrillo oscuro y alarma roja de ronda.',
    descEn: 'Smoked mahogany, dark brick and crimson patrol alarm.',
    bg: '#130B0E',
    surface: '#1E1216',
    surfaceAlt: '#2C1820',
    border: '#4A2835',
    accent: '#FB7185',
    accentStrong: '#E11D48',
    accentContrast: '#1A070D',
    text: '#F8F0EE',
    muted: '#B79DA4',
    boardFilter: 'hue-rotate(-14deg) saturate(1.12) contrast(1.06) brightness(0.95)',
    boardTint: 'rgba(190, 18, 60, 0.13)',
    spotlightRgba: 'rgba(251, 113, 133, 0.1)',
    gridRgba: 'rgba(251, 113, 133, 1)',
    swatches: ['#130B0E', '#1E1216', '#FB7185', '#F8F0EE'],
  },
  patio_esmeralda: {
    id: 'patio_esmeralda',
    nameEs: 'Patio Esmeralda',
    nameEn: 'Emerald Courtyard',
    descEs: 'Pizarra verde, cobre oxidado y paño clásico de mesa.',
    descEn: 'Deep green slate, oxidized copper and classic baize table.',
    bg: '#08120E',
    surface: '#0F201A',
    surfaceAlt: '#162D25',
    border: '#274B3E',
    accent: '#34D399',
    accentStrong: '#059669',
    accentContrast: '#05150E',
    text: '#ECFDF5',
    muted: '#94B3A6',
    boardFilter: 'hue-rotate(14deg) saturate(1.08) contrast(1.03) brightness(0.97)',
    boardTint: 'rgba(16, 185, 129, 0.11)',
    spotlightRgba: 'rgba(52, 211, 153, 0.1)',
    gridRgba: 'rgba(52, 211, 153, 1)',
    swatches: ['#08120E', '#0F201A', '#34D399', '#ECFDF5'],
  },
  piedra_cantera: {
    id: 'piedra_cantera',
    nameEs: 'Cantera Crepuscular',
    nameEn: 'Twilight Quarry',
    descEs: 'Basalto violeta, piedra labrada y luz de madrugada.',
    descEn: 'Dusk basalt, carved stone and pre-dawn violet light.',
    bg: '#111018',
    surface: '#1A1824',
    surfaceAlt: '#242133',
    border: '#3C3752',
    accent: '#A78BFA',
    accentStrong: '#7C3AED',
    accentContrast: '#120D1F',
    text: '#F3F1FA',
    muted: '#A6A0BA',
    boardFilter: 'hue-rotate(28deg) saturate(0.95) contrast(1.05) brightness(0.97)',
    boardTint: 'rgba(124, 58, 237, 0.12)',
    spotlightRgba: 'rgba(167, 139, 250, 0.11)',
    gridRgba: 'rgba(167, 139, 250, 1)',
    swatches: ['#111018', '#1A1824', '#A78BFA', '#F3F1FA'],
  },
};

export const PALACIO_TEXTURES: Record<PalacioTextureId, PalacioTextureDef> = {
  stone: {
    id: 'stone',
    nameEs: 'Cantera Negra',
    nameEn: 'Black Quarry Stone',
    descEs: 'Mampostería porosa del Palacio Negro con vetas minerales.',
    descEn: 'Porous dark volcanic masonry with subtle mineral grain.',
    trayBorderHex: '#57534E',
    trayBgFrom: '#292524',
    trayBgTo: '#1C1917',
    trayInnerFrom: '#1E293B',
    trayInnerTo: '#0F172A',
    trayInnerBorder: '#475569',
  },
  iron: {
    id: 'iron',
    nameEs: 'Hierro Forjado',
    nameEn: 'Forged Iron',
    descEs: 'Acero cepillado de rejas y barrotes de crujía.',
    descEn: 'Brushed gunmetal steel inspired by cellblock ironwork.',
    trayBorderHex: '#64748B',
    trayBgFrom: '#334155',
    trayBgTo: '#1E293B',
    trayInnerFrom: '#1E2530',
    trayInnerTo: '#0F141C',
    trayInnerBorder: '#475569',
  },
  wood: {
    id: 'wood',
    nameEs: 'Madera de Celda',
    nameEn: 'Aged Mahogany',
    descEs: 'Tablones oscuros de caoba pulida y vetas cálidas.',
    descEn: 'Dark polished mahogany planks with warm grain lines.',
    trayBorderHex: '#6B4423',
    trayBgFrom: '#3A2212',
    trayBgTo: '#231308',
    trayInnerFrom: '#132922',
    trayInnerTo: '#0D1E18',
    trayInnerBorder: '#1E3A2F',
  },
  felt: {
    id: 'felt',
    nameEs: 'Paño de Cantina',
    nameEn: 'Cantina Baize Felt',
    descEs: 'Tejido táctil de mesa tradicional mexicana.',
    descEn: 'Tactile woven baize felt from traditional game tables.',
    trayBorderHex: '#78502B',
    trayBgFrom: '#452815',
    trayBgTo: '#27150A',
    trayInnerFrom: '#143326',
    trayInnerTo: '#0B2118',
    trayInnerBorder: '#265341',
  },
  blueprint: {
    id: 'blueprint',
    nameEs: 'Plano de Crujía',
    nameEn: 'Panopticon Blueprint',
    descEs: 'Trazo arquitectónico del panóptico radial original.',
    descEn: 'Architectural drafting lines of the radial panopticon.',
    trayBorderHex: '#3B5978',
    trayBgFrom: '#1B2D42',
    trayBgTo: '#0F1B29',
    trayInnerFrom: '#102438',
    trayInnerTo: '#091522',
    trayInnerBorder: '#2B4C6F',
  },
};

function clampChannel(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 56 : r, isNaN(g) ? 189 : g, isNaN(b) ? 248 : b];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [isNaN(r) ? 56 : r, isNaN(g) ? 189 : g, isNaN(b) ? 248 : b];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampChannel(r), clampChannel(g), clampChannel(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function adjustHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function resolvePalacioTheme(settings?: Partial<ThemeSettings>): ResolvedPalacioTheme {
  const merged: ThemeSettings = {
    ...DEFAULT_THEME_SETTINGS,
    ...settings,
    customColors: {
      ...DEFAULT_THEME_SETTINGS.customColors,
      ...settings?.customColors,
    },
  };

  const texture = PALACIO_TEXTURES[merged.textureId] || PALACIO_TEXTURES.stone;

  if (merged.paletteId !== 'custom') {
    const pal = PALACIO_PALETTES[merged.paletteId] || PALACIO_PALETTES.palacio_noche;
    return {
      boardSkin: merged.boardSkin,
      boardSkinUrl: (BOARD_SKINS[merged.boardSkin] || BOARD_SKINS.clasico).url,
      paletteId: pal.id,
      textureId: texture.id,
      pawnFinish: merged.pawnFinish,
      bg: pal.bg,
      surface: pal.surface,
      surfaceAlt: pal.surfaceAlt,
      border: pal.border,
      accent: pal.accent,
      accentStrong: pal.accentStrong,
      accentContrast: pal.accentContrast,
      text: pal.text,
      muted: pal.muted,
      boardFilter: pal.boardFilter,
      boardTint: pal.boardTint,
      spotlightRgba: pal.spotlightRgba,
      gridRgba: pal.gridRgba,
      texture,
    };
  }

  const { bg, surface, accent, boardTintStrength } = merged.customColors;
  const [ar, ag, ab] = hexToRgb(accent);
  const accentLum = relativeLuminance(accent);
  const accentContrast = accentLum > 0.36 ? '#0A0F16' : '#F8FAFC';
  const surfaceAlt = adjustHex(surface, 12);
  const border = adjustHex(surface, 30);
  const tintAlpha = Math.max(0, Math.min(0.32, (boardTintStrength / 100) * 0.32));

  return {
    boardSkin: merged.boardSkin,
    boardSkinUrl: (BOARD_SKINS[merged.boardSkin] || BOARD_SKINS.clasico).url,
    paletteId: 'custom',
    textureId: texture.id,
    pawnFinish: merged.pawnFinish,
    bg,
    surface,
    surfaceAlt,
    border,
    accent,
    accentStrong: adjustHex(accent, -42),
    accentContrast,
    text: '#F1EDE4',
    muted: '#A3AEBD',
    boardFilter: `saturate(${(0.96 + (boardTintStrength / 100) * 0.25).toFixed(2)}) contrast(1.04)`,
    boardTint: `rgba(${ar}, ${ag}, ${ab}, ${tintAlpha.toFixed(3)})`,
    spotlightRgba: `rgba(${ar}, ${ag}, ${ab}, 0.11)`,
    gridRgba: `rgba(${ar}, ${ag}, ${ab}, 1)`,
    texture,
  };
}

export function applyThemeCssVars(theme: ResolvedPalacioTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--pn-bg', theme.bg);
  root.style.setProperty('--pn-surface', theme.surface);
  root.style.setProperty('--pn-surface-alt', theme.surfaceAlt);
  root.style.setProperty('--pn-border', theme.border);
  root.style.setProperty('--pn-accent', theme.accent);
  root.style.setProperty('--pn-accent-strong', theme.accentStrong);
  root.style.setProperty('--pn-accent-contrast', theme.accentContrast);
  root.style.setProperty('--pn-text', theme.text);
  root.style.setProperty('--pn-muted', theme.muted);
  root.dataset.pnTexture = theme.textureId;
}

export const PAWN_FINISH_PALETTES: Record<
  PawnFinishId,
  Record<PlayerColor, { hex: string; darkHex: string; glowHex: string }>
> = {
  classic: {
    blue: { hex: '#38BDF8', darkHex: '#1D4ED8', glowHex: 'rgba(56, 189, 248, 0.45)' },
    green: { hex: '#22C55E', darkHex: '#15803D', glowHex: 'rgba(34, 197, 94, 0.42)' },
    yellow: { hex: '#FACC15', darkHex: '#A16207', glowHex: 'rgba(250, 204, 21, 0.42)' },
    red: { hex: '#EF4444', darkHex: '#B91C1C', glowHex: 'rgba(239, 68, 68, 0.45)' },
  },
  vintage: {
    blue: { hex: '#60A5FA', darkHex: '#1E3A8A', glowHex: 'rgba(96, 165, 250, 0.42)' },
    green: { hex: '#34D399', darkHex: '#065F46', glowHex: 'rgba(52, 211, 153, 0.42)' },
    yellow: { hex: '#FBBF24', darkHex: '#92400E', glowHex: 'rgba(251, 191, 36, 0.42)' },
    red: { hex: '#F87171', darkHex: '#991B1B', glowHex: 'rgba(248, 113, 113, 0.42)' },
  },
  high_contrast: {
    blue: { hex: '#00D2FF', darkHex: '#0369A1', glowHex: 'rgba(0, 210, 255, 0.5)' },
    green: { hex: '#4ADE80', darkHex: '#166534', glowHex: 'rgba(74, 222, 128, 0.5)' },
    yellow: { hex: '#FDE047', darkHex: '#854D0E', glowHex: 'rgba(253, 224, 71, 0.5)' },
    red: { hex: '#FB7185', darkHex: '#9F1239', glowHex: 'rgba(251, 113, 133, 0.5)' },
  },
};

export function getPawnFinishLabel(finish: PawnFinishId, lang: Language): string {
  if (finish === 'classic') return lang === 'es' ? 'Clásico' : 'Classic';
  if (finish === 'vintage') return lang === 'es' ? 'Esmalte Antiguo' : 'Vintage Enamel';
  return lang === 'es' ? 'Alto Contraste' : 'High Contrast';
}
