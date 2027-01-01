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
              {isEs ? '1. Objetivo, patio, casa y meta' : '1. Objective, patio, safe home & goal'}
            </h3>
            <p>
              {isEs
                ? 'Tus 4 reos empiezan en el patio (las 76 casillas dentro del enrejado; la cárcel es toda la interfaz). Recorre el perímetro de 60 casillas desde tu X y, al llegar a tu 9, entra a tu META: el zigzag 1–7 de tu esquina. Terminas en el 7, sin brinco extra. Gana quien lleve sus 4 reos al 7. La recta de la X al 7 son 61 movimientos.'
                : 'Your 4 inmates start in the patio (the 76 fenced cells; the prison is the whole interface). Race the 60-cell perimeter from your X and, at your own 9, enter your GOAL: the corner zigzag 1-7. You finish on the 7, with no extra jump. First to get all 4 to the 7 wins. Straight from X to zigzag 7 is 61 moves.'}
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
              {isEs ? '3. Captura y regreso al patio' : '3. Capture and return to the patio'}
            </h3>
            <p>
              {isEs
                ? 'Si caes sobre un reo rival en casilla vulnerable, lo capturas y regresa al patio. Las casillas de color (9, X, 3) y las casas/zonas seguras 1–7 protegen. Al capturar ganas bono +10; si ese avance captura otra vez y las condiciones lo permiten, desencadena otro +10, y la cadena puede repetirse mientras cada captura sea legal. La prioridad Sacar→Pegar→Mover sigue sin decisión canónica.'
                : 'Landing on a rival inmate on a vulnerable cell captures him back to the patio. Colored tiles (9, X, 3) and safe home lanes 1-7 protect. Capturing earns a +10 bonus; if that advance captures again and conditions allow, it triggers another +10, and the chain may repeat while each capture is legal. Release-Capture-Move priority is not a canonical decision yet.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#38BDF8]">
              {isEs ? '4. En cada 14 ajena: Ruta Recta o Ruta Segura' : '4. At each foreign 14: Straight or Safe Route'}
            </h3>
            <p>
              {isEs
                ? 'La CASA / ZONA SEGURA es el 1–7 desplazado de cada color, no el zigzag de esquina. En cada casilla 14 ajena eliges: Ruta Recta por el perímetro, o Ruta Segura 14 → 1–7 → 4, que cuesta 3 movimientos más y también vale si un solo tiro atraviesa toda la zona y converge o pasa de la 4. Nunca entras a tu propia casa. Por las tres casas ajenas el recorrido es de 70 movimientos. En la meta zigzag va un solo reo por casilla, sin brincar, y llegar al 7 exige tiro exacto. Las torres no pueden entrar a la casa/zona segura: ahí solo entran reos individuales/solos, uno por casilla; una torre debe separarse.'
                : 'The SAFE HOME lane is each color displaced 1-7, not the corner zigzag. At each foreign 14 you choose: Straight Route around the perimeter, or Safe Route 14 -> 1-7 -> 4, costing 3 extra moves, including when one roll crosses the whole lane and converges or passes the 4. You never enter your own safe home. Through all three foreign lanes the route is 70 moves. One inmate per goal zigzag cell, no jumping over, and reaching the 7 needs an exact roll. Towers cannot enter the safe home lane: only individual/solo inmates enter there, one per cell; a tower must split up.'}
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#F59E0B]">
              {isEs ? '5. Policías Corruptos (desactivados por defecto)' : '5. Corrupt Police (disabled by default)'}
            </h3>
            <p>
              {isEs
                ? 'Están desactivados por defecto y solo actúan si se decide activarlos con el botón «Policías corruptos: ACTIVADOS / DESACTIVADOS». Cuando está activado, cada equipo mantiene 1 policía en su casilla marcada 3. Tras tirar los dados y respetando Sacar → Pegar → Mover, si un solo dado permite arrestar legalmente a un reo rival en casilla vulnerable (sin torre ni casilla segura), el policía sale de la casilla 3, realiza el arresto devolviendo al reo al patio y regresa a la casilla 3 consumiendo solo ese dado (sin bono +10 ni dados extra), dejando el otro dado libre para tus reos. Si no hay arresto legal, el policía nunca abandona su casilla 3.'
                : 'They are disabled by default and only act if expressly enabled with the «Corrupt Police: ENABLED / DISABLED» setting. When enabled, each squad keeps 1 officer anchored on its colored 3 tile. After rolling dice and respecting Release → Capture → Move, if a single die allows legally arresting a rival inmate on a vulnerable square (not safe or tower), the officer leaves tile 3, sends the rival back to the patio, and returns to tile 3 consuming only that 1 die (no +10 bonus or extra roll), leaving the other die available for your inmates. If no legal arrest exists, the officer never leaves tile 3.'}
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
