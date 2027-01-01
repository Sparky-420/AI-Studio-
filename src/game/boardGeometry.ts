import type { CasaSeguraSide, GeometricPointYX, GridCoordYX, PlayerColor, TokenState } from './types';

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

// Alias kept for readability when referring to 2D canvas coordinates
export type WorldPoint = ScreenPoint;

// Native dimensions of the Lecumberri interface stage
export const INTERFACE_W = 1344;
export const INTERFACE_H = 756;

export const BOARD_SIZE = 1000;
export const GRID_COUNT = 16; // 16x16 logical matrix (Y=0..15 rows top->bottom, X=0..15 cols left->right)

// Reglamento canónico compartido (2026-12-31), coordenadas (fila,columna) 1-16
// con el número en el centro de la casilla; internamente la matriz es 0-based.
// stepsWalked = progreso desde la X propia (paso 0). La casa/zona segura consume
// 3 dados extra vs la recta, pero el progreso al converger es el mismo
// (divergencia 14 -> convergencia 4 = 5 de progreso).
// 0..54 perímetro (54 = 9 propio), 55..61 META zigzag 1..7. El 61 es la llegada:
// no hay coordenada extra ni brinco desde el 7. Recta X->zigzag7 = 61 movimientos;
// por las tres casas seguras ajenas = 70.
export const MAX_TRACK_STEPS = 54;
export const META_STEP = 61;

// Patio canónico de 76 casillas (fila 1-based -> columnas 1-based inclusive).
export const PATIO_ROWS_1_BASED: ReadonlyArray<readonly [number, number, number]> = [
  [4, 7, 10],
  [5, 6, 11],
  [6, 5, 12],
  [7, 4, 13],
  [8, 4, 13],
  [9, 4, 13],
  [10, 4, 13],
  [11, 5, 12],
  [12, 6, 11],
  [13, 7, 10],
];

export function isPatioCell(y0: number, x0: number): boolean {
  return PATIO_ROWS_1_BASED.some(
    ([fila, colStart, colEnd]) => y0 + 1 === fila && x0 + 1 >= colStart && x0 + 1 <= colEnd
  );
}

/**
 * Exact 4 outer corners of the 16x16 grid inside the 1344x756 Lecumberri interface.
 * Convention strictly (Y, X):
 * Imagen de Daniel (lecumberri-board-daniel.jpg) sembrada bajo la malla:
 *   (Y=0, X=0)   -> (181, 162) Top-Left
 *   (Y=0, X=16)  -> (1162, 162) Top-Right
 *   (Y=16, X=16) -> (1235, 678) Bottom-Right
 *   (Y=16, X=0)  -> (113, 678) Bottom-Left
 */
const GRID_CORNERS_YX: Array<{ y: number; x: number; sx: number; sy: number }> = [
  { y: 0, x: 0, sx: 181, sy: 118 },
  { y: 0, x: 16, sx: 1163, sy: 118 },
  { y: 16, x: 16, sx: 1239, sy: 668 },
  { y: 16, x: 0, sx: 105, sy: 668 },
];

function solveHomographyYX(): number[] {
  const A: number[][] = [];
  const b: number[] = [];

  // Map geometric (y, x) in [0..16, 0..16] -> screen (sx, sy)
  for (const pt of GRID_CORNERS_YX) {
    const u = pt.y;
    const v = pt.x;
    A.push([u, v, 1, 0, 0, 0, -u * pt.sx, -v * pt.sx]);
    b.push(pt.sx);
    A.push([0, 0, 0, u, v, 1, -u * pt.sy, -v * pt.sy]);
    b.push(pt.sy);
  }

  for (let i = 0; i < 8; i++) {
    let maxRow = i;
    for (let r = i + 1; r < 8; r++) {
      if (Math.abs(A[r][i]) > Math.abs(A[maxRow][i])) maxRow = r;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];
    for (let r = i + 1; r < 8; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }

  const h = new Array<number>(8).fill(0);
  for (let i = 7; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c];
    h[i] = s / A[i][i];
  }
  return h;
}

const H_YX = solveHomographyYX();

function invert3x3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const Hc = -(a * f - c * d);
  const I = a * e - b * d;
  const det = a * A + b * B + c * C;
  return [A / det, D / det, G / det, B / det, E / det, Hc / det, C / det, F / det, I / det];
}

const H_YX_INV = invert3x3([
  H_YX[0],
  H_YX[1],
  H_YX[2],
  H_YX[3],
  H_YX[4],
  H_YX[5],
  H_YX[6],
  H_YX[7],
  1,
]);

// ============================================================================
// EXPLICIT CENTRALIZED COORDINATE CONVERSIONS — STRICT (Y, X) ORDER
// ============================================================================

