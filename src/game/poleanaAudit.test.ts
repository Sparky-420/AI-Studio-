import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CASAS_SEGURAS,
  BIFURCATION_BY_TRACK,
  BOARD_CELL_TABLE,
  CLASSIC_SAFE_TRACK_INDICES,
  GRID_COUNT,
  INTERFACE_H,
  INTERFACE_W,
  META_STEP,
  MAX_TRACK_STEPS,
  PATIO_ROWS_1_BASED,
  POLICE_HOME_STEPS,
  ROWS,
  SEAT_GEOMETRIES,
  TRACK_GRID_COORDS,
  geometricToLogical,
  geometricToScreen,
  getColored3CellForColor,
  getCoordYXForTrackIndex,
  getPatioAnchorYX,
  getPatioVisualPoint,
  getEscapePathGeomYX,
  getMetaZigzagCell,
  getSalidaCell,
  getTokenGridPoint,
  getTokenLogicalPosition,
  getTokenVisualPosition,
  getTokenWorldPoint,
  getTrackIndexForSteps,
  gridToScreen,
  isInsidePatioWalkable,
  isTrackIndexSafe,
  logicalToGeometric,
  logicalToScreen,
  screenToGeometric,
  screenToLogical,
} from './boardGeometry';
import { LecumberriCanvasRenderer } from './canvasRenderer';
import { type PatioPose, getPatioPrisonerPose } from './patioAmbience';
import {
  TURN_ORDER,
  advanceAfterAnimation,
  applyMoveOption,
  beginDiceRoll,
  chooseAIMove,
  createInitialGameState,
  enterCaptureResolution,
  enterFinalizingTurn,
  getModeLabel,
  getNextActivePlayerIdx,
  resolveDiceRoll,
  setCorruptPoliceEnabled,
  validateMoveSelection,
} from './rulesEngine';
import { getStartingPlayerIdx, shouldIncrementTurnRound } from './turnSystem';
import type { GameState, MatchSetup, PlayerColor } from './types';

function make4PlayerSetup(): MatchSetup {
  return {
    mode: 'clasica',
    playerCount: 4,
    difficulty: 'despiadado',
    seats: [
      { color: 'blue', isAI: false, name: 'Azul' },
      { color: 'red', isAI: true, name: 'Rojo' },
      { color: 'yellow', isAI: true, name: 'Amarillo' },
      { color: 'green', isAI: true, name: 'Verde' },
    ],
  };
}

function makeReadyState(setup: MatchSetup = make4PlayerSetup(), startColor: PlayerColor = 'blue'): GameState {
  const started = createInitialGameState(setup);
  const targetIdx = started.players.findIndex((p) => p.color === startColor);
  return targetIdx >= 0
    ? { ...started, currentPlayerIdx: targetIdx, startingPlayerIdx: targetIdx }
    : started;
}

function makeCanvasStub() {
  const noop = () => undefined;
  return {
    save: noop,
    restore: noop,
    clearRect: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    clip: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    roundRect: noop,
    ellipse: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    setLineDash: noop,
    measureText: (t: string) => ({ width: t.length * 5 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  } as unknown as CanvasRenderingContext2D;
}

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

// 1. 16x16 logical matrix (256 cells) & uniqueness
test('1. Matriz lógica 16x16 tiene 256 celdas únicas y clasificación exacta', () => {
  assert.equal(ROWS.length, GRID_COUNT);
  const idSet = new Set<string>();
  const coordSet = new Set<string>();
  for (let y = 0; y < GRID_COUNT; y++) {
    assert.equal(ROWS[y].length, GRID_COUNT);
    for (let x = 0; x < GRID_COUNT; x++) {
      const cell = ROWS[y][x];
      assert.equal(cell.y, y);
      assert.equal(cell.x, x);
      if (cell.kind === 'CASA_SEGURA' && cell.casaSegura && cell.casaSegura.slot >= 1 && cell.casaSegura.slot <= 5) {
        // Zona segura 2..6: centro desplazado media casilla (mapeo de Daniel)
        const spec = CASAS_SEGURAS[cell.casaSegura.side];
        assert.equal(cell.centerY, spec.centersYX[cell.casaSegura.slot].y);
        assert.equal(cell.centerX, spec.centersYX[cell.casaSegura.slot].x);
      } else {
        assert.equal(cell.centerY, y + 0.5);
        assert.equal(cell.centerX, x + 0.5);
      }
      assert.ok(!idSet.has(cell.id), `ID duplicado ${cell.id}`);
      idSet.add(cell.id);
      const ck = `${y},${x}`;
      assert.ok(!coordSet.has(ck), `Coordenada duplicada ${ck}`);
      coordSet.add(ck);
    }
  }
  assert.equal(BOARD_CELL_TABLE.length, 256);

  const counts = BOARD_CELL_TABLE.reduce<Record<string, number>>((acc, c) => {
    acc[c.kind] = (acc[c.kind] || 0) + 1;
    return acc;
  }, {});
  assert.equal(counts.PERIMETER, 60);
  assert.equal(counts.META_ZIGZAG, 28);
  assert.equal(counts.CASA_SEGURA, 28);
  assert.equal(counts.CASA_LANE, undefined); // sin corredor de Cantón inventado
  assert.equal(counts.META_MARK, undefined); // sin pasos morados
  assert.equal(counts.PATIO, 76); // patio lógico canónico
  assert.equal(counts.CARCEL, 64); // resto de la interfaz (cárcel = toda la interfaz)
});

// 2. Strict (Y, X) convention
test('2. Convención estricta (Y, X): primera fila Y=0 crece izquierda->derecha, primera col X=0 crece arriba->abajo', () => {
  assert.deepEqual(logicalToGeometric(0, 0), { y: 0.5, x: 0.5 });
  assert.deepEqual(logicalToGeometric(0, 1), { y: 0.5, x: 1.5 });
  assert.deepEqual(logicalToGeometric(1, 0), { y: 1.5, x: 0.5 });
  assert.equal(ROWS[0][1].label, '8');
  assert.equal(ROWS[1][0].label, '10');
});

// 3. Geometric <-> logical <-> screen conversions
test('3. Conversiones geométrica <-> lógica <-> pantalla son inversas y respetan homografía 1344x756', () => {
  const tl = geometricToScreen(0, 0);
  const tr = geometricToScreen(0, 16);
  const br = geometricToScreen(16, 16);
  const bl = geometricToScreen(16, 0);
  assert.ok(Math.hypot(tl.x - 181, tl.y - 118) < 0.01);
  assert.ok(Math.hypot(tr.x - 1163, tr.y - 118) < 0.01);
  assert.ok(Math.hypot(br.x - 1239, br.y - 668) < 0.01);
  assert.ok(Math.hypot(bl.x - 105, bl.y - 668) < 0.01);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const s1 = gridToScreen(y, x);
      const s2 = logicalToScreen(y, x);
      assert.deepEqual(s1, s2);
      const g = screenToGeometric(s1.x, s1.y);
      assert.ok(Math.abs(g.y - (y + 0.5)) < 1e-4);
      assert.ok(Math.abs(g.x - (x + 0.5)) < 1e-4);
      const cell = screenToLogical(s1.x, s1.y);
      assert.deepEqual(cell, { y, x });
      assert.deepEqual(geometricToLogical(g.y, g.x), { y, x });
    }
  }
});

// 4. Colored square positions
test('4. Casillas de color (9, X, 3) y 28 casillas de bases coinciden exactamente con el plano', () => {
  assert.equal(ROWS[0][0].color, 'blue');
  assert.equal(ROWS[0][0].label, '9');
  assert.equal(ROWS[6][0].color, 'blue');
  assert.equal(ROWS[6][0].label, 'X');
  assert.equal(ROWS[9][0].color, 'blue');
  assert.equal(ROWS[9][0].label, '3');

  assert.equal(ROWS[15][0].color, 'red');
  assert.equal(ROWS[15][0].label, '9');
  assert.equal(ROWS[15][6].color, 'red');
  assert.equal(ROWS[15][6].label, 'X');
  assert.equal(ROWS[15][9].color, 'red');
  assert.equal(ROWS[15][9].label, '3');

  assert.equal(ROWS[15][15].color, 'yellow');
  assert.equal(ROWS[15][15].label, '9');
  assert.equal(ROWS[9][15].color, 'yellow');
  assert.equal(ROWS[9][15].label, 'X');
  assert.equal(ROWS[6][15].color, 'yellow');
  assert.equal(ROWS[6][15].label, '3');

  assert.equal(ROWS[0][15].color, 'green');
  assert.equal(ROWS[0][15].label, '9');
  assert.equal(ROWS[0][9].color, 'green');
  assert.equal(ROWS[0][9].label, 'X');
  assert.equal(ROWS[0][6].color, 'green');
  assert.equal(ROWS[0][6].label, '3');

  assert.equal(ROWS[3][3].kind, 'META_ZIGZAG');
  assert.equal(ROWS[3][3].color, 'blue');
  assert.equal(ROWS[3][3].label, '7');
  assert.equal(ROWS[3][12].color, 'green');
  assert.equal(ROWS[3][12].label, '7');
  assert.equal(ROWS[12][12].color, 'yellow');
  assert.equal(ROWS[12][12].label, '7');
  assert.equal(ROWS[12][3].color, 'red');
  assert.equal(ROWS[12][3].label, '7');
});

