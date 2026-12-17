import { Trophy, X } from 'lucide-react';
import React from 'react';
import { STRINGS } from '../game/i18n';
import type { CareerStats, Language } from '../game/types';

interface CareerModalProps {
  open: boolean;
  stats: CareerStats;
  lang: Language;
  onClose: () => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({ open, stats, lang, onClose }) => {
  if (!open) return null;
  const s = STRINGS[lang];

  const rows = [
    { label: s.gamesPlayed, value: String(stats.gamesPlayed) },
    { label: s.classicWins, value: String(stats.classicWins) },
    { label: s.captures, value: String(stats.totalCaptures) },
    { label: s.escapes, value: String(stats.totalEscapes) },
    {
      label: s.fastestWin,
      value: stats.fastestWinTurns !== null ? `${stats.fastestWinTurns} ${s.turns}` : '—',
    },
    { label: `${s.streak} (Max)`, value: `${stats.currentStreak} / ${stats.bestStreak}` },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        className="w-full max-w-md rounded-xl border shadow-2xl"
        style={{
          borderColor: 'var(--pn-border)',
          backgroundColor: 'var(--pn-surface)',
          color: 'var(--pn-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--pn-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5" style={{ color: 'var(--pn-accent)' }} />
            <h2 className="font-display text-2xl font-bold tracking-wide">
              {s.careerBtn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:brightness-125 cursor-pointer"
            style={{ color: 'var(--pn-muted)' }}
            aria-label={s.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="divide-y px-5 py-2" style={{ borderColor: 'var(--pn-border)' }}>
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between py-3 text-sm"
              style={{ borderColor: 'var(--pn-border)' }}
            >
              <span style={{ color: 'var(--pn-muted)' }}>{r.label}</span>
              <span className="font-mono-tabular font-bold">{r.value}</span>
            </div>
          ))}
        </div>

        <div className="border-t px-5 py-3" style={{ borderColor: 'var(--pn-border)' }}>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer hover:brightness-110"
            style={{
              backgroundColor: 'var(--pn-surface-alt)',
              borderColor: 'var(--pn-border)',
              color: 'var(--pn-text)',
            }}
          >
            {s.close}
          </button>
        </div>
      </div>
    </div>
  );
};
