import type { Card, UnoColor } from './cards.js';
import type { GameMode, RoomConfig, UnoOriginalConfig } from './modes.js';

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  isHost: boolean;
  cardCount: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  sentAt: number;
}

/* ============================
 * MODO 1: IGUAL O MÁS ALTO
 * ============================ */

export type IgualOMasAltoPhase =
  | 'playing'
  | 'awaiting_last_card_decision'
  | 'reveal'
  | 'finished';

export type IgualOMasAltoAllowedAction =
  | 'play_card'
  | 'challenge'
  | 'pass_on_nine'
  | 'accept_win'
  | 'continue_after_reveal';

export interface CurrentClaim {
  value: number;
  playedBy: string;
}

export interface ChallengeReveal {
  revealId: number;
  challengedCard: Card;
  declaredValue: number;
  accusedPlayerId: string;
  challengerId: string;
  wasBluff: boolean;
  loserId: string;
  cardsPickedUp: number;
  causedWin: boolean;
  nextTurnPlayerId: string;
}

export interface IgualOMasAltoView {
  mode: 'igual_o_mas_alto';
  phase: IgualOMasAltoPhase;
  roundNumber: number;
  myHand: Card[];
  turnPlayerId: string;
  hiddenCardsCount: number;
  pileCount: number;
  burnedCount: number;
  currentClaim: CurrentClaim | null;
  lastCardPendingPlayerId: string | null;
  lastReveal: ChallengeReveal | null;
  winnerId: string | null;
  allowedActions: IgualOMasAltoAllowedAction[];
  lastEventMessage: string | null;
}

export type IgualOMasAltoAction =
  | { type: 'play_card'; cardId: string; declaredValue: number }
  | { type: 'challenge' }
  | { type: 'pass_on_nine' }
  | { type: 'accept_win' }
  | { type: 'continue_after_reveal' };

/* ============================
 * MODO 2: EL REGALO
 * ============================ */

export type ElRegaloPhase =
  | 'choosing_gift'
  | 'awaiting_response'
  | 'reveal'
  | 'finished';

export type ElRegaloAllowedAction =
  | 'offer_gift'
  | 'respond_gift'
  | 'continue_after_reveal';

export interface PublicPendingGift {
  giverId: string;
  targetPlayerId: string;
  declaredColor: UnoColor;
}

export interface GiftReveal {
  revealId: number;
  card: Card;
  declaredColor: UnoColor;
  giverId: string;
  targetPlayerId: string;
  believed: boolean;
  wasTruth: boolean;
  responderCorrect: boolean;
  penaltyReceiverId: string;
  causedEnd: boolean;
  loserId: string | null;
  loseReason: 'four_same_color' | 'empty_hand' | null;
  nextTurnPlayerId: string;
}

export interface ElRegaloView {
  mode: 'el_regalo';
  phase: ElRegaloPhase;
  roundNumber: number;
  myHand: Card[];
  turnPlayerId: string;
  hiddenCardsCount: number;
  tableCards: Record<string, Card[]>;
  pendingGift: PublicPendingGift | null;
  lastReveal: GiftReveal | null;
  loserId: string | null;
  winnerId: string | null;
  loseReason: 'four_same_color' | 'empty_hand' | null;
  allowedActions: ElRegaloAllowedAction[];
  lastEventMessage: string | null;
}

export type ElRegaloAction =
  | {
      type: 'offer_gift';
      cardId: string;
      targetPlayerId: string;
      declaredColor: UnoColor;
    }
  | { type: 'respond_gift'; believes: boolean }
  | { type: 'continue_after_reveal' };

/* ============================
 * MODO 3: DESCONFÍO CIEGO
 * ============================ */

export type DesconfioCiegoPhase =
  | 'playing'
  | 'awaiting_last_card_decision'
  | 'reveal'
  | 'finished';

export type DesconfioCiegoAllowedAction =
  | 'play_blind_card'
  | 'challenge'
  | 'accept_win'
  | 'continue_after_reveal';

export interface BlindClaim {
  color: UnoColor;
  value: number;
  playedBy: string;
}

export interface BlindChallengeReveal {
  revealId: number;
  challengedCard: Card;
  declaredColor: UnoColor;
  declaredValue: number;
  accusedPlayerId: string;
  challengerId: string;
  wasBluff: boolean;
  loserId: string;
  cardsPickedUp: number;
  causedWin: boolean;
  nextTurnPlayerId: string;
}

export interface DesconfioCiegoView {
  mode: 'desconfio_ciego';
  phase: DesconfioCiegoPhase;
  roundNumber: number;
  myHand: Card[];
  turnPlayerId: string;
  hiddenCardsCount: number;
  pileCount: number;
  currentClaim: BlindClaim | null;
  lastCardPendingPlayerId: string | null;
  lastReveal: BlindChallengeReveal | null;
  winnerId: string | null;
  allowedActions: DesconfioCiegoAllowedAction[];
  lastEventMessage: string | null;
}

export type DesconfioCiegoAction =
  | {
      type: 'play_blind_card';
      cardId: string;
      declaredColor: UnoColor;
      declaredValue: number;
    }
  | { type: 'challenge' }
  | { type: 'accept_win' }
  | { type: 'continue_after_reveal' };

/* ============================
 * MODO 4: UNO ORIGINAL
 * ============================ */

export type UnoOriginalPhase = 'playing' | 'finished';

export type UnoOriginalAllowedAction =
  | 'play_uno_card'
  | 'draw_card'
  | 'pass_turn'
  | 'call_uno'
  | 'catch_uno';

export interface UnoOriginalView {
  mode: 'uno_original';
  phase: UnoOriginalPhase;
  config: UnoOriginalConfig;
  myHand: Card[];
  playableCardIds: string[];
  turnPlayerId: string;
  direction: 1 | -1;
  topDiscard: Card;
  activeColor: UnoColor;
  drawPileCount: number;
  pendingDrawCount: number;
  pendingDrawType: 'draw2' | 'wild4' | null;
  drawnPlayableCardId: string | null;
  unoSafePlayerIds: string[];
  unoVulnerablePlayerId: string | null;
  winnerId: string | null;
  allowedActions: UnoOriginalAllowedAction[];
  lastEventMessage: string | null;
}

export type UnoOriginalAction =
  | { type: 'play_uno_card'; cardId: string; chosenColor?: UnoColor }
  | { type: 'draw_card' }
  | { type: 'pass_turn' }
  | { type: 'call_uno' }
  | { type: 'catch_uno' };

/* ============================
 * UNIONES GLOBALES DE SALA
 * ============================ */

export type GameClientView =
  | IgualOMasAltoView
  | ElRegaloView
  | DesconfioCiegoView
  | UnoOriginalView;

export type GameAction =
  | IgualOMasAltoAction
  | ElRegaloAction
  | DesconfioCiegoAction
  | UnoOriginalAction;

export interface ClientRoomState {
  code: string;
  status: RoomStatus;
  mode: GameMode;
  config: RoomConfig;
  myPlayerId: string;
  players: PublicPlayer[];
  game: GameClientView | null;
  chatMessages: ChatMessage[];
}