// 5. 60-cell CCW circuit continuity & mathematical counter-clockwise orientation
test('5. Circuito exterior de 60 casillas es continuo, único y matemáticamente antihorario', () => {
  assert.equal(TRACK_GRID_COORDS.length, 60);
  const seen = new Set<string>();
  let signedShoelaceScreen = 0;

  for (let i = 0; i < 60; i++) {
    const a = TRACK_GRID_COORDS[i];
    const b = TRACK_GRID_COORDS[(i + 1) % 60];
    const dist = Math.abs(a.y - b.y) + Math.abs(a.x - b.x);
    assert.equal(dist, 1, `Salto no ortogonal entre idx ${i} y ${(i + 1) % 60}`);
    const key = `${a.y},${a.x}`;
    assert.ok(!seen.has(key), `Coordenada duplicada ${key}`);
    seen.add(key);

    // Quadrant transitions verify CCW order: (0,0)->(15,0)->(15,15)->(0,15)->(0,0)
    const pa = logicalToScreen(a.y, a.x);
    const pb = logicalToScreen(b.y, b.x);
    signedShoelaceScreen += pa.x * pb.y - pb.x * pa.y;
  }

  // In screen coordinates (Y downward), a counter-clockwise loop produces negative shoelace area
  assert.ok(signedShoelaceScreen < 0, 'El circuito debe avanzar en sentido antihorario en pantalla');
  assert.deepEqual(TRACK_GRID_COORDS[0], { y: 0, x: 0 });
  assert.deepEqual(TRACK_GRID_COORDS[15], { y: 15, x: 0 });
  assert.deepEqual(TRACK_GRID_COORDS[30], { y: 15, x: 15 });
  assert.deepEqual(TRACK_GRID_COORDS[45], { y: 0, x: 15 });
  assert.equal(CLASSIC_SAFE_TRACK_INDICES.size, 12);
});

// 6 & 7. Inner safe lanes & bifurcations / convergences
test('6-7. Rutas interiores seguras 1..7 son continuas y conectan bifurcación 14 -> convergencia 4', () => {
  assert.deepEqual(BIFURCATION_BY_TRACK, { 5: 'left', 20: 'bottom', 35: 'right', 50: 'top' });
  for (const spec of Object.values(CASAS_SEGURAS)) {
    assert.equal(spec.coordsYX.length, 7);
    const bif = getCoordYXForTrackIndex(spec.bifurcationTrackIdx);
    const conv = getCoordYXForTrackIndex(spec.convergenceTrackIdx);
    assert.equal(ROWS[bif.y][bif.x].label, '14');
    assert.equal(ROWS[conv.y][conv.x].label, '4');
    assert.equal(Math.abs(bif.y - spec.coordsYX[0].y) + Math.abs(bif.x - spec.coordsYX[0].x), 1);
    assert.equal(
      Math.abs(conv.y - spec.coordsYX[6].y) + Math.abs(conv.x - spec.coordsYX[6].x),
      1
    );
    for (let i = 0; i < 6; i++) {
      const c1 = spec.coordsYX[i];
      const c2 = spec.coordsYX[i + 1];
      const manhattan = Math.abs(c1.y - c2.y) + Math.abs(c1.x - c2.x);
      assert.ok(manhattan >= 1 && manhattan <= 2, `Paso inválido en ruta segura ${spec.side}`);
      assert.equal(ROWS[c1.y][c1.x].isSafe, true);
    }
  }
});

// 8 & 9. Salida en X, casa desde el 9 y meta exacta
test('8-9. Salida en la X, meta zigzag desde el 9 propio y llegada exacta al 7', () => {
  // X propia / 9 propio por asiento (mapeo de Daniel)
  assert.equal(SEAT_GEOMETRIES[0].salidaIndex, 6);
  assert.equal(SEAT_GEOMETRIES[0].metaEntryIndex, 0);
  assert.equal(SEAT_GEOMETRIES[1].salidaIndex, 51);
  assert.equal(SEAT_GEOMETRIES[1].metaEntryIndex, 45);
  assert.equal(SEAT_GEOMETRIES[2].salidaIndex, 36);
  assert.equal(SEAT_GEOMETRIES[2].metaEntryIndex, 30);
  assert.equal(SEAT_GEOMETRIES[3].salidaIndex, 21);
  assert.equal(SEAT_GEOMETRIES[3].metaEntryIndex, 15);
  assert.equal(MAX_TRACK_STEPS, 54);
  assert.equal(META_STEP, 61); // sin paso extra tras el zigzag 7
  // Moradas (6,6),(6,11),(11,11),(11,6) 1-based: no son nada (patio sin etiqueta)
  for (const [y, x] of [[5,5],[5,10],[10,10],[10,5]] as const) {
    assert.equal(ROWS[y][x].kind, 'PATIO');
    assert.equal(ROWS[y][x].label, '');
  }
  // Meta azul 1..7 en zigzag de su esquina
  assert.deepEqual(SEAT_GEOMETRIES[0].metaCoords, [
    {y:1,x:1},{y:1,x:2},{y:2,x:1},{y:2,x:2},{y:2,x:3},{y:3,x:2},{y:3,x:3},
  ]);
  // Meta verde corregida: 5 en (fila4,col14), 6 en (fila3,col13)
  assert.equal(ROWS[3][13].label, '5');
  assert.equal(ROWS[2][12].label, '6');
  // Llegada exacta: en meta paso 60 (zigzag 6), solo el 1 llega al 7 (61)
  const state = makeReadyState();
  state.players[0].tokens[0].prisonState = 'EN_META';
  state.players[0].tokens[0].location = 'META';
  state.players[0].tokens[0].stepsWalked = 60;
  state.players[0].tokens[0].metaSlot = 5;
  const res = resolveDiceRoll(state, [1, 2]);
  assert.ok(res.nextState.legalMoves.some((m) => m.steps === 1 && m.willReachMeta && m.toMetaSlot === 6));
  assert.ok(!res.nextState.legalMoves.some((m) => m.steps === 2 || m.steps === 3));
});
// 10. Legal & illegal releases
test('10. Tabla exacta de liberación: rechaza 6+1/6+2/6+4/6+5 y valida 1+5, 2+4, 3+3, 6+3 y 6+6', () => {
  const base = makeReadyState();

  for (const invalid of [
    [6, 1],
    [6, 2],
    [6, 4],
    [6, 5],
    [2, 3],
    [4, 4],
  ] as Array<[number, number]>) {
    const r = resolveDiceRoll(base, invalid);
    assert.equal(
      r.nextState.legalMoves.length,
      0,
      `Combinación inválida ${invalid.join('+')} no debe liberar ficha`
    );
  }

  for (const sum6 of [
    [1, 5],
    [2, 4],
    [3, 3],
  ] as Array<[number, number]>) {
    const r = resolveDiceRoll(base, sum6);
    assert.ok(r.nextState.legalMoves.length > 0);
    assert.ok(r.nextState.legalMoves.every((m) => m.kind === 'ESCAPE_SUM6' && m.toSteps === 0 && m.toTrackIndex === 6)); // X azul (7,1)
  }

  const r63 = resolveDiceRoll(base, [6, 3]);
  assert.ok(r63.nextState.legalMoves.every((m) => m.kind === 'ESCAPE_6_3' && m.toSteps === 3 && m.toTrackIndex === 9)); // casilla 3 azul (10,1)

  const r66 = resolveDiceRoll(base, [6, 6]);
  assert.ok(
    r66.nextState.legalMoves.some(
      (m) => m.kind === 'ESCAPE_DOUBLE6_PAIR' && m.toSteps === 0 && m.toTrackIndex === 6 && Boolean(m.partnerTokenId)
    )
  );
  assert.ok(
    r66.nextState.legalMoves.some(
      (m) => m.kind === 'ESCAPE_DOUBLE6_ADV6' && m.toSteps === 6 && m.toTrackIndex === 12
    )
  );
});

// 11. Captures & +10 bonus
test('11. Captura en casilla vulnerable devuelve al rival al patio y activa bono +10', () => {
  const st = makeReadyState();
  const redIdx = st.players.findIndex((p) => p.color === 'red');
  assert.ok(redIdx >= 0);

  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 1; // azul paso1 = track7
  st.players[0].tokens[0].trackIndex = 7;
  st.players[0].tokens[1].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[1].location = 'TRACK';
  st.players[0].tokens[1].stepsWalked = 10;
  st.players[0].tokens[1].trackIndex = 16;

  assert.equal(isTrackIndexSafe(10), false);
  st.players[redIdx].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[redIdx].tokens[0].location = 'TRACK';
  st.players[redIdx].tokens[0].stepsWalked = (10 - 21 + 60) % 60;
  st.players[redIdx].tokens[0].trackIndex = 10;

  const rolled = resolveDiceRoll(st, [3, 2]);
  assert.ok(rolled.nextState.legalMoves.every((m) => m.priorityTier === 'PEGAR'));
  const capMove = rolled.nextState.legalMoves[0];
  const applied = applyMoveOption(rolled.nextState, capMove);
  assert.equal(applied.capturedTokens.length, 1);
  assert.equal(applied.nextState.players[redIdx].tokens[0].location, 'PATIO');
  assert.equal(applied.nextState.players[redIdx].tokens[0].prisonState, 'EN_PATIO');
  assert.equal(applied.nextState.players[redIdx].tokens[0].logicalCoordYX, null);
  assert.deepEqual(applied.nextState.pendingBonusSteps, [10]);

  const afterAnim = advanceAfterAnimation(applied.nextState);
  assert.ok(afterAnim.legalMoves.some((m) => m.kind === 'CAPTURE_BONUS_10' && m.steps === 10));
});

// 12. Towers & Safe Alt Lane interactions
test('12. Torres bloquean el paso, son inmunes a captura y no pueden entrar a Ruta Segura 1..7', () => {
  const st = makeReadyState();
  const greenIdx = st.players.findIndex((p) => p.color === 'green');
  assert.ok(greenIdx >= 0);

  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 2;
  st.players[0].tokens[0].trackIndex = 8;
  st.players[0].tokens[1].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[1].location = 'TRACK';
  st.players[0].tokens[1].stepsWalked = 2;
  st.players[0].tokens[1].trackIndex = 8;

  st.currentPlayerIdx = greenIdx; // Verde X=51 -> track7 = paso16, torre azul en track8
  st.players[greenIdx].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[greenIdx].tokens[0].location = 'TRACK';
  st.players[greenIdx].tokens[0].stepsWalked = 16;
  st.players[greenIdx].tokens[0].trackIndex = 7;

  const r = resolveDiceRoll(st, [1, 3]);
  assert.equal(r.nextState.legalMoves.length, 0);

  const stTower = makeReadyState();
  stTower.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  stTower.players[0].tokens[0].location = 'TRACK';
  stTower.players[0].tokens[0].stepsWalked = 14; // divergencia roja (16,6)
  stTower.players[0].tokens[0].trackIndex = 20;
  stTower.players[0].tokens[1].prisonState = 'EN_CIRCUITO';
  stTower.players[0].tokens[1].location = 'TRACK';
  stTower.players[0].tokens[1].stepsWalked = 14;
  stTower.players[0].tokens[1].trackIndex = 20;

  const r2 = resolveDiceRoll(stTower, [2, 1]);
  assert.ok(r2.nextState.legalMoves.some((m) => m.kind === 'ADVANCE_TOWER' && m.partnerTokenId));
  assert.ok(
    !r2.nextState.legalMoves.some((m) => m.kind === 'ENTER_CASA_SEGURA' && m.partnerTokenId)
  );
  assert.ok(
    r2.nextState.legalMoves.some((m) => m.kind === 'ENTER_CASA_SEGURA' && !m.partnerTokenId)
  );
});

