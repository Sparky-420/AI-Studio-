export type GameMode = 'clasica';
export type AIDifficulty = 'novato' | 'tactico' | 'despiadado';
export type Language = 'es' | 'en';
export type PlayerColor = 'blue' | 'red' | 'yellow' | 'green';
// Reglamento canónico 2026-12-31: PATIO = 76 casillas del enrejado;
// CASA_SEGURA = 1-7 desplazadas; META = zigzag 1-7 de la esquina.
// La cárcel es toda la interfaz, no una ubicación del reo.
export type TokenLocation = 'PATIO' | 'TRACK' | 'CASA_SEGURA' | 'META';
export type PrisonTokenState =
  | 'EN_PATIO'
  | 'EN_CIRCUITO'
  | 'EN_CASA_SEGURA'
  | 'EN_META';
export type PriorityTier = 'SACAR' | 'PEGAR' | 'MOVER';
export type CasaSeguraSide = 'left' | 'bottom' | 'right' | 'top';

export type GameFlowState =
  | 'ESPERANDO_TIRADA'
  | 'MOSTRANDO_DADOS'
  | 'SELECCIONANDO_REO'
  | 'VALIDANDO_MOVIMIENTO'
  | 'ANIMANDO_MOVIMIENTO'
  | 'RESOLVIENDO_CAPTURA'
  | 'FINALIZANDO_TURNO'
  | 'PARTIDA_TERMINADA';

// Alias kept for compatibility with UI/tests referencing TurnPhase
export type TurnPhase = GameFlowState;

export interface GridCoordYX {
  readonly y: number;
  readonly x: number;
}

export interface GeometricPointYX {
  readonly y: number;
  readonly x: number;
}

export interface CasaSeguraPos {
  side: CasaSeguraSide;
  slot: number; // 0..6 (casa/zona segura impresa 1..7)
}

export interface TokenState {
  id: string;
  ownerIndex: number;
  tokenNumber: number; // 0..3 for inmates, 4 for optional corrupt policeman
  codeName: string; // e.g. "El Doc", "El Toro"
  isPolice?: boolean; // Optional Corrupt Police mode special unit on outer track
  prisonState: PrisonTokenState;
  location: TokenLocation;
  logicalCoordYX: GridCoordYX | null; // null solo en el patio; en meta zigzag sí ocupa casilla
  stepsWalked: number; // -1 patio; 0..54 perímetro desde la X (54=9 propio); 55..61 meta zigzag 1..7 (61 = llegada, sin paso extra)
  trackIndex: number | null; // 0..59 when on TRACK
  casaSegura: CasaSeguraPos | null; // 0..6 dentro de una casa/zona segura ajena
  metaSlot: number | null; // 0..6 cuando está en su meta zigzag (1..7)
}

export interface PlayerState {
  id: string;
  seatIndex: 0 | 1 | 2 | 3;
  color: PlayerColor;
  name: string;
  isAI: boolean;
  tokens: TokenState[];
  captures: number;
  escapes: number;
  finishedRank: number | null;
}

export interface LegalMoveOption {
  id: string;
  tokenId: string;
  partnerTokenId?: string; // Set when releasing a 6+6 pair or moving a 2-token tower together
  isPoliceMove?: boolean; // True when moving the team's optional corrupt policeman
  fromTrackIndex?: number | null;
  priorityTier: PriorityTier;
  kind:
    | 'ESCAPE_SUM6'
    | 'ESCAPE_6_3'
    | 'ESCAPE_DOUBLE6_PAIR'
    | 'ESCAPE_DOUBLE6_ADV6'
    | 'ESCAPE_SINGLE'
    | 'ADVANCE'
    | 'ADVANCE_TOWER'
    | 'ENTER_CASA_SEGURA'
    | 'CAPTURE_BONUS_10'
    | 'POLICE_ARREST';
  diceUsed: number[];
  steps: number;
  fromSteps: number;
  toSteps: number;
  toTrackIndex: number | null;
  routeChoice: 'RECTA' | 'SEGURA' | null; // elección en una 14 ajena; null si no cruza divergencia
  toCasaSegura: CasaSeguraPos | null;
  toMetaSlot: number | null;
  toCoordYX: GridCoordYX;
  willCaptureTokenIds: string[];
  willReachMeta: boolean;
  willLandSafeShadow: boolean;
}

export interface GameLogEntry {
  id: string;
  turn: number;
  playerColor: PlayerColor;
  textEs: string;
  textEn: string;
  tone: 'neutral' | 'escape' | 'capture' | 'doubles' | 'victory';
}

export type EngineSignal =
  | { type: 'PHASE_CHANGED'; phase: GameFlowState; activeColor: PlayerColor }
  | { type: 'DICE_ROLLED'; playerColor: PlayerColor; dice: [number, number] }
  | { type: 'TOKEN_RELEASED'; playerColor: PlayerColor; tokenId: string; coordYX: GridCoordYX }
  | { type: 'TOKEN_MOVED'; playerColor: PlayerColor; tokenId: string; coordYX: GridCoordYX }
  | { type: 'TOKEN_CAPTURED'; attackerColor: PlayerColor; victimColor: PlayerColor; victimTokenId: string }
  | { type: 'TOKEN_META'; playerColor: PlayerColor; tokenId: string }
  | { type: 'TURN_ADVANCED'; fromColor: PlayerColor; toColor: PlayerColor; turnNumber: number }
  | { type: 'MATCH_WON'; winnerColor: PlayerColor; turnNumber: number };

export interface GameState {
  mode: GameMode;
  corruptPoliceEnabled: boolean;
  difficulty: AIDifficulty;
  players: PlayerState[];
  startingPlayerIdx: number;
  currentPlayerIdx: number;
  turnNumber: number;
  phase: GameFlowState;
  dice: [number, number];
  remainingDice: number[];
  pendingBonusSteps: number[]; // e.g. [10] earned from capturing an opponent
  consecutiveDoubles: number;
  pendingBonusRoll: boolean;
  lastMovedTokenId: string | null;
  winnerIndex: number | null;
  selectedTokenId: string | null;
  legalMoves: LegalMoveOption[];
  logs: GameLogEntry[];
  lastSignals: EngineSignal[];
}

export type PalacioPaletteId =
  | 'palacio_noche'
  | 'crujia_dorada'
  | 'pabellon_carmesi'
  | 'patio_esmeralda'
  | 'piedra_cantera'
  | 'custom';

export type PalacioTextureId = 'stone' | 'iron' | 'wood' | 'felt' | 'blueprint';

export type PawnFinishId = 'classic' | 'vintage' | 'high_contrast';

export type BoardSkinId = 'clasico' | 'navidad';

export interface ThemeSettings {
  boardSkin: BoardSkinId;
  paletteId: PalacioPaletteId;
  textureId: PalacioTextureId;
  pawnFinish: PawnFinishId;
  customColors: {
    bg: string;
    surface: string;
    accent: string;
    boardTintStrength: number;
  };
}

export interface CareerStats {
  gamesPlayed: number;
  classicWins: number;
  totalCaptures: number;
  totalEscapes: number;
  fastestWinTurns: number | null;
  currentStreak: number;
  bestStreak: number;
  language: Language;
  muted: boolean;
  preferredDifficulty: AIDifficulty;
  preferredCorruptPolice: boolean;
  theme: ThemeSettings;
}

export interface MatchSetup {
  mode: GameMode;
  corruptPoliceEnabled?: boolean;
  playerCount: 2 | 3 | 4;
  difficulty: AIDifficulty;
  seats: Array<{
    isAI: boolean;
    name: string;
    color?: PlayerColor;
  }>;
}
