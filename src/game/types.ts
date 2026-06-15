// Shared game types for REMiniGame Module 1-5.
// Coordinate system: world units. 1 unit ~ a small floor tile.

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * A room defined by a polygon outline (vertices in order).
 */
export interface Room {
  id: string;
  name: string;
  /** Polygon vertices in clockwise order (world units). */
  vertices: Vec2[];
}

/**
 * A wall segment. Walls are the collision layer.
 */
export interface Wall {
  a: Vec2;
  b: Vec2;
}

export type DoorKind = "passage" | "door" | "locked";
export type DoorState = "open" | "closed" | "locked";

export type LockType = "item" | "sealed" | "safe";

/**
 * A door object.
 */
export interface Door {
  id: string;
  name: string;
  fromRoom: string;
  toRoom: string;
  position: Vec2;
  width: number;
  orientation: "horizontal" | "vertical";
  kind: DoorKind;
  state: DoorState;
  initialState?: DoorState;
  lockType?: LockType;
  requiredItem?: string;
  safePassword?: string;
  /** If true, door auto-closes after passing (requires F each time) */
  autoClose?: boolean;
}

export type InteractableKind = "investigate" | "interact" | "pickup" | "lock" | "safe" | "oven" | "wardrobe" | "birthday_box";

export interface Interactable {
  id: string;
  label: string;
  name?: string;
  roomId: string;
  position: Vec2;
  kind: InteractableKind;
  /** Item ID granted on pickup */
  itemId?: string;
  /** Whether this interactable has been consumed (picked up / used) */
  consumed?: boolean;
  /** For safes: correct password */
  safePassword?: string;
  /** Items granted on safe unlock */
  safeItems?: string[];
  /** Message shown on investigate */
  message?: string;
  /** Whether to consume on use */
  consumeOnUse?: boolean;
}

// ---------------------------------------------------------------------------
// Module 4: Inventory types
// ---------------------------------------------------------------------------

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
}

// ---------------------------------------------------------------------------
// Module 2: Stealth Pressure types
// ---------------------------------------------------------------------------

/** A single sound pulse emitted from the player's position at a moment. */
export interface SoundPulse {
  id: number;
  /** Position where the pulse was generated (fixed). */
  origin: Vec2;
  /** Maximum inner ring radius for this pulse. */
  innerMaxRadius: number;
  /** Maximum outer ring radius for this pulse. */
  outerMaxRadius: number;
  /** Time elapsed since generation (seconds). */
  age: number;
  /** Total expansion time (seconds) to reach max radius. */
  expandTime: number;
  /** Fade-out duration after reaching max radius. */
  fadeTime: number;
  /** Whether this pulse has been fully consumed (ready for removal). */
  dead: boolean;
}

export type GuardState = "patrol" | "alert" | "fail" | "sleeping";

export interface GuardNPC {
  position: Vec2;
  /** Current movement direction (normalized), used for flashlight. */
  direction: Vec2;
  state: GuardState;
  /** Current waypoint index in patrol route. */
  waypointIndex: number;
  /** Alert target position (sound source). */
  alertTarget: Vec2 | null;
  /** Time spent waiting at alert target. */
  alertWaitTime: number;
  /** Speed in current state. */
  speed: number;
  /** Wake value from sound accumulation (sleeping only). */
  wakeValue: number;
  /** Max wake value before guard wakes up. */
  wakeMax: number;
}

export interface SleepingNPC {
  id: string;
  name: string;
  roomId: string;
  position: Vec2;
  /** Wake bar: 0..wakeMax */
  wakeValue: number;
  wakeMax: number;
  /** Accumulation rate when outer ring touches (per second). */
  wakeRate: number;
  /** Decay rate (per second) after leaving contact + delay. */
  decayRate: number;
  /** Delay before decay starts after contact leaves (seconds). */
  decayDelay: number;
  /** Time since last contact (for decay delay tracking). */
  timeSinceInnerContact: number;
  /** Whether currently being touched by outer ring. */
  isInnerContact: boolean;
  /** Whether chef has been lured away by oven */
  luredAway?: boolean;
}

// ---------------------------------------------------------------------------
// NPC Speech Bubble
// ---------------------------------------------------------------------------

export interface SpeechBubble {
  npcId: string;
  text: string;
  position: Vec2;
  remainingTime: number;
}

// ---------------------------------------------------------------------------
// Game Events
// ---------------------------------------------------------------------------

/** Suggested game event names (event bus payloads). */
export interface GameEvents {
  PlayerMoved: { position: Vec2 };
  InteractionAvailable: { targetId: string; interactionText: string } | null;
  InteractionTriggered: { targetId: string };
  DoorStateChanged: { doorId: string; state: DoorState };
  DoorInteractAvailable: { text: string } | null;
  UIMessageRequested: { text: string };
  UIMessageClosed: void;
  FailRequested: { reason: string };
  StealthStateChanged: { calmValue: number };
  SleepingNpcWakeChanged: { npcId: string; wakeValue: number };
  SuccessRequested: Record<string, never>;
  DoorLocked: { message: string };
  SafeRequested: { interactableId: string };
  TimedActionStarted: { actionId: string; duration: number };
  TimedActionCompleted: { actionId: string };
  InventoryChanged: { items: string[] };
  ShowMessage: { text: string; title?: string };
  ItemPickupToast: { itemName: string };
  HidingChanged: { hiding: boolean };
  KillLiQingRequested: Record<string, never>;
}

export type GameEventName = keyof GameEvents;