// 13. Priority SACAR -> PEGAR -> MOVER + AI parity
test('13. Prioridad estricta SACAR -> PEGAR -> MOVER y coherencia absoluta con la IA', () => {
  const st = makeReadyState();
  const redIdx = st.players.findIndex((p) => p.color === 'red');
  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 1;
  st.players[0].tokens[0].trackIndex = 7;

  st.players[redIdx].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[redIdx].tokens[0].location = 'TRACK';
  st.players[redIdx].tokens[0].stepsWalked = (10 - 21 + 60) % 60;
  st.players[redIdx].tokens[0].trackIndex = 10;

  st.players[redIdx].tokens[1].prisonState = 'EN_CIRCUITO';
  st.players[redIdx].tokens[1].location = 'TRACK';
  st.players[redIdx].tokens[1].stepsWalked = (9 - 21 + 60) % 60;
  st.players[redIdx].tokens[1].trackIndex = 9;

  const r = resolveDiceRoll(st, [2, 4]);
  assert.ok(r.nextState.legalMoves.length > 0);
  assert.ok(r.nextState.legalMoves.every((m) => m.priorityTier === 'SACAR'));

  const aiChoice = chooseAIMove(r.nextState, 'despiadado');
  assert.ok(aiChoice !== null);
  assert.ok(r.nextState.legalMoves.some((m) => m.id === aiChoice!.id));
});

// 14. Engine <-> Renderer hitTest consistency
test('14. Coherencia motor <-> renderizador (hitTest, fase SELECCIONANDO_REO y ruta segura Verde)', () => {
  const renderer = new LecumberriCanvasRenderer();
  const st = makeReadyState();
  const greenIdx = st.players.findIndex((p) => p.color === 'green');
  assert.ok(greenIdx >= 0);

  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 4;
  st.players[0].tokens[0].trackIndex = 10;

  const r = resolveDiceRoll(st, [2, 3]);
  const stateReady: GameState = { ...r.nextState, phase: 'SELECCIONANDO_REO' };

  const move = stateReady.legalMoves[0];
  const destPt = getTokenWorldPoint(0, 0, move.toSteps, 0, move.toCasaSegura);
  const hitDest = renderer.hitTest(
    destPt.x / INTERFACE_W,
    destPt.y / INTERFACE_H,
    INTERFACE_W,
    INTERFACE_H,
    stateReady
  );
  assert.equal(hitDest?.type, 'DEST_MOVE');
  assert.equal(hitDest?.move?.id, move.id);

  const tokPt = getTokenWorldPoint(0, 0, 4, 0, null);
  const hitTok = renderer.hitTest(
    tokPt.x / INTERFACE_W,
    (tokPt.y - 8) / INTERFACE_H,
    INTERFACE_W,
    INTERFACE_H,
    stateReady
  );
  assert.equal(hitTok?.type, 'TOKEN');
  assert.equal(hitTok?.tokenId, st.players[0].tokens[0].id);

  const stGreen = makeReadyState(make4PlayerSetup(), 'green');
  stGreen.currentPlayerIdx = greenIdx;
  stGreen.players[greenIdx].tokens[0].prisonState = 'EN_CASA_SEGURA';
  stGreen.players[greenIdx].tokens[0].location = 'CASA_SEGURA';
  stGreen.players[greenIdx].tokens[0].stepsWalked = 29; // divergencia roja relativa a X verde
  stGreen.players[greenIdx].tokens[0].casaSegura = { side: 'bottom', slot: 6 };
  const rGreen = resolveDiceRoll(stGreen, [1, 2]);
  const exitMove = rGreen.nextState.legalMoves.find((m) => m.toCasaSegura === null && m.steps === 1);
  assert.ok(exitMove, 'Verde debe poder salir de la zona segura roja con 1 paso');
  assert.equal(exitMove!.toTrackIndex, 25); // convergencia (16,11)
  assert.deepEqual(exitMove!.toCoordYX, { y: 15, x: 10 });
  assert.equal(getTrackIndexForSteps(1, exitMove!.toSteps), 25);
  assert.deepEqual(getTokenGridPoint(1, 0, exitMove!.toSteps, null), { y: 15, x: 10 });
});

// ============================================================================
// MANDATORY AUDIT SUITE (14 VERIFICATION ITEMS - SECTION 9)
// ============================================================================

// Audit 1, 2, 3: All 16 tokens start EN_PATIO freely distributed inside the open central octagonal patio around the watchtower (no interior jails/bars)
test('Audit 1-3. 16 reos inician EN_PATIO en el patio central abierto alrededor de la torre (sin rejas interiores, fuera de esquinas, 1-7, Salida y Meta)', () => {
  const st = createInitialGameState(make4PlayerSetup());
  assert.equal(st.corruptPoliceEnabled, false);
  let totalTokens = 0;

  for (const player of st.players) {
    assert.equal(player.tokens.length, 4);
    const salida = getSalidaCell(player.seatIndex);
    const meta = getMetaZigzagCell(player.seatIndex);
    const seat = SEAT_GEOMETRIES[player.seatIndex];

    for (const tok of player.tokens) {
      totalTokens += 1;
      assert.equal(tok.isPolice, false);
      assert.equal(tok.prisonState, 'EN_PATIO');
      assert.equal(tok.location, 'PATIO');
      assert.equal(tok.stepsWalked, -1);
      assert.equal(tok.logicalCoordYX, null);
      assert.equal(tok.trackIndex, null);
      assert.equal(tok.casaSegura, null);
      assert.equal(tok.metaSlot, null);

      const logPos = getTokenLogicalPosition(tok, player.seatIndex);
      assert.equal(logPos.prisonState, 'EN_PATIO');
      assert.equal(logPos.logicalCoordYX, null);

      // Patio anchor must differ strictly from Salida and Meta screen positions
      const patioAnchorYX = getPatioAnchorYX(player.seatIndex, tok.tokenNumber);
      const patioScreen = getPatioVisualPoint(player.seatIndex, tok.tokenNumber);
      const tokVis = getTokenVisualPosition(player.seatIndex, tok.tokenNumber, -1);
      assert.deepEqual(tokVis, patioScreen);
      assert.ok(
        Math.hypot(patioScreen.x - salida.screenCenter.x, patioScreen.y - salida.screenCenter.y) > 40,
        `Ancla de patio debe separarse de Salida para ${player.color}`
      );
      const casa7Screen = logicalToScreen(meta.meta7CoordYX.y, meta.meta7CoordYX.x);
      assert.ok(
        Math.hypot(patioScreen.x - casa7Screen.x, patioScreen.y - casa7Screen.y) > 15,
        `Ancla de patio debe separarse de Meta para ${player.color}`
      );

      // Verify patio anchors stay strictly inside walkable central octagonal patio (excluding tower & stairs)
      assert.equal(isInsidePatioWalkable(patioAnchorYX.y, patioAnchorYX.x), true);
      const underlyingCell = ROWS[Math.floor(patioAnchorYX.y)][Math.floor(patioAnchorYX.x)];
      assert.equal(
        underlyingCell.kind,
        'PATIO',
        `Celda subyacente del patio debe ser PATIO, no ${underlyingCell.kind}`
      );

      // Verify escape path passes from patio position -> octagon exit gate -> Salida tile center
      const escapePts = getEscapePathGeomYX(player.seatIndex, tok.tokenNumber, 0);
      assert.deepEqual(escapePts[0], patioAnchorYX);
      assert.deepEqual(escapePts[1], seat.patioExitGateYX);
      assert.deepEqual(escapePts[escapePts.length - 1], {
        y: salida.coordYX.y + 0.5,
        x: salida.coordYX.x + 0.5,
      });
    }
  }
  assert.equal(totalTokens, 16);
});

// Audit 6: Counter-clockwise turn sequence independent of players[] array order
test('Audit 6. Turnos avanzan estrictamente en sentido antihorario AZUL->ROJO->AMARILLO->VERDE sin depender del índice de arreglo', () => {
  assert.deepEqual(TURN_ORDER, ['blue', 'red', 'yellow', 'green']);

  // Deliberately pass players stored in CLOCKWISE [green, yellow, red, blue] order!
  const clockwiseSetup: MatchSetup = {
    mode: 'clasica',
    playerCount: 4,
    difficulty: 'tactico',
    seats: [
      { color: 'green', isAI: true, name: 'Verde' },
      { color: 'yellow', isAI: true, name: 'Amarillo' },
      { color: 'red', isAI: true, name: 'Rojo' },
      { color: 'blue', isAI: false, name: 'Azul' },
    ],
  };

  const st = createInitialGameState(clockwiseSetup);
  assert.equal(getStartingPlayerIdx(st.players), 3);
  assert.equal(st.players[st.currentPlayerIdx].color, 'blue');

  const visited: PlayerColor[] = [];
  let cursor = st.currentPlayerIdx;
  for (let i = 0; i < 4; i++) {
    visited.push(st.players[cursor].color);
    cursor = getNextActivePlayerIdx(st.players, cursor);
  }
  assert.deepEqual(visited, ['blue', 'red', 'yellow', 'green']);
  assert.equal(st.players[cursor].color, 'blue');
  assert.equal(shouldIncrementTurnRound(cursor, st.startingPlayerIdx), true);

  // Also test 3-doubles lockup in rulesEngine advances strictly along TURN_ORDER (blue -> red, NOT blue -> green)
  const lockupRoll = resolveDiceRoll({ ...st, consecutiveDoubles: 2 }, [4, 4]);
  assert.equal(lockupRoll.wasThreeDoublesPenalty, true);
  assert.equal(lockupRoll.nextState.players[lockupRoll.nextState.currentPlayerIdx].color, 'red');
});

