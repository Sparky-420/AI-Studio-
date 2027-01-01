# Poleana · Recorrido y coordenadas autoritativas

> **Este tablero es el que debe usarse en cuanto a su recorrido, no en diseño.**
> El tablero `TABLERO-RECORRIDO-POLEANA.svg` es solo referencia visual. Lo que manda es esta ruta:
> coordenadas, orden de avance, casas/zonas seguras y meta zigzag. Si el código o
> cualquier diseño contradice este recorrido, el código/diseño está mal.

Convención: coordenadas **(fila, columna)**, 1–16, fila 1 arriba y columna 1
a la izquierda. En cada zona segura el 1 y el 7 caen en casilla completa y las
2–6 van desplazadas media casilla, por eso sus centros llevan `.5` en un eje.
Coordenadas de casas/zonas seguras corregidas el 2026-12-26 según la imagen de
conceptos corregidos de Daniel y sincronizadas con el reglamento canónico
compartido el 2026-12-31. El paso 0 es la X de salida; el último paso es el
7 de la meta zigzag de la esquina: no hay coordenada extra después del 7 y
las posiciones antes moradas (6,6), (6,11), (11,11) y (11,6) no son nada.
META = zigzag 1–7 de la esquina. CASA / ZONA SEGURA = 1–7 desplazadas.
PATIO = 76 casillas dentro del enrejado; al capturar, el reo regresa al patio.
CÁRCEL = toda la interfaz. Ningún reo entra a su propia casa/zona segura.
En cada casilla 14 ajena el jugador elige Ruta Recta o Ruta Segura
(14 → 1–7 → 4, también atravesando toda la zona en un tiro); cada casa
segura agrega 3 movimientos frente a la recta. Recta X→zigzag 7: 61
movimientos. Por las tres casas seguras ajenas: 70 movimientos.
Bono +10: al capturar avanza 10 y puede encadenar otra captura con otro
+10 si las condiciones lo permiten, repetible mientras cada captura sea
legal. Torres: no entran a la casa/zona segura; ahí solo reos
individuales/solos, uno por casilla, y la torre debe separarse. Policías
Corruptos: desactivados por defecto, salvo activación expresa.

Orientación del texto: azul de arriba a abajo, rojo de izquierda a derecha,
amarillo de abajo a arriba, verde de derecha a izquierda (de cabeza).


### VERDE por casas seguras ajenas — 70 movimientos de la X al zigzag 7
0:(1,10) X verde → 1:(1,9) 1 → 2:(1,8) 2 → 3:(1,7) 3 verde → 4:(1,6) 4 → 5:(1,5) 5 →
6:(1,4) 6 → 7:(1,3) 7 → 8:(1,2) 8 → 9:(1,1) 9 azul → 10:(2,1) 10 → 11:(3,1) 11 →
12:(4,1) 12 → 13:(5,1) 13 → 14:(6,1) 14 → 15:(6,2) casa segura azul 1 → 16:(6.5,3) casa segura azul 2 → 17:(7.5,3) casa segura azul 3 →
18:(8.5,3) casa segura azul 4 → 19:(9.5,3) casa segura azul 5 → 20:(10.5,3) casa segura azul 6 → 21:(11,2) casa segura azul 7 → 22:(11,1) 4 convergencia → 23:(12,1) 5 →
24:(13,1) 6 → 25:(14,1) 7 → 26:(15,1) 8 → 27:(16,1) 9 rojo → 28:(16,2) 10 → 29:(16,3) 11 →
30:(16,4) 12 → 31:(16,5) 13 → 32:(16,6) 14 → 33:(15,6) casa segura rojo 1 → 34:(14,6.5) casa segura rojo 2 → 35:(14,7.5) casa segura rojo 3 →
36:(14,8.5) casa segura rojo 4 → 37:(14,9.5) casa segura rojo 5 → 38:(14,10.5) casa segura rojo 6 → 39:(15,11) casa segura rojo 7 → 40:(16,11) 4 convergencia → 41:(16,12) 5 →
42:(16,13) 6 → 43:(16,14) 7 → 44:(16,15) 8 → 45:(16,16) 9 amarillo → 46:(15,16) 10 → 47:(14,16) 11 →
48:(13,16) 12 → 49:(12,16) 13 → 50:(11,16) 14 → 51:(11,15) casa segura amarillo 1 → 52:(10.5,14) casa segura amarillo 2 → 53:(9.5,14) casa segura amarillo 3 →
54:(8.5,14) casa segura amarillo 4 → 55:(7.5,14) casa segura amarillo 5 → 56:(6.5,14) casa segura amarillo 6 → 57:(6,15) casa segura amarillo 7 → 58:(6,16) 4 convergencia → 59:(5,16) 5 →
60:(4,16) 6 → 61:(3,16) 7 → 62:(2,16) 8 → 63:(1,16) 9 verde → 64:(2,15) meta zigzag verde 1 → 65:(3,15) meta zigzag verde 2 →
66:(2,14) meta zigzag verde 3 → 67:(3,14) meta zigzag verde 4 → 68:(4,14) meta zigzag verde 5 → 69:(3,13) meta zigzag verde 6 → 70:(4,13) meta zigzag verde 7