/**
 * Converts a logical matrix cell (y, x) [0..15, 0..15] to its 0.5-subdivision geometric center (y+0.5, x+0.5).
 */
export function logicalToGeometric(y: number, x: number): GeometricPointYX {
  return { y: y + 0.5, x: x + 0.5 };
}

/**
 * Converts a continuous geometric position (y, x) [0..16, 0..16] back to its logical matrix cell (Y, X).
 */
export function geometricToLogical(y: number, x: number): GridCoordYX {
  return {
    y: Math.max(0, Math.min(15, Math.floor(y))),
    x: Math.max(0, Math.min(15, Math.floor(x))),
  };
}

/**
 * Projects a continuous geometric coordinate (y, x) [0..16, 0..16] to 1344x756 screen pixels.
 * Strictly (Y, X): first argument is row Y, second argument is column X.
 */
export function geometricToScreen(y: number, x: number, liftZ = 0): ScreenPoint {
  const w = H_YX[6] * y + H_YX[7] * x + 1;
  const sx = (H_YX[0] * y + H_YX[1] * x + H_YX[2]) / w;
  const sy = (H_YX[3] * y + H_YX[4] * x + H_YX[5]) / w;
  const depthScale = 0.85 + (y / 16) * 0.22;
  return { x: sx, y: sy - liftZ * depthScale };
}

/**
 * Projects a logical matrix cell (y, x) [0..15, 0..15] by its center (y+0.5, x+0.5) to 1344x756 screen pixels.
 * Strictly (Y, X): first argument is row Y, second argument is column X.
 */
export function logicalToScreen(y: number, x: number, liftZ = 0): ScreenPoint {
  const center = logicalToGeometric(y, x);
  return geometricToScreen(center.y, center.x, liftZ);
}

/**
 * Single centralized screen transform alias required by specification: gridToScreen(y, x).
 */
export function gridToScreen(y: number, x: number, liftZ = 0): ScreenPoint {
  return logicalToScreen(y, x, liftZ);
}

/**
 * Converts a 1344x756 interface pixel coordinate (sx, sy) to continuous geometric (Y, X) in [0..16, 0..16].
 */
export function screenToGeometric(sx: number, sy: number): GeometricPointYX {
  const w = H_YX_INV[6] * sx + H_YX_INV[7] * sy + H_YX_INV[8];
  return {
    y: (H_YX_INV[0] * sx + H_YX_INV[1] * sy + H_YX_INV[2]) / w,
    x: (H_YX_INV[3] * sx + H_YX_INV[4] * sy + H_YX_INV[5]) / w,
  };
}

/**
 * Converts a 1344x756 interface pixel coordinate (sx, sy) to integer logical cell (Y, X) in [0..15, 0..15].
 */
export function screenToLogical(sx: number, sy: number): GridCoordYX {
  const g = screenToGeometric(sx, sy);
  return geometricToLogical(g.y, g.x);
}

// ============================================================================
// 16 x 16 LOGICAL MATRIX (ROWS[y][x]) RECONSTRUCTED FROM "POLEANA COORDENADAS MARCADAS"
// ============================================================================

export type MatrixCellKind =
  | 'PERIMETER'
  | 'META_ZIGZAG'
  | 'CASA_SEGURA'
  | 'PATIO'
  | 'CARCEL'; // resto de la interfaz: cárcel = toda la interfaz, no el patio

export interface MatrixCell {
  readonly id: string;
  readonly y: number;
  readonly x: number;
  readonly centerY: number;
  readonly centerX: number;
  readonly color: PlayerColor | null;
  readonly label: string;
  readonly kind: MatrixCellKind;
  readonly route: string;
  readonly isSafe: boolean;
  readonly trackIndex: number | null;
  readonly casaSegura: { side: CasaSeguraSide; slot: number } | null;
}

// Counter-clockwise (antihorario) 60 outer perimeter coordinates in strict [y, x] order.
// Quadrant 0..14 (Left->Bottom corner):  (0,0)=Azul 9 .. (6,0)=Azul X .. (9,0)=Azul 3 .. (14,0)=8
// Quadrant 15..29 (Bottom->Right corner): (15,0)=Rojo 9 .. (15,6)=Rojo X .. (15,9)=Rojo 3 .. (15,14)=8
// Quadrant 30..44 (Right->Top corner):    (15,15)=Amarillo 9 .. (9,15)=Amarillo X .. (6,15)=Amarillo 3 .. (1,15)=8
// Quadrant 45..59 (Top->Left corner):     (0,15)=Verde 9 .. (0,9)=Verde X .. (0,6)=Verde 3 .. (0,1)=8
const PERIMETER_COORDS_YX: Array<readonly [number, number]> = [
  // 0..14: Left column (y = 0..14, x = 0)
  ...Array.from({ length: 15 }, (_, i) => [i, 0] as const),
  // 15..29: Bottom row (y = 15, x = 0..14)
  ...Array.from({ length: 15 }, (_, i) => [15, i] as const),
  // 30..44: Right column (y = 15..1, x = 15)
  ...Array.from({ length: 15 }, (_, i) => [15 - i, 15] as const),
  // 45..59: Top row (y = 0, x = 15..1)
  ...Array.from({ length: 15 }, (_, i) => [0, 15 - i] as const),
];

