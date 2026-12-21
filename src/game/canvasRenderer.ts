import {
  ALT_SAFE_LANES,
  BIFURCATION_BY_TRACK,
  GRID_COUNT,
  INTERFACE_H,
  INTERFACE_W,
  ROWS,
  SEAT_GEOMETRIES,
  TRACK_GRID_COORDS,
  type ScreenPoint,
  geometricToLogical,
  geometricToScreen,
  getCoordYXForTrackIndex,
  getEscapePathGeomYX,
  getTokenGridPoint,
  getTokenWorldPoint,
  gridToScreen,
  screenToGeometric,
} from './boardGeometry';
import {
  drawInmatePawn,
  drawPolicePawn,
  getPrisonerFacingDirection,
} from './characterPresentation';
import { type CourtyardPose, getCourtyardPrisonerPose } from './courtyardAmbience';
import { COLOR_PALETTE } from './i18n';
import { type ResolvedPalacioTheme, resolvePalacioTheme } from './themes';
import type {
  AltLanePos,
  AltLaneSide,
  GameState,
  GridCoordYX,
  LegalMoveOption,
  PawnFinishId,
  PlayerColor,
  TokenState,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface TokenHopAnimation {
  tokenId: string;
  partnerTokenId?: string;
  isPolice?: boolean;
  seatIndex: 0 | 1 | 2 | 3;
  tokenNumber: number;
  partnerTokenNumber?: number;
  color: PlayerColor;
  pathGeomPointsYX: Array<{ y: number; x: number }>;
  progress: number;
  speedStepsPerSec: number;
  onStep?: (stepIdx: number) => void;
  lastStepIndex: number;
  onComplete: () => void;
}

export interface CaptureFlyAnimation {
  tokenId: string;
  isPolice?: boolean;
  color: PlayerColor;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  progress: number;
}

export interface PendingCaptureVisual {
  tokenId: string;
  isPolice?: boolean;
  seatIndex: 0 | 1 | 2 | 3;
  tokenNumber: number;
  color: PlayerColor;
  fromSteps: number;
}

export interface PoliceInterventionAnimation {
  tokenId: string;
  seatIndex: 0 | 1 | 2 | 3;
  tokenNumber: number;
  color: PlayerColor;
  outboundPathGeomYX: Array<{ y: number; x: number }>;
  returnPathGeomYX: Array<{ y: number; x: number }>;
  phase: 'OUTBOUND' | 'ARREST_HOLD' | 'RETURN';
  progress: number;
  speedStepsPerSec: number;
  arrestHoldTimer: number;
  lastStepIndex: number;
  onStep?: (stepIdx: number) => void;
  onArrestImpact: () => void;
  onComplete: () => void;
}

export interface BoardHitResult {
  type: 'WATCHTOWER' | 'TOKEN' | 'DEST_MOVE';
  tokenId?: string;
  move?: LegalMoveOption;
}

export class LecumberriCanvasRenderer {
  private particles: Particle[] = Array.from({ length: 120 }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 2,
    color: '#38BDF8',
  }));

  private dustMotes = Array.from({ length: 20 }, (_, i) => ({
    x: 340 + ((i * 193) % 660),
    y: 210 + ((i * 131) % 390),
    r: 1.0 + (i % 3) * 0.5,
    speedX: (i % 2 === 0 ? 1 : -1) * (4 + (i % 4) * 1.5),
    speedY: -2 - (i % 3) * 1.5,
    alpha: 0.14 + (i % 4) * 0.04,
  }));

  private callouts: FloatingCallout[] = [];
  private hopAnim: TokenHopAnimation | null = null;
  private policeAnim: PoliceInterventionAnimation | null = null;
  private pendingCaptureVisuals: PendingCaptureVisual[] = [];
  private captureAnims: CaptureFlyAnimation[] = [];
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private time = 0;
  private hoveredCoord: GridCoordYX | null = null;
  private activeTheme: ResolvedPalacioTheme = resolvePalacioTheme();

  public setHoveredCoord(coord: GridCoordYX | null) {
    this.hoveredCoord = coord;
  }

  public isAnimating(): boolean {
    return Boolean(this.hopAnim || this.policeAnim);
  }

  public clearPoliceVisuals() {
    this.policeAnim = null;
    this.pendingCaptureVisuals = this.pendingCaptureVisuals.filter((v) => !v.isPolice);
    this.captureAnims = this.captureAnims.filter((c) => !c.isPolice);
  }

  public triggerCaptureFeedback(
    ix: number,
    iy: number,
    label: string,
    colorHex: string,
    victimFly?: {
      tokenId: string;
      isPolice?: boolean;
      color: PlayerColor;
      startX: number;
      startY: number;
      endX: number;
      endY: number;
    }
  ) {
    this.hitstopTimer = 0.055;
    this.shakeTimer = 0.34;
    this.shakeIntensity = 7;
    this.spawnBurst(ix, iy - 10, colorHex, 24, 180);
    this.spawnBurst(ix, iy - 10, '#F1EDE4', 12, 130);
    this.callouts.push({
      text: label,
      x: ix,
      y: iy - 26,
      life: 0,
      maxLife: 1.15,
      color: colorHex,
    });
    if (victimFly) {
      this.captureAnims.push({ ...victimFly, progress: 0 });
    }
  }

  public triggerPoliceReturn(returnFly: {
    tokenId: string;
    color: PlayerColor;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  }) {
    this.captureAnims.push({
      ...returnFly,
      isPolice: true,
      progress: 0,
    });
  }

  public triggerCallout(ix: number, iy: number, text: string, color: string) {
    this.callouts.push({
      text,
      x: ix,
      y: iy - 22,
      life: 0,
      maxLife: 1.05,
      color,
    });
    this.spawnBurst(ix, iy - 8, color, 14, 110);
  }

  public startPoliceIntervention(params: {
    tokenId: string;
    seatIndex: 0 | 1 | 2 | 3;
    tokenNumber: number;
    color: PlayerColor;
    fromTrackIndex: number;
    stepsCount: number;
    pendingCaptures?: PendingCaptureVisual[];
    onStep?: (stepIdx: number) => void;
    onArrestImpact: () => void;
    onComplete: () => void;
  }) {
    const outboundPathGeomYX: Array<{ y: number; x: number }> = [];
    const totalSteps = Math.max(1, params.stepsCount);
    for (let k = 0; k <= totalSteps; k++) {
      const idx = (params.fromTrackIndex + k) % 60;
      const gp = TRACK_GRID_COORDS[idx];
      outboundPathGeomYX.push({ y: gp.y + 0.5, x: gp.x + 0.5 });
    }
    const returnPathGeomYX = [...outboundPathGeomYX].reverse();

    this.pendingCaptureVisuals = params.pendingCaptures ? [...params.pendingCaptures] : [];
    const startPt = geometricToScreen(outboundPathGeomYX[0].y, outboundPathGeomYX[0].x);
    this.spawnBurst(startPt.x, startPt.y, '#F59E0B', 10, 80);

    this.policeAnim = {
      tokenId: params.tokenId,
      seatIndex: params.seatIndex,
      tokenNumber: params.tokenNumber,
      color: params.color,
      outboundPathGeomYX,
      returnPathGeomYX,
      phase: 'OUTBOUND',
      progress: 0,
      speedStepsPerSec: Math.min(10.5, Math.max(6.8, totalSteps * 1.45)),
      arrestHoldTimer: 0.28,
      lastStepIndex: 0,
      onStep: params.onStep,
      onArrestImpact: params.onArrestImpact,
      onComplete: params.onComplete,
    };
  }

  public startTokenHop(params: {
    tokenId: string;
    partnerTokenId?: string;
    isPolice?: boolean;
    fromTrackIndex?: number | null;
    stepsCount?: number;
    seatIndex: 0 | 1 | 2 | 3;
    tokenNumber: number;
    partnerTokenNumber?: number;
    color: PlayerColor;
    fromSteps: number;
    toSteps: number;
    fromAltLane: AltLanePos | null;
    toAltLane: AltLanePos | null;
    isEscape: boolean;
    pendingCaptures?: PendingCaptureVisual[];
    onStep?: (stepIdx: number) => void;
    onComplete: () => void;
  }) {
    this.pendingCaptureVisuals = params.pendingCaptures ? [...params.pendingCaptures] : [];
    const pathGeomPointsYX: Array<{ y: number; x: number }> = [];
    const pushTileCenter = (gp: { y: number; x: number }) => {
      pathGeomPointsYX.push({ y: gp.y + 0.5, x: gp.x + 0.5 });
    };

    if (params.isEscape) {
      const livePose = getCourtyardPrisonerPose(params.seatIndex, params.tokenNumber, this.time);
      pathGeomPointsYX.push(
        ...getEscapePathGeomYX(
          params.seatIndex,
          params.tokenNumber,
          params.toSteps,
          livePose.geomYX
        )
      );
    } else if (params.isPolice && params.fromTrackIndex !== undefined && params.fromTrackIndex !== null) {
      const stepCount = params.stepsCount ?? ((params.toSteps - params.fromSteps + 60) % 60);
      for (let k = 0; k <= stepCount; k++) {
        const idx = (params.fromTrackIndex + k) % 60;
        pushTileCenter(TRACK_GRID_COORDS[idx]);
      }
    } else if (params.toAltLane) {
      const startSlot =
        params.fromAltLane && params.fromAltLane.side === params.toAltLane.side
          ? params.fromAltLane.slot
          : 0;
      if (!params.fromAltLane) {
        const laneSpec = ALT_SAFE_LANES[params.toAltLane.side];
        const seatSalida = SEAT_GEOMETRIES[params.seatIndex].salidaIndex;
        const bifStep = (laneSpec.bifurcationTrackIdx - seatSalida + 60) % 60;
        for (let s = params.fromSteps; s <= bifStep; s++) {
          pushTileCenter(getTokenGridPoint(params.seatIndex, params.tokenNumber, s, null));
        }
      }
      for (let slot = startSlot; slot <= params.toAltLane.slot; slot++) {
        pushTileCenter(
          getTokenGridPoint(params.seatIndex, params.tokenNumber, params.toSteps, {
            side: params.toAltLane.side,
            slot,
          })
        );
      }
    } else if (params.fromAltLane) {
      const laneSpec = ALT_SAFE_LANES[params.fromAltLane.side];
      for (let slot = params.fromAltLane.slot; slot < laneSpec.coordsYX.length; slot++) {
        pushTileCenter(
          getTokenGridPoint(params.seatIndex, params.tokenNumber, params.fromSteps, {
            side: params.fromAltLane.side,
            slot,
          })
        );
      }
      const seatSalida = SEAT_GEOMETRIES[params.seatIndex].salidaIndex;
      const convStep = ((laneSpec.bifurcationTrackIdx - seatSalida + 60) % 60) + 5;
      for (let s = convStep; s <= params.toSteps; s++) {
        pushTileCenter(getTokenGridPoint(params.seatIndex, params.tokenNumber, s, null));
      }
    } else {
      for (let s = params.fromSteps; s <= params.toSteps; s++) {
        pushTileCenter(
          getTokenGridPoint(params.seatIndex, params.tokenNumber, s, null, Boolean(params.isPolice))
        );
      }
    }

    if (pathGeomPointsYX.length < 2) {
      pushTileCenter(
        getTokenGridPoint(
          params.seatIndex,
          params.tokenNumber,
          params.toSteps,
          params.toAltLane,
          Boolean(params.isPolice)
        )
      );
    }

    this.hopAnim = {
      tokenId: params.tokenId,
      partnerTokenId: params.partnerTokenId,
      isPolice: params.isPolice,
      seatIndex: params.seatIndex,
      tokenNumber: params.tokenNumber,
      partnerTokenNumber: params.partnerTokenNumber,
      color: params.color,
      pathGeomPointsYX,
      progress: 0,
      speedStepsPerSec: params.isEscape
        ? 5.8
        : Math.min(11, Math.max(7.2, pathGeomPointsYX.length * 1.4)),
      onStep: params.onStep,
      lastStepIndex: 0,
      onComplete: params.onComplete,
    };
  }

  private spawnBurst(x: number, y: number, color: string, count: number, maxSpeed: number) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * maxSpeed;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.32;
        p.size = 1.8 + Math.random() * 2.6;
        p.color = color;
        spawned++;
      }
    }
  }

  public update(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    for (const m of this.dustMotes) {
      m.x += m.speedX * dt;
      m.y += m.speedY * dt;
      if (m.x < 330) m.x = 1010;
      if (m.x > 1010) m.x = 330;
      if (m.y < 200) m.y = 610;
      if (m.y > 610) m.y = 200;
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }

    this.callouts = this.callouts.filter((c) => {
      c.life += dt;
      c.y -= 22 * dt;
      return c.life < c.maxLife;
    });

    this.captureAnims = this.captureAnims.filter((c) => {
      c.progress += dt * 2.2;
      return c.progress < 1;
    });

    if (this.hopAnim) {
      const h = this.hopAnim;
      const maxProg = Math.max(0, h.pathGeomPointsYX.length - 1);
      h.progress = Math.min(maxProg, h.progress + dt * h.speedStepsPerSec);
      const stepFloor = Math.floor(h.progress);
      if (stepFloor > h.lastStepIndex) {
        h.lastStepIndex = stepFloor;
        const gp = h.pathGeomPointsYX[stepFloor];
        const pt = geometricToScreen(gp.y, gp.x);
        this.spawnBurst(pt.x, pt.y, '#94A3B8', 4, 42);
        h.onStep?.(stepFloor);
      }
      if (h.progress >= maxProg) {
        const cb = h.onComplete;
        this.pendingCaptureVisuals = [];
        this.hopAnim = null;
        cb();
      }
    }

    if (this.policeAnim) {
      const p = this.policeAnim;
      if (p.phase === 'OUTBOUND') {
        const maxProg = Math.max(0, p.outboundPathGeomYX.length - 1);
        p.progress = Math.min(maxProg, p.progress + dt * p.speedStepsPerSec);
        const stepFloor = Math.floor(p.progress);
        if (stepFloor > p.lastStepIndex) {
          p.lastStepIndex = stepFloor;
          const gp = p.outboundPathGeomYX[stepFloor];
          const pt = geometricToScreen(gp.y, gp.x);
          this.spawnBurst(pt.x, pt.y, '#F59E0B', 5, 48);
          p.onStep?.(stepFloor);
        }
        if (p.progress >= maxProg) {
          this.pendingCaptureVisuals = [];
          p.onArrestImpact();
          p.phase = 'ARREST_HOLD';
          p.progress = 0;
          p.lastStepIndex = 0;
          p.arrestHoldTimer = 0.28;
        }
      } else if (p.phase === 'ARREST_HOLD') {
        p.arrestHoldTimer -= dt;
        if (p.arrestHoldTimer <= 0) {
          p.phase = 'RETURN';
          p.progress = 0;
          p.lastStepIndex = 0;
          const retStart = p.returnPathGeomYX[0];
          const pt = geometricToScreen(retStart.y, retStart.x);
          this.spawnBurst(pt.x, pt.y, '#F59E0B', 6, 54);
        }
      } else if (p.phase === 'RETURN') {
        const maxProg = Math.max(0, p.returnPathGeomYX.length - 1);
        p.progress = Math.min(maxProg, p.progress + dt * p.speedStepsPerSec);
        const stepFloor = Math.floor(p.progress);
        if (stepFloor > p.lastStepIndex) {
          p.lastStepIndex = stepFloor;
          const gp = p.returnPathGeomYX[stepFloor];
          const pt = geometricToScreen(gp.y, gp.x);
          this.spawnBurst(pt.x, pt.y, '#94A3B8', 4, 42);
          p.onStep?.(stepFloor);
        }
        if (p.progress >= maxProg) {
          const homeGp = p.returnPathGeomYX[maxProg];
          const homePt = geometricToScreen(homeGp.y, homeGp.x);
          this.spawnBurst(homePt.x, homePt.y, '#F59E0B', 10, 75);
          const cb = p.onComplete;
          this.policeAnim = null;
          cb();
        }
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    pixelW: number,
    pixelH: number,
    state: GameState,
    options?: {
      showCoordinates?: boolean;
      theme?: ResolvedPalacioTheme;
    }
  ) {
    const showCoordinates = options?.showCoordinates ?? true;
    this.activeTheme = options?.theme ?? resolvePalacioTheme();
    const sx = pixelW / INTERFACE_W;
    const sy = pixelH / INTERFACE_H;

    ctx.save();
    ctx.clearRect(0, 0, pixelW, pixelH);
    ctx.scale(sx, sy);

    if (this.shakeTimer > 0) {
      const mag = (this.shakeTimer / 0.34) * this.shakeIntensity;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    this.drawBoardTextureOverlay(ctx);
    this.drawRepairedBoardSurface(ctx);
    if (this.activeTheme.boardSkin === 'navidad') this.drawSnow(ctx);
    this.drawTurnIndicators(ctx, state);
    if (showCoordinates) {
      this.drawCoordinateMatrixOverlay(ctx);
    }
    this.drawMovePathPreview(ctx, state);
    this.drawPrisonerFigurines(ctx, state);
    if (showCoordinates) {
      this.drawCoordinateInspectorOverlay(ctx, state);
    }
    this.drawAmbientMotes(ctx);
    this.drawParticlesAndCallouts(ctx);

    ctx.restore();
  }


  /**
   * La imagen de Daniel va sembrada bajo la malla; esta capa corrige lo que el
   * arte trae mal según COORDENADAS-Y-RUTA-POLEANA.md: tapa las 4 escaleras
   * moradas inventadas (no son garitas ni entradas/salidas) y el peón quemado,
   * y dibuja las 4 zonas seguras 1..7 completas (2..6 desplazadas media casilla),
   * que en el arte faltan a izquierda y derecha.
   */

  /**
   * Skin Navidad 100% código: el mapa lo dibuja el motor desde ROWS y
   * ALT_SAFE_LANES (COORDENADAS-Y-RUTA-POLEANA.md), exacto casilla por casilla.
   * La imagen solo aporta el ambiente; ninguna casilla viene del arte.
   */

  private drawSnow(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const x = ((i * 173.3 + this.time * (14 + (i % 5) * 6)) % INTERFACE_W);
      const y = ((i * 97.7 + this.time * (26 + (i % 7) * 7)) % INTERFACE_H);
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draws a 5-point star centered at (cx, cy) using pure path lines (safe across WebView/APK fonts).
   */
  private drawStarPath(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    verticalSquash = 0.72
  ) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r * verticalSquash;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /**
   * Text rotation per side/team from RECORRIDO-COORDENADAS-POLEANA.md:
   *  - Azul (left):      +90 deg (top-to-bottom)
   *  - Rojo (bottom):      0 deg (left-to-right)
   *  - Amarillo (right): -90 deg (bottom-to-top)
   *  - Verde (top):      180 deg (right-to-left, de cabeza)
   */
  private getOrientationAngleForSide(side: AltLaneSide | PlayerColor): number {
    switch (side) {
      case 'left':
      case 'blue':
        return Math.PI / 2;
      case 'bottom':
      case 'red':
        return 0;
      case 'right':
      case 'yellow':
        return -Math.PI / 2;
      case 'top':
      case 'green':
        return Math.PI;
    }
  }

  private getPerimeterOrientationAngle(trackIndex: number): number {
    const q = Math.floor(trackIndex / 15);
    if (q === 0) return Math.PI / 2; // left / blue
    if (q === 1) return 0; // bottom / red
    if (q === 2) return -Math.PI / 2; // right / yellow
    return Math.PI; // top / green
  }

  /**
   * Authoritative coordinate-driven 2.5D board surface rendered strictly from ROWS,
   * ALT_SAFE_LANES, and SEAT_GEOMETRIES.metaCoordYX, harmonized visually into the
   * Lecumberri 1950 architectural backdrop (weathered stone, aged painted enamel,
   * courtyard concrete blending, lantern spills, and ambient occlusion shadows).
   */
  private drawRepairedBoardSurface(ctx: CanvasRenderingContext2D) {
    const isNavidad = this.activeTheme.boardSkin === 'navidad';
    const laneColorBySide: Record<AltLaneSide, PlayerColor> = {
      left: 'blue',
      bottom: 'red',
      right: 'yellow',
      top: 'green',
    };

    // Harmonized aged-enamel / mineral-pigment palettes so tiles belong to the 1950
    // Lecumberri diorama while active pawns and legal highlights still pop crisply.
    const tilePalette: Record<PlayerColor, { top: string; bot: string; skirt: string; border: string; light: string }> =
      isNavidad
        ? {
            blue: { top: '#2E78AF', bot: '#1B507A', skirt: '#10334F', border: '#60A5FA', light: '#BAE6FD' },
            red: { top: '#B6363E', bot: '#7D2027', skirt: '#501217', border: '#F87171', light: '#FECACA' },
            yellow: { top: '#D4A22B', bot: '#9B7017', skirt: '#694A0D', border: '#FBBF24', light: '#FEF08A' },
            green: { top: '#287F54', bot: '#185436', skirt: '#0F3623', border: '#4ADE80', light: '#BBF7D0' },
          }
        : {
            blue: { top: '#2D7DB2', bot: '#1B5278', skirt: '#113752', border: '#5599C6', light: '#C8DFEE' },
            red: { top: '#B83D36', bot: '#822520', skirt: '#551613', border: '#D46B64', light: '#E9C5C2' },
            yellow: { top: '#D6A42A', bot: '#A37717', skirt: '#6E4E0C', border: '#E4BF5A', light: '#F3E3B3' },
            green: { top: '#2F8A56', bot: '#1D5E39', skirt: '#123D24', border: '#5BB07E', light: '#C4E0CE' },
          };

    const laneTintByColor: Record<PlayerColor, [string, string, string]> = isNavidad
      ? {
          blue: ['#C9DCEB', '#A9C2D6', '#5E8AB0'],
          red: ['#E1CBCB', '#CBB0B0', '#B06568'],
          yellow: ['#E2DBBD', '#CBC09A', '#B29648'],
          green: ['#C6DCCE', '#A8C4B2', '#56946F'],
        }
      : {
          blue: ['#CDD9E2', '#B1C2D0', '#4A7A9D'],
          red: ['#E0CBC5', '#C8ACA4', '#A2534D'],
          yellow: ['#E3D8B2', '#CBBB8B', '#AD8B38'],
          green: ['#CAD8CB', '#AEC1B0', '#4E825E'],
        };

    // Deterministic lightweight PRNG helper for repeatable stone weathering
    const pseudo = (seed: number) => {
      const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
      return s - Math.floor(s);
    };

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. In Clasico only, dissolve the burned-in blue pawn above (0,6) and the 4 neon
    //    purple stair sockets into the courtyard concrete using feathered directional washes,
    //    faint flagstone joints, and organic stone grain (zero hard oval stickers).
    if (!isNavidad) {
      ctx.save();
      const pawnGrad = ctx.createRadialGradient(598, 150, 5, 598, 150, 21);
      pawnGrad.addColorStop(0, 'rgba(164, 118, 70, 0.98)');
      pawnGrad.addColorStop(0.55, 'rgba(148, 106, 66, 0.92)');
      pawnGrad.addColorStop(1, 'rgba(128, 92, 60, 0)');
      ctx.fillStyle = pawnGrad;
      ctx.beginPath();
      ctx.ellipse(598, 150, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Match left shadow / right golden glow of the archway behind the erased pawn
      const pawnLR = ctx.createLinearGradient(580, 150, 616, 150);
      pawnLR.addColorStop(0, 'rgba(72, 54, 42, 0.55)');
      pawnLR.addColorStop(0.5, 'rgba(165, 118, 66, 0)');
      pawnLR.addColorStop(1, 'rgba(204, 128, 66, 0.52)');
      ctx.fillStyle = pawnLR;
      ctx.beginPath();
      ctx.ellipse(598, 150, 19, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Exact measured purple-pixel bounds on 1344x756 BOARD_CLASICO_DATA_URI:
      //  TL: x=[496..559] y=[286..347], TR: x=[782..843] y=[287..346]
      //  BL: x=[480..547] y=[451..511], BR: x=[809..883] y=[448..506]
      const purpleStairPatches: Array<{
        cx: number;
        cy: number;
        rx: number;
        ry: number;
        litRgb: string;
        midRgb: string;
        shadowRgb: string;
        fenceSide: 'left' | 'right';
        seed: number;
      }> = [
        {
          cx: 527.5,
          cy: 316.5,
          rx: 56,
          ry: 47,
          litRgb: '142, 114, 98',
          midRgb: '112, 90, 78',
          shadowRgb: '68, 52, 46',
          fenceSide: 'left',
          seed: 11,
        },
        {
          cx: 812.5,
          cy: 316.5,
          rx: 56,
          ry: 47,
          litRgb: '164, 132, 112',
          midRgb: '126, 98, 82',
          shadowRgb: '78, 58, 48',
          fenceSide: 'right',
          seed: 23,
        },
        {
          cx: 513.5,
          cy: 481.0,
          rx: 58,
          ry: 47,
          litRgb: '154, 116, 98',
          midRgb: '110, 86, 76',
          shadowRgb: '56, 44, 38',
          fenceSide: 'left',
          seed: 37,
        },
        {
          cx: 846.0,
          cy: 477.0,
          rx: 63,
          ry: 46,
          litRgb: '168, 128, 102',
          midRgb: '116, 88, 72',
          shadowRgb: '62, 46, 38',
          fenceSide: 'right',
          seed: 53,
        },
      ];
      for (const p of purpleStairPatches) {
        ctx.save();
        // A) Solid concrete core spanning 100% of purple bounds, feathering cleanly out to alpha 0
        ctx.save();
        ctx.translate(p.cx, p.cy);
        ctx.scale(p.rx, p.ry);
        const feather = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        feather.addColorStop(0, `rgba(${p.litRgb}, 1)`);
        feather.addColorStop(0.68, `rgba(${p.midRgb}, 1)`);
        feather.addColorStop(0.84, `rgba(${p.midRgb}, 0.96)`);
        feather.addColorStop(0.94, `rgba(${p.shadowRgb}, 0.52)`);
        feather.addColorStop(1, `rgba(${p.shadowRgb}, 0)`);
        ctx.fillStyle = feather;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // B) Directional courtyard lighting wash (darker near fence, warmer toward watchtower)
        const dirGrad =
          p.fenceSide === 'left'
            ? ctx.createLinearGradient(p.cx - p.rx * 0.9, p.cy, p.cx + p.rx * 0.85, p.cy)
            : ctx.createLinearGradient(p.cx + p.rx * 0.9, p.cy, p.cx - p.rx * 0.85, p.cy);
        dirGrad.addColorStop(0, `rgba(${p.shadowRgb}, 0.58)`);
        dirGrad.addColorStop(0.45, `rgba(${p.midRgb}, 0.08)`);
        dirGrad.addColorStop(1, `rgba(${p.litRgb}, 0.28)`);
        ctx.fillStyle = dirGrad;
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx * 0.88, p.ry * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();

        // C) Faint perspective flagstone mortar cracks matching the courtyard floor
        ctx.strokeStyle = 'rgba(34, 24, 18, 0.26)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(p.cx - p.rx * 0.65, p.cy - 6);
        ctx.lineTo(p.cx + p.rx * 0.65, p.cy - 2);
        ctx.moveTo(p.cx - p.rx * 0.55, p.cy + 14);
        ctx.lineTo(p.cx + p.rx * 0.58, p.cy + 11);
        ctx.moveTo(p.cx - 8, p.cy - p.ry * 0.6);
        ctx.lineTo(p.cx + 5, p.cy + p.ry * 0.58);
        ctx.stroke();

        // D) Organic stone mineral grain & subtle dust mottling
        for (let i = 0; i < 24; i++) {
          const ang = pseudo(p.seed + i * 3.1) * Math.PI * 2;
          const dist = Math.sqrt(pseudo(p.seed + i * 7.7)) * 0.72;
          const sx = p.cx + Math.cos(ang) * p.rx * dist;
          const sy = p.cy + Math.sin(ang) * p.ry * dist;
          const r = 2 + pseudo(p.seed + i * 11.3) * 6;
          ctx.fillStyle =
            i % 3 === 0 ? 'rgba(240, 212, 182, 0.10)' : 'rgba(28, 19, 13, 0.13)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, r, r * 0.55, ang, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 2. Opaque 8-piece weathered Lecumberri stone apron covering the entire outer track,
    //    corner bases, and safe-lane zone around the central octagonal courtyard.
    //    Uses perspective flagstone masonry, warm-cool courtyard lighting, and subtle AO
    //    shadows so the board settles naturally into the 1950 diorama.
    const apronOuterPad = [
      geometricToScreen(-0.18, -0.18),
      geometricToScreen(-0.18, 16.18),
      geometricToScreen(16.18, 16.18),
      geometricToScreen(16.18, -0.18),
    ];
    ctx.beginPath();
    ctx.moveTo(apronOuterPad[0].x, apronOuterPad[0].y);
    ctx.lineTo(apronOuterPad[1].x, apronOuterPad[1].y);
    ctx.lineTo(apronOuterPad[2].x, apronOuterPad[2].y);
    ctx.lineTo(apronOuterPad[3].x, apronOuterPad[3].y);
    ctx.closePath();
    ctx.fillStyle = isNavidad ? 'rgba(7, 11, 20, 0.48)' : 'rgba(14, 10, 7, 0.52)';
    ctx.fill();

    const apronTop = geometricToScreen(0, 8);
    const apronBot = geometricToScreen(16, 8);
    const apronGrad = ctx.createLinearGradient(apronTop.x, apronTop.y, apronBot.x, apronBot.y);
    if (isNavidad) {
      apronGrad.addColorStop(0, '#303B4E');
      apronGrad.addColorStop(0.45, '#242E3E');
      apronGrad.addColorStop(1, '#1A2230');
    } else {
      apronGrad.addColorStop(0, '#504235');
      apronGrad.addColorStop(0.45, '#3E3328');
      apronGrad.addColorStop(1, '#2E261E');
    }

    const apronStrips: Array<[number, number, number, number]> = [
      [0, 0, 3.05, 16], // top band
      [12.95, 0, 16, 16], // bottom band
      [3.05, 0, 12.95, 3.05], // left band
      [3.05, 12.95, 12.95, 16], // right band
    ];
    for (const [y0, x0, y1, x1] of apronStrips) {
      this.drawGridQuadYX(ctx, y0, x0, y1, x1);
      ctx.fillStyle = apronGrad;
      ctx.fill();
    }
    const apronTriangles: Array<Array<[number, number]>> = [
      [[3.05, 3.05], [3.05, 5.42], [5.42, 3.05]], // TL
      [[3.05, 12.95], [3.05, 10.58], [5.42, 12.95]], // TR
      [[12.95, 12.95], [12.95, 10.65], [10.65, 12.95]], // BR
      [[12.95, 3.05], [12.95, 5.35], [10.65, 3.05]], // BL
    ];
    for (const tri of apronTriangles) {
      const a = geometricToScreen(tri[0][0], tri[0][1]);
      const b = geometricToScreen(tri[1][0], tri[1][1]);
      const c = geometricToScreen(tri[2][0], tri[2][1]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.closePath();
      ctx.fillStyle = apronGrad;
      ctx.fill();
    }

    // Perspective flagstone masonry variation & subtle mortar joints inside the apron
    const octRim: Array<[number, number]> = [
      [3.05, 5.42],
      [3.05, 10.58],
      [5.42, 12.95],
      [10.65, 12.95],
      [12.95, 10.65],
      [12.95, 5.35],
      [10.65, 3.05],
      [5.42, 3.05],
    ];
    const inApronZone = (gy: number, gx: number): boolean => {
      const pointInApron = (py: number, px: number): boolean => {
        if (py <= 3.05 || py >= 12.95 || px <= 3.05 || px >= 12.95) return true;
        if (py + px <= 8.47) return true; // TL triangle
        if (py + (16 - px) <= 8.47) return true; // TR triangle
        if (16 - py + (16 - px) <= 8.3) return true; // BR triangle
        if (16 - py + px <= 8.3) return true; // BL triangle
        return false;
      };
      return (
        pointInApron(gy, gx) &&
        pointInApron(gy, gx + 1) &&
        pointInApron(gy + 1, gx + 1) &&
        pointInApron(gy + 1, gx)
      );
    };
    for (let gy = 0; gy < GRID_COUNT; gy++) {
      for (let gx = 0; gx < GRID_COUNT; gx++) {
        if (!inApronZone(gy, gx)) continue;
        const r = pseudo(gy * 31 + gx * 17 + 7);
        if (r > 0.36) {
          this.drawGridQuadYX(ctx, gy, gx, gy + 1, gx + 1);
          const shade = (r - 0.5) * (isNavidad ? 0.1 : 0.12);
          ctx.fillStyle =
            shade >= 0
              ? isNavidad
                ? `rgba(210, 228, 248, ${shade.toFixed(3)})`
                : `rgba(232, 198, 152, ${shade.toFixed(3)})`
              : `rgba(12, 10, 8, ${(-shade * 1.45).toFixed(3)})`;
          ctx.fill();
        }
        // Subtle weathered mortar outline around apron flagstones
        this.drawGridQuadYX(ctx, gy, gx, gy + 1, gx + 1);
        ctx.strokeStyle = isNavidad ? 'rgba(10, 15, 26, 0.38)' : 'rgba(18, 13, 9, 0.42)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Fine stone grain speck in empty corner/margin flagstones
        const cell = ROWS[gy][gx];
        if (
          cell.kind !== 'PERIMETER' &&
          cell.kind !== 'BASE_CELL' &&
          cell.kind !== 'ALT_SAFE_LANE'
        ) {
          const cPt = geometricToScreen(gy + 0.5, gx + 0.5);
          ctx.fillStyle = isNavidad ? 'rgba(226, 232, 240, 0.08)' : 'rgba(224, 192, 148, 0.07)';
          ctx.beginPath();
          ctx.ellipse(cPt.x, cPt.y, 6 + r * 6, 3 + r * 2.5, r * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Warm archway spill on the top edge & soft side-wall shadows across the apron
    const gatePt = geometricToScreen(0.5, 8);
    const gateGlow = ctx.createRadialGradient(gatePt.x, gatePt.y, 18, gatePt.x, gatePt.y, 290);
    gateGlow.addColorStop(0, isNavidad ? 'rgba(255, 206, 128, 0.20)' : 'rgba(255, 198, 118, 0.24)');
    gateGlow.addColorStop(0.55, isNavidad ? 'rgba(255, 190, 110, 0.08)' : 'rgba(220, 160, 92, 0.10)');
    gateGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gateGlow;
    this.drawGridQuadYX(ctx, 0, 0, 3.05, 16);
    ctx.fill();

    // Subtle snow dusting along top/side outer margins in Navidad skin
    if (isNavidad) {
      for (let i = 0; i < 42; i++) {
        const edge = i % 4;
        const t = pseudo(i * 19.3 + 5);
        const depthIn = pseudo(i * 41.7) * 0.28;
        let sy = 0;
        let sx = 0;
        if (edge === 0) {
          sy = 0.04 + depthIn;
          sx = t * 16;
        } else if (edge === 1) {
          sy = t * 16;
          sx = 0.04 + depthIn;
        } else if (edge === 2) {
          sy = t * 16;
          sx = 15.96 - depthIn;
        } else {
          sy = 15.96 - depthIn;
          sx = t * 16;
        }
        const sp = geometricToScreen(sy, sx);
        ctx.fillStyle = `rgba(241, 245, 249, ${(0.12 + pseudo(i * 9.2) * 0.18).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 10 + t * 14, 3.5 + t * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3D beveled stone outer curb & carved inner octagon stone rim
    this.drawGridQuadYX(ctx, 0, 0, 16, 16);
    ctx.strokeStyle = isNavidad ? 'rgba(10, 14, 24, 0.85)' : 'rgba(20, 14, 10, 0.88)';
    ctx.lineWidth = 3.0;
    ctx.stroke();
    this.drawGridQuadYX(ctx, 0.03, 0.03, 15.97, 15.97);
    ctx.strokeStyle = isNavidad ? 'rgba(191, 219, 254, 0.25)' : 'rgba(218, 184, 134, 0.24)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    const traceOctRim = () => {
      ctx.beginPath();
      octRim.forEach(([yy, xx], idx) => {
        const pt = geometricToScreen(yy, xx);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
    };
    traceOctRim();
    ctx.strokeStyle = isNavidad ? 'rgba(8, 12, 22, 0.72)' : 'rgba(18, 12, 8, 0.78)';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    traceOctRim();
    ctx.strokeStyle = isNavidad ? 'rgba(100, 116, 139, 0.55)' : 'rgba(128, 104, 78, 0.62)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    traceOctRim();
    ctx.strokeStyle = isNavidad ? 'rgba(226, 232, 240, 0.34)' : 'rgba(226, 192, 140, 0.38)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 3. Collect all 116 playable tiles (60 perimeter + 28 corner base + 28 safe lanes)
    type DrawTile = {
      sortY: number;
      cy: number;
      cx: number;
      half: number;
      label: string;
      angle: number;
      kind: 'PERIMETER' | 'BASE_CELL' | 'ALT_SAFE_LANE';
      color: PlayerColor | null;
      isSafeFrame: boolean;
      laneColor: PlayerColor | null;
    };

    const tiles: DrawTile[] = [];
    for (let y = 0; y < GRID_COUNT; y++) {
      for (let x = 0; x < GRID_COUNT; x++) {
        const cell = ROWS[y][x];
        if (cell.kind === 'PERIMETER' && cell.trackIndex !== null) {
          tiles.push({
            sortY: cell.centerY,
            cy: cell.centerY,
            cx: cell.centerX,
            half: 0.455,
            label: cell.label,
            angle: this.getPerimeterOrientationAngle(cell.trackIndex),
            kind: 'PERIMETER',
            color: cell.color,
            isSafeFrame: cell.isSafe && cell.color !== null,
            laneColor: null,
          });
        } else if (cell.kind === 'BASE_CELL' && cell.color) {
          tiles.push({
            sortY: cell.centerY,
            cy: cell.centerY,
            cx: cell.centerX,
            half: 0.45,
            label: cell.label,
            angle: this.getOrientationAngleForSide(cell.color),
            kind: 'BASE_CELL',
            color: cell.color,
            isSafeFrame: false,
            laneColor: null,
          });
        } else if (cell.kind === 'ALT_SAFE_LANE' && cell.altLane) {
          const laneColor = laneColorBySide[cell.altLane.side];
          tiles.push({
            sortY: cell.centerY,
            cy: cell.centerY,
            cx: cell.centerX,
            half: 0.45,
            label: cell.label,
            angle: this.getOrientationAngleForSide(cell.altLane.side),
            kind: 'ALT_SAFE_LANE',
            color: null,
            isSafeFrame: false,
            laneColor,
          });
        }
      }
    }

    // Back-to-front painter's order so 2.5D stone bevel skirts layer accurately
    tiles.sort((a, b) => a.sortY - b.sortY);

    for (const t of tiles) {
      const y0 = t.cy - t.half;
      const x0 = t.cx - t.half;
      const y1 = t.cy + t.half;
      const x1 = t.cx + t.half;
      const depth = 0.8 + (t.cy / 16) * 0.34;
      const skirtPx = 2.8 * depth;
      const wear = pseudo(t.cy * 29.7 + t.cx * 43.3);

      const p0 = geometricToScreen(y0, x0);
      const p1 = geometricToScreen(y0, x1);
      const p2 = geometricToScreen(y1, x1);
      const p3 = geometricToScreen(y1, x0);

      // Soft contact shadow grounding each tile slab into the stone apron
      ctx.beginPath();
      ctx.moveTo(p3.x - 0.8, p3.y + skirtPx + 1.4);
      ctx.lineTo(p2.x + 1.2, p2.y + skirtPx + 1.4);
      ctx.lineTo(p2.x + 1.2, p2.y + 0.8);
      ctx.lineTo(p3.x - 0.8, p3.y + 0.8);
      ctx.closePath();
      ctx.fillStyle = 'rgba(8, 6, 4, 0.38)';
      ctx.fill();

      // 2.5D front vertical stone skirt
      ctx.beginPath();
      ctx.moveTo(p3.x, p3.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x, p2.y + skirtPx);
      ctx.lineTo(p3.x, p3.y + skirtPx);
      ctx.closePath();
      if (t.color) {
        ctx.fillStyle = tilePalette[t.color].skirt;
      } else if (t.laneColor) {
        ctx.fillStyle = tilePalette[t.laneColor].skirt;
      } else {
        ctx.fillStyle = isNavidad ? '#6D7A89' : '#7D6D53';
      }
      ctx.fill();

      // Top face fill (aged painted enamel / weathered sandstone)
      this.drawGridQuadYX(ctx, y0, x0, y1, x1);
      const grad = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
      if (t.color) {
        const pal = tilePalette[t.color];
        grad.addColorStop(0, pal.top);
        grad.addColorStop(1, pal.bot);
      } else if (t.laneColor) {
        const [topHex, botHex] = laneTintByColor[t.laneColor];
        grad.addColorStop(0, topHex);
        grad.addColorStop(1, botHex);
      } else if (isNavidad) {
        grad.addColorStop(0, '#D4DDE7');
        grad.addColorStop(1, '#AEBAC8');
      } else {
        grad.addColorStop(0, '#E0CFAF');
        grad.addColorStop(1, '#BEA882');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle per-tile stone weathering tint & fine surface wear streak
      const wearAlpha = (wear - 0.5) * 0.08;
      if (Math.abs(wearAlpha) > 0.012) {
        this.drawGridQuadYX(ctx, y0, x0, y1, x1);
        ctx.fillStyle =
          wearAlpha > 0
            ? `rgba(255, 244, 220, ${wearAlpha.toFixed(3)})`
            : `rgba(24, 18, 12, ${(-wearAlpha * 1.25).toFixed(3)})`;
        ctx.fill();
      }

      // Outer carved mortar border
      this.drawGridQuadYX(ctx, y0, x0, y1, x1);
      ctx.strokeStyle = t.laneColor
        ? laneTintByColor[t.laneColor][2]
        : isNavidad && !t.color
          ? 'rgba(71, 85, 105, 0.85)'
          : 'rgba(28, 22, 16, 0.78)';
      ctx.lineWidth = t.laneColor ? 1.45 : t.isSafeFrame ? 1.3 : 1.0;
      ctx.stroke();

      // Inner bevel highlight (or recessed double-line frame for colored 9 / X / 3 safe tiles)
      if (t.isSafeFrame) {
        this.drawGridQuadYX(ctx, y0 + 0.08, x0 + 0.08, y1 - 0.08, x1 - 0.08);
        ctx.strokeStyle =
          t.color === 'yellow' ? 'rgba(42, 28, 6, 0.48)' : 'rgba(255, 248, 230, 0.44)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + 0.65);
        ctx.lineTo(p1.x, p1.y + 0.65);
        ctx.strokeStyle = isNavidad
          ? 'rgba(241, 245, 249, 0.50)'
          : 'rgba(255, 244, 220, 0.28)';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      // Rotated engraved numeral/label
      const pt = geometricToScreen(t.cy, t.cx);
      const isTwoDigit = t.label.length >= 2;
      const fontSize = (isTwoDigit ? 11.4 : 13.6) * depth;
      const isYellowTile = t.color === 'yellow';
      const textFill = t.color
        ? isYellowTile
          ? '#241904'
          : '#F7F2E7'
        : t.laneColor
          ? '#231D17'
          : '#2B2117';
      const textOutline = t.color
        ? isYellowTile
          ? 'rgba(254, 243, 199, 0.52)'
          : 'rgba(18, 14, 10, 0.68)'
        : 'rgba(255, 248, 232, 0.30)';

      ctx.save();
      ctx.translate(pt.x, pt.y + 0.3);
      ctx.rotate(t.angle);
      ctx.font = `900 ${fontSize.toFixed(1)}px "JetBrains Mono", monospace`;
      ctx.strokeStyle = textOutline;
      ctx.lineWidth = t.color ? 1.7 : 0.9;
      ctx.strokeText(t.label, 0, 0);
      ctx.fillStyle = textFill;
      ctx.fillText(t.label, 0, 0);
      ctx.restore();
    }

    // 4. Unified scene atmospheric lighting over the board (lantern glow + wall corner AO)
    ctx.save();
    // Warm watchtower / Christmas tree radial light spill across the inner safe lanes
    const centerGlow = ctx.createRadialGradient(672, 345, 65, 672, 390, 560);
    centerGlow.addColorStop(0, isNavidad ? 'rgba(255, 214, 138, 0.14)' : 'rgba(255, 200, 122, 0.12)');
    centerGlow.addColorStop(0.55, isNavidad ? 'rgba(255, 198, 118, 0.05)' : 'rgba(220, 165, 98, 0.05)');
    centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = centerGlow;
    this.drawGridQuadYX(ctx, 0, 0, 16, 16);
    ctx.fill();

    // Subtle corner ambient occlusion tucking the 4 corners into the Lecumberri walls
    const aoCorners: Array<[number, number, number]> = [
      [0, 0, 210],
      [0, 16, 210],
      [16, 0, 250],
      [16, 16, 250],
    ];
    for (const [cy, cx, rad] of aoCorners) {
      const cp = geometricToScreen(cy, cx);
      const ao = ctx.createRadialGradient(cp.x, cp.y, 12, cp.x, cp.y, rad);
      ao.addColorStop(0, isNavidad ? 'rgba(8, 12, 24, 0.34)' : 'rgba(16, 10, 6, 0.34)');
      ao.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ao;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Draw 4 aged-bronze META medallions grounded onto the courtyard corners
    const seatOrder: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];
    for (const seatIdx of seatOrder) {
      const seat = SEAT_GEOMETRIES[seatIdx];
      const pal = tilePalette[seat.color];
      const pt = geometricToScreen(seat.metaCoordYX.y, seat.metaCoordYX.x);
      const depth = 0.86 + (seat.metaCoordYX.y / 16) * 0.24;
      const rx = 28 * depth;
      const ry = 16.5 * depth;
      // Offset drop shadow slightly outward away from the central watchtower / tree
      const shadowDx = pt.x < 672 ? -2.2 : 2.2;
      const shadowDy = (pt.y < 390 ? 4.4 : 6.0) * depth;

      // Grounded soft ambient shadow
      const shGrad = ctx.createRadialGradient(
        pt.x + shadowDx,
        pt.y + shadowDy,
        rx * 0.25,
        pt.x + shadowDx,
        pt.y + shadowDy,
        rx * 1.18
      );
      shGrad.addColorStop(0, 'rgba(10, 7, 4, 0.56)');
      shGrad.addColorStop(0.75, 'rgba(10, 7, 4, 0.32)');
      shGrad.addColorStop(1, 'rgba(10, 7, 4, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(pt.x + shadowDx, pt.y + shadowDy, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D oxidized bronze / team-enamel outer rim skirt
      ctx.fillStyle = pal.skirt;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 3.6 * depth, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top harmonized team enamel ring
      const ringGrad = ctx.createLinearGradient(pt.x, pt.y - ry, pt.x, pt.y + ry);
      ringGrad.addColorStop(0, pal.top);
      ringGrad.addColorStop(1, pal.bot);
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Antique brushed bronze/brass inner medallion disc
      const discGrad = ctx.createRadialGradient(
        pt.x - rx * 0.22,
        pt.y - ry * 0.28,
        1.5,
        pt.x,
        pt.y,
        rx * 0.78
      );
      discGrad.addColorStop(0, '#F7DF94');
      discGrad.addColorStop(0.55, '#B87A24');
      discGrad.addColorStop(1, '#613810');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 238, 190, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Crisp 5-point antique metallic star
      this.drawStarPath(ctx, pt.x, pt.y - 0.5, rx * 0.44, rx * 0.19, 0.62);
      ctx.fillStyle = '#FBF1D2';
      ctx.fill();
      ctx.strokeStyle = '#5E340E';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawBoardTextureOverlay(ctx: CanvasRenderingContext2D) {
    const texId = this.activeTheme.textureId;
    ctx.save();
    this.drawGridQuadYX(ctx, 0, 0, GRID_COUNT, GRID_COUNT);
    if (typeof ctx.clip === 'function') {
      ctx.clip();
    }

    if (texId === 'stone') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      for (let y = 1; y < GRID_COUNT; y += 2) {
        const a = geometricToScreen(y, 0);
        const b = geometricToScreen(y, GRID_COUNT);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (texId === 'iron') {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.08)';
      ctx.lineWidth = 0.9;
      for (let k = -GRID_COUNT; k <= GRID_COUNT * 2; k += 1.2) {
        const a = geometricToScreen(0, k);
        const b = geometricToScreen(GRID_COUNT, k - 8);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (texId === 'wood') {
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.14)';
      ctx.lineWidth = 1.1;
      for (let x = 0.5; x < GRID_COUNT; x += 0.85) {
        const a = geometricToScreen(0, x);
        const b = geometricToScreen(GRID_COUNT, x);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (texId === 'felt') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.06)';
      this.drawGridQuadYX(ctx, 0, 0, GRID_COUNT, GRID_COUNT);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i <= GRID_COUNT; i += 0.5) {
        const h0 = geometricToScreen(i, 0);
        const h1 = geometricToScreen(i, GRID_COUNT);
        ctx.beginPath();
        ctx.moveTo(h0.x, h0.y);
        ctx.lineTo(h1.x, h1.y);
        ctx.stroke();
      }
    } else if (texId === 'blueprint') {
      const wt = gridToScreen(7.5, 7.5);
      ctx.strokeStyle = this.activeTheme.accent;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1.0;
      for (const rad of [65, 125, 190, 255]) {
        ctx.beginPath();
        ctx.ellipse(wt.x, wt.y, rad * 1.18, rad * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * Draws a perspective quad from geometric (y0, x0) .. (y1, x1) in strict (Y, X) order.
   */
  private drawGridQuadYX(
    ctx: CanvasRenderingContext2D,
    y0: number,
    x0: number,
    y1: number,
    x1: number
  ) {
    const p0 = geometricToScreen(y0, x0);
    const p1 = geometricToScreen(y0, x1);
    const p2 = geometricToScreen(y1, x1);
    const p3 = geometricToScreen(y1, x0);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
  }

  private drawTurnIndicators(ctx: CanvasRenderingContext2D, state: GameState) {
    // Central watchtower subtle tap pulse when awaiting human roll
    const isHumanRoll =
      state.phase === 'ESPERANDO_TIRADA' && !state.players[state.currentPlayerIdx]?.isAI;
    if (isHumanRoll) {
      const wt = gridToScreen(7.5, 7.5);
      const pulse = 0.35 + 0.45 * Math.sin(this.time * 4.5);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = this.activeTheme.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(wt.x, wt.y + 8, 40, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active team X pulse when a legal SACAR move is available
    const activePlayer = state.players[state.currentPlayerIdx];
    const canSacar =
      state.phase === 'SELECCIONANDO_REO' &&
      activePlayer &&
      state.legalMoves.some((m) => m.priorityTier === 'SACAR');
    if (activePlayer && canSacar) {
      const seat = SEAT_GEOMETRIES[activePlayer.seatIndex];
      const pal = COLOR_PALETTE[activePlayer.color];
      const pulse = 0.45 + 0.5 * Math.sin(this.time * 6.0);
      ctx.save();
      ctx.globalAlpha = pulse;
      this.drawGridQuadYX(
        ctx,
        seat.salidaCoordYX.y + 0.05,
        seat.salidaCoordYX.x + 0.05,
        seat.salidaCoordYX.y + 0.95,
        seat.salidaCoordYX.x + 0.95
      );
      ctx.strokeStyle = pal.hex;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Projects the 16x16 (Y, X) logical matrix, 0.5 subdivisions, axis indices, team zones,
   * zonas seguras 1..7 desplazadas y casas 1..7 onto the 2.5D board surface.
   */
  private drawCoordinateMatrixOverlay(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 1. 16x16 perspective grid lines aligned strictly to geometric [0..16, 0..16]
    for (let i = 0; i <= GRID_COUNT; i++) {
      const isEdge = i === 0 || i === GRID_COUNT;
      const isTrackBoundary = i === 1 || i === GRID_COUNT - 1;
      const alpha = isEdge ? 0.55 : isTrackBoundary ? 0.34 : 0.16;

      // Horizontal row boundary Y = i (X: 0 -> 16)
      const h0 = geometricToScreen(i, 0);
      const h1 = geometricToScreen(i, GRID_COUNT);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = this.activeTheme.accent;
      ctx.lineWidth = isEdge ? 1.5 : 0.85;
      ctx.beginPath();
      ctx.moveTo(h0.x, h0.y);
      ctx.lineTo(h1.x, h1.y);
      ctx.stroke();

      // Vertical column boundary X = i (Y: 0 -> 16)
      const v0 = geometricToScreen(0, i);
      const v1 = geometricToScreen(GRID_COUNT, i);
      ctx.beginPath();
      ctx.moveTo(v0.x, v0.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Subtle 0.5-unit geometric center ticks along all 4 outer borders
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < GRID_COUNT; i++) {
      const mid = i + 0.5;
      // Top Y=0 tick
      const t0 = geometricToScreen(0, mid);
      const t1 = geometricToScreen(-0.14, mid);
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.stroke();

      // Left X=0 tick
      const l0 = geometricToScreen(mid, 0);
      const l1 = geometricToScreen(mid, -0.14);
      ctx.beginPath();
      ctx.moveTo(l0.x, l0.y);
      ctx.lineTo(l1.x, l1.y);
      ctx.stroke();
    }

    // 3. Perspective axis headers: X columns (0..15) along top, Y rows (0..15) along left
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    const originTag = geometricToScreen(-0.34, -0.52);
    ctx.fillStyle = 'rgba(8, 13, 22, 0.86)';
    ctx.beginPath();
    ctx.roundRect(originTag.x - 16, originTag.y - 7, 32, 14, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.font = '800 7.5px "JetBrains Mono", monospace';
    ctx.fillText('(Y,X)', originTag.x, originTag.y + 0.5);

    for (let x = 0; x < GRID_COUNT; x++) {
      const p = geometricToScreen(-0.30, x + 0.5);
      ctx.fillStyle = 'rgba(8, 13, 22, 0.82)';
      ctx.beginPath();
      ctx.roundRect(p.x - 8, p.y - 6, 16, 12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillText(String(x), p.x, p.y + 0.5);
    }

    for (let y = 0; y < GRID_COUNT; y++) {
      const p = geometricToScreen(y + 0.5, -0.46);
      const depthFont = (7.8 + (y / 16) * 1.1).toFixed(1);
      ctx.fillStyle = 'rgba(8, 13, 22, 0.82)';
      ctx.beginPath();
      ctx.roundRect(p.x - 8.5, p.y - 6, 17, 12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.font = `700 ${depthFont}px "JetBrains Mono", monospace`;
      ctx.fillText(String(y), p.x, p.y + 0.5);
    }

    // 4. Inner Safe Lanes (ALT_SAFE_LANE 1..7) directional bridge lines
    for (const lane of Object.values(ALT_SAFE_LANES)) {
      const bif = getCoordYXForTrackIndex(lane.bifurcationTrackIdx);
      const conv = getCoordYXForTrackIndex(lane.convergenceTrackIdx);
      const pts = [
        gridToScreen(bif.y, bif.x),
        ...lane.centersYX.map((c) => geometricToScreen(c.y, c.x)),
        gridToScreen(conv.y, conv.x),
      ];
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Casa de cada equipo: desde su 9 propio por su zigzag 1..7 (meta al brincar del 7)
    for (const seat of Object.values(SEAT_GEOMETRIES)) {
      const pal = COLOR_PALETTE[seat.color];
      const entry = getCoordYXForTrackIndex(seat.casaEntryIndex);
      const pts = [
        gridToScreen(entry.y, entry.x),
        ...seat.casaCoords.map((gp) => gridToScreen(gp.y, gp.x)),
      ];
      ctx.strokeStyle = `${pal.hex}99`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }

    // 6. Cell-level labels & (Y,X) coordinates centered on active ROWS[y][x] cells
    const salidaSet = new Set(Object.values(SEAT_GEOMETRIES).map((s) => s.salidaIndex));
    const casaEntrySet = new Set(Object.values(SEAT_GEOMETRIES).map((s) => s.casaEntryIndex));

    for (let y = 0; y < GRID_COUNT; y++) {
      for (let x = 0; x < GRID_COUNT; x++) {
        const cell = ROWS[y][x];
        if (cell.kind === 'COURTYARD') continue;

        const c = geometricToScreen(cell.centerY, cell.centerX); // centro real (desplazado en zona segura 2..6)
        const depthScale = 0.88 + (y / 16) * 0.16;

        // Subtle perspective frame per logical cell type
        if (cell.kind === 'ALT_SAFE_LANE') {
          this.drawGridQuadYX(
            ctx,
            cell.centerY - 0.44,
            cell.centerX - 0.44,
            cell.centerY + 0.44,
            cell.centerX + 0.44
          );
          ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.6)';
          ctx.lineWidth = 1.05;
          ctx.stroke();
        } else if (cell.kind === 'BASE_CELL' && cell.color) {
          this.drawGridQuadYX(ctx, y + 0.08, x + 0.08, y + 0.92, x + 0.92);
          ctx.strokeStyle = `${COLOR_PALETTE[cell.color].hex}70`;
          ctx.lineWidth = 0.95;
          ctx.stroke();
        } else if (cell.kind === 'PERIMETER') {
          const isSalida = cell.trackIndex !== null && salidaSet.has(cell.trackIndex);
          const isBif = cell.trackIndex !== null && BIFURCATION_BY_TRACK[cell.trackIndex] !== undefined;
          const isCasaEntry = cell.trackIndex !== null && casaEntrySet.has(cell.trackIndex);
          if (isSalida || isBif || isCasaEntry || cell.color) {
            this.drawGridQuadYX(ctx, y + 0.06, x + 0.06, y + 0.94, x + 0.94);
            ctx.strokeStyle = cell.color
              ? `${COLOR_PALETTE[cell.color].hex}B8`
              : isBif
                ? 'rgba(52, 211, 153, 0.72)'
                : 'rgba(250, 204, 21, 0.72)';
            ctx.lineWidth = isSalida ? 1.45 : 1.05;
            ctx.stroke();
          }
        }

        // Cell label + micro (y,x) text with clean dark halo for high legibility
        const mainText = cell.kind === 'ALT_SAFE_LANE' ? `S${cell.label}` : cell.label;
        const coordText = `${y},${x}`;

        const mainColor =
          cell.kind === 'ALT_SAFE_LANE'
            ? '#6EE7B7'
            : cell.color
              ? COLOR_PALETTE[cell.color].hex
              : '#F1EDE4';

        ctx.strokeStyle = 'rgba(7, 11, 17, 0.9)';
        ctx.lineWidth = 2.4;

        if (mainText) {
          ctx.font = `800 ${(8.4 * depthScale).toFixed(1)}px "JetBrains Mono", monospace`;
          ctx.strokeText(mainText, c.x, c.y - 2.6);
          ctx.fillStyle = mainColor;
          ctx.fillText(mainText, c.x, c.y - 2.6);
        }

        ctx.font = `600 ${(6.4 * depthScale).toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.strokeText(coordText, c.x, c.y + 4.9);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.fillText(coordText, c.x, c.y + 4.9);
      }
    }

    ctx.restore();
  }

  /**
   * Renders live (Y,X) motor linkage: hovered tile highlight + inspector tag and
   * selected/hopping prisoner destination (Y,X) tags directly from LegalMoveOption.toCoordYX.
   */
  private drawCoordinateInspectorOverlay(ctx: CanvasRenderingContext2D, state: GameState) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 1. Live destination (Y,X) badge for selected token moves
    if (state.phase === 'SELECCIONANDO_REO' && state.selectedTokenId) {
      const current = state.players[state.currentPlayerIdx];
      const moves = state.legalMoves.filter((m) => m.tokenId === state.selectedTokenId);
      const seen = new Set<string>();
      for (const m of moves) {
        const tok = current?.tokens.find((t) => t.id === m.tokenId);
        if (!tok || !current) continue;
        const key = `${m.toCoordYX.y}_${m.toCoordYX.x}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const spt = getTokenWorldPoint(
          current.seatIndex,
          tok.tokenNumber,
          m.toSteps,
          0,
          m.toAltLane,
          Boolean(tok.isPolice)
        );
        const tag = `(${m.toCoordYX.y},${m.toCoordYX.x})`;
        ctx.font = '800 8.5px "JetBrains Mono", monospace';
        const w = ctx.measureText(tag).width + 8;
        ctx.fillStyle = 'rgba(8, 13, 22, 0.9)';
        ctx.beginPath();
        ctx.roundRect(spt.x - w / 2, spt.y + 9, w, 13, 3);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.fillText(tag, spt.x, spt.y + 15.5);
      }
    }

    // 2. Live (Y,X) tag under hopping prisoner or active police officer during movement animation
    if (this.hopAnim) {
      const h = this.hopAnim;
      const idx0 = Math.floor(h.progress);
      const idx1 = Math.min(h.pathGeomPointsYX.length - 1, idx0 + 1);
      const frac = h.progress - idx0;
      const gp0 = h.pathGeomPointsYX[idx0];
      const gp1 = h.pathGeomPointsYX[idx1];
      const currGeom = frac >= 0.5 ? gp1 : gp0;
      const currLogical = geometricToLogical(currGeom.y, currGeom.x);
      const p0 = geometricToScreen(gp0.y, gp0.x);
      const p1 = geometricToScreen(gp1.y, gp1.x);
      const ix = p0.x + (p1.x - p0.x) * frac;
      const iy = p0.y + (p1.y - p0.y) * frac;
      const tag = `(${currLogical.y},${currLogical.x})`;
      ctx.font = '800 8.5px "JetBrains Mono", monospace';
      const w = ctx.measureText(tag).width + 8;
      ctx.fillStyle = 'rgba(8, 13, 22, 0.92)';
      ctx.beginPath();
      ctx.roundRect(ix - w / 2, iy + 8, w, 13, 3);
      ctx.fill();
      ctx.strokeStyle = COLOR_PALETTE[h.color].hex;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(tag, ix, iy + 14.5);
    } else if (this.policeAnim) {
      const pa = this.policeAnim;
      const path =
        pa.phase === 'OUTBOUND'
          ? pa.outboundPathGeomYX
          : pa.phase === 'RETURN'
            ? pa.returnPathGeomYX
            : [pa.outboundPathGeomYX[pa.outboundPathGeomYX.length - 1]];
      const idx0 = pa.phase === 'ARREST_HOLD' ? 0 : Math.floor(pa.progress);
      const idx1 = pa.phase === 'ARREST_HOLD' ? 0 : Math.min(path.length - 1, idx0 + 1);
      const frac = pa.phase === 'ARREST_HOLD' ? 0 : pa.progress - idx0;
      const gp0 = path[idx0];
      const gp1 = path[idx1];
      const currGeom = frac >= 0.5 ? gp1 : gp0;
      const currLogical = geometricToLogical(currGeom.y, currGeom.x);
      const p0 = geometricToScreen(gp0.y, gp0.x);
      const p1 = geometricToScreen(gp1.y, gp1.x);
      const ix = p0.x + (p1.x - p0.x) * frac;
      const iy = p0.y + (p1.y - p0.y) * frac;
      const tag = `(${currLogical.y},${currLogical.x})`;
      ctx.font = '800 8.5px "JetBrains Mono", monospace';
      const w = ctx.measureText(tag).width + 8;
      ctx.fillStyle = 'rgba(8, 13, 22, 0.92)';
      ctx.beginPath();
      ctx.roundRect(ix - w / 2, iy + 8, w, 13, 3);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.fillText(tag, ix, iy + 14.5);
    }

    // 3. Hovered cell perspective quad + exact (Y,X) / (Y+0.5,X+0.5) / ROWS readout
    if (this.hoveredCoord) {
      const { y, x } = this.hoveredCoord;
      const cell = ROWS[y]?.[x];
      if (cell) {
        if (cell.kind === 'ALT_SAFE_LANE') {
          this.drawGridQuadYX(
            ctx,
            cell.centerY - 0.5,
            cell.centerX - 0.5,
            cell.centerY + 0.5,
            cell.centerX + 0.5
          );
        } else {
          this.drawGridQuadYX(ctx, y, x, y + 1, x + 1);
        }
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const c = geometricToScreen(cell.centerY, cell.centerX); // centro real (desplazado en zona segura 2..6)
        const info = `(${y},${x}) · c(${cell.centerY.toFixed(1)},${cell.centerX.toFixed(1)}) · ${cell.id}${cell.label ? ` [${cell.label}]` : ''}`;
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(info).width + 14;
        const bx = Math.max(310 + tw / 2, Math.min(1030 - tw / 2, c.x));
        const by = y <= 1 ? c.y + 22 : c.y - 22;

        ctx.fillStyle = 'rgba(8, 13, 22, 0.94)';
        ctx.beginPath();
        ctx.roundRect(bx - tw / 2, by - 9, tw, 18, 4);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#E0F2FE';
        ctx.fillText(info, bx, by + 0.5);
      }
    }

    ctx.restore();
  }

  private drawMovePathPreview(ctx: CanvasRenderingContext2D, state: GameState) {
    if (state.phase !== 'SELECCIONANDO_REO') return;
    const current = state.players[state.currentPlayerIdx];
    if (!current || current.isAI) return;

    const moves = state.selectedTokenId
      ? state.legalMoves.filter((m) => m.tokenId === state.selectedTokenId)
      : state.legalMoves;

    const pulse = 0.65 + 0.35 * Math.sin(this.time * 6.5);
    const drawnDest = new Set<string>();

    // Glowing trajectory arrow
    if (state.selectedTokenId) {
      const selTok = current.tokens.find((t) => t.id === state.selectedTokenId);
      const firstMove = moves[0];
      if (selTok && firstMove) {
        const pts: ScreenPoint[] = [];
        if (firstMove.priorityTier === 'SACAR') {
          const livePose = getCourtyardPrisonerPose(current.seatIndex, selTok.tokenNumber, this.time);
          const escapePts = getEscapePathGeomYX(
            current.seatIndex,
            selTok.tokenNumber,
            firstMove.toSteps,
            livePose.geomYX
          );
          for (const gp of escapePts) {
            pts.push(geometricToScreen(gp.y, gp.x, 6));
          }
        } else if (selTok.isPolice) {
          const startTrack =
            selTok.trackIndex ?? SEAT_GEOMETRIES[current.seatIndex].colored3Index;
          for (let k = 0; k <= firstMove.steps; k++) {
            const c = TRACK_GRID_COORDS[(startTrack + k) % 60];
            pts.push(gridToScreen(c.y, c.x, 6));
          }
        } else if (firstMove.toAltLane) {
          const startSlot =
            selTok.altLane && selTok.altLane.side === firstMove.toAltLane.side
              ? selTok.altLane.slot + 1
              : 0;
          if (!selTok.altLane) {
            const laneSpec = ALT_SAFE_LANES[firstMove.toAltLane.side];
            const seatSalida = SEAT_GEOMETRIES[current.seatIndex].salidaIndex;
            const bifStep = (laneSpec.bifurcationTrackIdx - seatSalida + 60) % 60;
            for (let s = selTok.stepsWalked; s <= bifStep; s++) {
              pts.push(getTokenWorldPoint(current.seatIndex, selTok.tokenNumber, s, 6, null));
            }
          } else {
            pts.push(
              getTokenWorldPoint(
                current.seatIndex,
                selTok.tokenNumber,
                selTok.stepsWalked,
                6,
                selTok.altLane
              )
            );
          }
          for (let slot = startSlot; slot <= firstMove.toAltLane.slot; slot++) {
            pts.push(
              getTokenWorldPoint(current.seatIndex, selTok.tokenNumber, firstMove.toSteps, 6, {
                side: firstMove.toAltLane.side,
                slot,
              })
            );
          }
        } else if (selTok.altLane) {
          const laneSpec = ALT_SAFE_LANES[selTok.altLane.side];
          for (let slot = selTok.altLane.slot; slot < laneSpec.coordsYX.length; slot++) {
            pts.push(
              getTokenWorldPoint(current.seatIndex, selTok.tokenNumber, selTok.stepsWalked, 6, {
                side: selTok.altLane.side,
                slot,
              })
            );
          }
          const seatSalida = SEAT_GEOMETRIES[current.seatIndex].salidaIndex;
          const convStep = ((laneSpec.bifurcationTrackIdx - seatSalida + 60) % 60) + 5;
          for (let s = convStep; s <= firstMove.toSteps; s++) {
            pts.push(getTokenWorldPoint(current.seatIndex, selTok.tokenNumber, s, 6, null));
          }
        } else {
          for (let s = firstMove.fromSteps; s <= firstMove.toSteps; s++) {
            pts.push(getTokenWorldPoint(current.seatIndex, selTok.tokenNumber, s, 6, null));
          }
        }
        if (pts.length >= 2) {
          ctx.save();
          ctx.strokeStyle = this.activeTheme.accent;
          ctx.shadowColor = this.activeTheme.accent;
          ctx.shadowBlur = 10;
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          const last = pts[pts.length - 1];
          const prev = pts[pts.length - 2];
          const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
          ctx.fillStyle = this.activeTheme.text;
          ctx.beginPath();
          ctx.moveTo(last.x + Math.cos(ang) * 7, last.y + Math.sin(ang) * 7);
          ctx.lineTo(last.x + Math.cos(ang + 2.4) * 9, last.y + Math.sin(ang + 2.4) * 9);
          ctx.lineTo(last.x + Math.cos(ang - 2.4) * 9, last.y + Math.sin(ang - 2.4) * 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Destination tile highlight rings
    for (const m of moves) {
      const tok = current.tokens.find((t) => t.id === m.tokenId);
      if (!tok) continue;
      const spt = getTokenWorldPoint(
        current.seatIndex,
        tok.tokenNumber,
        m.toSteps,
        0,
        m.toAltLane,
        Boolean(tok.isPolice)
      );
      const key = `${Math.round(spt.x)}_${Math.round(spt.y)}`;
      if (drawnDest.has(key)) continue;
      drawnDest.add(key);

      const isCap = m.willCaptureTokenIds.length > 0;
      const ring = isCap
        ? '#EF4444'
        : m.willReachMeta
          ? '#22C55E'
          : m.toAltLane
            ? '#FACC15'
            : tok.isPolice
              ? '#F59E0B'
              : this.activeTheme.accent;

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(spt.x, spt.y, 14, 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (isCap) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#EF4444';
        ctx.font = '800 12px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(m.isPoliceMove ? '¡ARRESTO!' : '¡GOLPE!', spt.x, spt.y - 22);
      }
      ctx.restore();
    }
  }

  private drawPrisonerFigurines(ctx: CanvasRenderingContext2D, state: GameState) {
    const movableIds = new Set(state.legalMoves.map((m) => m.tokenId));
    const isHumanSelect =
      state.phase === 'SELECCIONANDO_REO' && !state.players[state.currentPlayerIdx]?.isAI;

    const tileBuckets = new Map<
      string,
      Array<{ token: TokenState; seatIndex: 0 | 1 | 2 | 3; color: PlayerColor }>
    >();

    const renderList: Array<{
      sx: number;
      sy: number;
      sortY: number;
      color: PlayerColor;
      seatIndex: 0 | 1 | 2 | 3;
      scale: number;
      highlighted: boolean;
      selected: boolean;
      isTower: boolean;
      isPolice: boolean;
      facingDir: 1 | -1;
      ambientPose?: CourtyardPose;
      stridePhase?: number;
    }> = [];

    // A. Unreleased prisoners roaming freely inside the open central octagonal courtyard (no bars/cages)
    // AND B. Active board tokens (inmates on circuit/safe/cantón/libertad + optional corrupt police on track)
    state.players.forEach((p) => {
      p.tokens.forEach((tok) => {
        if (
          this.hopAnim &&
          (this.hopAnim.tokenId === tok.id || this.hopAnim.partnerTokenId === tok.id)
        ) {
          return;
        }
        if (this.policeAnim && this.policeAnim.tokenId === tok.id) {
          return;
        }
        if (this.captureAnims.some((ca) => ca.tokenId === tok.id)) return;

        // Hold pending capture victims at their TRACK square until the attacker/policeman impacts
        const pendingCap = this.pendingCaptureVisuals.find((v) => v.tokenId === tok.id);
        const effTok: TokenState = pendingCap
          ? {
              ...tok,
              location: 'TRACK',
              prisonState: 'EN_CIRCUITO',
              stepsWalked: pendingCap.fromSteps,
              altLane: null,
            }
          : tok;

        if (!effTok.isPolice && effTok.prisonState === 'ENCARCELADO') {
          const pose = getCourtyardPrisonerPose(p.seatIndex, effTok.tokenNumber, this.time);
          const spt = geometricToScreen(pose.geomYX.y, pose.geomYX.x);
          const depthScale = (0.72 + (pose.geomYX.y / 16) * 0.24) * 0.88;
          renderList.push({
            sx: spt.x,
            sy: spt.y,
            sortY: spt.y,
            color: p.color,
            seatIndex: p.seatIndex,
            scale: depthScale,
            highlighted: isHumanSelect && movableIds.has(effTok.id),
            selected: state.selectedTokenId === effTok.id,
            isTower: false,
            isPolice: false,
            facingDir: pose.facingDir,
            ambientPose: pose.pose,
            stridePhase: pose.stridePhase,
          });
          return;
        }

        const gp = getTokenGridPoint(
          p.seatIndex,
          effTok.tokenNumber,
          effTok.stepsWalked,
          effTok.altLane,
          Boolean(effTok.isPolice)
        );
        const key = `${gp.y.toFixed(2)}_${gp.x.toFixed(2)}`;
        const arr = tileBuckets.get(key) || [];
        arr.push({ token: effTok, seatIndex: p.seatIndex, color: p.color });
        tileBuckets.set(key, arr);
      });
    });

    const offsets: Array<[number, number]> = [
      [-6, -3],
      [6, -3],
      [-6, 3],
      [6, 3],
    ];

    tileBuckets.forEach((items) => {
      const inmateOnTrack = items.filter(
        (it) => !it.token.isPolice && it.token.location === 'TRACK'
      );
      const trackOwners = new Map<number, number>();
      inmateOnTrack.forEach((it) => {
        trackOwners.set(it.token.ownerIndex, (trackOwners.get(it.token.ownerIndex) ?? 0) + 1);
      });

      items.forEach((item, idx) => {
        const gp = getTokenGridPoint(
          item.seatIndex,
          item.token.tokenNumber,
          item.token.stepsWalked,
          item.token.altLane,
          Boolean(item.token.isPolice)
        );
        const spt = gridToScreen(gp.y, gp.x);
        const [ox, oy] = items.length > 1 ? offsets[idx % 4] : [0, 0];
        const depthScale = 0.72 + (gp.y / 16) * 0.24;
        const isTower =
          !item.token.isPolice &&
          item.token.location === 'TRACK' &&
          (trackOwners.get(item.token.ownerIndex) ?? 0) >= 2;
        renderList.push({
          sx: spt.x + ox,
          sy: spt.y + oy,
          sortY: spt.y + oy,
          color: item.color,
          seatIndex: item.seatIndex,
          scale: (items.length > 1 ? 0.85 : 1) * depthScale,
          highlighted: isHumanSelect && movableIds.has(item.token.id),
          selected: state.selectedTokenId === item.token.id,
          isTower,
          isPolice: Boolean(item.token.isPolice),
          facingDir: getPrisonerFacingDirection(item.seatIndex),
        });
      });
    });

    const pawnFinish: PawnFinishId = this.activeTheme.pawnFinish;
    const accentHex = this.activeTheme.accent;
    renderList.sort((a, b) => a.sortY - b.sortY);
    for (const item of renderList) {
      if (item.isPolice) {
        drawPolicePawn(
          ctx,
          item.sx,
          item.sy,
          0,
          item.color,
          item.scale,
          item.highlighted,
          item.selected,
          item.facingDir,
          this.time,
          pawnFinish
        );
      } else {
        drawInmatePawn(
          ctx,
          item.sx,
          item.sy,
          0,
          item.color,
          item.scale,
          item.highlighted,
          item.selected,
          item.isTower,
          item.facingDir,
          this.time,
          item.ambientPose,
          item.stridePhase ?? 0,
          pawnFinish,
          accentHex
        );
      }
    }

    // Hopping token(s)
    if (this.hopAnim) {
      const h = this.hopAnim;
      const idx0 = Math.floor(h.progress);
      const idx1 = Math.min(h.pathGeomPointsYX.length - 1, idx0 + 1);
      const frac = h.progress - idx0;
      const gp0 = h.pathGeomPointsYX[idx0];
      const gp1 = h.pathGeomPointsYX[idx1];
      const p0 = geometricToScreen(gp0.y, gp0.x);
      const p1 = geometricToScreen(gp1.y, gp1.x);
      const ix = p0.x + (p1.x - p0.x) * frac;
      const iy = p0.y + (p1.y - p0.y) * frac;
      const lift = Math.sin(frac * Math.PI) * 20;
      const avgY = gp0.y + (gp1.y - gp0.y) * frac;
      const depthScale = 0.72 + (avgY / 16) * 0.24;
      const facing = getPrisonerFacingDirection(h.seatIndex);
      if (h.isPolice) {
        drawPolicePawn(
          ctx,
          ix,
          iy,
          lift,
          h.color,
          depthScale * 1.06,
          false,
          true,
          facing,
          this.time,
          pawnFinish
        );
      } else if (h.partnerTokenId) {
        drawInmatePawn(
          ctx,
          ix - 5,
          iy - 2,
          lift,
          h.color,
          depthScale * 0.92,
          false,
          true,
          true,
          facing,
          this.time,
          undefined,
          0,
          pawnFinish,
          accentHex
        );
        drawInmatePawn(
          ctx,
          ix + 5,
          iy + 2,
          lift,
          h.color,
          depthScale * 0.92,
          false,
          true,
          true,
          facing,
          this.time,
          undefined,
          0,
          pawnFinish,
          accentHex
        );
      } else {
        drawInmatePawn(
          ctx,
          ix,
          iy,
          lift,
          h.color,
          depthScale * 1.06,
          false,
          true,
          false,
          facing,
          this.time,
          undefined,
          0,
          pawnFinish,
          accentHex
        );
      }
    }

    // Multi-stage police arrest & return intervention
    if (this.policeAnim) {
      const pa = this.policeAnim;
      const path =
        pa.phase === 'OUTBOUND'
          ? pa.outboundPathGeomYX
          : pa.phase === 'RETURN'
            ? pa.returnPathGeomYX
            : [pa.outboundPathGeomYX[pa.outboundPathGeomYX.length - 1]];
      const idx0 = pa.phase === 'ARREST_HOLD' ? 0 : Math.floor(pa.progress);
      const idx1 = pa.phase === 'ARREST_HOLD' ? 0 : Math.min(path.length - 1, idx0 + 1);
      const frac = pa.phase === 'ARREST_HOLD' ? 0 : pa.progress - idx0;
      const gp0 = path[idx0];
      const gp1 = path[idx1];
      const p0 = geometricToScreen(gp0.y, gp0.x);
      const p1 = geometricToScreen(gp1.y, gp1.x);
      const ix = p0.x + (p1.x - p0.x) * frac;
      const iy = p0.y + (p1.y - p0.y) * frac;
      const lift = pa.phase === 'ARREST_HOLD' ? 4 : Math.sin(frac * Math.PI) * 20;
      const avgY = gp0.y + (gp1.y - gp0.y) * frac;
      const depthScale = 0.72 + (avgY / 16) * 0.24;
      const facing = getPrisonerFacingDirection(pa.seatIndex);

      if (pa.phase === 'ARREST_HOLD') {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(ix, iy + 2, 18, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawPolicePawn(
        ctx,
        ix,
        iy,
        lift,
        pa.color,
        depthScale * 1.08,
        false,
        true,
        facing,
        this.time,
        pawnFinish
      );
    }

    // Captured flying tokens
    for (const ca of this.captureAnims) {
      const t = ca.progress;
      const ix = ca.startX + (ca.endX - ca.startX) * t;
      const iy = ca.startY + (ca.endY - ca.startY) * t;
      const lift = Math.sin(t * Math.PI) * 65;
      if (ca.isPolice) {
        drawPolicePawn(ctx, ix, iy, lift, ca.color, 0.85, false, false, 1, this.time, pawnFinish);
      } else {
        drawInmatePawn(ctx, ix, iy, lift, ca.color, 0.8, false, false, false, 1, this.time, undefined, 0, pawnFinish, accentHex);
      }
    }
  }

  private drawAmbientMotes(ctx: CanvasRenderingContext2D) {
    const sweepAngle = this.time * 0.35;
    const tx = 672 + Math.cos(sweepAngle) * 195;
    const ty = 412 + Math.sin(sweepAngle * 1.15) * 125;
    const beam = ctx.createRadialGradient(tx, ty, 6, tx, ty, 130);
    beam.addColorStop(0, this.activeTheme.spotlightRgba);
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.arc(tx, ty, 130, 0, Math.PI * 2);
    ctx.fill();

    for (const m of this.dustMotes) {
      ctx.fillStyle = `rgba(241, 237, 228, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawParticlesAndCallouts(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const c of this.callouts) {
      const alpha = Math.min(1, (1 - c.life / c.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0D1014';
      ctx.lineWidth = 4;
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }

  public hitTest(
    normX: number,
    normY: number,
    _pixelW: number,
    _pixelH: number,
    state: GameState
  ): BoardHitResult | null {
    const sx = normX * INTERFACE_W;
    const sy = normY * INTERFACE_H;

    // 1. Central watchtower tap to roll
    if (state.phase === 'ESPERANDO_TIRADA' && !state.players[state.currentPlayerIdx]?.isAI) {
      const wt = gridToScreen(7.5, 7.5);
      if (Math.hypot(sx - wt.x, sy - (wt.y - 16)) <= 36) {
        return { type: 'WATCHTOWER' };
      }
    }

    if (state.phase !== 'SELECCIONANDO_REO') return null;
    const current = state.players[state.currentPlayerIdx];
    if (!current || current.isAI) return null;

    // 2. Highlighted destination tiles
    const candidateMoves = state.selectedTokenId
      ? state.legalMoves.filter((m) => m.tokenId === state.selectedTokenId)
      : state.legalMoves;

    for (const m of candidateMoves) {
      const tok = current.tokens.find((t) => t.id === m.tokenId);
      if (!tok) continue;
      const spt = getTokenWorldPoint(
        current.seatIndex,
        tok.tokenNumber,
        m.toSteps,
        0,
        m.toAltLane,
        Boolean(tok.isPolice)
      );
      if (Math.hypot(sx - spt.x, sy - spt.y) <= 22) {
        return { type: 'DEST_MOVE', move: m };
      }
    }

    // 3. Movable figurines (reads live courtyard ambient pose for unreleased inmates)
    const movableIds = new Set(state.legalMoves.map((m) => m.tokenId));
    let closestTokenId: string | null = null;
    let closestDist = 24;
    for (const tok of current.tokens) {
      if (!movableIds.has(tok.id)) continue;
      const spt =
        !tok.isPolice && tok.prisonState === 'ENCARCELADO'
          ? (() => {
              const pose = getCourtyardPrisonerPose(current.seatIndex, tok.tokenNumber, this.time);
              return geometricToScreen(pose.geomYX.y, pose.geomYX.x);
            })()
          : getTokenWorldPoint(
              current.seatIndex,
              tok.tokenNumber,
              tok.stepsWalked,
              0,
              tok.altLane,
              Boolean(tok.isPolice)
            );
      const d = Math.hypot(sx - spt.x, sy - (spt.y - 10));
      if (d <= closestDist) {
        closestDist = d;
        closestTokenId = tok.id;
      }
    }
    if (closestTokenId) {
      return { type: 'TOKEN', tokenId: closestTokenId };
    }

    // 4. Inverse homography grid fallback in strict (Y, X)
    const clickedGeom = screenToGeometric(sx, sy);
    for (const m of candidateMoves) {
      const tok = current.tokens.find((t) => t.id === m.tokenId);
      if (!tok) continue;
      const destGrid = getTokenGridPoint(
        current.seatIndex,
        tok.tokenNumber,
        m.toSteps,
        m.toAltLane,
        Boolean(tok.isPolice)
      );
      if (Math.hypot(clickedGeom.y - (destGrid.y + 0.5), clickedGeom.x - (destGrid.x + 0.5)) <= 0.75) {
        return { type: 'DEST_MOVE', move: m };
      }
    }

    return null;
  }
}