### AMARILLO por las tres casas seguras ajenas — 70 movimientos de la X al zigzag 7
0:(10,16) X amarillo → 1:(9,16) 1 → 2:(8,16) 2 → 3:(7,16) 3 amarillo → 4:(6,16) 4 → 5:(5,16) 5 →
6:(4,16) 6 → 7:(3,16) 7 → 8:(2,16) 8 → 9:(1,16) 9 verde → 10:(1,15) 10 → 11:(1,14) 11 →
12:(1,13) 12 → 13:(1,12) 13 → 14:(1,11) 14 → 15:(2,11) casa segura verde 1 → 16:(3,10.5) casa segura verde 2 → 17:(3,9.5) casa segura verde 3 →
18:(3,8.5) casa segura verde 4 → 19:(3,7.5) casa segura verde 5 → 20:(3,6.5) casa segura verde 6 → 21:(2,6) casa segura verde 7 → 22:(1,6) 4 convergencia → 23:(1,5) 5 →
24:(1,4) 6 → 25:(1,3) 7 → 26:(1,2) 8 → 27:(1,1) 9 azul → 28:(2,1) 10 → 29:(3,1) 11 →
30:(4,1) 12 → 31:(5,1) 13 → 32:(6,1) 14 → 33:(6,2) casa segura azul 1 → 34:(6.5,3) casa segura azul 2 → 35:(7.5,3) casa segura azul 3 →
36:(8.5,3) casa segura azul 4 → 37:(9.5,3) casa segura azul 5 → 38:(10.5,3) casa segura azul 6 → 39:(11,2) casa segura azul 7 → 40:(11,1) 4 convergencia → 41:(12,1) 5 →
42:(13,1) 6 → 43:(14,1) 7 → 44:(15,1) 8 → 45:(16,1) 9 rojo → 46:(16,2) 10 → 47:(16,3) 11 →
48:(16,4) 12 → 49:(16,5) 13 → 50:(16,6) 14 → 51:(15,6) casa segura rojo 1 → 52:(14,6.5) casa segura rojo 2 → 53:(14,7.5) casa segura rojo 3 →
54:(14,8.5) casa segura rojo 4 → 55:(14,9.5) casa segura rojo 5 → 56:(14,10.5) casa segura rojo 6 → 57:(15,11) casa segura rojo 7 → 58:(16,11) 4 convergencia → 59:(16,12) 5 →
60:(16,13) 6 → 61:(16,14) 7 → 62:(16,15) 8 → 63:(16,16) 9 amarillo → 64:(15,15) meta zigzag amarillo 1 → 65:(15,14) meta zigzag amarillo 2 →
66:(14,15) meta zigzag amarillo 3 → 67:(14,14) meta zigzag amarillo 4 → 68:(14,13) meta zigzag amarillo 5 → 69:(13,14) meta zigzag amarillo 6 → 70:(13,13) meta zigzag amarillo 7