const PERIMETER_LABELS_BY_OFFSET = [
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  'X',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
];

const QUADRANT_COLORS: PlayerColor[] = ['blue', 'red', 'yellow', 'green'];

// META: zigzag 1..7 de cada esquina (coordenadas internas 0-based = canónicas -1)
const META_ZIGZAG_DEFS: Array<{ y: number; x: number; color: PlayerColor; label: string }> = [
  // Azul (Top-Left)
  { y: 1, x: 1, color: 'blue', label: '1' },
  { y: 1, x: 2, color: 'blue', label: '2' },
  { y: 2, x: 1, color: 'blue', label: '3' },
  { y: 2, x: 2, color: 'blue', label: '4' },
  { y: 2, x: 3, color: 'blue', label: '5' },
  { y: 3, x: 2, color: 'blue', label: '6' },
  { y: 3, x: 3, color: 'blue', label: '7' },
  // Verde (Top-Right)
  { y: 1, x: 14, color: 'green', label: '1' },
  { y: 2, x: 14, color: 'green', label: '2' },
  { y: 1, x: 13, color: 'green', label: '3' },
  { y: 2, x: 13, color: 'green', label: '4' },
  { y: 3, x: 13, color: 'green', label: '5' }, // fila4,col14 según plano (antes intercambiado)
  { y: 2, x: 12, color: 'green', label: '6' }, // fila3,col13 según plano
  { y: 3, x: 12, color: 'green', label: '7' },
  // Amarillo (Bottom-Right)
  { y: 14, x: 14, color: 'yellow', label: '1' },
  { y: 14, x: 13, color: 'yellow', label: '2' },
  { y: 13, x: 14, color: 'yellow', label: '3' },
  { y: 13, x: 13, color: 'yellow', label: '4' },
  { y: 13, x: 12, color: 'yellow', label: '5' },
  { y: 12, x: 13, color: 'yellow', label: '6' },
  { y: 12, x: 12, color: 'yellow', label: '7' },
  // Rojo (Bottom-Left)
  { y: 14, x: 1, color: 'red', label: '1' },
  { y: 13, x: 1, color: 'red', label: '2' },
  { y: 14, x: 2, color: 'red', label: '3' },
  { y: 13, x: 2, color: 'red', label: '4' },
  { y: 12, x: 2, color: 'red', label: '5' },
  { y: 13, x: 3, color: 'red', label: '6' },
  { y: 12, x: 3, color: 'red', label: '7' },
];

// CASA / ZONA SEGURA 1..7 de cada color (desplazadas; centros 2..6 en .5).
// Divergencia en la 14, convergencia en la 4 perimetral.
export interface CasaSeguraSpec {
  readonly side: CasaSeguraSide;
  readonly bifurcationTrackIdx: number; // Cell labeled '14' before X
  readonly convergenceTrackIdx: number; // Cell labeled '4' after 3
  readonly coordsYX: readonly GridCoordYX[]; // 7 safe cells labeled '1'..'7' (celda lógica cercana)
  readonly centersYX: readonly GeometricPointYX[]; // centros continuos 0..16; 2..6 desplazadas media casilla
}

