# COORDENADAS Y RUTA DE POLEANA — DOCUMENTO AUTORITATIVO

**Dictado por Daniel Vargas, dueño del juego, el 2026-12-17, celda por celda sobre su plano
«POLEANA · COORDENADAS MARCADAS».**

> ⚠️ **LECTURA OBLIGATORIA.** Todo humano o IA (ChatGPT, Gemini/AI Studio, Muse, quien sea)
> que vaya a tocar el tablero, la malla, la geometría, el motor de reglas, el render o
> cualquier coordenada de esta aplicación **debe leer este documento completo y revisar este
> mapeo antes de abrir el hocico y hacer otra chingadera de la aplicación.**
>
> Si el código contradice este documento, **el código está mal**, no este documento.
> No se inventan casillas, corredores, pasos ni offsets. No se «corrige» el plano desde el
> código: se corrige el código desde el plano. Cualquier duda se pregunta a Daniel; no se
> rellena con suposiciones.

---

## 1. Sistema de coordenadas

- Tablero de **16 × 16 casillas**. Ejes continuos de **0 a 16**, cada casilla subdividida
  **2 × 2** (centros en 0.5, 1.5, 2.5, …).
- Las coordenadas de casilla se escriben **(fila, columna), del 1 al 16**:
  fila 1 arriba, fila 16 abajo; columna 1 a la izquierda, columna 16 a la derecha.
  Ejemplo: la X azul es **(7,1)**; el 9 azul de la esquina superior izquierda es **(1,1)**.
- Los números de cada lado van **girados según el lado del jugador** (abajo derecho, arriba
  de cabeza, izquierda y derecha de lado).
- Turnos antihorarios: **Azul → Rojo → Amarillo → Verde**.

## 2. Perímetro (60 casillas)

Cada lado lleva, en orden de avance: **9, 10, 11, 12, 13, 14, X, 1, 2, 3, 4, 5, 6, 7, 8**
y la siguiente esquina es el 9 del siguiente color.

| Color | 9 (esquina) | 14 (divergencia) | X | 3 de color | 4 (convergencia) |
|---|---|---|---|---|---|
| Azul | (1,1) | (6,1) | **(7,1)** | (10,1) | (11,1) |
| Rojo | (16,1) | (16,6) | (16,7) | (16,10) | (16,11) |
| Amarillo | (16,16) | (11,16) | (10,16) | (7,16) | (6,16) |
| Verde | (1,16) | (1,11) | (1,10) | (1,7) | (1,6) |

## 3. Liberación (ejemplo azul; igual para cada color desde su X)

- **Combinación suma 6** (1+5, 2+4, 3+3): el reo sale a su **X**, p. ej. X azul **(7,1)**.
  **No** sale a la casilla 9. Un 6 aislado no libera.
- **6+3**: sale directo a la **casilla 3 de su color**, p. ej. **(10,1)** (3 pasos tras la X).
- **Par de 6 (6+6)**: dos opciones — **torre de dos reos en la X (7,1) quemando todos los
  dados**, o **un solo reo en la casilla 6**, p. ej. **(13,1)** (6 pasos tras la X).

> El código anterior traía todo corrido 6 casillas (suma 6 a la 9, 6+3 a +3, 6+6 torre en
> la 9 o uno a la X). Eso está **mal** y debe corregirse a lo de arriba.

## 4. Zonas seguras (puentes 1–7) — desplazamiento de media casilla

- Cada zona segura tiene **7 casillas**. El **1** y el **7** van en casilla completa,
  alineados con la divergencia (14) y la convergencia (4) respectivamente.
- Las casillas **2 a 6 van desplazadas media casilla**, centradas entre la 1 y la 7.
  Esto aplica a **las cuatro zonas seguras**. La malla que las pone en filas/columnas
  completas está mal.

Zona segura roja (ejemplo de referencia):
1 en **(15,6)**; 2 en fila 14, columnas **5.5–6.5**; 3 en 6.5–7.5; 4 en 7.5–8.5;
5 en 8.5–9.5; 6 en 9.5–10.5; 7 en **(15,11)**. Las cinco abarcan de 5.5 a 10.5, justo
entre el centro de la 1 y el centro de la 7.

Las demás, por rotación:
- **Amarilla:** 1 en (11,15); 2–6 en columna 14, filas 9.5–10.5, 8.5–9.5, 7.5–8.5,
  6.5–7.5, 5.5–6.5; 7 en (6,15).
- **Verde:** 1 en (2,11); 2–6 en fila 3, columnas 9.5–10.5, 8.5–9.5, 7.5–8.5, 6.5–7.5,
  5.5–6.5; 7 en (2,6).
- **Azul:** 1 en (6,2); 2–6 en columna 3, filas 5.5–6.5, 6.5–7.5, 7.5–8.5, 8.5–9.5,
  9.5–10.5; 7 en (11,2).

## 5. Ruta A (segura) — recorrido azul completo, paso a paso

Pasos contados desde la X azul = paso 0.

- **Tramo 1:** (7,1) X → (8,1) 1 → (9,1) 2 → (10,1) 3 azul → (11,1) 4 convergencia →
  (12,1) 5 → (13,1) 6 → (14,1) 7 → (15,1) 8 → (16,1) 9 rojo → (16,2) 10 → (16,3) 11 →
  (16,4) 12 → (16,5) 13 → **(16,6) 14 divergencia roja** (pasos 0–14).