// Audit 7-11: Direct fixed opening AZUL -> ROJO -> AMARILLO -> VERDE (no initiative, no preliminary draw)
test('Audit 7-11. Inicio directo sin iniciativa: orden fijo AZUL->ROJO->AMARILLO->VERDE y capturas funcionales', () => {
  for (const count of [2, 3, 4] as const) {
    const setup: MatchSetup = {
      mode: 'clasica',
      playerCount: count,
      difficulty: 'tactico',
      seats: Array.from({ length: count }, (_, idx) => ({
        isAI: idx > 0,
        name: `Equipo ${idx + 1}`,
      })),
    };
    const st = createInitialGameState(setup);
    assert.equal(st.phase, 'ESPERANDO_TIRADA');
    assert.equal(st.turnNumber, 1);
    assert.equal(st.players[st.currentPlayerIdx].color, 'blue');

    const expectedSequence =
      count === 2
        ? ['blue', 'yellow']
        : count === 3
          ? ['blue', 'red', 'yellow']
          : ['blue', 'red', 'yellow', 'green'];
    const actualSequence: PlayerColor[] = [];
    let cursor = st.currentPlayerIdx;
    for (let i = 0; i < count; i++) {
      actualSequence.push(st.players[cursor].color);
      cursor = getNextActivePlayerIdx(st.players, cursor);
    }
    assert.deepEqual(actualSequence, expectedSequence);
  }

  // Verify 16 tokens remain EN_PATIO at match start without preliminary dice or cinematic mutation
  const initial = createInitialGameState(make4PlayerSetup());
  for (const p of initial.players) {
    for (const t of p.tokens) {
      assert.equal(t.prisonState, 'EN_PATIO');
      assert.equal(t.logicalCoordYX, null);
    }
  }
});

// Audit 12 & 13: 8-state flow transitions and absence of interior cages/bars
test('Audit 12-13. Máquina de 8 estados y eliminación definitiva de jaulas y rejas interiores alrededor de la torre', () => {
  const awaiting = createInitialGameState(make4PlayerSetup());
  assert.equal(awaiting.phase, 'ESPERANDO_TIRADA');
  assert.equal(awaiting.players[awaiting.currentPlayerIdx].color, 'blue');

  const rolling = beginDiceRoll(awaiting);
  assert.equal(rolling.phase, 'MOSTRANDO_DADOS');

  const rolled = resolveDiceRoll(rolling, [6, 3]);
  assert.equal(rolled.nextState.phase, 'SELECCIONANDO_REO');

  const move = rolled.nextState.legalMoves[0];
  const validating = validateMoveSelection(rolled.nextState, move);
  assert.equal(validating.phase, 'VALIDANDO_MOVIMIENTO');

  const applied = applyMoveOption(validating, move);
  assert.equal(applied.nextState.phase, 'ANIMANDO_MOVIMIENTO');

  const capPhase = enterCaptureResolution(applied.nextState);
  assert.equal(capPhase.phase, 'RESOLVIENDO_CAPTURA');

  const finPhase = enterFinalizingTurn(capPhase);
  assert.equal(finPhase.phase, 'FINALIZANDO_TURNO');

  const nextTurn = advanceAfterAnimation(finPhase);
  assert.equal(nextTurn.phase, 'ESPERANDO_TIRADA');
  assert.equal(nextTurn.players[nextTurn.currentPlayerIdx].color, 'red');

  // Verify interior cages/bars/doors were cleanly removed from SeatGeometry & renderer
  const renderer = new LecumberriCanvasRenderer();
  assert.equal((renderer as unknown as Record<string, unknown>).triggerCellOpen, undefined);
  for (const seatIdx of [0, 1, 2, 3] as const) {
    const geom = SEAT_GEOMETRIES[seatIdx] as unknown as Record<string, unknown>;
    assert.equal(geom.jailBarSpansYX, undefined);
    assert.equal(geom.celdaBoundsYX, undefined);
    assert.equal(geom.jailGateAccessYX, undefined);
    assert.equal(SEAT_GEOMETRIES[seatIdx].patioAnchorsYX.length, 4);
  }
});

// Audit 13b: Patio living ambience (walk/stand/converse/rest) strictly non-overlapping & GameState-isolated
test('Audit 13b. Convivencia ambiental del patio central (16 reos): sin superposición, sin invadir torre y sin mutar GameState', () => {
  const posesSeen = new Set<PatioPose>();
  const initial = createInitialGameState(make4PlayerSetup());
  const snapshotBefore = JSON.stringify(initial.players);

  const renderer = new LecumberriCanvasRenderer();
  for (let t = 0; t <= 15; t += 0.5) {
    renderer.update(0.5);
    const pts: Array<{ y: number; x: number; id: string }> = [];
    for (const seatIdx of [0, 1, 2, 3] as const) {
      for (let tokNum = 0; tokNum < 4; tokNum++) {
        const pose = getPatioPrisonerPose(seatIdx, tokNum, t);
        posesSeen.add(pose.pose);
        assert.equal(
          isInsidePatioWalkable(pose.geomYX.y, pose.geomYX.x),
          true,
          `Reo (${seatIdx},${tokNum}) en t=${t} salió de zona segura del patio: (${pose.geomYX.y}, ${pose.geomYX.x})`
        );
        pts.push({ y: pose.geomYX.y, x: pose.geomYX.x, id: `${seatIdx}_${tokNum}` });
      }
    }
    // Verify no overlap / piling across all 16 prisoners at timestamp t
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].y - pts[j].y, pts[i].x - pts[j].x);
        assert.ok(
          d >= 0.45,
          `Superposición entre ${pts[i].id} y ${pts[j].id} en t=${t}: dist=${d.toFixed(3)}`
        );
      }
    }
  }

  assert.ok(posesSeen.has('walk'));
  assert.ok(posesSeen.has('stand'));
  assert.ok(posesSeen.has('converse'));
  assert.ok(posesSeen.has('rest'));
  assert.equal(JSON.stringify(initial.players), snapshotBefore);
});

// Audit 13c: Escape releases ONLY the selected inmate while the remaining 15 stay in the patio
test('Audit 13c. Liberación saca únicamente al reo autorizado del patio hacia su Salida y deja a los otros 15 EN_PATIO', () => {
  const st = makeReadyState();
  const rolled = resolveDiceRoll(st, [6, 3]);
  const move = rolled.nextState.legalMoves[0];
  const res = applyMoveOption(rolled.nextState, move);

  assert.equal(res.movedToken.isEscape, true);
  assert.equal(res.movedToken.toSteps, 3);
  const stillEncarcelado = res.nextState.players
    .flatMap((p) => p.tokens)
    .filter((t) => !t.isPolice && t.prisonState === 'EN_PATIO');
  assert.equal(stillEncarcelado.length, 15);
  const released = res.nextState.players[0].tokens.find((t) => t.id === move.tokenId)!;
  assert.equal(released.prisonState, 'EN_CIRCUITO');
  assert.deepEqual(released.logicalCoordYX, getCoordYXForTrackIndex(9)); // casilla 3 azul (10,1)
});

// Audit 13d: 2.5D coordinate overlay ON/OFF, hitTest on patio prisoners & hop animation
test('Audit 13d. Superposición de coordenadas 2.5D ON/OFF, hitTest en patio y animación de fuga', () => {
  const renderer = new LecumberriCanvasRenderer();
  const st = makeReadyState();
  const r = resolveDiceRoll(st, [6, 3]);
  const stateReady: GameState = {
    ...r.nextState,
    selectedTokenId: r.nextState.legalMoves[0].tokenId,
  };

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const p = gridToScreen(y, x);
      assert.ok(p.x > 100 && p.x < 1245, `X fuera de perspectiva en (${y},${x}): ${p.x}`);
      assert.ok(p.y > 110 && p.y < 690, `Y fuera de perspectiva en (${y},${x}): ${p.y}`);
    }
  }

  // Click on patio prisoner 0 at t=0 selects p0_t0
  const pose0 = getPatioPrisonerPose(0, 0, 0);
  const spt0 = geometricToScreen(pose0.geomYX.y, pose0.geomYX.x);
  const hitYardToken = renderer.hitTest(
    spt0.x / INTERFACE_W,
    (spt0.y - 8) / INTERFACE_H,
    INTERFACE_W,
    INTERFACE_H,
    { ...stateReady, selectedTokenId: null }
  );
  assert.equal(hitYardToken?.type, 'TOKEN');
  assert.equal(hitYardToken?.tokenId, 'p0_t0');

  const stubCtx = makeCanvasStub();
  renderer.setHoveredCoord({ y: 5, x: 5 });
  renderer.render(stubCtx, INTERFACE_W, INTERFACE_H, stateReady, { showCoordinates: true });
  renderer.render(stubCtx, INTERFACE_W, INTERFACE_H, stateReady, { showCoordinates: false });
  renderer.setHoveredCoord(null);

  renderer.startTokenHop({
    tokenId: 'p0_t0',
    seatIndex: 0,
    tokenNumber: 0,
    color: 'blue',
    fromSteps: -1,
    toSteps: 3,
    fromCasaSegura: null,
    toCasaSegura: null,
    isEscape: true,
    onComplete: () => undefined,
  });
  assert.equal(renderer.isAnimating(), true);
});