export const CASAS_SEGURAS: Record<CasaSeguraSide, CasaSeguraSpec> = {
  left: {
    side: 'left',
    bifurcationTrackIdx: 5, // (5, 0) '14'
    convergenceTrackIdx: 10, // (10, 0) '4'
    coordsYX: [
      { y: 5, x: 1 }, // 1
      { y: 6, x: 2 }, // 2
      { y: 7, x: 2 }, // 3
      { y: 8, x: 2 }, // 4
      { y: 9, x: 2 }, // 5
      { y: 10, x: 2 }, // 6
      { y: 10, x: 1 }, // 7
    ],
    centersYX: [{y:5.5,x:1.5},{y:6,x:2.5},{y:7,x:2.5},{y:8,x:2.5},{y:9,x:2.5},{y:10,x:2.5},{y:10.5,x:1.5}],
  },
  bottom: {
    side: 'bottom',
    bifurcationTrackIdx: 20, // (15, 5) '14'
    convergenceTrackIdx: 25, // (15, 10) '4'
    coordsYX: [
      { y: 14, x: 5 }, // 1
      { y: 13, x: 6 }, // 2
      { y: 13, x: 7 }, // 3
      { y: 13, x: 8 }, // 4
      { y: 13, x: 9 }, // 5
      { y: 13, x: 10 }, // 6
      { y: 14, x: 10 }, // 7
    ],
    centersYX: [{y:14.5,x:5.5},{y:13.5,x:6},{y:13.5,x:7},{y:13.5,x:8},{y:13.5,x:9},{y:13.5,x:10},{y:14.5,x:10.5}],
  },
  right: {
    side: 'right',
    bifurcationTrackIdx: 35, // (10, 15) '14'
    convergenceTrackIdx: 40, // (5, 15) '4'
    coordsYX: [
      { y: 10, x: 14 }, // 1
      { y: 9, x: 13 }, // 2
      { y: 8, x: 13 }, // 3
      { y: 7, x: 13 }, // 4
      { y: 6, x: 13 }, // 5
      { y: 5, x: 13 }, // 6
      { y: 5, x: 14 }, // 7
    ],
    centersYX: [{y:10.5,x:14.5},{y:10,x:13.5},{y:9,x:13.5},{y:8,x:13.5},{y:7,x:13.5},{y:6,x:13.5},{y:5.5,x:14.5}],
  },
  top: {
    side: 'top',
    bifurcationTrackIdx: 50, // (0, 10) '14'
    convergenceTrackIdx: 55, // (0, 5) '4'
    coordsYX: [
      { y: 1, x: 10 }, // 1
      { y: 2, x: 9 }, // 2
      { y: 2, x: 8 }, // 3
      { y: 2, x: 7 }, // 4
      { y: 2, x: 6 }, // 5
      { y: 2, x: 5 }, // 6
      { y: 1, x: 5 }, // 7
    ],
    centersYX: [{y:1.5,x:10.5},{y:2.5,x:10},{y:2.5,x:9},{y:2.5,x:8},{y:2.5,x:7},{y:2.5,x:6},{y:1.5,x:5.5}],
  },
};

export const BIFURCATION_BY_TRACK: Record<number, CasaSeguraSide> = {
  5: 'left',
  20: 'bottom',
  35: 'right',
  50: 'top',
};

// Sin corredor de Cantón ni pasos morados: las moradas (6,6),(6,11),(11,11),(11,6) no son nada.

function buildBoardMatrix(): MatrixCell[][] {
  const matrix: MatrixCell[][] = Array.from({ length: GRID_COUNT }, (_, y) =>
    Array.from({ length: GRID_COUNT }, (_, x) => ({
      id: `CELL_${String(y).padStart(2, '0')}_${String(x).padStart(2, '0')}`,
      y,
      x,
      centerY: y + 0.5,
      centerX: x + 0.5,
      color: null,
      label: '',
      kind: 'CARCEL' as MatrixCellKind,
      route: 'CARCEL',
      isSafe: false,
      trackIndex: null,
      casaSegura: null,
    }))
  );

  // 0. Patio lógico exacto de 76 casillas dentro del enrejado.
  for (const [fila, colStart, colEnd] of PATIO_ROWS_1_BASED) {
    for (let col = colStart; col <= colEnd; col++) {
      const y = fila - 1;
      const x = col - 1;
      matrix[y][x] = {
        ...matrix[y][x],
        id: `PATIO_${fila}_${col}`,
        kind: 'PATIO',
        route: 'PATIO',
      };
    }
  }

  // 1. Populate 60 outer perimeter cells in CCW order
  PERIMETER_COORDS_YX.forEach(([y, x], idx) => {
    const q = Math.floor(idx / 15);
    const offset = idx % 15;
    const label = PERIMETER_LABELS_BY_OFFSET[offset];
    const isColoredMarker = offset === 0 || offset === 6 || offset === 9; // '9', 'X', '3'
    const color = isColoredMarker ? QUADRANT_COLORS[q] : null;
    matrix[y][x] = {
      id: `EXT_${String(idx).padStart(2, '0')}`,
      y,
      x,
      centerY: y + 0.5,
      centerX: x + 0.5,
      color,
      label,
      kind: 'PERIMETER',
      route: 'EXTERIOR',
      isSafe: isColoredMarker, // Colored 9, X, 3 tiles are marked special/safe on the outer ring
      trackIndex: idx,
      casaSegura: null,
    };
  });

  // 2. Meta zigzag: 28 casillas de esquina (1..7 por color)
  for (const b of META_ZIGZAG_DEFS) {
    matrix[b.y][b.x] = {
      id: `META_${b.color.toUpperCase()}_${b.label}`,
      y: b.y,
      x: b.x,
      centerY: b.y + 0.5,
      centerX: b.x + 0.5,
      color: b.color,
      label: b.label,
      kind: 'META_ZIGZAG',
      route: `META_${b.color.toUpperCase()}`,
      isSafe: true,
      trackIndex: null,
      casaSegura: null,
    };
  }

  // 3. Casas/zonas seguras: 28 casillas desplazadas (1..7 por color)
  (Object.values(CASAS_SEGURAS) as CasaSeguraSpec[]).forEach((lane) => {
    lane.coordsYX.forEach((coord, slot) => {
      matrix[coord.y][coord.x] = {
        id: `CASA_${lane.side.toUpperCase()}_${slot + 1}`,
        y: coord.y,
        x: coord.x,
        centerY: lane.centersYX[slot].y,
        centerX: lane.centersYX[slot].x,
        color: null,
        label: String(slot + 1),
        kind: 'CASA_SEGURA',
        route: `CASA_SEGURA_${lane.side.toUpperCase()}`,
        isSafe: true,
        trackIndex: null,
        casaSegura: { side: lane.side, slot },
      };
    });
  });

  return matrix;
}

