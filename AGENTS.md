# AGENTS.md — Instrucciones obligatorias para humanos e IA

## Antes de tocar el tablero, lee el mapeo

**`COORDENADAS-Y-RUTA-POLEANA.md` (raíz del repo) es el documento autoritativo** del
tablero: sistema de coordenadas (fila,columna 1–16), perímetro, liberación, zonas seguras
con desplazamiento de media casilla en los números 2–6, ruta A segura, ruta B riesgosa,
casas y meta. Fue dictado por Daniel Vargas, dueño del juego, el 2026-12-17, celda por
celda sobre su plano.

Todo humano o IA (ChatGPT, Gemini/AI Studio, Muse, quien sea) que vaya a modificar
geometría, malla, coordenadas, motor de reglas, render del tablero o reglamentación:

1. **Lee `COORDENADAS-Y-RUTA-POLEANA.md` completo primero.** Revisa ese mapeo antes de
   abrir el hocico y hacer otra chingadera de la aplicación.
2. Si el código contradice el documento, **el código está mal**: corrige el código desde
   el documento, nunca el documento desde el código.
3. **No inventes** casillas, corredores de Cantón, pasos morados, offsets de liberación ni
   posiciones de bloqueo quemadas en el código. El ejemplo de bloqueo en (16,8)/(15,6) es
   hipotético; el bloqueo sale de las reglas generales de torres.
4. Verifica celda por celda contra el documento y deja tests que lo prueben (liberación en
   la X, zonas seguras desplazadas, ruta A = 70 pasos azul, ruta B = 61, sin entrar a la
   propia zona segura).
5. Si Daniel corrige algo, actualiza `COORDENADAS-Y-RUTA-POLEANA.md` en el mismo commit.

Sin excepciones. Gracias de antemano. — Daniel