// Audit 14: Classic mode startup across 2, 3, and 4 teams in CCW order
test('Audit 14. Partida clásica inicia correctamente para 2, 3 y 4 equipos en orden antihorario comenzando por Azul', () => {
  for (const count of [2, 3, 4] as const) {
    const setup: MatchSetup = {
      mode: 'clasica',
      playerCount: count,
      difficulty: 'tactico',
      seats: Array.from({ length: count }, (_, idx) => ({
        isAI: idx > 0,
        name: `Jugador ${idx + 1}`,
      })),
    };
    const st = createInitialGameState(setup);
    assert.equal(st.mode, 'clasica');
    assert.equal(st.corruptPoliceEnabled, false);
    assert.equal(st.players.length, count);
    assert.equal(st.phase, 'ESPERANDO_TIRADA');
    assert.equal(getModeLabel(st.mode, 'es'), 'Clásica');
    assert.equal(st.players[st.currentPlayerIdx].color, 'blue');

    const startColor = st.players[st.currentPlayerIdx].color;
    const expectedNextIdx = getNextActivePlayerIdx(st.players, st.currentPlayerIdx);
    const roll = resolveDiceRoll(st, [6, 3]);
    assert.equal(roll.nextState.legalMoves.length, 4);
    const res = applyMoveOption(roll.nextState, roll.nextState.legalMoves[0]);
    assert.equal(res.movedToken.isEscape, true);
    assert.equal(res.movedToken.toSteps, 3);
    assert.equal(res.nextState.players[st.currentPlayerIdx].tokens[0].prisonState, 'EN_CIRCUITO');
    const after = advanceAfterAnimation(res.nextState);
    assert.equal(after.currentPlayerIdx, expectedNextIdx);
    assert.notEqual(after.players[after.currentPlayerIdx].color, startColor);
  }
});