/**
 * Single authoritative 16x16 logical matrix ROWS[y][x].
 */
export const ROWS: MatrixCell[][] = buildBoardMatrix();

/**
 * Flattened 256-cell coordinate table in strict (Y, X) order.
 */
export const BOARD_CELL_TABLE: MatrixCell[] = ROWS.flat();

/**
 * 60 counter-clockwise outer perimeter coordinates derived directly from ROWS[y][x].
 */
export const TRACK_GRID_COORDS: GridCoordYX[] = PERIMETER_COORDS_YX.map(([y, x]) => ({
  y: ROWS[y][x].y,
  x: ROWS[y][x].x,
}));

// Classic safe outer track indices derived directly from ROWS (colored 9, X, 3 per quadrant)
export const CLASSIC_SAFE_TRACK_INDICES = new Set<number>(
  TRACK_GRID_COORDS.map((c, idx) => (ROWS[c.y][c.x].isSafe ? idx : -1)).filter((i) => i >= 0)
);

export const POLICE_HOME_STEPS = 3; // La casilla 3 de color está 3 pasos tras la X propia

export function getColored3CellForColor(color: PlayerColor): MatrixCell {
  const found = BOARD_CELL_TABLE.find(
    (cell) => cell.kind === 'PERIMETER' && cell.color === color && cell.label === '3'
  );
  if (!found) {
    throw new Error(`Colored '3' tile not found in ROWS for ${color}`);
  }
  return found;
}

export interface SeatGeometry {
  seatIndex: 0 | 1 | 2 | 3;
  color: PlayerColor;
  salidaIndex: number; // Track index de la X propia (salida, paso 0)
  salidaCoordYX: GridCoordYX; // Logical (Y,X) of salidaIndex
  special3Index: number; // casilla 3 de color, X+3 (liberación 6+3)
  colored3Index: number; // casilla 3 de color (X+3)
  colored3CoordYX: GridCoordYX; // Logical (Y,X) of the team's colored '3' square
  double6Index: number; // casilla 6, X+6 (6+6 con un solo reo)
  metaEntryIndex: number; // 9 propio; desde ahí entra a su meta zigzag 1..7
  altEntryIndex: number; // divergencia 14 de su propio color (nunca entra a su casa)
  patioAnchorsYX: readonly GeometricPointYX[]; // Balanced radial communal positions inside the open central octagonal patio (NOT board tiles)
  patioExitGateYX: GeometricPointYX; // Open octagonal fence perimeter exit point toward Salida
  patioEscapeWaypointsYX: readonly GeometricPointYX[]; // Patio exit path from central patio toward Salida (avoids watchtower)
  metaCoords: GeometricPointYX[]; // meta zigzag 1..7 en celdas lógicas (Y,X); pasos 55..61
}

