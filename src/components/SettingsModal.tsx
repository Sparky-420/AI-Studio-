import { Check, Languages, Palette, RotateCcw, SlidersHorizontal, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import React from 'react';
import { STRINGS } from '../game/i18n';
import {
  BOARD_SKINS,
  DEFAULT_THEME_SETTINGS,
  PALACIO_PALETTES,
  PALACIO_TEXTURES,
  PAWN_FINISH_PALETTES,
  getPawnFinishLabel,
  resolvePalacioTheme,
} from '../game/themes';
import type {
  Language,
  PalacioPaletteId,
  PalacioTextureId,
  PawnFinishId,
  PlayerColor,
  ThemeSettings,
} from '../game/types';

interface SettingsModalProps {
  open: boolean;
  lang: Language;
  muted: boolean;
  themeSettings: ThemeSettings;
  onUpdateTheme: (next: ThemeSettings) => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onClose: () => void;
}

const PRESET_IDS: Array<Exclude<PalacioPaletteId, 'custom'>> = [
  'palacio_noche',
  'crujia_dorada',
  'pabellon_carmesi',
  'patio_esmeralda',
  'piedra_cantera',
];

const TEXTURE_IDS: PalacioTextureId[] = ['stone', 'iron', 'wood', 'felt', 'blueprint'];
const FINISH_IDS: PawnFinishId[] = ['classic', 'vintage', 'high_contrast'];
const SQUAD_COLORS: PlayerColor[] = ['blue', 'red', 'yellow', 'green'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  lang,
  muted,
  themeSettings,
  onUpdateTheme,
  onToggleLang,
  onToggleMute,
  onClose,
}) => {
  if (!open) return null;

  const s = STRINGS[lang];
  const isEs = lang === 'es';
  const resolved = resolvePalacioTheme(themeSettings);
  const pawnPal = PAWN_FINISH_PALETTES[themeSettings.pawnFinish];

  const selectPalette = (paletteId: PalacioPaletteId) => {
    if (paletteId === 'custom') {
      const base =
        themeSettings.paletteId !== 'custom'
          ? PALACIO_PALETTES[themeSettings.paletteId]
          : null;
      onUpdateTheme({
        ...themeSettings,
        paletteId: 'custom',
        customColors: base
          ? {
              bg: base.bg,
              surface: base.surface,
              accent: base.accent,
              boardTintStrength: themeSettings.customColors.boardTintStrength,
            }
          : themeSettings.customColors,
      });
      return;
    }

    onUpdateTheme({
      ...themeSettings,
      paletteId,
    });
  };

  const selectTexture = (textureId: PalacioTextureId) => {
    onUpdateTheme({
      ...themeSettings,
      textureId,
    });
  };

  const selectFinish = (pawnFinish: PawnFinishId) => {
    onUpdateTheme({
      ...themeSettings,
      pawnFinish,
    });
  };

  const updateCustomColor = (
    key: 'bg' | 'surface' | 'accent',
    value: string
  ) => {
    onUpdateTheme({
      ...themeSettings,
      paletteId: 'custom',
      customColors: {
        ...themeSettings.customColors,
        [key]: value,
      },
    });
  };

  const updateTintStrength = (boardTintStrength: number) => {
    onUpdateTheme({
      ...themeSettings,
      paletteId: 'custom',
      customColors: {
        ...themeSettings.customColors,
        boardTintStrength,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
      <div
        className={`pn-tex-${resolved.textureId} flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-xl border shadow-2xl`}
        style={{
          backgroundColor: resolved.surface,
          borderColor: resolved.border,
          color: resolved.text,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: resolved.border }}
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 shrink-0" style={{ color: resolved.accent }} />
            <h2 className="font-display text-2xl font-bold tracking-wide">
              {s.settingsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: resolved.muted }}
            aria-label={s.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto slim-scroll px-5 py-4 text-sm">
          {/* Live Theme & Texture Preview Strip */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold" style={{ color: resolved.muted }}>
              <span>{s.livePreviewLabel}</span>
              <span className="font-mono-tabular">
                {themeSettings.paletteId === 'custom'
                  ? s.themeCustomLabel
                  : isEs
                    ? PALACIO_PALETTES[themeSettings.paletteId].nameEs
                    : PALACIO_PALETTES[themeSettings.paletteId].nameEn}
                {' · '}
                {isEs ? resolved.texture.nameEs : resolved.texture.nameEn}
              </span>
            </div>

            <div
              className={`pn-tex-${resolved.textureId} flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5`}
              style={{
                backgroundColor: resolved.bg,
                borderColor: resolved.border,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Mini Courtyard Board Preview Thumbnail */}
                <div
                  className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md border"
                  style={{ borderColor: resolved.border }}
                >
                  <img
                    src={resolved.boardSkinUrl}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover"
                    style={{ filter: resolved.boardFilter }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: resolved.boardTint }}
                  />
                </div>

                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold tracking-wider">
                    POLEANA · LECUMBERRI
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {SQUAD_COLORS.map((c) => (
                      <span
                        key={c}
                        className="inline-block h-3 w-3 rounded-sm border border-black/40"
                        style={{
                          backgroundColor: pawnPal[c].hex,
                          boxShadow: `0 0 8px ${pawnPal[c].glowHex}`,
                        }}
                      />
                    ))}
                    <span className="text-[11px]" style={{ color: resolved.muted }}>
                      {getPawnFinishLabel(themeSettings.pawnFinish, lang)}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="rounded-md px-3 py-1.5 font-display text-sm font-extrabold tracking-wider whitespace-nowrap"
                style={{
                  backgroundColor: resolved.accent,
                  color: resolved.accentContrast,
                }}
              >
                {s.rollDice}
              </div>
            </div>
          </div>

          {/* Skin del tablero */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: resolved.muted }}>
              <Sparkles className="w-3.5 h-3.5" style={{ color: resolved.accent }} />
              <span>{isEs ? 'Skin del tablero' : 'Board skin'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(BOARD_SKINS).map(([skinId, skin]) => {
                const isSelected = (themeSettings.boardSkin || 'clasico') === skinId;
                return (
                  <button
                    key={skinId}
                    type="button"
                    onClick={() => onUpdateTheme({ ...themeSettings, boardSkin: skinId as ThemeSettings['boardSkin'] })}
                    className="overflow-hidden rounded-lg border text-left"
                    style={{ borderColor: isSelected ? resolved.accent : resolved.border, borderWidth: isSelected ? 2 : 1 }}
                  >
                    <img src={skin.url} alt="" draggable={false} className="h-20 w-full object-cover" />
                    <div className="flex items-center justify-between px-2.5 py-1.5 text-xs font-bold" style={{ backgroundColor: resolved.surface, color: resolved.text }}>
                      <span>{isEs ? skin.nameEs : skin.nameEn}</span>
                      {isSelected && <Check className="w-3.5 h-3.5" style={{ color: resolved.accent }} />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 1. Palacio Negro Color Palettes */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: resolved.muted }}>
              <Palette className="w-3.5 h-3.5" style={{ color: resolved.accent }} />
              <span>{s.themePaletteLabel}</span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PRESET_IDS.map((pid) => {
                const pal = PALACIO_PALETTES[pid];
                const isSelected = themeSettings.paletteId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => selectPalette(pid)}
                    className="flex min-h-[56px] items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? resolved.surfaceAlt : resolved.bg,
                      borderColor: isSelected ? resolved.accent : resolved.border,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-semibold text-sm">
                        <span className="truncate">{isEs ? pal.nameEs : pal.nameEn}</span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: resolved.accent }} />
                        )}
                      </div>
                      <div className="truncate text-[11px]" style={{ color: resolved.muted }}>
                        {isEs ? pal.descEs : pal.descEn}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {pal.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-5 w-2.5 rounded-[2px] border border-white/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}

              {/* Custom Palette Trigger Card */}
              <button
                type="button"
                onClick={() => selectPalette('custom')}
                className="flex min-h-[56px] items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor:
                    themeSettings.paletteId === 'custom' ? resolved.surfaceAlt : resolved.bg,
                  borderColor:
                    themeSettings.paletteId === 'custom' ? resolved.accent : resolved.border,
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-semibold text-sm">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: resolved.accent }} />
                    <span className="truncate">{s.themeCustomLabel}</span>
                    {themeSettings.paletteId === 'custom' && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: resolved.accent }} />
                    )}
                  </div>
                  <div className="truncate text-[11px]" style={{ color: resolved.muted }}>
                    {s.themeCustomDesc}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className="h-5 w-2.5 rounded-[2px] border border-white/15"
                    style={{ backgroundColor: themeSettings.customColors.bg }}
                  />
                  <span
                    className="h-5 w-2.5 rounded-[2px] border border-white/15"
                    style={{ backgroundColor: themeSettings.customColors.surface }}
                  />
                  <span
                    className="h-5 w-2.5 rounded-[2px] border border-white/15"
                    style={{ backgroundColor: themeSettings.customColors.accent }}
                  />
                </div>
              </button>
            </div>

            {/* Custom Color Pickers (shown when Custom is active) */}
            {themeSettings.paletteId === 'custom' && (
              <div
                className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-4"
                style={{
                  backgroundColor: resolved.bg,
                  borderColor: resolved.border,
                }}
              >
                {(
                  [
                    { key: 'bg', label: s.customBgLabel },
                    { key: 'surface', label: s.customSurfaceLabel },
                    { key: 'accent', label: s.customAccentLabel },
                  ] as const
                ).map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 cursor-pointer"
                    style={{ borderColor: resolved.border, backgroundColor: resolved.surface }}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold">{label}</div>
                      <div className="font-mono-tabular text-[10px]" style={{ color: resolved.muted }}>
                        {themeSettings.customColors[key].toUpperCase()}
                      </div>
                    </div>
                    <input
                      type="color"
                      value={themeSettings.customColors[key]}
                      onChange={(e) => updateCustomColor(key, e.target.value)}
                      className="h-7 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                ))}

                <div
                  className="flex flex-col justify-center rounded-md border px-2.5 py-2"
                  style={{ borderColor: resolved.border, backgroundColor: resolved.surface }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span>{s.customTintLabel}</span>
                    <span className="font-mono-tabular" style={{ color: resolved.accent }}>
                      {themeSettings.customColors.boardTintStrength}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={themeSettings.customColors.boardTintStrength}
                    onChange={(e) => updateTintStrength(Number(e.target.value))}
                    className="mt-1.5 w-full cursor-pointer accent-current"
                    style={{ color: resolved.accent }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 2. Surface & Board Textures */}
          <section className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: resolved.muted }}>
              {s.themeTextureLabel}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {TEXTURE_IDS.map((tid) => {
                const tex = PALACIO_TEXTURES[tid];
                const isSelected = themeSettings.textureId === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => selectTexture(tid)}
                    className="flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? resolved.surfaceAlt : resolved.bg,
                      borderColor: isSelected ? resolved.accent : resolved.border,
                    }}
                  >
                    <div
                      className={`pn-tex-${tid} h-10 w-10 shrink-0 rounded-md border`}
                      style={{
                        backgroundColor: resolved.surface,
                        borderColor: isSelected ? resolved.accent : resolved.border,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-xs font-bold">
                        <span className="truncate">{isEs ? tex.nameEs : tex.nameEn}</span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: resolved.accent }} />
                        )}
                      </div>
                      <div className="line-clamp-2 text-[10px] leading-snug" style={{ color: resolved.muted }}>
                        {isEs ? tex.descEs : tex.descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Squad Pawn Finish */}
          <section className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: resolved.muted }}>
              {s.pawnFinishLabel}
            </div>
            <div
              className="grid grid-cols-3 gap-1.5 rounded-lg p-1 border"
              style={{ backgroundColor: resolved.bg, borderColor: resolved.border }}
            >
              {FINISH_IDS.map((fid) => {
                const isSelected = themeSettings.pawnFinish === fid;
                const fPal = PAWN_FINISH_PALETTES[fid];
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => selectFinish(fid)}
                    className="min-h-[42px] flex items-center justify-center gap-2 rounded-md border px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: isSelected ? resolved.surfaceAlt : 'transparent',
                      borderColor: isSelected ? resolved.accent : 'transparent',
                      color: isSelected ? resolved.text : resolved.muted,
                    }}
                  >
                    <span className="flex items-center gap-0.5 shrink-0">
                      {SQUAD_COLORS.map((c) => (
                        <span
                          key={c}
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: fPal[c].hex }}
                        />
                      ))}
                    </span>
                    <span className="truncate">{getPawnFinishLabel(fid, lang)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. General Preferences */}
          <section className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: resolved.muted }}>
              {s.generalSettingsLabel}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleLang}
                className="min-h-[44px] flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                style={{ backgroundColor: resolved.bg, borderColor: resolved.border }}
              >
                <span className="flex items-center gap-2">
                  <Languages className="w-4 h-4 shrink-0" style={{ color: resolved.accent }} />
                  <span>{s.languageLabel}</span>
                </span>
                <span className="font-mono-tabular font-bold" style={{ color: resolved.accent }}>
                  {lang.toUpperCase()}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[44px] flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                style={{ backgroundColor: resolved.bg, borderColor: resolved.border }}
              >
                <span className="flex items-center gap-2">
                  {muted ? (
                    <VolumeX className="w-4 h-4 shrink-0" style={{ color: resolved.muted }} />
                  ) : (
                    <Volume2 className="w-4 h-4 shrink-0" style={{ color: resolved.accent }} />
                  )}
                  <span>{s.soundFxLabel}</span>
                </span>
                <span
                  className="font-semibold"
                  style={{ color: muted ? resolved.muted : resolved.accent }}
                >
                  {muted ? s.soundOff : s.soundOn}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 border-t px-5 py-3"
          style={{ borderColor: resolved.border }}
        >
          <button
            type="button"
            onClick={() => onUpdateTheme(DEFAULT_THEME_SETTINGS)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: resolved.bg,
              borderColor: resolved.border,
              color: resolved.muted,
            }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{s.resetThemeBtn}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg px-6 py-2 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: resolved.accent,
              color: resolved.accentContrast,
            }}
          >
            {s.close}
          </button>
        </div>
      </div>
    </div>
  );
};