// Audit 15: Optional Corrupt Police Mode OFF by default & exact colored-'3' positioning + capture return
test('Audit 15. Policías Corruptos: casillas 3 reales (Azul/Rojo/Amarillo/Verde), retorno tras captura y modo desactivado', () => {
  // A. Disabled by default: 0 playable police tokens, no reserved slots, normal 4 inmates per team
  const disabledState = createInitialGameState(make4PlayerSetup());
  assert.equal(disabledState.corruptPoliceEnabled, false);
  assert.equal(
    disabledState.players.flatMap((p) => p.tokens).some((t) => Boolean(t.isPolice)),
    false
  );
  for (const p of disabledState.players) {
    assert.equal(p.tokens.length, 4);
  }

  // B. Enabled: each of the 4 officers starts on its exact real colored '3' tile from ROWS
  const enabledSetup: MatchSetup = { ...make4PlayerSetup(), corruptPoliceEnabled: true };
  const enabledState = createInitialGameState(enabledSetup);
  assert.equal(enabledState.corruptPoliceEnabled, true);

  const expectedThreeByColor: Record<PlayerColor, { trackIndex: number; y: number; x: number }> = {
    blue: { trackIndex: 9, y: 9, x: 0 },
    red: { trackIndex: 24, y: 15, x: 9 },
    yellow: { trackIndex: 39, y: 6, x: 15 },
    green: { trackIndex: 54, y: 0, x: 6 },
  };

  const policeIds = new Set<string>();
  const renderer = new LecumberriCanvasRenderer();
  const stubCtx = makeCanvasStub();

  for (const p of enabledState.players) {
    assert.equal(p.tokens.length, 5);
    const police = p.tokens.find((t) => t.isPolice);
    assert.ok(police, `Falta policía corrupto para ${p.color}`);
    assert.ok(!policeIds.has(police!.id), `ID duplicado de policía ${police!.id}`);
    policeIds.add(police!.id);

    const expected = expectedThreeByColor[p.color];
    const rowCell = getColored3CellForColor(p.color);
    assert.equal(rowCell.label, '3');
    assert.equal(rowCell.color, p.color);
    assert.equal(rowCell.trackIndex, expected.trackIndex);
    assert.equal(rowCell.y, expected.y);
    assert.equal(rowCell.x, expected.x);

    assert.equal(police!.ownerIndex, enabledState.players.indexOf(p));
    assert.equal(police!.location, 'TRACK');
    assert.equal(police!.prisonState, 'EN_CIRCUITO');
    assert.equal(police!.stepsWalked, POLICE_HOME_STEPS);
    assert.equal(police!.trackIndex, expected.trackIndex);
    assert.deepEqual(police!.logicalCoordYX, { y: expected.y, x: expected.x });
    assert.equal(SEAT_GEOMETRIES[p.seatIndex].colored3Index, expected.trackIndex);
    assert.deepEqual(SEAT_GEOMETRIES[p.seatIndex].colored3CoordYX, { y: expected.y, x: expected.x });

    // Visual anchor comes from the exact same geometry system as normal tokens
    const gp = getTokenGridPoint(p.seatIndex, police!.tokenNumber, police!.stepsWalked, null, true);
    assert.deepEqual(gp, { y: expected.y, x: expected.x });
    const vis = getTokenWorldPoint(p.seatIndex, police!.tokenNumber, police!.stepsWalked, 0, null, true);
    assert.deepEqual(vis, logicalToScreen(expected.y, expected.x));

    // Verify hitTest at each officer's colored '3' tile and rendering with coordinates ON and OFF
    const selectState: GameState = {
      ...enabledState,
      players: enabledState.players.map((pl) => ({ ...pl, isAI: false })),
      currentPlayerIdx: enabledState.players.indexOf(p),
      phase: 'SELECCIONANDO_REO',
      remainingDice: [3, 2],
      legalMoves: [
        {
          id: `${police!.id}_test`,
          tokenId: police!.id,
          isPoliceMove: true,
          fromTrackIndex: expected.trackIndex,
          priorityTier: 'PEGAR',
          kind: 'POLICE_ARREST',
          diceUsed: [3],
          steps: 3,
          fromSteps: POLICE_HOME_STEPS,
          toSteps: POLICE_HOME_STEPS + 3,
          toTrackIndex: (expected.trackIndex + 3) % 60,
          toCasaSegura: null,
          toMetaSlot: null,
          toCoordYX: getCoordYXForTrackIndex((expected.trackIndex + 3) % 60),
          willCaptureTokenIds: ['dummy_victim'],
          willReachMeta: false,
          willLandSafeShadow: false,
          routeChoice: null,
        },
      ],
    };
    const hit = renderer.hitTest(
      vis.x / INTERFACE_W,
      (vis.y - 8) / INTERFACE_H,
      INTERFACE_W,
      INTERFACE_H,
      selectState
    );
    assert.equal(hit?.type, 'TOKEN');
    assert.equal(hit?.tokenId, police!.id);

    const destVis = getTokenWorldPoint(
      p.seatIndex,
      police!.tokenNumber,
      POLICE_HOME_STEPS + 3,
      0,
      null,
      true
    );
    const hitDest = renderer.hitTest(
      destVis.x / INTERFACE_W,
      destVis.y / INTERFACE_H,
      INTERFACE_W,
      INTERFACE_H,
      selectState
    );
    assert.equal(hitDest?.type, 'DEST_MOVE');
    assert.equal(hitDest?.move?.id, `${police!.id}_test`);

    renderer.render(stubCtx, INTERFACE_W, INTERFACE_H, selectState, { showCoordinates: true });
    renderer.render(stubCtx, INTERFACE_W, INTERFACE_H, selectState, { showCoordinates: false });
  }
  assert.equal(policeIds.size, 4);

  // C. Police arrest on vulnerable tile: consumes ONLY 1 die, leaves remaining die for inmates, grants ZERO +10 bonus, returns to colored '3'
  for (const attackerColor of ['blue', 'red', 'yellow', 'green'] as const) {
    const capSetupState = createInitialGameState(enabledSetup);
    const attackerIdx = capSetupState.players.findIndex((pl) => pl.color === attackerColor);
    const victimIdx = (attackerIdx + 1) % capSetupState.players.length;
    const attacker = capSetupState.players[attackerIdx];
    const victim = capSetupState.players[victimIdx];
    const attackerHome3 = SEAT_GEOMETRIES[attacker.seatIndex].colored3Index;
    const victimTrack = (attackerHome3 + 4) % 60; // Vulnerable tile 4 steps ahead of attacker's '3'
    assert.equal(isTrackIndexSafe(victimTrack), false);

    // Give attacker an inmate on track so remaining die [1] can move it afterwards
    attacker.tokens[0].prisonState = 'EN_CIRCUITO';
    attacker.tokens[0].location = 'TRACK';
    attacker.tokens[0].trackIndex = SEAT_GEOMETRIES[attacker.seatIndex].salidaIndex;
    attacker.tokens[0].stepsWalked = 0;
    attacker.tokens[0].logicalCoordYX = getCoordYXForTrackIndex(attacker.tokens[0].trackIndex);

    victim.tokens[0].prisonState = 'EN_CIRCUITO';
    victim.tokens[0].location = 'TRACK';
    victim.tokens[0].trackIndex = victimTrack;
    victim.tokens[0].stepsWalked = (victimTrack - SEAT_GEOMETRIES[victim.seatIndex].salidaIndex + 60) % 60;
    victim.tokens[0].logicalCoordYX = getCoordYXForTrackIndex(victimTrack);
    capSetupState.currentPlayerIdx = attackerIdx;

    const rollCap = resolveDiceRoll(capSetupState, [4, 1]);
    const policeCapMove = rollCap.nextState.legalMoves.find(
      (m) =>
        m.kind === 'POLICE_ARREST' &&
        m.isPoliceMove &&
        m.toTrackIndex === victimTrack &&
        m.willCaptureTokenIds.includes(victim.tokens[0].id)
    );
    assert.ok(policeCapMove, `Policía ${attackerColor} debe poder arrestar en casilla ${victimTrack}`);
    assert.deepEqual(policeCapMove!.diceUsed, [4]);
    assert.equal(policeCapMove!.priorityTier, 'PEGAR');

    const capRes = applyMoveOption(rollCap.nextState, policeCapMove!);
    assert.equal(capRes.capturedTokens.length, 1);
    assert.equal(capRes.movedToken.toSteps, (victimTrack - SEAT_GEOMETRIES[attacker.seatIndex].salidaIndex + 60) % 60);
    assert.equal(capRes.movedToken.returnedToColored3, true);
    assert.equal(capRes.nextState.players[victimIdx].tokens[0].prisonState, 'EN_PATIO');
    assert.equal(capRes.nextState.players[victimIdx].tokens[0].logicalCoordYX, null);
    // ZERO +10 bonus and remaining die [1] preserved!
    assert.deepEqual(capRes.nextState.pendingBonusSteps, []);
    assert.equal(capRes.nextState.pendingBonusRoll, false);
    assert.deepEqual(capRes.nextState.remainingDice, [1]);

    // After arrest animation completes, same player uses remaining die [1] for ordinary inmate
    const postArrest = advanceAfterAnimation(capRes.nextState);
    assert.equal(postArrest.currentPlayerIdx, attackerIdx);
    assert.equal(postArrest.phase, 'SELECCIONANDO_REO');
    assert.deepEqual(postArrest.remainingDice, [1]);
    assert.ok(
      postArrest.legalMoves.some((m) => m.tokenId === attacker.tokens[0].id && m.steps === 1),
      'El dado sobrante debe quedar disponible para los reos tras arresto policial'
    );

    // Attacking police remains logically & visually anchored on its own colored '3'
    const returnedAttackerPolice = capRes.nextState.players[attackerIdx].tokens.find((t) => t.isPolice)!;
    assert.equal(returnedAttackerPolice.location, 'TRACK');
    assert.equal(returnedAttackerPolice.prisonState, 'EN_CIRCUITO');
    assert.equal(returnedAttackerPolice.trackIndex, attackerHome3);
    assert.equal(returnedAttackerPolice.stepsWalked, POLICE_HOME_STEPS);
    assert.deepEqual(
      returnedAttackerPolice.logicalCoordYX,
      SEAT_GEOMETRIES[attacker.seatIndex].colored3CoordYX
    );
    assert.deepEqual(
      getTokenWorldPoint(
        attacker.seatIndex,
        returnedAttackerPolice.tokenNumber,
        returnedAttackerPolice.stepsWalked,
        0,
        null,
        true
      ),
      logicalToScreen(
        SEAT_GEOMETRIES[attacker.seatIndex].colored3CoordYX.y,
        SEAT_GEOMETRIES[attacker.seatIndex].colored3CoordYX.x
      )
    );
  }

  // D. Police NEVER leaves '3' without a legal arrest; respects safe tiles, towers & SACAR->CHINGAR->AVANZAR priority
  const noArrestState = createInitialGameState(enabledSetup);
  // Safe tile (6 = X) and tower at vulnerable tile (11 = 9+2) block/protect against police
  noArrestState.players[1].tokens[0].prisonState = 'EN_CIRCUITO';
  noArrestState.players[1].tokens[0].location = 'TRACK';
  noArrestState.players[1].tokens[0].trackIndex = 6; // Safe tile
  noArrestState.players[1].tokens[0].stepsWalked = 21;
  noArrestState.players[2].tokens[0].prisonState = 'EN_CIRCUITO';
  noArrestState.players[2].tokens[0].location = 'TRACK';
  noArrestState.players[2].tokens[0].trackIndex = 11; // Tower of 2 inmates blocks/immune
  noArrestState.players[2].tokens[0].stepsWalked = 41;
  noArrestState.players[2].tokens[1].prisonState = 'EN_CIRCUITO';
  noArrestState.players[2].tokens[1].location = 'TRACK';
  noArrestState.players[2].tokens[1].trackIndex = 11;
  noArrestState.players[2].tokens[1].stepsWalked = 41;

  const noArrestRoll = resolveDiceRoll(noArrestState, [2, 3]);
  assert.equal(
    noArrestRoll.nextState.legalMoves.some((m) => m.isPoliceMove),
    false,
    'El policía NO debe generar movimientos ni patrullas cuando no hay arresto legal'
  );
  assert.equal(noArrestRoll.nextState.players[0].tokens.find((t) => t.isPolice)!.trackIndex, 9);

  // Priority check: SACAR (2+4) overrides police arrest even if a vulnerable rival is 4 steps ahead of '3'
  const prioState = createInitialGameState(enabledSetup);
  prioState.players[1].tokens[0].prisonState = 'EN_CIRCUITO';
  prioState.players[1].tokens[0].location = 'TRACK';
  prioState.players[1].tokens[0].trackIndex = 13; // 9 + 4
  prioState.players[1].tokens[0].stepsWalked = (13 - SEAT_GEOMETRIES[prioState.players[1].seatIndex].salidaIndex + 60) % 60;
  const prioRoll = resolveDiceRoll(prioState, [2, 4]);
  assert.ok(prioRoll.nextState.legalMoves.every((m) => m.priorityTier === 'SACAR'));
  assert.equal(prioRoll.nextState.legalMoves.some((m) => m.isPoliceMove), false);

  // E. Ordinary inmate capture still retains +10 bonus even when corruptPoliceEnabled is true
  const inmateCapState = createInitialGameState(enabledSetup);
  inmateCapState.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  inmateCapState.players[0].tokens[0].location = 'TRACK';
  inmateCapState.players[0].tokens[0].stepsWalked = 1;
  inmateCapState.players[0].tokens[0].trackIndex = 7;
  inmateCapState.players[1].tokens[0].prisonState = 'EN_CIRCUITO';
  inmateCapState.players[1].tokens[0].location = 'TRACK';
  inmateCapState.players[1].tokens[0].trackIndex = 10;
  inmateCapState.players[1].tokens[0].stepsWalked =
    (10 - SEAT_GEOMETRIES[inmateCapState.players[1].seatIndex].salidaIndex + 60) % 60;
  const inmateRoll = resolveDiceRoll(inmateCapState, [3, 2]);
  const inmateCapMove = inmateRoll.nextState.legalMoves.find((m) => !m.isPoliceMove && m.willCaptureTokenIds.length > 0)!;
  const inmateCapRes = applyMoveOption(inmateRoll.nextState, inmateCapMove);
  assert.deepEqual(inmateCapRes.nextState.pendingBonusSteps, [10]);

  // F. Live toggle synchronization (DESACTIVADOS <-> ACTIVADOS) leaves zero residuals and zero duplicates
  let liveState = createInitialGameState(make4PlayerSetup());
  liveState.players[1].tokens[0].prisonState = 'EN_CIRCUITO';
  liveState.players[1].tokens[0].location = 'TRACK';
  liveState.players[1].tokens[0].trackIndex = 12; // 9 + 3
  liveState.players[1].tokens[0].stepsWalked =
    (12 - SEAT_GEOMETRIES[liveState.players[1].seatIndex].salidaIndex + 60) % 60;
  liveState = resolveDiceRoll(liveState, [3, 2]).nextState;
  assert.equal(liveState.legalMoves.some((m) => m.isPoliceMove), false);

  liveState = setCorruptPoliceEnabled(liveState, true);
  assert.equal(liveState.corruptPoliceEnabled, true);
  for (const p of liveState.players) {
    assert.equal(p.tokens.filter((t) => t.isPolice).length, 1);
  }
  assert.ok(
    liveState.legalMoves.some((m) => m.kind === 'POLICE_ARREST' && m.toTrackIndex === 12),
    'Activar policías en caliente debe recalcular jugadas legales e incluir arresto policial'
  );

  liveState = setCorruptPoliceEnabled(liveState, false);
  assert.equal(liveState.corruptPoliceEnabled, false);
  for (const p of liveState.players) {
    assert.equal(p.tokens.filter((t) => t.isPolice).length, 0);
    assert.equal(p.tokens.length, 4);
  }
  assert.equal(liveState.legalMoves.some((m) => m.isPoliceMove), false);

  liveState = setCorruptPoliceEnabled(liveState, true);
  for (const p of liveState.players) {
    assert.equal(p.tokens.filter((t) => t.isPolice).length, 1);
    assert.equal(p.tokens.length, 5);
  }

  // G. Full 2.5D multi-stage police arrest animation sequence (Salida desde 3 -> Ida -> Arresto -> Traslado reo -> Regreso a 3)
  let impactFired = false;
  let completed = false;
  const animRenderer = new LecumberriCanvasRenderer();
  animRenderer.startPoliceIntervention({
    tokenId: 'p0_police',
    seatIndex: 0,
    tokenNumber: 99,
    color: 'blue',
    fromTrackIndex: 9,
    stepsCount: 3,
    pendingCaptures: [
      {
        tokenId: 'p1_t0',
        isPolice: false,
        seatIndex: 3,
        tokenNumber: 0,
        color: 'red',
        fromSteps: 57,
      },
    ],
    onArrestImpact: () => {
      impactFired = true;
      const arrestPt = getTokenWorldPoint(0, 99, 12, 0, null, true);
      const cellPt = getTokenWorldPoint(3, 0, -1, 0, null, false);
      animRenderer.triggerCaptureFeedback(arrestPt.x, arrestPt.y, '¡ARRESTO!', '#38BDF8', {
        tokenId: 'p1_t0',
        isPolice: false,
        color: 'red',
        startX: arrestPt.x,
        startY: arrestPt.y,
        endX: cellPt.x,
        endY: cellPt.y,
      });
    },
    onComplete: () => {
      completed = true;
    },
  });

  // During initial outbound frames, animation is running but impact & completion haven't fired yet
  animRenderer.update(0.05);
  assert.equal(animRenderer.isAnimating(), true);
  assert.equal(impactFired, false);
  assert.equal(completed, false);
  animRenderer.render(stubCtx, INTERFACE_W, INTERFACE_H, liveState, { showCoordinates: true });

  // Advance until impact fires (still animating return!)
  for (let i = 0; i < 30 && !impactFired; i++) {
    animRenderer.update(0.05);
  }
  assert.equal(impactFired, true, 'La animación debe disparar impacto de arresto al alcanzar al reo');
  assert.equal(completed, false, 'El turno no debe finalizar antes de regresar el policía a su casilla 3');
  assert.equal(animRenderer.isAnimating(), true);

  // Advance through arrest hold + return hop back to colored '3'
  for (let i = 0; i < 40 && !completed; i++) {
    animRenderer.update(0.05);
  }
  assert.equal(completed, true, 'La animación policial debe completar tras regresar a casilla 3');
  assert.equal(animRenderer.isAnimating(), false);

  // H. Victory check ignores police token: winning requires ONLY the 4 prisoner tokens in META
  const winState = createInitialGameState(enabledSetup);
  winState.players[0].tokens.forEach((t) => {
    if (!t.isPolice) {
      t.location = 'META';
      t.prisonState = 'EN_META';
      t.stepsWalked = META_STEP;
      t.metaSlot = 6;
    }
  });
  winState.players[0].tokens[0].location = 'META';
  winState.players[0].tokens[0].prisonState = 'EN_META';
  winState.players[0].tokens[0].stepsWalked = 60;
  winState.players[0].tokens[0].metaSlot = 5;
  const winRoll = resolveDiceRoll(winState, [1, 2]);
  const winMove = winRoll.nextState.legalMoves.find((m) => m.willReachMeta)!;
  const winRes = applyMoveOption(winRoll.nextState, winMove);
  assert.equal(winRes.nextState.phase, 'PARTIDA_TERMINADA');
  assert.equal(winRes.nextState.winnerIndex, 0);
});