export const SEAT_GEOMETRIES: Record<0 | 1 | 2 | 3, SeatGeometry> = {
  // Seat 0: Equipo Azul — salida en su X, meta zigzag en su esquina
  0: {
    seatIndex: 0,
    color: 'blue',
    salidaIndex: 6, // X propia
    salidaCoordYX: { y: 6, x: 0 },
    special3Index: 9, // casilla 3 de color (X+3)
    colored3Index: 9,
    colored3CoordYX: { y: 9, x: 0 },
    double6Index: 12, // casilla 6 (X+6) para 6+6 con un reo
    metaEntryIndex: 0, // 9 propio: de ahí entra a su meta zigzag
    altEntryIndex: 5,
    patioAnchorsYX: [
      { y: 6.24, x: 6.45 },
      { y: 6.72, x: 5.52 },
      { y: 7.42, x: 6.42 },
      { y: 7.66, x: 5.48 },
    ],
    patioExitGateYX: { y: 6.5, x: 4.88 },
    patioEscapeWaypointsYX: [
      { y: 6.5, x: 2.5 },
    ],
    metaCoords: [{y:1,x:1},{y:1,x:2},{y:2,x:1},{y:2,x:2},{y:2,x:3},{y:3,x:2},{y:3,x:3}], // meta zigzag 1..7 (celdas lógicas Y,X)
  },
  // Seat 1: Equipo Verde — salida en su X, meta zigzag en su esquina
  1: {
    seatIndex: 1,
    color: 'green',
    salidaIndex: 51, // X propia
    salidaCoordYX: { y: 0, x: 9 },
    special3Index: 54, // casilla 3 de color (X+3)
    colored3Index: 54,
    colored3CoordYX: { y: 0, x: 6 },
    double6Index: 57, // casilla 6 (X+6) para 6+6 con un reo
    metaEntryIndex: 45, // 9 propio: de ahí entra a su meta zigzag
    altEntryIndex: 50,
    patioAnchorsYX: [
      { y: 6.24, x: 9.55 },
      { y: 6.72, x: 10.48 },
      { y: 7.42, x: 9.58 },
      { y: 7.66, x: 10.52 },
    ],
    patioExitGateYX: { y: 4.88, x: 9.5 },
    patioEscapeWaypointsYX: [
      { y: 2.5, x: 9.5 },
    ],
    metaCoords: [{y:1,x:14},{y:2,x:14},{y:1,x:13},{y:2,x:13},{y:3,x:13},{y:2,x:12},{y:3,x:12}], // meta zigzag 1..7 (celdas lógicas Y,X)
  },
  // Seat 2: Equipo Amarillo — salida en su X, meta zigzag en su esquina
  2: {
    seatIndex: 2,
    color: 'yellow',
    salidaIndex: 36, // X propia
    salidaCoordYX: { y: 9, x: 15 },
    special3Index: 39, // casilla 3 de color (X+3)
    colored3Index: 39,
    colored3CoordYX: { y: 6, x: 15 },
    double6Index: 42, // casilla 6 (X+6) para 6+6 con un reo
    metaEntryIndex: 30, // 9 propio: de ahí entra a su meta zigzag
    altEntryIndex: 35,
    patioAnchorsYX: [
      { y: 8.55, x: 9.55 },
      { y: 9.05, x: 10.48 },
      { y: 9.85, x: 9.55 },
      { y: 10.08, x: 8.55 },
    ],
    patioExitGateYX: { y: 9.5, x: 11.12 },
    patioEscapeWaypointsYX: [
      { y: 9.5, x: 13.5 },
    ],
    metaCoords: [{y:14,x:14},{y:14,x:13},{y:13,x:14},{y:13,x:13},{y:13,x:12},{y:12,x:13},{y:12,x:12}], // meta zigzag 1..7 (celdas lógicas Y,X)
  },
  // Seat 3: Equipo Rojo — salida en su X, meta zigzag en su esquina
  3: {
    seatIndex: 3,
    color: 'red',
    salidaIndex: 21, // X propia
    salidaCoordYX: { y: 15, x: 6 },
    special3Index: 24, // casilla 3 de color (X+3)
    colored3Index: 24,
    colored3CoordYX: { y: 15, x: 9 },
    double6Index: 27, // casilla 6 (X+6) para 6+6 con un reo
    metaEntryIndex: 15, // 9 propio: de ahí entra a su meta zigzag
    altEntryIndex: 20,
    patioAnchorsYX: [
      { y: 8.55, x: 6.45 },
      { y: 9.05, x: 5.52 },
      { y: 9.85, x: 6.45 },
      { y: 10.08, x: 7.45 },
    ],
    patioExitGateYX: { y: 11.12, x: 6.5 },
    patioEscapeWaypointsYX: [
      { y: 13.5, x: 6.5 },
    ],
    metaCoords: [{y:14,x:1},{y:13,x:1},{y:14,x:2},{y:13,x:2},{y:12,x:2},{y:13,x:3},{y:12,x:3}], // meta zigzag 1..7 (celdas lógicas Y,X)
  },
};

/**
 * Validates that a geometric (Y, X) point lies safely inside the walkable open
 * central octagonal patio over PATIO cells, strictly avoiding the central
 * la torre de vigilancia y su escalera.
 */