### AZUL Ruta Recta — 61 movimientos de la X al zigzag 7
0:(7,1) X azul → 1:(8,1) 1 → 2:(9,1) 2 → 3:(10,1) 3 azul → 4:(11,1) 4 → 5:(12,1) 5 →
6:(13,1) 6 → 7:(14,1) 7 → 8:(15,1) 8 → 9:(16,1) 9 rojo → 10:(16,2) 10 → 11:(16,3) 11 →
12:(16,4) 12 → 13:(16,5) 13 → 14:(16,6) 14 → 15:(16,7) X rojo → 16:(16,8) 1 → 17:(16,9) 2 →
18:(16,10) 3 rojo → 19:(16,11) 4 → 20:(16,12) 5 → 21:(16,13) 6 → 22:(16,14) 7 → 23:(16,15) 8 →
24:(16,16) 9 amarillo → 25:(15,16) 10 → 26:(14,16) 11 → 27:(13,16) 12 → 28:(12,16) 13 → 29:(11,16) 14 →
30:(10,16) X amarillo → 31:(9,16) 1 → 32:(8,16) 2 → 33:(7,16) 3 amarillo → 34:(6,16) 4 → 35:(5,16) 5 →
36:(4,16) 6 → 37:(3,16) 7 → 38:(2,16) 8 → 39:(1,16) 9 verde → 40:(1,15) 10 → 41:(1,14) 11 →
42:(1,13) 12 → 43:(1,12) 13 → 44:(1,11) 14 → 45:(1,10) X verde → 46:(1,9) 1 → 47:(1,8) 2 →
48:(1,7) 3 verde → 49:(1,6) 4 → 50:(1,5) 5 → 51:(1,4) 6 → 52:(1,3) 7 → 53:(1,2) 8 →
54:(1,1) 9 azul → 55:(2,2) meta zigzag azul 1 → 56:(2,3) meta zigzag azul 2 → 57:(3,2) meta zigzag azul 3 → 58:(3,3) meta zigzag azul 4 → 59:(3,4) meta zigzag azul 5 →
60:(4,3) meta zigzag azul 6 → 61:(4,4) meta zigzag azul 7

### ROJO Ruta Recta — 61 movimientos de la X al zigzag 7
0:(16,7) X rojo → 1:(16,8) 1 → 2:(16,9) 2 → 3:(16,10) 3 rojo → 4:(16,11) 4 → 5:(16,12) 5 →
6:(16,13) 6 → 7:(16,14) 7 → 8:(16,15) 8 → 9:(16,16) 9 amarillo → 10:(15,16) 10 → 11:(14,16) 11 →
12:(13,16) 12 → 13:(12,16) 13 → 14:(11,16) 14 → 15:(10,16) X amarillo → 16:(9,16) 1 → 17:(8,16) 2 →
18:(7,16) 3 amarillo → 19:(6,16) 4 → 20:(5,16) 5 → 21:(4,16) 6 → 22:(3,16) 7 → 23:(2,16) 8 →
24:(1,16) 9 verde → 25:(1,15) 10 → 26:(1,14) 11 → 27:(1,13) 12 → 28:(1,12) 13 → 29:(1,11) 14 →
30:(1,10) X verde → 31:(1,9) 1 → 32:(1,8) 2 → 33:(1,7) 3 verde → 34:(1,6) 4 → 35:(1,5) 5 →
36:(1,4) 6 → 37:(1,3) 7 → 38:(1,2) 8 → 39:(1,1) 9 azul → 40:(2,1) 10 → 41:(3,1) 11 →
42:(4,1) 12 → 43:(5,1) 13 → 44:(6,1) 14 → 45:(7,1) X azul → 46:(8,1) 1 → 47:(9,1) 2 →
48:(10,1) 3 azul → 49:(11,1) 4 → 50:(12,1) 5 → 51:(13,1) 6 → 52:(14,1) 7 → 53:(15,1) 8 →
54:(16,1) 9 rojo → 55:(15,2) meta zigzag rojo 1 → 56:(14,2) meta zigzag rojo 2 → 57:(15,3) meta zigzag rojo 3 → 58:(14,3) meta zigzag rojo 4 → 59:(13,3) meta zigzag rojo 5 →
60:(14,4) meta zigzag rojo 6 → 61:(13,4) meta zigzag rojo 7