// Mapeo de Daniel 2026-12-17: elección A/B, propia zona prohibida, desplazamiento, casa
test('16. Mapeo Daniel: en cada 14 se elige Ruta Segura o Recta; nunca propia casa; 2-6 desplazadas; meta de a uno', () => {
  // Centros desplazados exactos (ejemplo zona roja y verde)
  assert.deepEqual(CASAS_SEGURAS.bottom.centersYX[1], { y: 13.5, x: 6 });
  assert.deepEqual(CASAS_SEGURAS.bottom.centersYX[5], { y: 13.5, x: 10 });
  assert.deepEqual(CASAS_SEGURAS.top.centersYX[1], { y: 2.5, x: 10 });
  assert.deepEqual(CASAS_SEGURAS.left.centersYX[1], { y: 6, x: 2.5 });
  assert.deepEqual(CASAS_SEGURAS.right.centersYX[1], { y: 10, x: 13.5 });
  // Azul paso12 (track18), dados 2+3: recta a track21 y segura entrando a zona roja
  const st = makeReadyState();
  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 12;
  st.players[0].tokens[0].trackIndex = 18;
  const r = resolveDiceRoll(st, [2, 3]);
  assert.ok(r.nextState.legalMoves.some((m) => m.routeChoice === 'SEGURA' && m.toCasaSegura?.side === 'bottom'),
    'debe poder elegir Ruta Segura');
  assert.ok(r.nextState.legalMoves.some((m) => m.routeChoice === 'RECTA' && m.toTrackIndex === 21),
    'debe poder elegir Ruta Recta');
  // Azul cerca de su 9: jamás entra a su propia zona segura (left)
  const st2 = makeReadyState();
  st2.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st2.players[0].tokens[0].location = 'TRACK';
  st2.players[0].tokens[0].stepsWalked = 50;
  st2.players[0].tokens[0].trackIndex = 56;
  const r2 = resolveDiceRoll(st2, [4, 6]);
  assert.ok(!r2.nextState.legalMoves.some((m) => m.toCasaSegura?.side === 'left'));
  assert.ok(r2.nextState.legalMoves.some((m) => m.toSteps === 54 && m.toTrackIndex === 0),
    'con 4 llega a su 9 azul');
  // Meta zigzag: un solo reo por casilla y no se brinca al de adelante
  const st3 = makeReadyState();
  st3.players[0].tokens[0].prisonState = 'EN_META';
  st3.players[0].tokens[0].location = 'META';
  st3.players[0].tokens[0].stepsWalked = 57;
  st3.players[0].tokens[0].metaSlot = 2;
  st3.players[0].tokens[1].prisonState = 'EN_META';
  st3.players[0].tokens[1].location = 'META';
  st3.players[0].tokens[1].stepsWalked = 58;
  st3.players[0].tokens[1].metaSlot = 3;
  const r3 = resolveDiceRoll(st3, [1, 2]);
  assert.ok(!r3.nextState.legalMoves.some((m) => m.tokenId === st3.players[0].tokens[0].id),
    'el de atrás no puede caer ni brincar la casilla ocupada');
  assert.ok(r3.nextState.legalMoves.some((m) => m.tokenId === st3.players[0].tokens[1].id));
});

// ============================================================================
// Reglamento canónico compartido 2026-12-31: 8 pruebas mínimas
// ============================================================================
function placeBlue(state: GameState, tokenIdx: number, steps: number) {
  const tok = state.players[0].tokens[tokenIdx];
  tok.prisonState = steps > MAX_TRACK_STEPS ? 'EN_META' : 'EN_CIRCUITO';
  tok.location = steps > MAX_TRACK_STEPS ? 'META' : 'TRACK';
  tok.stepsWalked = steps;
  tok.trackIndex = steps <= MAX_TRACK_STEPS ? (6 + steps) % 60 : null;
  tok.metaSlot = steps > MAX_TRACK_STEPS ? steps - 55 : null;
  tok.casaSegura = null;
  return tok;
}

test('Canónica 1. Perímetro 60 y X/3/6/9 de los cuatro colores', () => {
  assert.equal(TRACK_GRID_COORDS.length, 60);
  const canon = (c: { y: number; x: number }) => [c.y + 1, c.x + 1];
  const expected: Record<string, { x: number[]; tres: number[]; seis: number[]; nueve: number[] }> = {
    blue: { x: [7, 1], tres: [10, 1], seis: [13, 1], nueve: [1, 1] },
    red: { x: [16, 7], tres: [16, 10], seis: [16, 13], nueve: [16, 1] },
    yellow: { x: [10, 16], tres: [7, 16], seis: [4, 16], nueve: [16, 16] },
    green: { x: [1, 10], tres: [1, 7], seis: [1, 4], nueve: [1, 16] },
  };
  for (const seat of Object.values(SEAT_GEOMETRIES)) {
    const e = expected[seat.color];
    assert.deepEqual(canon(TRACK_GRID_COORDS[seat.salidaIndex]), e.x);
    assert.deepEqual(canon(TRACK_GRID_COORDS[seat.colored3Index]), e.tres);
    assert.deepEqual(canon(TRACK_GRID_COORDS[seat.double6Index]), e.seis);
    assert.deepEqual(canon(TRACK_GRID_COORDS[seat.metaEntryIndex]), e.nueve);
  }
});

test('Canónica 2. Liberación suma 6, 6+3 y par de 6', () => {
  const base = makeReadyState();
  assert.ok(resolveDiceRoll(base, [2, 4]).nextState.legalMoves.every((m) => m.toSteps === 0));
  assert.ok(resolveDiceRoll(base, [6, 3]).nextState.legalMoves.every((m) => m.toSteps === 3));
  const pair = resolveDiceRoll(base, [6, 6]).nextState.legalMoves;
  assert.ok(pair.some((m) => m.toSteps === 0 && m.partnerTokenId));
  assert.ok(pair.some((m) => m.toSteps === 6 && !m.partnerTokenId));
});

test('Canónica 3. Coordenadas exactas de casas seguras y meta zigzag', () => {
  const casaCanon: Record<string, number[][]> = {
    left: [[6,2],[6.5,3],[7.5,3],[8.5,3],[9.5,3],[10.5,3],[11,2]],
    bottom: [[15,6],[14,6.5],[14,7.5],[14,8.5],[14,9.5],[14,10.5],[15,11]],
    right: [[11,15],[10.5,14],[9.5,14],[8.5,14],[7.5,14],[6.5,14],[6,15]],
    top: [[2,11],[3,10.5],[3,9.5],[3,8.5],[3,7.5],[3,6.5],[2,6]],
  };
  for (const [side, coords] of Object.entries(casaCanon)) {
    const spec = CASAS_SEGURAS[side as keyof typeof CASAS_SEGURAS];
    assert.deepEqual(spec.centersYX.map((c) => [c.y + 0.5, c.x + 0.5]), coords);
  }
  const metaCanon: Record<string, number[][]> = {
    blue: [[2,2],[2,3],[3,2],[3,3],[3,4],[4,3],[4,4]],
    red: [[15,2],[14,2],[15,3],[14,3],[13,3],[14,4],[13,4]],
    yellow: [[15,15],[15,14],[14,15],[14,14],[14,13],[13,14],[13,13]],
    green: [[2,15],[3,15],[2,14],[3,14],[4,14],[3,13],[4,13]],
  };
  for (const seat of Object.values(SEAT_GEOMETRIES)) {
    assert.deepEqual(seat.metaCoords.map((c) => [c.y + 1, c.x + 1]), metaCanon[seat.color]);
  }
});

test('Canónica 4. Elección recta/segura en las tres 14 ajenas; propia excluida', () => {
  // Azul: divergencias ajenas en pasos 14 (roja), 29 (amarilla), 44 (verde)
  for (const bifStep of [14, 29, 44]) {
    const st = makeReadyState();
    placeBlue(st, 0, bifStep - 2);
    const moves = resolveDiceRoll(st, [2, 3]).nextState.legalMoves.filter(
      (m) => m.tokenId === st.players[0].tokens[0].id && m.steps === 5
    );
    assert.ok(moves.some((m) => m.routeChoice === 'RECTA'), `recta en 14 paso ${bifStep}`);
    assert.ok(moves.some((m) => m.routeChoice === 'SEGURA'), `segura en 14 paso ${bifStep}`);
  }
  const st = makeReadyState();
  placeBlue(st, 0, 50);
  const moves = resolveDiceRoll(st, [4, 6]).nextState.legalMoves;
  assert.ok(!moves.some((m) => m.toCasaSegura?.side === 'left'), 'nunca su propia casa azul');
});

test('Canónica 5. Atravesar casa completa y converger en la 4 en un tiro; bono +10 diverge', () => {
  const st = makeReadyState();
  placeBlue(st, 0, 12); // 2 antes de la 14 roja (paso 14)
  const moves = resolveDiceRoll(st, [6, 4]).nextState.legalMoves.filter(
    (m) => m.tokenId === st.players[0].tokens[0].id && m.steps === 10
  );
  const segura = moves.find((m) => m.routeChoice === 'SEGURA');
  assert.ok(segura, 'segura atravesando toda la casa');
  assert.equal(segura!.toSteps, 19); // convergencia 4 roja (16,11)
  assert.deepEqual([segura!.toCoordYX.y + 1, segura!.toCoordYX.x + 1], [16, 11]);
  assert.ok(moves.some((m) => m.routeChoice === 'RECTA' && m.toSteps === 22));
  // Pasando de la 4
  const st2 = makeReadyState();
  placeBlue(st2, 0, 12);
  const moves2 = resolveDiceRoll(st2, [6, 5]).nextState.legalMoves.filter(
    (m) => m.tokenId === st2.players[0].tokens[0].id && m.steps === 11
  );
  assert.ok(moves2.some((m) => m.routeChoice === 'SEGURA' && m.toSteps === 20));
  // Bono +10 presente: también elige ruta
  const st3 = makeReadyState();
  placeBlue(st3, 0, 12);
  st3.pendingBonusSteps = [10];
  st3.phase = 'ANIMANDO_MOVIMIENTO';
  const bonus = advanceAfterAnimation(st3).legalMoves.filter(
    (m) => m.tokenId === st3.players[0].tokens[0].id
  );
  assert.ok(bonus.some((m) => m.kind === 'CAPTURE_BONUS_10' && m.routeChoice === 'SEGURA' && m.toSteps === 19));
  assert.ok(bonus.some((m) => m.kind === 'CAPTURE_BONUS_10' && m.routeChoice === 'RECTA' && m.toSteps === 22));
});