export function isInsidePatioWalkable(y: number, x: number): boolean {
  if (y < 5.75 || y > 10.45 || x < 5.15 || x > 10.85) return false;
  const row = Math.floor(y);
  const col = Math.floor(x);
  const cell = ROWS[row]?.[col];
  if (!cell || cell.kind !== 'PATIO') return false;

  // Exclude central watchtower & its SE staircase footprint + vertical roof visual occlusion zone
  if (y >= 6.45 && y <= 9.35 && x >= 6.95 && x <= 9.12) return false;
  if (y < 6.55 && x >= 7.15 && x <= 8.85) return false;
  if (Math.hypot(y - 8.0, x - 8.0) < 1.32) return false;

  // Keep slight clearance from the 4 diagonal octagonal fence corners / casillas inventadas
  if (y < 6.08 && x < 6.08) return false;
  if (y < 6.08 && x > 9.92) return false;
  if (y > 9.92 && x < 6.08) return false;
  if (y > 9.92 && x > 9.92) return false;

  return true;
}

/**
 * 1. Posición lógica: en el patio logicalCoordYX es null; en la meta zigzag
 * (pasos 55..61, incluido el 7 final) sí ocupa su casilla de esquina.
 */
export function getTokenLogicalPosition(
  token: TokenState,
  seatIndex: 0 | 1 | 2 | 3
): {
  prisonState: TokenState['prisonState'];
  logicalCoordYX: GridCoordYX | null;
  trackIndex: number | null;
  casaSegura: TokenState['casaSegura'];
  metaSlot: number | null;
} {
  if (token.isPolice) {
    const seat = SEAT_GEOMETRIES[seatIndex];
    const trackIdx =
      token.trackIndex !== null
        ? ((token.trackIndex % 60) + 60) % 60
        : token.stepsWalked >= 0
          ? (seat.salidaIndex + token.stepsWalked) % 60
          : seat.colored3Index;
    return {
      prisonState: 'EN_CIRCUITO',
      logicalCoordYX: TRACK_GRID_COORDS[trackIdx],
      trackIndex: trackIdx,
      casaSegura: null,
      metaSlot: null,
    };
  }
  if (token.location === 'PATIO' || token.stepsWalked < 0) {
    return {
      prisonState: 'EN_PATIO',
      logicalCoordYX: null,
      trackIndex: null,
      casaSegura: null,
      metaSlot: null,
    };
  }
  if (token.location === 'CASA_SEGURA' && token.casaSegura) {
    const spec = CASAS_SEGURAS[token.casaSegura.side];
    const clampedSlot = Math.max(0, Math.min(spec.coordsYX.length - 1, token.casaSegura.slot));
    return {
      prisonState: 'EN_CASA_SEGURA',
      logicalCoordYX: spec.coordsYX[clampedSlot],
      trackIndex: null,
      casaSegura: { ...token.casaSegura },
      metaSlot: null,
    };
  }
  if (token.location === 'META' || token.stepsWalked > MAX_TRACK_STEPS) {
    const seat = SEAT_GEOMETRIES[seatIndex];
    const metaIdx = Math.max(0, Math.min(6, token.stepsWalked - (MAX_TRACK_STEPS + 1)));
    const pt = seat.metaCoords[metaIdx];
    return {
      prisonState: 'EN_META',
      logicalCoordYX: { y: Math.floor(pt.y), x: Math.floor(pt.x) },
      trackIndex: null,
      casaSegura: null,
      metaSlot: metaIdx,
    };
  }
  const trackIdx = (SEAT_GEOMETRIES[seatIndex].salidaIndex + token.stepsWalked) % 60;
  return {
    prisonState: 'EN_CIRCUITO',
    logicalCoordYX: TRACK_GRID_COORDS[trackIdx],
    trackIndex: trackIdx,
    casaSegura: null,
    metaSlot: null,
  };
}

/**
 * 2. Visual Patio Anchor accessor: projects continuous geometric (Y, X) patio spot
 * directly via geometricToScreen (independent of board tile centers).
 */
export function getPatioAnchorYX(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number
): GeometricPointYX {
  const seat = SEAT_GEOMETRIES[seatIndex];
  return seat.patioAnchorsYX[tokenNumber % 4];
}

export function getPatioVisualPoint(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number,
  liftZ = 0
): ScreenPoint {
  const anchor = getPatioAnchorYX(seatIndex, tokenNumber);
  return geometricToScreen(anchor.y, anchor.x, liftZ);
}

/**
 * Continuous geometric (Y, X) escape trajectory from the prisoner's live patio
 * position through the octagonal enclosure exit toward their quadrant Salida (+toSteps).
 */
