import { X } from 'lucide-react';
import React from 'react';
import { STRINGS } from '../game/i18n';
import type { Language } from '../game/types';

interface RulesModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, lang, onClose }) => {
  if (!open) return null;
  const s = STRINGS[lang];
  const isEs = lang === 'es';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        className="flex max-h-[88dvh] w-full max-w-xl flex-col rounded-xl border shadow-2xl"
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
          <h2 className="font-display text-2xl font-bold tracking-wide">
            {s.rulesTitle}
          </h2>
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

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#CBD5E1]">
          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#38BDF8]">
              {isEs ? '1. Objetivo y Recorrido Antihorario' : '1. Objective & Counter-Clockwise Circuit'}
            </h3>
            <p>
              {isEs
                ? 'Saca tus 4 reos de la celda, recorre el perímetro en sentido antihorario desde tu X y, al llegar a tu 9, brinca a tu casa (zigzag 1–7 de tu esquina); del 7 brincas a la meta. Gana quien meta sus 4 reos. Nunca entras a tu propia zona segura.'
                : 'Break your 4 inmates out, race counter-clockwise from your X, and at your own 9 jump into your home zigzag (1–7); from the 7 you jump to the goal. First to get all 4 in wins. You never enter your own safe lane.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#38BDF8]">
              {isEs ? '2. Combinaciones Exactas de Liberación' : '2. Exact Release Combinations'}
            </h3>
            <p>
              {isEs
                ? 'No basta un 6 aislado: suma 6 (1+5, 2+4, 3+3) saca 1 reo a tu X; 6+3 saca 1 reo directo a tu casilla 3; 6+6 saca 2 reos en torre en tu X quemando los dados, o 1 solo reo directo a tu casilla 6, además de repetir tiro.'
                : 'A lone 6 does not release: sum 6 (1+5, 2+4, 3+3) puts 1 inmate on your X; 6+3 puts 1 directly on your tile 3; 6+6 puts 2 as a tower on your X burning both dice, or 1 directly on your tile 6, plus a bonus roll.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#38BDF8]">
              {isEs ? '3. Prioridad Obligatoria: Sacar → Pegar → Mover' : '3. Strict Priority: Release → Capture → Move'}
            </h3>
            <p>
              {isEs
                ? 'Si puedes liberar ficha (Sacar), es obligatorio hacerlo; si no, y puedes capturar (Pegar) en casilla vulnerable, debes capturar. Cada golpe devuelve la ficha rival a su Celda y te premia con un bono inmediato de +10 pasos. Las casillas de color (9, X, 3) y los puentes interiores 1–7 son seguros.'
                : 'You must Release if legal, otherwise Capture if legal, before ordinary Moves. Every capture sends the rival back to their Cell and grants an immediate +10 bonus move. Colored tiles (9, X, 3) and inner bridges 1–7 are safe.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#38BDF8]">
              {isEs ? '4. Torres, Ruta Segura o Recta, Casa y Meta' : '4. Towers, Safe-or-Straight Choice, Home & Goal'}
            </h3>
            <p>
              {isEs
                ? 'Dos reos propios en la misma casilla del perímetro forman torre inmune que bloquea el paso; pueden avanzar juntos o separarse. En cada casilla 14 eliges según tu estrategia: desviarte por la zona segura 1–7 (3 pasos más, sin que te coman) o irte derecho por el perímetro, más corto pero expuesto. En tu casa va un solo reo por casilla, sin brincar; llegar a la meta desde el 7 exige tiro exacto. Pares repiten tiro; 3 pares seguidos te apaña.'
                : 'Two friendly inmates on one perimeter tile form an immune tower blocking passage; they may move together or split. At each 14 you choose by strategy: detour through the 1–7 safe lane (3 steps longer, capture-proof) or go straight around the perimeter, shorter but exposed. One inmate per home tile, no jumping over; reaching the goal from the 7 needs an exact roll. Doubles roll again; three in a row locks you up.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#F59E0B]">
              {isEs ? '5. Policías Corruptos (ACTIVADOS / DESACTIVADOS)' : '5. Corrupt Police (ENABLED / DISABLED)'}
            </h3>
            <p>
              {isEs
                ? 'Controlado por el botón «Policías corruptos: ACTIVADOS / DESACTIVADOS». Cuando está activado, cada equipo mantiene 1 policía en su casilla marcada 3. Tras tirar los dados y respetando Sacar → Pegar → Mover, si un solo dado permite arrestar legalmente a un reo rival en casilla vulnerable (sin torre ni casilla segura), el policía sale de la casilla 3, realiza el arresto devolviendo al reo a su celda y regresa a la casilla 3 consumiendo solo ese dado (sin bono +10 ni dados extra), dejando el otro dado libre para tus reos. Si no hay arresto legal, el policía nunca abandona su casilla 3.'
                : 'Controlled by the «Corrupt Police: ENABLED / DISABLED» setting. When enabled, each squad keeps 1 officer anchored on its colored 3 tile. After rolling dice and respecting Release → Capture → Move, if a single die allows legally arresting a rival inmate on a vulnerable square (not safe or tower), the officer leaves tile 3, sends the rival back to their Cell, and returns to tile 3 consuming only that 1 die (no +10 bonus or extra roll), leaving the other die available for your inmates. If no legal arrest exists, the officer never leaves tile 3.'}
            </p>
          </section>
        </div>

        <div className="border-t border-[#2C3440] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-bold text-[#08121E] hover:bg-[#7DD3FC] transition-colors cursor-pointer"
          >
            {s.close}
          </button>
        </div>
      </div>
    </div>
  );
};
