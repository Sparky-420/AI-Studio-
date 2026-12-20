import assert from 'node:assert/strict';
import {
  ALT_SAFE_LANES,
  BIFURCATION_BY_TRACK,
  BOARD_CELL_TABLE,
  CLASSIC_SAFE_TRACK_INDICES,
  GRID_COUNT,
  INTERFACE_H,
  INTERFACE_W,
  META_STEP,
  MAX_TRACK_STEPS,
  POLICE_HOME_STEPS,
  ROWS,
  SEAT_GEOMETRIES,
  TRACK_GRID_COORDS,
  geometricToLogical,
  geometricToScreen,
  getCellAtGeometricYX,
  getColored3CellForColor,
  getCoordYXForTrackIndex,
  getCourtyardAnchorYX,
  getCourtyardVisualPoint,
  getEscapePathGeomYX,
  getCasaMetaCell,
  getSalidaCell,
  getTokenGridPoint,
  getTokenLogicalPosition,
  getTokenVisualPosition,
  getTokenWorldPoint,
  getTrackIndexForSteps,
  gridToScreen,
  isInsideCourtyardWalkable,
  isTrackIndexSafe,
  logicalToGeometric,
  logicalToScreen,
  screenToGeometric,
  screenToLogical,
} from './boardGeometry';
import { LecumberriCanvasRenderer } from './canvasRenderer';
import { type CourtyardPose, getCourtyardPrisonerPose } from './courtyardAmbience';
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
    moveTo: noop,
    lineTo: noop,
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
      if (cell.kind === 'ALT_SAFE_LANE' && cell.altLane && cell.altLane.slot >= 1 && cell.altLane.slot <= 5) {
        // Zona segura 2..6: centro desplazado media casilla (mapeo de Daniel)
        const spec = ALT_SAFE_LANES[cell.altLane.side];
        assert.equal(cell.centerY, spec.centersYX[cell.altLane.slot].y);
        assert.equal(cell.centerX, spec.centersYX[cell.altLane.slot].x);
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
  assert.equal(counts.BASE_CELL, 28);
  assert.equal(counts.ALT_SAFE_LANE, 28);
  assert.equal(counts.CASA_LANE, undefined); // sin corredor de Cantón inventado
  assert.equal(counts.META_MARK, undefined); // sin pasos morados
  assert.equal(counts.COURTYARD, 140);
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
  assert.ok(Math.hypot(tl.x - 259, tl.y - 159) < 0.01);
  assert.ok(Math.hypot(tr.x - 1082, tr.y - 159) < 0.01);
  assert.ok(Math.hypot(br.x - 1245, br.y - 681) < 0.01);
  assert.ok(Math.hypot(bl.x - 117, bl.y - 681) < 0.01);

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

  assert.equal(ROWS[3][3].kind, 'BASE_CELL');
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
  for (const spec of Object.values(ALT_SAFE_LANES)) {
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
    spec.centersYX.forEach((center, slot) => {
      const hit = getCellAtGeometricYX(center.y, center.x);
      assert.equal(hit?.kind, 'ALT_SAFE_LANE');
      assert.equal(hit?.altLane?.side, spec.side);
      assert.equal(hit?.altLane?.slot, slot);
    });
  }
});