export function getEscapePathGeomYX(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number,
  toSteps: number,
  fromGeomYX?: GeometricPointYX
): GeometricPointYX[] {
  const seat = SEAT_GEOMETRIES[seatIndex];
  const startPt = fromGeomYX ?? seat.patioAnchorsYX[tokenNumber % 4];
  const points: GeometricPointYX[] = [
    startPt,
    seat.patioExitGateYX,
    ...seat.patioEscapeWaypointsYX,
  ];
  for (let s = 0; s <= toSteps; s++) {
    const gp = getTokenGridPoint(seatIndex, tokenNumber, s, null);
    points.push({ y: gp.y + 0.5, x: gp.x + 0.5 });
  }
  return points;
}

/**
 * 3. Salida cell accessor (strictly separate from patio anchors).
 */
export function getSalidaCell(seatIndex: 0 | 1 | 2 | 3): {
  trackIndex: number;
  coordYX: GridCoordYX;
  screenCenter: ScreenPoint;
} {
  const seat = SEAT_GEOMETRIES[seatIndex];
  return {
    trackIndex: seat.salidaIndex,
    coordYX: seat.salidaCoordYX,
    screenCenter: logicalToScreen(seat.salidaCoordYX.y, seat.salidaCoordYX.x, 0),
  };
}

/**
 * 4. Meta zigzag accessor (separate from patio anchors).
 */
export function getMetaZigzagCell(seatIndex: 0 | 1 | 2 | 3): {
  metaEntryTrackIndex: number;
  metaCoords: readonly GeometricPointYX[];
  meta7CoordYX: GridCoordYX;
} {
  const seat = SEAT_GEOMETRIES[seatIndex];
  const last = seat.metaCoords[seat.metaCoords.length - 1];
  return {
    metaEntryTrackIndex: seat.metaEntryIndex,
    metaCoords: seat.metaCoords,
    meta7CoordYX: { y: Math.floor(last.y), x: Math.floor(last.x) },
  };
}

export function getTokenGridPoint(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number,
  stepsWalked: number,
  casaSegura: TokenState['casaSegura'] = null,
  isPolice = false
): GeometricPointYX {
  const seat = SEAT_GEOMETRIES[seatIndex];
  if (isPolice) {
    const steps = stepsWalked >= 0 ? stepsWalked : POLICE_HOME_STEPS;
    const trackIdx = (seat.salidaIndex + steps) % 60;
    return TRACK_GRID_COORDS[trackIdx];
  }
  if (stepsWalked < 0) {
    return seat.patioAnchorsYX[tokenNumber % 4];
  }
  if (casaSegura) {
    const spec = CASAS_SEGURAS[casaSegura.side];
    const clampedSlot = Math.max(0, Math.min(spec.centersYX.length - 1, casaSegura.slot));
    const c = spec.centersYX[clampedSlot];
    return { y: c.y - 0.5, x: c.x - 0.5 }; // logicalToScreen suma 0.5 -> centro desplazado
  }
  if (stepsWalked <= MAX_TRACK_STEPS) {
    const trackIdx = (seat.salidaIndex + stepsWalked) % 60;
    return TRACK_GRID_COORDS[trackIdx];
  }
  const metaIdx = Math.max(0, Math.min(6, stepsWalked - (MAX_TRACK_STEPS + 1)));
  return seat.metaCoords[metaIdx];
}

export function getTokenVisualPosition(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number,
  stepsWalked: number,
  liftZ = 0,
  casaSegura: TokenState['casaSegura'] = null,
  isPolice = false
): ScreenPoint {
  if (!isPolice && stepsWalked < 0) {
    return getPatioVisualPoint(seatIndex, tokenNumber, liftZ);
  }
  const gp = getTokenGridPoint(seatIndex, tokenNumber, stepsWalked, casaSegura, isPolice);
  return logicalToScreen(gp.y, gp.x, liftZ);
}

export function getTokenWorldPoint(
  seatIndex: 0 | 1 | 2 | 3,
  tokenNumber: number,
  stepsWalked: number,
  liftZ = 0,
  casaSegura: TokenState['casaSegura'] = null,
  isPolice = false
): ScreenPoint {
  return getTokenVisualPosition(seatIndex, tokenNumber, stepsWalked, liftZ, casaSegura, isPolice);
}

export function getTrackIndexForSteps(
  seatIndex: 0 | 1 | 2 | 3,
  stepsWalked: number,
  isPolice = false
): number | null {
  if (stepsWalked < 0) return null;
  if (!isPolice && stepsWalked > MAX_TRACK_STEPS) return null;
  const seat = SEAT_GEOMETRIES[seatIndex];
  return (seat.salidaIndex + stepsWalked) % 60;
}

export function getCoordYXForTrackIndex(trackIndex: number): GridCoordYX {
  const normalized = ((trackIndex % 60) + 60) % 60;
  return TRACK_GRID_COORDS[normalized];
}

export function isTrackIndexSafe(trackIndex: number): boolean {
  return CLASSIC_SAFE_TRACK_INDICES.has(trackIndex);
}
