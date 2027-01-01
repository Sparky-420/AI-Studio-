# Poleana · Conceptos corregidos y patio (Daniel, 2026-12-21)

Tablero: `TABLERO-CONCEPTOS-CORREGIDOS-POLEANA.svg` — 16×16, subdividido 32×32.
Coordenadas (fila, columna), fila 1 arriba, columna 1 a la izquierda.

## Conceptos (definiciones de Daniel)

- **META** = las 7 posiciones en cada esquina, el zigzag 1–7 de cada color. No es una coordenada sola.
- **CASA** = las 1 al 7 desplazadas ½ casilla que corresponden a cada jugador o color. No son las de la esquina.
- **ZONA SEGURA** = las 1 al 7 desplazadas ½ casilla.
- **CÁRCEL** = toda la interfaz Lecumberri.
- **PATIO** = todo lo que está dentro del enrejado de la interfaz. Al capturar un reo, lo regresan al patio.
- **PERÍMETRO** = todas las casillas del recorrido.
- Las 4 moradas —(6,6), (11,6), (11,11), (6,11)— no son nada. Ni meta ni casa.

## Metas (7 de cada esquina, orden 1–7)

- Azul: (2,2) (2,3) (3,2) (3,3) (3,4) (4,3) (4,4)
- Verde: (2,15) (3,15) (2,14) (3,14) (4,14) (3,13) (4,13)
- Amarillo: (15,15) (15,14) (14,15) (14,14) (14,13) (13,14) (13,13)
- Rojo: (15,2) (14,2) (15,3) (14,3) (13,3) (14,4) (13,4)

## Patio (círculo cuadriculado, casilla por casilla)

76 casillas:

- Fila 4: columnas 7, 8, 9, 10
- Fila 5: columnas 6 a 11
- Fila 6: columnas 5 a 12
- Fila 7: columnas 4 a 13
- Fila 8: columnas 4 a 13
- Fila 9: columnas 4 a 13
- Fila 10: columnas 4 a 13
- Fila 11: columnas 5 a 12
- Fila 12: columnas 6 a 11
- Fila 13: columnas 7, 8, 9, 10

Las 4 caras del patio van disminuidas ½ casilla al interior:
arriba fila 3.5, abajo fila 12.5, izquierda columna 3.5, derecha columna 12.5.
Las subdivisiones 32×32 no se eliminan.

## Sincronización canónica (2026-12-31)

- Escala 1–16 con cada número en el centro de su casilla; coordenadas (fila, columna).
- En cada 14 ajena se elige Ruta Recta o Ruta Segura (14 → casa 1–7 → 4), también atravesando toda la casa en un tiro. Nunca se entra a la propia casa.
- Conteo X → zigzag 7: 61 movimientos por recta; 70 por las tres casas seguras ajenas. No hay paso extra después del 7.
- Bono +10 (decisión de Daniel, 2026-12-31): al capturar avanza 10; si ese avance captura otra vez y las condiciones lo permiten, desencadena otro +10, repetible mientras cada captura sea legal.
- Torres: no pueden entrar a la casa/zona segura; ahí solo reos individuales/solos, uno por casilla. La torre debe separarse.
- Policías Corruptos: desactivados por defecto; solo actúan si se decide activarlos.