// 8 & 9. Salida en X, casa desde el 9 y meta exacta
test('8-9. Salida en la X, casa desde el 9 propio y meta exacta desde el 7', () => {
  // X propia / 9 propio por asiento (mapeo de Daniel)
  assert.equal(SEAT_GEOMETRIES[0].salidaIndex, 6);
  assert.equal(SEAT_GEOMETRIES[0].casaEntryIndex, 0);
  assert.equal(SEAT_GEOMETRIES[1].salidaIndex, 51);
  assert.equal(SEAT_GEOMETRIES[1].casaEntryIndex, 45);
  assert.equal(SEAT_GEOMETRIES[2].salidaIndex, 36);
  assert.equal(SEAT_GEOMETRIES[2].casaEntryIndex, 30);
  assert.equal(SEAT_GEOMETRIES[3].salidaIndex, 21);
  assert.equal(SEAT_GEOMETRIES[3].casaEntryIndex, 15);
  assert.equal(MAX_TRACK_STEPS, 54);
  assert.equal(META_STEP, 62);
  // Sin pasos morados: esas celdas son patio
  for (const [y, x] of [[5,5],[5,10],[10,10],[10,5]] as const) {
    assert.equal(ROWS[y][x].kind, 'COURTYARD');
  }
  // Casa azul 1..7 en zigzag de su esquina
  assert.deepEqual(SEAT_GEOMETRIES[0].casaCoords, [
    {y:1,x:1},{y:1,x:2},{y:2,x:1},{y:2,x:2},{y:2,x:3},{y:3,x:2},{y:3,x:3},
  ]);
  // Base verde corregida: 5 en (fila4,col14), 6 en (fila3,col13)
  assert.equal(ROWS[3][13].label, '5');
  assert.equal(ROWS[2][12].label, '6');
  // Meta exacta: en casa paso 60 (casilla 6), solo el 2 llega a meta (62)
  const state = makeReadyState();
  state.players[0].tokens[0].prisonState = 'EN_META';
  state.players[0].tokens[0].location = 'CASA';
  state.players[0].tokens[0].stepsWalked = 60;
  state.players[0].tokens[0].casaSlot = 5;
  const res = resolveDiceRoll(state, [2, 3]);
  assert.ok(res.nextState.legalMoves.some((m) => m.steps === 2 && m.willReachMeta));
  assert.ok(!res.nextState.legalMoves.some((m) => m.steps === 3 || m.steps === 5));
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
test('11. Captura en casilla vulnerable devuelve ficha rival a Celda (ENCARCELADO) y activa bono +10', () => {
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
  assert.equal(applied.nextState.players[redIdx].tokens[0].location, 'CELDA');
  assert.equal(applied.nextState.players[redIdx].tokens[0].prisonState, 'ENCARCELADO');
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
    !r2.nextState.legalMoves.some((m) => m.kind === 'ENTER_ALT_LANE' && m.partnerTokenId)
  );
  assert.ok(
    r2.nextState.legalMoves.some((m) => m.kind === 'ENTER_ALT_LANE' && !m.partnerTokenId)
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
  const destPt = getTokenWorldPoint(0, 0, move.toSteps, 0, move.toAltLane);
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
  stGreen.players[greenIdx].tokens[0].prisonState = 'EN_RUTA_SEGURA';
  stGreen.players[greenIdx].tokens[0].location = 'ALT_LANE';
  stGreen.players[greenIdx].tokens[0].stepsWalked = 29; // divergencia roja relativa a X verde
  stGreen.players[greenIdx].tokens[0].altLane = { side: 'bottom', slot: 6 };
  const rGreen = resolveDiceRoll(stGreen, [1, 2]);
  const exitMove = rGreen.nextState.legalMoves.find((m) => m.toAltLane === null && m.steps === 1);
  assert.ok(exitMove, 'Verde debe poder salir de la zona segura roja con 1 paso');
  assert.equal(exitMove!.toTrackIndex, 25); // convergencia (16,11)
  assert.deepEqual(exitMove!.toCoordYX, { y: 15, x: 10 });
  assert.equal(getTrackIndexForSteps(1, exitMove!.toSteps), 25);
  assert.deepEqual(getTokenGridPoint(1, 0, exitMove!.toSteps, null), { y: 15, x: 10 });
});

// ============================================================================
// MANDATORY AUDIT SUITE (14 VERIFICATION ITEMS - SECTION 9)
// ============================================================================

// Audit 1, 2, 3: All 16 tokens start ENCARCELADO freely distributed inside the open central octagonal courtyard around the watchtower (no interior jails/bars)
test('Audit 1-3. 16 reos inician ENCARCELADO en el patio central abierto alrededor de la torre (sin rejas interiores, fuera de esquinas, 1-7, Salida y Meta)', () => {
  const st = createInitialGameState(make4PlayerSetup());
  assert.equal(st.corruptPoliceEnabled, false);
  let totalTokens = 0;

  for (const player of st.players) {
    assert.equal(player.tokens.length, 4);
    const salida = getSalidaCell(player.seatIndex);
    const meta = getCasaMetaCell(player.seatIndex);
    const seat = SEAT_GEOMETRIES[player.seatIndex];

    for (const tok of player.tokens) {
      totalTokens += 1;
      assert.equal(tok.isPolice, false);
      assert.equal(tok.prisonState, 'ENCARCELADO');
      assert.equal(tok.location, 'CELDA');
      assert.equal(tok.stepsWalked, -1);
      assert.equal(tok.logicalCoordYX, null);
      assert.equal(tok.trackIndex, null);
      assert.equal(tok.altLane, null);
      assert.equal(tok.casaSlot, null);

      const logPos = getTokenLogicalPosition(tok, player.seatIndex);
      assert.equal(logPos.prisonState, 'ENCARCELADO');
      assert.equal(logPos.logicalCoordYX, null);

      // Courtyard anchor must differ strictly from Salida and Meta screen positions
      const courtyardAnchorYX = getCourtyardAnchorYX(player.seatIndex, tok.tokenNumber);
      const courtyardScreen = getCourtyardVisualPoint(player.seatIndex, tok.tokenNumber);
      const tokVis = getTokenVisualPosition(player.seatIndex, tok.tokenNumber, -1);
      assert.deepEqual(tokVis, courtyardScreen);
      assert.ok(
        Math.hypot(courtyardScreen.x - salida.screenCenter.x, courtyardScreen.y - salida.screenCenter.y) > 40,
        `Ancla de patio debe separarse de Salida para ${player.color}`
      );
      const casa7Screen = logicalToScreen(meta.casa7CoordYX.y, meta.casa7CoordYX.x);
      assert.ok(
        Math.hypot(courtyardScreen.x - casa7Screen.x, courtyardScreen.y - casa7Screen.y) > 15,
        `Ancla de patio debe separarse de Meta para ${player.color}`
      );

      // Verify courtyard anchors stay strictly inside walkable central octagonal courtyard (excluding tower & stairs)
      assert.equal(isInsideCourtyardWalkable(courtyardAnchorYX.y, courtyardAnchorYX.x), true);
      const underlyingCell = ROWS[Math.floor(courtyardAnchorYX.y)][Math.floor(courtyardAnchorYX.x)];
      assert.equal(
        underlyingCell.kind,
        'COURTYARD',
        `Celda subyacente del patio debe ser COURTYARD, no ${underlyingCell.kind}`
      );

      // Verify escape path passes from courtyard position -> octagon exit gate -> Salida tile center
      const escapePts = getEscapePathGeomYX(player.seatIndex, tok.tokenNumber, 0);
      assert.deepEqual(escapePts[0], courtyardAnchorYX);
      assert.deepEqual(escapePts[1], seat.courtyardExitGateYX);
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

  // Verify 16 tokens remain ENCARCELADO at match start without preliminary dice or cinematic mutation
  const initial = createInitialGameState(make4PlayerSetup());
  for (const p of initial.players) {
    for (const t of p.tokens) {
      assert.equal(t.prisonState, 'ENCARCELADO');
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
    assert.equal(SEAT_GEOMETRIES[seatIdx].courtyardAnchorsYX.length, 4);
  }
});

// Audit 13b: Courtyard living ambience (walk/stand/converse/rest) strictly non-overlapping & GameState-isolated
test('Audit 13b. Convivencia ambiental del patio central (16 reos): sin superposición, sin invadir torre y sin mutar GameState', () => {
  const posesSeen = new Set<CourtyardPose>();
  const initial = createInitialGameState(make4PlayerSetup());
  const snapshotBefore = JSON.stringify(initial.players);

  const renderer = new LecumberriCanvasRenderer();
  for (let t = 0; t <= 15; t += 0.5) {
    renderer.update(0.5);
    const pts: Array<{ y: number; x: number; id: string }> = [];
    for (const seatIdx of [0, 1, 2, 3] as const) {
      for (let tokNum = 0; tokNum < 4; tokNum++) {
        const pose = getCourtyardPrisonerPose(seatIdx, tokNum, t);
        posesSeen.add(pose.pose);
        assert.equal(
          isInsideCourtyardWalkable(pose.geomYX.y, pose.geomYX.x),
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

// Audit 13c: Escape releases ONLY the selected inmate while the remaining 15 stay in the courtyard
test('Audit 13c. Liberación saca únicamente al reo autorizado del patio hacia su Salida y deja a los otros 15 ENCARCELADO', () => {
  const st = makeReadyState();
  const rolled = resolveDiceRoll(st, [6, 3]);
  const move = rolled.nextState.legalMoves[0];
  const res = applyMoveOption(rolled.nextState, move);

  assert.equal(res.movedToken.isEscape, true);
  assert.equal(res.movedToken.toSteps, 3);
  const stillEncarcelado = res.nextState.players
    .flatMap((p) => p.tokens)
    .filter((t) => !t.isPolice && t.prisonState === 'ENCARCELADO');
  assert.equal(stillEncarcelado.length, 15);
  const released = res.nextState.players[0].tokens.find((t) => t.id === move.tokenId)!;
  assert.equal(released.prisonState, 'EN_CIRCUITO');
  assert.deepEqual(released.logicalCoordYX, getCoordYXForTrackIndex(9)); // casilla 3 azul (10,1)
});

// Audit 13d: 2.5D coordinate overlay ON/OFF, hitTest on courtyard prisoners & hop animation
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
      assert.ok(p.y > 155 && p.y < 690, `Y fuera de perspectiva en (${y},${x}): ${p.y}`);
    }
  }

  // Click on courtyard prisoner 0 at t=0 selects p0_t0
  const pose0 = getCourtyardPrisonerPose(0, 0, 0);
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
    fromAltLane: null,
    toAltLane: null,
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
          toAltLane: null,
          toCasaSlot: null,
          toCoordYX: getCoordYXForTrackIndex((expected.trackIndex + 3) % 60),
          willCaptureTokenIds: ['dummy_victim'],
          willReachMeta: false,
          willLandSafeShadow: false,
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
    assert.equal(capRes.nextState.players[victimIdx].tokens[0].prisonState, 'ENCARCELADO');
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
      t.prisonState = 'LIBRE';
      t.stepsWalked = META_STEP;
    }
  });
  winState.players[0].tokens[0].location = 'CASA';
  winState.players[0].tokens[0].prisonState = 'EN_META';
  winState.players[0].tokens[0].stepsWalked = 60;
  winState.players[0].tokens[0].casaSlot = 5;
  const winRoll = resolveDiceRoll(winState, [1, 2]);
  const winMove = winRoll.nextState.legalMoves.find((m) => m.willReachMeta)!;
  const winRes = applyMoveOption(winRoll.nextState, winMove);
  assert.equal(winRes.nextState.phase, 'PARTIDA_TERMINADA');
  assert.equal(winRes.nextState.winnerIndex, 0);
});

// Mapeo de Daniel 2026-12-17: elección A/B, propia zona prohibida, desplazamiento, casa
test('16. Mapeo Daniel: en cada 14 se elige segura o recta; nunca propia zona; 2-6 desplazadas; casa de a uno', () => {
  // Centros desplazados exactos (ejemplo zona roja y verde)
  assert.deepEqual(ALT_SAFE_LANES.bottom.centersYX[1], { y: 13.5, x: 6 });
  assert.deepEqual(ALT_SAFE_LANES.bottom.centersYX[5], { y: 13.5, x: 10 });
  assert.deepEqual(ALT_SAFE_LANES.top.centersYX[1], { y: 2.5, x: 10 });
  assert.deepEqual(ALT_SAFE_LANES.left.centersYX[1], { y: 6, x: 2.5 });
  assert.deepEqual(ALT_SAFE_LANES.right.centersYX[1], { y: 10, x: 13.5 });
  // Azul paso12 (track18), dados 2+3: recta a track21 y segura entrando a zona roja
  const st = makeReadyState();
  st.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st.players[0].tokens[0].location = 'TRACK';
  st.players[0].tokens[0].stepsWalked = 12;
  st.players[0].tokens[0].trackIndex = 18;
  const r = resolveDiceRoll(st, [2, 3]);
  assert.ok(r.nextState.legalMoves.some((m) => m.kind === 'ENTER_ALT_LANE' && m.toAltLane?.side === 'bottom'),
    'debe poder elegir ruta A segura');
  assert.ok(r.nextState.legalMoves.some((m) => m.kind === 'ADVANCE' && m.toTrackIndex === 21),
    'debe poder elegir ruta B recta');
  // Azul cerca de su 9: jamás entra a su propia zona segura (left)
  const st2 = makeReadyState();
  st2.players[0].tokens[0].prisonState = 'EN_CIRCUITO';
  st2.players[0].tokens[0].location = 'TRACK';
  st2.players[0].tokens[0].stepsWalked = 50;
  st2.players[0].tokens[0].trackIndex = 56;
  const r2 = resolveDiceRoll(st2, [4, 6]);
  assert.ok(!r2.nextState.legalMoves.some((m) => m.toAltLane?.side === 'left'));
  assert.ok(r2.nextState.legalMoves.some((m) => m.toSteps === 54 && m.toTrackIndex === 0),
    'con 4 llega a su 9 azul');
  // Casa: un solo reo por casilla y no se brinca al de adelante
  const st3 = makeReadyState();
  st3.players[0].tokens[0].prisonState = 'EN_META';
  st3.players[0].tokens[0].location = 'CASA';
  st3.players[0].tokens[0].stepsWalked = 57;
  st3.players[0].tokens[0].casaSlot = 2;
  st3.players[0].tokens[1].prisonState = 'EN_META';
  st3.players[0].tokens[1].location = 'CASA';
  st3.players[0].tokens[1].stepsWalked = 58;
  st3.players[0].tokens[1].casaSlot = 3;
  const r3 = resolveDiceRoll(st3, [1, 2]);
  assert.ok(!r3.nextState.legalMoves.some((m) => m.tokenId === st3.players[0].tokens[0].id),
    'el de atrás no puede caer ni brincar la casilla ocupada');
  assert.ok(r3.nextState.legalMoves.some((m) => m.tokenId === st3.players[0].tokens[1].id));
});

for (const seat of [0,1,2,3] as const) {
  const casa = new Set(SEAT_GEOMETRIES[seat].casaCoords.map(c => `${c.y},${c.x}`));
  for (const toSteps of [0,3,6]) {
    for (const pt of getEscapePathGeomYX(seat, 0, toSteps)) {
      assert.ok(!casa.has(`${Math.floor(pt.y)},${Math.floor(pt.x)}`), `fuga asiento ${seat} pasa por casa`);
    }
  }
}
console.log('PASS: 17. La fuga sale directo a la X, nunca por las casillas de casa/meta');
passed++;

test('18. Recorrido autoritativo paso a paso: Verde 71, Amarillo 71, Azul 62, Rojo 62 y META en medallón', () => {
  const c = (r: number, col: number) => ({ y: r - 1, x: col - 1 });
  const sc = (y: number, x: number) => ({ y, x });

  const expectedByColor: Record<
    PlayerColor,
    { seat: 0 | 1 | 2 | 3; totalSteps: number; seq: Array<{ y: number; x: number }>; meta1Idx: [number, number] }
  > = {
    green: {
      seat: 1,
      totalSteps: 71,
      meta1Idx: [6, 11],
      seq: [
        c(1,10), c(1,9), c(1,8), c(1,7), c(1,6), c(1,5), c(1,4), c(1,3), c(1,2), c(1,1),
        c(2,1), c(3,1), c(4,1), c(5,1), c(6,1),
        sc(5.5,1.5), sc(6,2.5), sc(7,2.5), sc(8,2.5), sc(9,2.5), sc(10,2.5), sc(10.5,1.5),
        c(11,1), c(12,1), c(13,1), c(14,1), c(15,1), c(16,1),
        c(16,2), c(16,3), c(16,4), c(16,5), c(16,6),
        sc(14.5,5.5), sc(13.5,6), sc(13.5,7), sc(13.5,8), sc(13.5,9), sc(13.5,10), sc(14.5,10.5),
        c(16,11), c(16,12), c(16,13), c(16,14), c(16,15), c(16,16),
        c(15,16), c(14,16), c(13,16), c(12,16), c(11,16),
        sc(10.5,14.5), sc(10,13.5), sc(9,13.5), sc(8,13.5), sc(7,13.5), sc(6,13.5), sc(5.5,14.5),
        c(6,16), c(5,16), c(4,16), c(3,16), c(2,16), c(1,16),
        c(2,15), c(3,15), c(2,14), c(3,14), c(4,14), c(3,13), c(4,13),
        sc(5.5,10.5),
      ],
    },
    yellow: {
      seat: 2,
      totalSteps: 71,
      meta1Idx: [11, 11],
      seq: [
        c(10,16), c(9,16), c(8,16), c(7,16), c(6,16), c(5,16), c(4,16), c(3,16), c(2,16), c(1,16),
        c(1,15), c(1,14), c(1,13), c(1,12), c(1,11),
        sc(1.5,10.5), sc(2.5,10), sc(2.5,9), sc(2.5,8), sc(2.5,7), sc(2.5,6), sc(1.5,5.5),
        c(1,6), c(1,5), c(1,4), c(1,3), c(1,2), c(1,1),
        c(2,1), c(3,1), c(4,1), c(5,1), c(6,1),
        sc(5.5,1.5), sc(6,2.5), sc(7,2.5), sc(8,2.5), sc(9,2.5), sc(10,2.5), sc(10.5,1.5),
        c(11,1), c(12,1), c(13,1), c(14,1), c(15,1), c(16,1),
        c(16,2), c(16,3), c(16,4), c(16,5), c(16,6),
        sc(14.5,5.5), sc(13.5,6), sc(13.5,7), sc(13.5,8), sc(13.5,9), sc(13.5,10), sc(14.5,10.5),
        c(16,11), c(16,12), c(16,13), c(16,14), c(16,15), c(16,16),
        c(15,15), c(15,14), c(14,15), c(14,14), c(14,13), c(13,14), c(13,13),
        sc(10.5,10.5),
      ],
    },
    blue: {
      seat: 0,
      totalSteps: 62,
      meta1Idx: [6, 6],
      seq: [
        c(7,1), c(8,1), c(9,1), c(10,1), c(11,1), c(12,1), c(13,1), c(14,1), c(15,1), c(16,1),
        c(16,2), c(16,3), c(16,4), c(16,5), c(16,6), c(16,7), c(16,8), c(16,9), c(16,10), c(16,11),
        c(16,12), c(16,13), c(16,14), c(16,15), c(16,16),
        c(15,16), c(14,16), c(13,16), c(12,16), c(11,16), c(10,16), c(9,16), c(8,16), c(7,16), c(6,16),
        c(5,16), c(4,16), c(3,16), c(2,16), c(1,16),
        c(1,15), c(1,14), c(1,13), c(1,12), c(1,11), c(1,10), c(1,9), c(1,8), c(1,7), c(1,6),
        c(1,5), c(1,4), c(1,3), c(1,2), c(1,1),
        c(2,2), c(2,3), c(3,2), c(3,3), c(3,4), c(4,3), c(4,4),
        sc(5.5,5.5),
      ],
    },
    red: {
      seat: 3,
      totalSteps: 62,
      meta1Idx: [11, 6],
      seq: [
        c(16,7), c(16,8), c(16,9), c(16,10), c(16,11), c(16,12), c(16,13), c(16,14), c(16,15), c(16,16),
        c(15,16), c(14,16), c(13,16), c(12,16), c(11,16), c(10,16), c(9,16), c(8,16), c(7,16), c(6,16),
        c(5,16), c(4,16), c(3,16), c(2,16), c(1,16),
        c(1,15), c(1,14), c(1,13), c(1,12), c(1,11), c(1,10), c(1,9), c(1,8), c(1,7), c(1,6),
        c(1,5), c(1,4), c(1,3), c(1,2), c(1,1),
        c(2,1), c(3,1), c(4,1), c(5,1), c(6,1), c(7,1), c(8,1), c(9,1), c(10,1), c(11,1),
        c(12,1), c(13,1), c(14,1), c(15,1), c(16,1),
        c(15,2), c(14,2), c(15,3), c(14,3), c(13,3), c(14,4), c(13,4),
        sc(10.5,5.5),
      ],
    },
  };

  function buildActualRoute(seatIdx: 0 | 1 | 2 | 3, takeSafeLanes: boolean): Array<{ y: number; x: number }> {
    const seat = SEAT_GEOMETRIES[seatIdx];
    const out: Array<{ y: number; x: number }> = [];
    let s = 0;
    while (s <= MAX_TRACK_STEPS) {
      const trackIdx = (seat.salidaIndex + s) % 60;
      const coord = TRACK_GRID_COORDS[trackIdx];
      out.push({ y: coord.y, x: coord.x });
      const laneSide = BIFURCATION_BY_TRACK[trackIdx];
      if (takeSafeLanes && laneSide && trackIdx !== seat.altEntryIndex) {
        const spec = ALT_SAFE_LANES[laneSide];
        for (const center of spec.centersYX) {
          out.push({ y: center.y, x: center.x });
        }
        s += 5; // convergence '4' is 5 track steps ahead of '14' (14->X->1->2->3->4)
        continue;
      }
      s += 1;
    }
    for (const casa of seat.casaCoords) {
      out.push({ y: casa.y, x: casa.x });
    }
    const metaGp = getTokenGridPoint(seatIdx, 0, META_STEP, null, false);
    out.push({ y: metaGp.y + 0.5, x: metaGp.x + 0.5 });
    return out;
  }

  for (const color of ['green', 'yellow', 'blue', 'red'] as const) {
    const exp = expectedByColor[color];
    const useSafe = exp.totalSteps === 71;
    const actual = buildActualRoute(exp.seat, useSafe);
    assert.equal(actual.length - 1, exp.totalSteps, `${color}: debe tener ${exp.totalSteps} pasos exactos`);
    assert.deepEqual(actual, exp.seq, `${color}: ruta paso a paso debe coincidir exactamente con el documento`);

    const metaInfo = getCasaMetaCell(exp.seat);
    assert.deepEqual(metaInfo.metaCoordYX, { y: exp.meta1Idx[0] - 0.5, x: exp.meta1Idx[1] - 0.5 });
    assert.deepEqual(
      getTokenWorldPoint(exp.seat, 0, META_STEP, 0, null, false),
      geometricToScreen(exp.meta1Idx[0] - 0.5, exp.meta1Idx[1] - 0.5)
    );
    assert.notDeepEqual(
      getTokenWorldPoint(exp.seat, 0, META_STEP, 0, null, false),
      getTokenWorldPoint(exp.seat, 0, 61, 0, null, false)
    );
  }

  assert.equal(buildActualRoute(0, false).length - 1, 62);
  assert.equal(buildActualRoute(0, true).length - 1, 71);
  assert.deepEqual(SEAT_GEOMETRIES[1].casaCoords[4], { y: 3, x: 13 });
  assert.deepEqual(SEAT_GEOMETRIES[1].casaCoords[5], { y: 2, x: 12 });
  assert.equal(ROWS[3][13].label, '5');
  assert.equal(ROWS[3][13].color, 'green');
  assert.equal(ROWS[2][12].label, '6');
  assert.equal(ROWS[2][12].color, 'green');
});

test('19. Reglas clave en los 4 colores: liberaciones (suma 6, 6+3, 6+6, 6 solo), bifurcación 14->4, nunca propia zona segura y captura', () => {
  const colors: PlayerColor[] = ['blue', 'red', 'yellow', 'green'];
  const ownSideByColor: Record<PlayerColor, string> = {
    blue: 'left',
    red: 'bottom',
    yellow: 'right',
    green: 'top',
  };

  for (const color of colors) {
    for (const pair of [[1, 5], [2, 4], [3, 3]] as Array<[number, number]>) {
      const st = makeReadyState(make4PlayerSetup(), color);
      const r = resolveDiceRoll(st, pair);
      assert.ok(r.nextState.legalMoves.some((m) => m.priorityTier === 'SACAR' && m.toSteps === 0),
        `${color} suma ${pair.join('+')} debe liberar a X`);
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const seat = SEAT_GEOMETRIES[st.players[st.currentPlayerIdx].seatIndex];
      const r = resolveDiceRoll(st, [6, 3]);
      assert.ok(r.nextState.legalMoves.some((m) => m.kind === 'ESCAPE_6_3' && m.toSteps === 3 && m.toTrackIndex === seat.colored3Index),
        `${color} 6+3 debe liberar al 3 de color`);
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const r = resolveDiceRoll(st, [6, 6]);
      assert.ok(r.nextState.legalMoves.some((m) => m.kind === 'ESCAPE_DOUBLE6_PAIR' && m.toSteps === 0),
        `${color} 6+6 debe ofrecer torre de 2 en X`);
      assert.ok(r.nextState.legalMoves.some((m) => m.kind === 'ESCAPE_DOUBLE6_ADV6' && m.toSteps === 6),
        `${color} 6+6 debe ofrecer 1 solo reo hasta casilla 6`);
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const r = resolveDiceRoll(st, [6, 1]);
      assert.equal(r.nextState.legalMoves.length, 0, `${color} un 6 solo no debe liberar`);
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const pIdx = st.currentPlayerIdx;
      const seat = SEAT_GEOMETRIES[st.players[pIdx].seatIndex];
      st.players[pIdx].tokens[0].prisonState = 'EN_CIRCUITO';
      st.players[pIdx].tokens[0].location = 'TRACK';
      st.players[pIdx].tokens[0].stepsWalked = 52;
      st.players[pIdx].tokens[0].trackIndex = (seat.salidaIndex + 52) % 60;
      const r = resolveDiceRoll(st, [2, 3]);
      assert.ok(!r.nextState.legalMoves.some((m) => m.toAltLane?.side === ownSideByColor[color]),
        `${color} nunca debe entrar a su propia zona segura`);
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const pIdx = st.currentPlayerIdx;
      const seat = SEAT_GEOMETRIES[st.players[pIdx].seatIndex];
      for (let ti = 1; ti < st.players[pIdx].tokens.length; ti++) {
        st.players[pIdx].tokens[ti].prisonState = 'LIBRE';
        st.players[pIdx].tokens[ti].location = 'META';
        st.players[pIdx].tokens[ti].stepsWalked = META_STEP;
      }
      for (const offset14 of [14, 29, 44]) {
        const bifIdx = (seat.salidaIndex + offset14) % 60;
        const expectedSide = BIFURCATION_BY_TRACK[bifIdx];
        assert.ok(expectedSide && expectedSide !== ownSideByColor[color]);
        st.players[pIdx].tokens[0].prisonState = 'EN_CIRCUITO';
        st.players[pIdx].tokens[0].location = 'TRACK';
        st.players[pIdx].tokens[0].stepsWalked = offset14;
        st.players[pIdx].tokens[0].trackIndex = bifIdx;
        st.players[pIdx].tokens[0].altLane = null;
        const r = resolveDiceRoll(st, [1, 5]);
        assert.ok(
          r.nextState.legalMoves.some((m) => m.kind === 'ENTER_ALT_LANE' && m.toAltLane?.side === expectedSide && m.toAltLane.slot === 0),
          `${color} en 14 (step ${offset14}) debe permitir entrar a zona segura ${expectedSide}`
        );
        assert.ok(
          r.nextState.legalMoves.some((m) => m.kind === 'ADVANCE' && m.toTrackIndex === (bifIdx + 5) % 60),
          `${color} en 14 (step ${offset14}) debe permitir seguir recto hasta el 4`
        );
      }
    }

    {
      const st = makeReadyState(make4PlayerSetup(), color);
      const pIdx = st.currentPlayerIdx;
      const rivalIdx = (pIdx + 1) % st.players.length;
      const seat = SEAT_GEOMETRIES[st.players[pIdx].seatIndex];
      const rivalSeat = SEAT_GEOMETRIES[st.players[rivalIdx].seatIndex];
      const targetTrack = (seat.salidaIndex + 4) % 60;
      assert.equal(isTrackIndexSafe(targetTrack), false);
      st.players[pIdx].tokens[0].prisonState = 'EN_CIRCUITO';
      st.players[pIdx].tokens[0].location = 'TRACK';
      st.players[pIdx].tokens[0].stepsWalked = 1;
      st.players[pIdx].tokens[0].trackIndex = (seat.salidaIndex + 1) % 60;
      st.players[rivalIdx].tokens[0].prisonState = 'EN_CIRCUITO';
      st.players[rivalIdx].tokens[0].location = 'TRACK';
      st.players[rivalIdx].tokens[0].trackIndex = targetTrack;
      st.players[rivalIdx].tokens[0].stepsWalked = (targetTrack - rivalSeat.salidaIndex + 60) % 60;
      const r = resolveDiceRoll(st, [3, 2]);
      const capMove = r.nextState.legalMoves.find((m) => m.willCaptureTokenIds.includes(st.players[rivalIdx].tokens[0].id));
      assert.ok(capMove, `${color} debe detectar captura legal en casilla ${targetTrack}`);
      const res = applyMoveOption(r.nextState, capMove!);
      assert.equal(res.nextState.players[rivalIdx].tokens[0].location, 'CELDA');
      assert.equal(res.nextState.players[rivalIdx].tokens[0].prisonState, 'ENCARCELADO');
      assert.equal(res.nextState.players[rivalIdx].tokens[0].stepsWalked, -1);
    }
  }
});

console.log(`\nALL ${passed} POLEANA AUDIT TESTS PASSED!`);