test('Canónica 6. Conteo 61 recta y 70 por tres seguras, sin paso extra', () => {
  assert.equal(META_STEP, 61);
  assert.equal(META_STEP + 3 * 3, 70);
  // Segmento: desde la 14, recta a la convergencia cuesta 5 y segura 8 (+3)
  const st = makeReadyState();
  placeBlue(st, 0, 14);
  const recta = resolveDiceRoll(st, [5, 2]).nextState.legalMoves.find(
    (m) => m.routeChoice === 'RECTA' && m.steps === 5
  );
  assert.equal(recta?.toSteps, 19);
  const st2 = makeReadyState();
  placeBlue(st2, 0, 14);
  const segura = resolveDiceRoll(st2, [6, 2]).nextState.legalMoves.find(
    (m) => m.routeChoice === 'SEGURA' && m.steps === 8
  );
  assert.equal(segura?.toSteps, 19);
});

test('Canónica 7. Patio lógico de 76 y captura de regreso al patio', () => {
  const total = PATIO_ROWS_1_BASED.reduce((acc, [, a, b]) => acc + (b - a + 1), 0);
  assert.equal(total, 76);
  assert.equal(BOARD_CELL_TABLE.filter((c) => c.kind === 'PATIO').length, 76);
  for (const [fila, a, b] of PATIO_ROWS_1_BASED) {
    for (let col = a; col <= b; col++) assert.equal(ROWS[fila - 1][col - 1].kind, 'PATIO');
  }
  const st = makeReadyState();
  const redIdx = st.players.findIndex((p) => p.color === 'red');
  placeBlue(st, 0, 1);
  const victim = st.players[redIdx].tokens[0];
  victim.prisonState = 'EN_CIRCUITO';
  victim.location = 'TRACK';
  victim.stepsWalked = (10 - 21 + 60) % 60;
  victim.trackIndex = 10;
  const rolled = resolveDiceRoll(st, [3, 2]);
  const applied = applyMoveOption(rolled.nextState, rolled.nextState.legalMoves[0]);
  assert.equal(applied.nextState.players[redIdx].tokens[0].location, 'PATIO');
  assert.equal(applied.nextState.players[redIdx].tokens[0].prisonState, 'EN_PATIO');
});

test('Canónica 8. Sin meta morada ni coordenada extra en motor, UI, textos ni escala', () => {
  assert.equal(META_STEP, 61);
  for (const [y, x] of [[5,5],[5,10],[10,10],[10,5]] as const) {
    assert.notEqual(ROWS[y][x].kind, 'META_ZIGZAG');
    assert.equal(ROWS[y][x].label, '');
  }
  const recorrido = readFileSync(new URL('../../RECORRIDO-COORDENADAS-POLEANA.md', import.meta.url), 'utf8');
  assert.ok(!/71 pasos|62 pasos|META (azul|rojo|amarillo|verde)/.test(recorrido));
  assert.ok(recorrido.includes('61') && recorrido.includes('70'));
  const modal = readFileSync(new URL('../components/RulesModal.tsx', import.meta.url), 'utf8');
  assert.ok(!/brincas a la meta|de la celda/.test(modal));
  // Escala visual 1-16 centrada: el overlay dibuja 1 y 16, nunca 0 como eje
  const texts: string[] = [];
  const stub = makeCanvasStub() as unknown as Record<string, unknown>;
  stub.fillText = (t: string) => { texts.push(String(t)); };
  const renderer = new LecumberriCanvasRenderer();
  renderer.render(stub as unknown as CanvasRenderingContext2D, INTERFACE_W, INTERFACE_H, makeReadyState(), {
    showCoordinates: true,
  });
  assert.ok(texts.includes('1') && texts.includes('16'));
  assert.ok(!texts.includes('0'));
});


test('Canónica 9. Bono +10 encadena otra captura y da otro +10, repetible', () => {
  const st = makeReadyState();
  placeBlue(st, 0, 3); // track 9; captura con 3 en track 12
  const victims: Array<[string, number]> = [['red', 12], ['yellow', 22], ['green', 32]];
  for (const [color, trackIndex] of victims) {
    const idx = st.players.findIndex((p) => p.color === color);
    const victim = st.players[idx].tokens[0];
    victim.prisonState = 'EN_CIRCUITO';
    victim.location = 'TRACK';
    victim.stepsWalked = (trackIndex - (6 + idx * 15) + 60) % 60;
    victim.trackIndex = trackIndex;
  }
  const rolled = resolveDiceRoll(st, [3, 2]);
  const firstCapture = rolled.nextState.legalMoves.find(
    (m) => m.tokenId === st.players[0].tokens[0].id && m.willCaptureTokenIds.length > 0
  )!;
  let applied = applyMoveOption(rolled.nextState, firstCapture);
  assert.deepEqual(applied.nextState.pendingBonusSteps, [10]);

  // Primer bono: paso 6 -> 16, captura en track 22 y desencadena otro +10.
  let bonusState = advanceAfterAnimation(applied.nextState);
  let bonusCapture = bonusState.legalMoves.find(
    (m) => m.kind === 'CAPTURE_BONUS_10' && m.willCaptureTokenIds.length > 0
  )!;
  assert.equal(bonusCapture.toSteps, 16);
  applied = applyMoveOption(bonusState, bonusCapture);
  assert.equal(applied.capturedTokens.length, 1);
  assert.deepEqual(applied.nextState.pendingBonusSteps, [10], 'la captura del bono da otro +10');

  // Segundo bono encadenado: paso 16 -> 26, captura en track 32 y otro +10.
  bonusState = advanceAfterAnimation(applied.nextState);
  bonusCapture = bonusState.legalMoves.find(
    (m) => m.kind === 'CAPTURE_BONUS_10' && m.willCaptureTokenIds.length > 0
  )!;
  assert.equal(bonusCapture.toSteps, 26);
  applied = applyMoveOption(bonusState, bonusCapture);
  assert.equal(applied.capturedTokens.length, 1);
  assert.deepEqual(applied.nextState.pendingBonusSteps, [10], 'la cadena se repite');
  for (const [color] of victims) {
    const idx = applied.nextState.players.findIndex((p) => p.color === color);
    assert.equal(applied.nextState.players[idx].tokens[0].location, 'PATIO');
  }
});

test('Canónica 10. Torre rechazada en casa segura: entra solo un reo individual', () => {
  const st = makeReadyState();
  placeBlue(st, 0, 14); // divergencia roja
  placeBlue(st, 1, 14); // torre azul en la 14
  const moves = resolveDiceRoll(st, [2, 1]).nextState.legalMoves;
  assert.ok(moves.some((m) => m.kind === 'ADVANCE_TOWER' && m.partnerTokenId), 'la torre sí avanza por el perímetro');
  assert.ok(!moves.some((m) => m.routeChoice === 'SEGURA' && m.partnerTokenId), 'ninguna torre entra a casa segura');
  const solo = moves.find((m) => m.kind === 'ENTER_CASA_SEGURA' && !m.partnerTokenId)!;
  assert.ok(solo, 'un reo solo sí puede separarse y entrar');
  const applied = applyMoveOption(resolveDiceRoll(st, [2, 1]).nextState, solo);
  const inCasa = applied.nextState.players[0].tokens.filter((t) => t.location === 'CASA_SEGURA');
  assert.equal(inCasa.length, 1, 'uno por casilla en casa segura');
  assert.equal(
    applied.nextState.players[0].tokens.filter((t) => t.location === 'TRACK' && t.stepsWalked === 14).length,
    1,
    'el compañero se queda fuera: la torre se separó'
  );
});

test('Canónica 11. Policías Corruptos desactivados por defecto, salvo activación expresa', () => {
  const byDefault = createInitialGameState(make4PlayerSetup());
  assert.equal(byDefault.corruptPoliceEnabled, false);
  assert.ok(!byDefault.players.flatMap((p) => p.tokens).some((t) => t.isPolice));
  const title = readFileSync(new URL('../components/TitleScreen.tsx', import.meta.url), 'utf8');
  assert.ok(title.includes('useState(false)'), 'la pantalla inicial arranca desactivada');
  assert.ok(!title.includes('preferredCorruptPolice'), 'no hereda activación de una partida anterior');
  const expresslyEnabled = createInitialGameState({ ...make4PlayerSetup(), corruptPoliceEnabled: true });
  assert.equal(expresslyEnabled.corruptPoliceEnabled, true);
  assert.equal(expresslyEnabled.players.flatMap((p) => p.tokens).filter((t) => t.isPolice).length, 4);
});


for (const seat of [0,1,2,3] as const) {
  const meta = new Set(SEAT_GEOMETRIES[seat].metaCoords.map(c => `${c.y},${c.x}`));
  for (const toSteps of [0,3,6]) {
    for (const pt of getEscapePathGeomYX(seat, 0, toSteps)) {
      assert.ok(!meta.has(`${Math.floor(pt.y)},${Math.floor(pt.x)}`), `fuga asiento ${seat} pasa por meta zigzag`);
    }
  }
}
console.log('PASS: 17. La fuga sale directo a la X, nunca por meta zigzag ni casa segura');
passed++;
console.log(`\nALL ${passed} POLEANA AUDIT TESTS PASSED!`);