- **Tramo 2, zona segura roja:** 1 (15,6) → 2–6 desplazadas en fila 14 → 7 (15,11)
  (pasos 15–21).
- **Tramo 3:** converge (16,11) 4 → (16,12) 5 → (16,13) 6 → (16,14) 7 → (16,15) 8 →
  (16,16) 9 amarillo → (15,16) 10 → (14,16) 11 → (13,16) 12 → (12,16) 13 →
  **(11,16) 14 divergencia amarilla** (pasos 22–32).
- **Tramo 4, zona segura amarilla:** 1 (11,15) → 2–6 desplazadas en columna 14 →
  7 (6,15) (pasos 33–39).
- **Tramo 5:** converge (6,16) 4 → (5,16) 5 → (4,16) 6 → (3,16) 7 → (2,16) 8 →
  (1,16) 9 verde → (1,15) 10 → (1,14) 11 → (1,13) 12 → (1,12) 13 →
  **(1,11) 14 divergencia verde** (pasos 40–50).
- **Tramo 6, zona segura verde:** 1 (2,11) → 2–6 desplazadas en fila 3 → 7 (2,6)
  (pasos 51–57).
- **Tramo 7 y meta:** el reo **NO entra a su propia zona segura**. Converge en (1,6) 4 →
  (1,5) 5 → (1,4) 6 → (1,3) 7 → (1,2) 8 → **(1,1) 9 azul** (pasos 58–63). De ahí brinca
  a su **casa/escalera**: (2,2) 1 → (2,3) 2 → (3,2) 3 → (3,3) 4 → (3,4) 5 → (4,3) 6 →
  (4,4) 7 (pasos 64–70), y del 7 **brinca a su meta**. Ya.

Total ruta A azul: **63 pasos de la X a su 9, 7 en su casa, 70, y el brinco a meta.**

## 6. Ruta B (riesgosa) — recta por todo el perímetro

- Alternativa a la ruta A: en cada casilla **14 (divergencia)** el jugador puede **no**
  entrar al puente/zona segura e irse **derecho por todo el perímetro**.
- Sale igual en la misma X y entra en el mismo 9 de su color.
- Azul recta: X (7,1) paso 0 → 9 azul (1,1) **paso 54** → casa 1–7 pasos 55–61 → meta.
- Cada zona segura agrega **3 pasos** contra la recta (divergencia 14 → convergencia 4:
  recta 5 pasos, segura 8). Con tres zonas seguras: 54 + 9 = 63 al 9, como en el tramo 7.
- **La elección es por estrategia en cada divergencia**, conforme le vaya hinchando el
  huevo al jugador: segura en una, recta en la siguiente, o quedarse a bloquear. No es una
  ruta fija para todo el recorrido.

## 7. Bloqueo

- El bloqueo sale de las **reglas generales de torres**, donde el jugador las forme.
- Ejemplo **hipotético** de Daniel (ilustración de estrategia, **no** meter al código como
  posiciones fijas): un tope en (16,8) sobre la recta y otro en (15,6) en la entrada de la
  zona segura roja cerraría ambas vías a los rivales. **Prohibido quemar esas coordenadas
  en el código.**

## 8. Errores conocidos del código/plano anterior (no repetir)

1. Liberación corrida 6 casillas (ver §3).
2. Zonas seguras 2–6 en filas/columnas completas, sin el desplazamiento de media casilla (§4).
3. Base verde con el **5 y el 6 intercambiados**: en el plano el 5 va en **(4,14)** y el 6
   en **(3,13)** — coordenadas (fila,columna); en índices 0–15: 5 en (Y3,X13), 6 en (Y2,X12).
4. **Corredor de Cantón inventado**: no existen celdas de corredor entre la zona segura y
   ninguna escalera. En el plano eso es patio.
5. **No existen pasos morados**: las marcas moradas del plano no son casillas de la ruta ni
   pasos que cuenten para ningún tiro exacto. La meta se alcanza brincando desde el 7 de la
   casa (§5, tramo 7).
6. La imagen de fondo de la interfaz trae HUD, nombres, dados y números **quemados** con
   duplicados y errores; no es el tablero limpio ni referencia de coordenadas.

## 9. Casas (zigzag de cada esquina, 1–7)

- **Azul:** (2,2) 1, (2,3) 2, (3,2) 3, (3,3) 4, (3,4) 5, (4,3) 6, (4,4) 7.
- **Roja:** (15,2) 1, (14,2) 2, (15,3) 3, (14,3) 4, (13,3) 5, (14,4) 6, (13,4) 7.
- **Amarilla:** (15,15) 1, (15,14) 2, (14,15) 3, (14,14) 4, (14,13) 5, (13,14) 6, (13,13) 7.
- **Verde:** (2,15) 1, (3,15) 2, (2,14) 3, (3,14) 4, (4,14) 5, (3,13) 6, (4,13) 7.

Solo entran los reos del propio color, casilla por casilla, un solo reo por casilla.

---

*Documento dictado por Daniel el 2026-12-17 y transcrito por Nena (Muse). Si algo aquí
parece contradecir el código, gana este documento. Si algo aquí parece contradecir a Daniel,
gana Daniel: pregúntale y actualiza este archivo en el mismo commit.*
