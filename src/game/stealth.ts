// Module 2: Stealth Pressure System
// Implements: calm value, sound pulses, guard AI (patrol/alert/fail/sleeping),
// chef NPC (sleeping/patrolling to oven/checking/returning/sleeping),
// butler NPC (sleeping/walking to bathroom/staying/returning) with flashlight,
// Li Qing & Li Ying (permanent sleeping NPCs in their bedrooms),
// flashlight detection for guard, chef, and butler when patrolling.
// Speech bubbles for NPCs.
// Updated wave logic:
//   - Outer ring: attracts patrolling NPCs (alert), accumulates wake on sleeping NPCs
//   - Inner ring: instant detection (fail) for both sleeping and patrolling NPCs

import { DOORS, ROOMS, WALLS, roomCenter, roomBounds } from "./mapData";
import { GuardNPC, SleepingNPC, SoundPulse, SpeechBubble, Vec2, Wall } from "./types";
import { InfiltrationTimeSystem } from "./timeSystem";
import { getFurnitureCollisionAABBs, getInteractableCollisionAABBs } from "./furniture";

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const CALM_INITIAL = 5.0;
const CALM_MAX = 10.0;
const CALM_MIN = 1.0;
const CALM_DECAY_PER_SEC = 0.05;

const PULSE_INTERVAL = 1.25;
const PULSE_EXPAND_TIME = 1.0;
const PULSE_FADE_TIME = 0.5;

const MOVE_MULTIPLIER = 1.5;
const STILL_MULTIPLIER = 1.0;

const GUARD_PATROL_SPEED = 3.04; // -10% from 3.38
const GUARD_ALERT_SPEED = 3.98; // -10% from 4.42
const GUARD_ALERT_WAIT = 3.0;

const FLASHLIGHT_RANGE = 5.5;
const FLASHLIGHT_HALF_ANGLE = Math.PI / 4.5;

// Chef config
const CHEF_WAKE_MAX = 100;
const CHEF_WAKE_RATE = 18;
const CHEF_DECAY_RATE = 8;
const CHEF_DECAY_DELAY = 1.0;
const CHEF_PATROL_SPEED = 2.69; // -10% from 2.99
const CHEF_CHECK_DURATION = 5.0;

// Butler config
const BUTLER_WAKE_MAX = 120;
const BUTLER_WAKE_RATE = 14;
const BUTLER_DECAY_RATE = 6;
const BUTLER_DECAY_DELAY = 1.0;
const BUTLER_MOVE_SPEED = 2.11; // -10% from 2.34
const BUTLER_ALERT_SPEED = 2.81; // -10% from 3.12
const BUTLER_ALERT_WAIT = 3.0;
const BUTLER_STAY_GAME_MINUTES_NORMAL = 4;
const BUTLER_STAY_GAME_MINUTES_NO_PAPER = 12;
const REAL_SECONDS_PER_GAME_MINUTE = 2;

// Li Qing config (sleeping in master_bedroom)
const LI_QING_WAKE_MAX = 80;
const LI_QING_WAKE_RATE = 12;
const LI_QING_DECAY_RATE = 5;
const LI_QING_DECAY_DELAY = 1.5;

// Li Ying config (sleeping in right_mid_bedroom)
const LI_YING_WAKE_MAX = 80;
const LI_YING_WAKE_RATE = 12;
const LI_YING_DECAY_RATE = 5;
const LI_YING_DECAY_DELAY = 1.5;

// Guard wake config (sleeping guard accumulates wake from sound pulses)
const GUARD_WAKE_MAX = 100;
const GUARD_WAKE_RATE = 10; // per second when outer ring touches guard
const GUARD_DECAY_RATE = 4; // decay per second when no contact
const GUARD_DECAY_DELAY = 1.5; // seconds before decay starts

// Guard patrol schedule: every 30 game minutes starting at 2:00
const GUARD_PATROL_INTERVAL_MINUTES = 30;

const GUARD_PATROL_ROUTE: string[] = [
  "guard_bedroom",
  "right_bottom_bedroom",
  "outer_hall",
  "kitchen",
  "dining_room",
  "corridor_2",
  "living_room",
  "inner_corridor",
  "corridor_3",
  "right_bottom_bedroom",
  "outer_hall",
  "entry_hall",
  "balcony_1",
  "right_bottom_bedroom",
  "guard_bedroom",
];

// Chef patrol routes
const CHEF_ROUTE_TO_OVEN: string[] = ["chef_bedroom", "dining_room", "kitchen"];
const CHEF_ROUTE_BACK: string[] = ["kitchen", "corridor_1", "dining_room", "chef_bedroom"];

// Butler routes (butler_bedroom→corridor_2→dining_room→corridor_1→bathroom_2)
const BUTLER_ROUTE_TO_BATHROOM: string[] = ["butler_bedroom", "corridor_2", "dining_room", "corridor_1", "bathroom_2"];
const BUTLER_ROUTE_BACK: string[] = ["bathroom_2", "corridor_1", "dining_room", "corridor_2", "butler_bedroom"];

// ---------------------------------------------------------------------------
// Chef NPC interface
// ---------------------------------------------------------------------------

interface ChefNPC {
  position: Vec2;
  direction: Vec2;
  state: "sleeping" | "patrolling_to_oven" | "checking_oven" | "returning" | "sleeping_post";
  speed: number;
  wakeValue: number;
  wakeMax: number;
  wakeRate: number;
  decayRate: number;
  decayDelay: number;
  timeSinceInnerContact: number;
  isInnerContact: boolean;
  waypoints: Vec2[];
  waypointIndex: number;
  checkTimer: number;
  roomId: string;
}

// ---------------------------------------------------------------------------
// Butler NPC interface
// ---------------------------------------------------------------------------

interface ButlerNPC {
  position: Vec2;
  direction: Vec2;
  state: "sleeping" | "walking_to_bathroom" | "bathroom_stay" | "returning" | "alert";
  speed: number;
  wakeValue: number;
  wakeMax: number;
  wakeRate: number;
  decayRate: number;
  decayDelay: number;
  timeSinceInnerContact: number;
  isInnerContact: boolean;
  waypoints: Vec2[];
  waypointIndex: number;
  stayTimer: number;
  stayDuration: number;
  roomId: string;
  // Alert state fields
  alertTarget: Vec2 | null;
  alertWaitTime: number;
  previousState: string;
  previousWaypoints: Vec2[];
  previousWaypointIndex: number;
}

// ---------------------------------------------------------------------------
// Permanent sleeping NPC interface (Li Qing, Li Ying)
// ---------------------------------------------------------------------------

interface PermanentSleepingNPC {
  id: string;
  name: string;
  position: Vec2;
  roomId: string;
  wakeValue: number;
  wakeMax: number;
  wakeRate: number;
  decayRate: number;
  decayDelay: number;
  timeSinceContact: number;
  isContact: boolean;
  // Alert state: NPC wakes up and patrols to sound source
  state: "sleeping" | "alert" | "returning";
  direction: Vec2;
  speed: number;
  alertTarget: Vec2 | null;
  alertWaitTime: number;
  homePosition: Vec2;
}

// ---------------------------------------------------------------------------
// Guard extended state
// ---------------------------------------------------------------------------

type GuardExtendedState = "sleeping" | "patrol" | "alert" | "fail";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len < 0.001) return { x: 0, y: 1 };
  return { x: v.x / len, y: v.y / len };
}

function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) return { x: a.x, y: a.y };
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + abx * t, y: a.y + aby * t };
}

// ---------------------------------------------------------------------------
// Door version tracking (shared by NPC wall segments and flashlight segments)
// ---------------------------------------------------------------------------
let _currentDoorVersion = 0;

export function notifyDoorStateChange(): void {
  _currentDoorVersion++;
}

// ---------------------------------------------------------------------------
// NPC movement: NO collision detection. NPCs move freely.
// Pathfinding through doors + axis-aligned paths guarantee NPCs never cross walls.
// ---------------------------------------------------------------------------
const DOOR_OFFSET_MARGIN = 0.9; // Waypoints offset into rooms past doors

// ---------------------------------------------------------------------------
// Room lookup cache
// ---------------------------------------------------------------------------

interface RoomBBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  vertices: Vec2[];
}

const ROOM_BBOXES: RoomBBox[] = ROOMS.map((room) => {
  const b = roomBounds(room);
  return {
    id: room.id,
    minX: b.x,
    maxX: b.x + b.width,
    minY: b.y,
    maxY: b.y + b.height,
    vertices: room.vertices,
  };
});

function pointInPolygon(p: Vec2, vertices: Vec2[]): boolean {
  let inside = false;
  const n = vertices.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const vi = vertices[i];
    const vj = vertices[j];
    if (
      vi.y > p.y !== vj.y > p.y &&
      p.x < ((vj.x - vi.x) * (p.y - vi.y)) / (vj.y - vi.y) + vi.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function findRoomForPoint(p: Vec2): string | null {
  for (const bb of ROOM_BBOXES) {
    if (p.x < bb.minX || p.x > bb.maxX || p.y < bb.minY || p.y > bb.maxY) continue;
    if (pointInPolygon(p, bb.vertices)) return bb.id;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Flashlight blocking segments
// ---------------------------------------------------------------------------

let _flashlightSegments: Wall[] | null = null;
let _flashlightDoorVersion = -1;

function getFlashlightBlockingSegments(walls: Wall[]): Wall[] {
  if (_flashlightDoorVersion === _currentDoorVersion && _flashlightSegments) {
    return _flashlightSegments;
  }
  const segments: Wall[] = [];
  for (const w of walls) segments.push(w);
  for (const door of DOORS) {
    if (door.state !== "open") {
      const half = door.width / 2;
      if (door.orientation === "horizontal") {
        segments.push({
          a: { x: door.position.x - half, y: door.position.y },
          b: { x: door.position.x + half, y: door.position.y },
        });
      } else {
        segments.push({
          a: { x: door.position.x, y: door.position.y - half },
          b: { x: door.position.x, y: door.position.y + half },
        });
      }
    }
  }
  _flashlightSegments = segments;
  _flashlightDoorVersion = _currentDoorVersion;
  return segments;
}

// ---------------------------------------------------------------------------
// Line-segment intersection for flashlight occlusion
// ---------------------------------------------------------------------------

function segmentsIntersect(p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2): boolean {
  const d1x = p2.x - p1.x;
  const d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x;
  const d2y = p4.y - p3.y;

  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-10) return false;

  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom;
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom;

  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99;
}

function lineIntersectsWalls(from: Vec2, to: Vec2, walls: Wall[]): boolean {
  for (let i = 0; i < walls.length; i++) {
    if (segmentsIntersect(from, to, walls[i].a, walls[i].b)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// BFS pathfinding between rooms (through doors)
// ---------------------------------------------------------------------------

/**
 * Offset a door position into a specific room so the waypoint is well inside
 * the room (avoids NPC cutting corners at doorways).
 */
const DOOR_OFFSET = DOOR_OFFSET_MARGIN;

function offsetDoorIntoRoom(door: { position: Vec2; orientation: string; fromRoom: string; toRoom: string }, targetRoomId: string): Vec2 {
  const targetRoom = ROOMS.find((r) => r.id === targetRoomId);
  if (!targetRoom) return { ...door.position };

  const bounds = roomBounds(targetRoom);
  const roomCenterX = bounds.x + bounds.width / 2;
  const roomCenterY = bounds.y + bounds.height / 2;

  if (door.orientation === "horizontal") {
    // Door is on a horizontal wall (shared Y). Offset in Y toward room center.
    const offsetY = door.position.y < roomCenterY ? DOOR_OFFSET : -DOOR_OFFSET;
    return { x: door.position.x, y: door.position.y + offsetY };
  } else {
    // Door is on a vertical wall (shared X). Offset in X toward room center.
    const offsetX = door.position.x < roomCenterX ? DOOR_OFFSET : -DOOR_OFFSET;
    return { x: door.position.x + offsetX, y: door.position.y };
  }
}

/**
 * Room graph edge stores both approach and exit waypoints for each door crossing.
 * - approachPos: offset into the SOURCE room (NPC approaches door from inside current room)
 * - exitPos: offset into the TARGET room (NPC enters target room past the door)
 */
interface RoomEdge {
  roomId: string;
  approachPos: Vec2; // waypoint inside the source room (before crossing)
  exitPos: Vec2;     // waypoint inside the target room (after crossing)
}

function buildRoomGraph(): Map<string, RoomEdge[]> {
  const graph = new Map<string, RoomEdge[]>();
  for (const room of ROOMS) {
    graph.set(room.id, []);
  }
  for (const door of DOORS) {
    // NPCs can pass through any door regardless of lock state
    // Each edge stores paired waypoints: approach (inside source) + exit (inside target)
    const fromList = graph.get(door.fromRoom);
    const toList = graph.get(door.toRoom);
    if (fromList) fromList.push({
      roomId: door.toRoom,
      approachPos: offsetDoorIntoRoom(door, door.fromRoom),
      exitPos: offsetDoorIntoRoom(door, door.toRoom),
    });
    if (toList) toList.push({
      roomId: door.fromRoom,
      approachPos: offsetDoorIntoRoom(door, door.toRoom),
      exitPos: offsetDoorIntoRoom(door, door.fromRoom),
    });
  }
  return graph;
}

const ROOM_GRAPH = buildRoomGraph();

/**
 * BFS pathfinding between rooms. Returns a sequence of waypoints (Vec2[])
 * that includes paired approach+exit points for each door crossing.
 * This ensures NPCs stay ≥DOOR_OFFSET away from wall corners at doorways.
 */
function findPath(fromRoomId: string, toRoomId: string): Vec2[] {
  if (fromRoomId === toRoomId) return [];

  const visited = new Set<string>();
  const queue: { roomId: string; path: Vec2[]; fromRoom: string }[] = [
    { roomId: fromRoomId, path: [], fromRoom: fromRoomId },
  ];
  visited.add(fromRoomId);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = ROOM_GRAPH.get(current.roomId) || [];

    for (const neighbor of neighbors) {
      if (visited.has(neighbor.roomId)) continue;
      // Add approach waypoint (inside current room) then exit waypoint (inside next room)
      const newPath = [...current.path, neighbor.approachPos, neighbor.exitPos];
      if (neighbor.roomId === toRoomId) return newPath;
      visited.add(neighbor.roomId);
      queue.push({ roomId: neighbor.roomId, path: newPath, fromRoom: current.roomId });
    }
  }

  return [];
}

/**
 * Check if a point collides with furniture or interactables (with radius padding).
 * Used for waypoint placement validation. No wall collision needed since NPCs have no collision.
 */
function pointCollidesWithFurniture(pos: Vec2, radius: number = 0.4): boolean {
  // Check furniture AABBs
  const furnitureAABBs = getFurnitureCollisionAABBs();
  for (let i = 0; i < furnitureAABBs.length; i++) {
    const box = furnitureAABBs[i];
    if (
      pos.x >= box.minX - radius &&
      pos.x <= box.maxX + radius &&
      pos.y >= box.minY - radius &&
      pos.y <= box.maxY + radius
    ) {
      return true;
    }
  }
  // Check interactable AABBs
  const interactableAABBs = getInteractableCollisionAABBs();
  for (let i = 0; i < interactableAABBs.length; i++) {
    const box = interactableAABBs[i];
    if (
      pos.x >= box.minX - radius &&
      pos.x <= box.maxX + radius &&
      pos.y >= box.minY - radius &&
      pos.y <= box.maxY + radius
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Find a non-colliding waypoint near the room center.
 * Uses a comprehensive grid search within the room to find the closest clear point.
 */
function findClearWaypointInRoom(room: typeof ROOMS[number]): Vec2 {
  const center = roomCenter(room);
  if (!pointCollidesWithFurniture(center)) return center;

  const bounds = roomBounds(room);
  const margin = 0.8; // Must be > NPC_RADIUS to keep waypoints clear of walls

  // Generate offsets in concentric rings with fine granularity
  // Ring distances: 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0, 6.0
  const distances = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0, 6.0];
  const angles = 8; // 8 directions per ring (every 45 degrees)

  for (const dist of distances) {
    for (let a = 0; a < angles; a++) {
      const angle = (a / angles) * Math.PI * 2;
      const candidate = {
        x: center.x + Math.cos(angle) * dist,
        y: center.y + Math.sin(angle) * dist,
      };
      // Ensure candidate is within room bounds (with margin)
      if (
        candidate.x < bounds.x + margin ||
        candidate.x > bounds.x + bounds.width - margin ||
        candidate.y < bounds.y + margin ||
        candidate.y > bounds.y + bounds.height - margin
      ) {
        continue;
      }
      if (!pointCollidesWithFurniture(candidate)) {
        return candidate;
      }
    }
  }

  // Last resort: try corners of the room (with margin)
  const corners = [
    { x: bounds.x + margin, y: bounds.y + margin },
    { x: bounds.x + bounds.width - margin, y: bounds.y + margin },
    { x: bounds.x + margin, y: bounds.y + bounds.height - margin },
    { x: bounds.x + bounds.width - margin, y: bounds.y + bounds.height - margin },
  ];
  for (const corner of corners) {
    if (!pointCollidesWithFurniture(corner)) {
      return corner;
    }
  }

  // Absolute fallback: return center (NPC collision avoidance will handle it)
  return center;
}

/**
 * Given a raw list of waypoints, ensure all consecutive pairs are axis-aligned.
 * If two consecutive waypoints differ in both x and y, insert an L-shaped corner point.
 * No wall collision checks needed - pathfinding through doors guarantees valid paths.
 * Prefers x_first (horizontal then vertical) corner direction.
 */
function makeAxisAligned(rawWaypoints: Vec2[]): Vec2[] {
  if (rawWaypoints.length <= 1) return rawWaypoints;
  const result: Vec2[] = [rawWaypoints[0]];
  for (let i = 1; i < rawWaypoints.length; i++) {
    const prev = result[result.length - 1]; // Use last added point (not raw prev)
    const curr = rawWaypoints[i];
    const dx = Math.abs(curr.x - prev.x);
    const dy = Math.abs(curr.y - prev.y);

    // Skip near-duplicate points (distance < 0.1)
    if (dx < 0.1 && dy < 0.1) continue;

    // If already axis-aligned (one axis difference < threshold), just add it
    if (dx < 0.15 || dy < 0.15) {
      result.push(curr);
      continue;
    }
    // Need to insert an L-shaped corner (prefer horizontal first)
    const cornerXFirst: Vec2 = { x: curr.x, y: prev.y };
    result.push(cornerXFirst);
    result.push(curr);
  }

  // Post-filter: remove any consecutive points that are too close together
  const filtered: Vec2[] = [result[0]];
  for (let i = 1; i < result.length; i++) {
    const last = filtered[filtered.length - 1];
    const pt = result[i];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 0.1) {
      filtered.push(pt);
    }
  }
  return filtered;
}

function buildRouteWaypoints(route: string[]): Vec2[] {
  const rawWaypoints: Vec2[] = [];
  for (let i = 0; i < route.length - 1; i++) {
    const doorPath = findPath(route[i], route[i + 1]);
    rawWaypoints.push(...doorPath);

    const targetRoom = ROOMS.find((r) => r.id === route[i + 1]);
    if (!targetRoom) continue;

    // If there's a next segment, add a waypoint biased toward the exit door
    // This prevents NPCs from navigating to a blocked room center
    if (i + 2 < route.length) {
      const exitDoorPath = findPath(route[i + 1], route[i + 2]);
      if (exitDoorPath.length > 0) {
        const exitDoor = exitDoorPath[0];
        const entryDoor = doorPath.length > 0 ? doorPath[doorPath.length - 1] : null;

        // Generate a midpoint between entry door and exit door within the room
        if (entryDoor) {
          const mid = { x: (entryDoor.x + exitDoor.x) / 2, y: (entryDoor.y + exitDoor.y) / 2 };
          if (!pointCollidesWithFurniture(mid)) {
            rawWaypoints.push(mid);
            continue;
          }
          // Midpoint blocked - try a point near the exit door (0.8 unit offset toward entry)
          const toEntry = { x: entryDoor.x - exitDoor.x, y: entryDoor.y - exitDoor.y };
          const toEntryLen = Math.hypot(toEntry.x, toEntry.y);
          if (toEntryLen > 0.5) {
            const nearExit = {
              x: exitDoor.x + (toEntry.x / toEntryLen) * 0.8,
              y: exitDoor.y + (toEntry.y / toEntryLen) * 0.8,
            };
            if (!pointCollidesWithFurniture(nearExit)) {
              rawWaypoints.push(nearExit);
              continue;
            }
          }
        }
      }
    }

    // Fallback: use the standard clear waypoint search
    rawWaypoints.push(findClearWaypointInRoom(targetRoom));
  }
  // Post-process: ensure all segments are axis-aligned (no diagonal lines)
  return makeAxisAligned(rawWaypoints);
}

// ---------------------------------------------------------------------------
// StealthSystem class
// ---------------------------------------------------------------------------

export class StealthSystem {
  calmValue = CALM_INITIAL;
  pulses: SoundPulse[] = [];
  private pulseTimer = 0;
  private pulseIdCounter = 0;

  guard: GuardNPC;
  guardIsMoving = false;
  private guardPath: Vec2[] = [];
  private guardPathIndex = 0;
  private _lastPathTarget: Vec2 | null = null;
  guardSleeping = true;
  private guardExtendedState: GuardExtendedState = "sleeping";
  private guardPatrolComplete = false;
  private guardTimeSinceContact = 999; // time since last outer ring contact (for decay delay)

  chef: ChefNPC;
  chefIsMoving = false;
  butler: ButlerNPC;
  butlerIsMoving = false;
  private butlerPath: Vec2[] = [];
  private butlerPathIndex = 0;
  liQing: PermanentSleepingNPC;
  liQingIsMoving = false;
  liYing: PermanentSleepingNPC;

  // Speech bubbles
  speechBubbles: SpeechBubble[] = [];

  // Legacy compatibility
  get sleepingChef(): SleepingNPC {
    return {
      id: "chef",
      name: "厨师",
      roomId: this.chef.roomId,
      position: this.chef.position,
      wakeValue: this.chef.wakeValue,
      wakeMax: this.chef.wakeMax,
      wakeRate: this.chef.wakeRate,
      decayRate: this.chef.decayRate,
      decayDelay: this.chef.decayDelay,
      timeSinceInnerContact: this.chef.timeSinceInnerContact,
      isInnerContact: this.chef.isInnerContact,
      luredAway: this.chef.state !== "sleeping",
    };
  }

  failed = false;
  failReason: "guard_flashlight" | "sleeping_npc_woke" | "butler_woke" | "li_qing_woke" | "li_ying_woke" | null = null;

  /** Debug: get all NPC waypoints for visualization */
  get debugNpcWaypoints(): { npcName: string; waypoints: Vec2[]; currentIndex: number }[] {
    const result: { npcName: string; waypoints: Vec2[]; currentIndex: number }[] = [];

    // Guard waypoints (dynamic path)
    if (this.guardPath.length > 0) {
      result.push({
        npcName: "警卫",
        waypoints: [...this.guardPath],
        currentIndex: this.guardPathIndex,
      });
    }

    // Chef waypoints
    if (this.chef.waypoints.length > 0) {
      result.push({
        npcName: "厨师",
        waypoints: [...this.chef.waypoints],
        currentIndex: this.chef.waypointIndex,
      });
    }

    // Butler waypoints
    if (this.butler.waypoints.length > 0) {
      result.push({
        npcName: "管家",
        waypoints: [...this.butler.waypoints],
        currentIndex: this.butler.waypointIndex,
      });
    }

    // Butler sub-path (butlerPath)
    if (this.butlerPath.length > 0) {
      result.push({
        npcName: "管家(子路径)",
        waypoints: [...this.butlerPath],
        currentIndex: this.butlerPathIndex,
      });
    }

    return result;
  }

  // Debug flag for toilet paper
  toiletPaperTaken = false;
  private _isHiding = false;

  constructor() {
    // Bed offsets (must match BED_OFFSET in renderer.ts)
    const BED_OFFSET: Record<string, { dx: number; dy: number }> = {
      butler_bedroom: { dx: -1, dy: 0 },
      master_bedroom: { dx: 0, dy: -2 },
    };

    // Guard starts sleeping in guard_bedroom (at bed position = room center + offset)
    const guardRoom = ROOMS.find((r) => r.id === "guard_bedroom")!;
    const guardCenter = roomCenter(guardRoom);
    const guardOff = BED_OFFSET["guard_bedroom"] || { dx: 0, dy: 0 };
    const guardPos = { x: guardCenter.x + guardOff.dx, y: guardCenter.y + guardOff.dy };
    this.guard = {
      position: { ...guardPos },
      direction: { x: 0, y: -1 },
      state: "sleeping",
      waypointIndex: 0,
      alertTarget: null,
      alertWaitTime: 0,
      speed: GUARD_PATROL_SPEED,
      wakeValue: 0,
      wakeMax: GUARD_WAKE_MAX,
    };
    this.guardExtendedState = "sleeping";
    this.guardSleeping = true;

    // Chef starts sleeping in chef_bedroom (at bed position = room center + offset)
    const chefRoom = ROOMS.find((r) => r.id === "chef_bedroom")!;
    const chefCenter = roomCenter(chefRoom);
    const chefOff = BED_OFFSET["chef_bedroom"] || { dx: 0, dy: 0 };
    const chefPos = { x: chefCenter.x + chefOff.dx, y: chefCenter.y + chefOff.dy };
    this.chef = {
      position: { ...chefPos },
      direction: { x: 0, y: -1 },
      state: "sleeping",
      speed: CHEF_PATROL_SPEED,
      wakeValue: 0,
      wakeMax: CHEF_WAKE_MAX,
      wakeRate: CHEF_WAKE_RATE,
      decayRate: CHEF_DECAY_RATE,
      decayDelay: CHEF_DECAY_DELAY,
      timeSinceInnerContact: 999,
      isInnerContact: false,
      waypoints: [],
      waypointIndex: 0,
      checkTimer: 0,
      roomId: "chef_bedroom",
    };

    // Butler starts sleeping in butler_bedroom (at bed position = room center + offset)
    const butlerRoom = ROOMS.find((r) => r.id === "butler_bedroom")!;
    const butlerCenter = roomCenter(butlerRoom);
    const butlerOff = BED_OFFSET["butler_bedroom"] || { dx: 0, dy: 0 };
    const butlerPos = { x: butlerCenter.x + butlerOff.dx, y: butlerCenter.y + butlerOff.dy };
    this.butler = {
      position: { ...butlerPos },
      direction: { x: 0, y: -1 },
      state: "sleeping",
      speed: BUTLER_MOVE_SPEED,
      wakeValue: 0,
      wakeMax: BUTLER_WAKE_MAX,
      wakeRate: BUTLER_WAKE_RATE,
      decayRate: BUTLER_DECAY_RATE,
      decayDelay: BUTLER_DECAY_DELAY,
      timeSinceInnerContact: 999,
      isInnerContact: false,
      waypoints: [],
      waypointIndex: 0,
      stayTimer: 0,
      stayDuration: 0,
      roomId: "butler_bedroom",
      alertTarget: null as Vec2 | null,
      alertWaitTime: 0,
      previousState: "sleeping" as string,
      previousWaypoints: [] as Vec2[],
      previousWaypointIndex: 0,
    };

    // Li Qing sleeps in master_bedroom (at bed position = room center + offset)
    const lqRoom = ROOMS.find((r) => r.id === "master_bedroom")!;
    const lqOff = BED_OFFSET["master_bedroom"] || { dx: 0, dy: 0 };
    const lqPos = { x: roomCenter(lqRoom).x + lqOff.dx, y: roomCenter(lqRoom).y + lqOff.dy };
    this.liQing = {
      id: "li_qing",
      name: "李青",
      position: { ...lqPos },
      roomId: "master_bedroom",
      wakeValue: 0,
      wakeMax: LI_QING_WAKE_MAX,
      wakeRate: LI_QING_WAKE_RATE,
      decayRate: LI_QING_DECAY_RATE,
      decayDelay: LI_QING_DECAY_DELAY,
      timeSinceContact: 999,
      isContact: false,
      state: "sleeping",
      direction: { x: 0, y: -1 },
      speed: 3.15, // -10% from 3.5
      alertTarget: null,
      alertWaitTime: 0,
      homePosition: { ...lqPos },
    };

    // Li Ying sleeps in right_mid_bedroom (at bed/room center)
    const lyRoom = ROOMS.find((r) => r.id === "right_mid_bedroom")!;
    const lyPos = roomCenter(lyRoom);
    this.liYing = {
      id: "li_ying",
      name: "李颖",
      position: { ...lyPos },
      roomId: "right_mid_bedroom",
      wakeValue: 0,
      wakeMax: LI_YING_WAKE_MAX,
      wakeRate: LI_YING_WAKE_RATE,
      decayRate: LI_YING_DECAY_RATE,
      decayDelay: LI_YING_DECAY_DELAY,
      timeSinceContact: 999,
      isContact: false,
      state: "sleeping",
      direction: { x: 0, y: -1 },
      speed: 3.15, // -10% from 3.5
      alertTarget: null,
      alertWaitTime: 0,
      homePosition: { ...lyPos },
    };

    // Guard starts patrol immediately at 02:00 (game start)
    this.startGuardPatrol();
  }

  addCalm(value: number): void {
    this.calmValue = Math.min(CALM_MAX, Math.max(CALM_MIN, this.calmValue + value));
  }

  /** Show a speech bubble above an NPC */
  showSpeechBubble(npcId: string, text: string, duration: number = 3.0): void {
    // Remove existing bubble for this NPC
    this.speechBubbles = this.speechBubbles.filter((b) => b.npcId !== npcId);
    // Find NPC position
    let pos: Vec2 = { x: 0, y: 0 };
    if (npcId === "chef") pos = this.chef.position;
    else if (npcId === "butler") pos = this.butler.position;
    else if (npcId === "guard") pos = this.guard.position;
    else if (npcId === "li_qing") pos = this.liQing.position;
    else if (npcId === "li_ying") pos = this.liYing.position;

    this.speechBubbles.push({ npcId, text, position: pos, remainingTime: duration });
  }

  /** Called by oven interaction: chef starts patrol to oven */
  lureChefWithOven(): void {
    if (this.chef.state !== "sleeping") return;
    this.chef.state = "patrolling_to_oven";
    this.chef.waypoints = buildRouteWaypoints(CHEF_ROUTE_TO_OVEN);
    // Navigate to oven's actual position
    this.chef.waypoints.push({ x: 5, y: 27.7 });
    this.chef.waypointIndex = 0;
    // Butler hears oven buzzer - speech bubble
    this.showSpeechBubble("butler", "我忘关烤箱了吗？？", 4.0);
  }

  /** Called by birthday box interaction: guard is attracted to living room by loud noise */
  triggerBirthdayBox(boxPosition: Vec2): void {
    // Wake the guard if sleeping
    if (this.guardExtendedState === "sleeping") {
      this.guardSleeping = false;
      this.guard.state = "alert";
      this.guardExtendedState = "alert";
    } else {
      // Override current state to alert
      this.guard.state = "alert";
      this.guardExtendedState = "alert";
    }
    // Set alert target to the birthday box position
    this.guard.alertTarget = { ...boxPosition };
    this.guard.alertWaitTime = 0;
    this.guard.speed = GUARD_ALERT_SPEED;
    this.computeGuardPathToTarget(boxPosition);
    // Speech bubble
    this.showSpeechBubble("guard", "什么声音？！", 3.0);
  }

  /** Called by time system: guard starts patrol */
  startGuardPatrol(): void {
    if (this.guardExtendedState !== "sleeping") return;
    this.guardExtendedState = "patrol";
    this.guardSleeping = false;
    this.guard.state = "patrol";
    this.guard.waypointIndex = 0;
    this.guard.speed = GUARD_PATROL_SPEED;
    this.guardPath = [];
    this.guardPathIndex = 0;
    this._lastPathTarget = null;
    this.guardPatrolComplete = false;
  }

  /** Called by time system: butler starts night routine */
  startButlerNightRoutine(): void {
    if (this.butler.state !== "sleeping") return;
    this.butler.state = "walking_to_bathroom";
    this.butler.waypoints = buildRouteWaypoints(BUTLER_ROUTE_TO_BATHROOM);
    this.butler.waypointIndex = 0;
    this.butler.wakeValue = 0;
  }

  update(
    playerPos: Vec2,
    isMoving: boolean,
    dt: number,
    isHiding: boolean = false
  ): { failed: boolean; reason?: "guard_flashlight" | "sleeping_npc_woke" | "butler_woke" | "li_qing_woke" | "li_ying_woke" } {
    if (this.failed) return { failed: true, reason: this.failReason! };

    // Store hiding state for sub-methods
    this._isHiding = isHiding;

    // Store player pos for permanent sleeper flashlight checks
    this._lastPlayerPos = { ...playerPos };

    // 1. Calm decay
    this.calmValue = Math.max(CALM_MIN, this.calmValue - CALM_DECAY_PER_SEC * dt);

    // 2. Generate sound pulses
    this.pulseTimer += dt;
    if (this.pulseTimer >= PULSE_INTERVAL) {
      this.pulseTimer -= PULSE_INTERVAL;
      const multiplier = isMoving ? MOVE_MULTIPLIER : STILL_MULTIPLIER;
      const innerMax = (3.6 / this.calmValue) * multiplier;
      const outerMax = (12 / this.calmValue) * multiplier;
      this.pulses.push({
        id: this.pulseIdCounter++,
        origin: { ...playerPos },
        innerMaxRadius: innerMax,
        outerMaxRadius: outerMax,
        age: 0,
        expandTime: PULSE_EXPAND_TIME,
        fadeTime: PULSE_FADE_TIME,
        dead: false,
      });
    }

    // 3. Update pulses
    let writeIdx = 0;
    for (let i = 0; i < this.pulses.length; i++) {
      const pulse = this.pulses[i];
      pulse.age += dt;
      if (pulse.age < pulse.expandTime + pulse.fadeTime) {
        this.pulses[writeIdx++] = pulse;
      }
    }
    this.pulses.length = writeIdx;

    // 4. Update guard
    const guardResult = this.updateGuard(playerPos, dt);
    if (guardResult.failed) {
      this.failed = true;
      this.failReason = "guard_flashlight";
      return { failed: true, reason: "guard_flashlight" };
    }

    // 5. Update chef
    const chefResult = this.updateChef(playerPos, dt);
    if (chefResult.failed) {
      this.failed = true;
      this.failReason = chefResult.reason as typeof this.failReason;
      return { failed: true, reason: chefResult.reason as "guard_flashlight" | "sleeping_npc_woke" };
    }

    // 6. Update butler
    const butlerResult = this.updateButler(playerPos, dt);
    if (butlerResult.failed) {
      this.failed = true;
      this.failReason = "butler_woke";
      return { failed: true, reason: "butler_woke" };
    }

    // 7. Update Li Qing (permanent sleeper)
    const lqPosBefore = { x: this.liQing.position.x, y: this.liQing.position.y };
    const lqResult = this.updatePermanentSleeper(this.liQing, dt);
    if (lqResult.failed) {
      this.failed = true;
      this.failReason = "li_qing_woke";
      return { failed: true, reason: "li_qing_woke" };
    }
    this.liQingIsMoving = dist(lqPosBefore, this.liQing.position) > 0.001;

    // 8. Li Ying special logic: always sleeping, never accumulates wake, never wakes up
    // (skip updatePermanentSleeper entirely for Li Ying)

    // 9. Update speech bubbles
    this.updateSpeechBubbles(dt);

    return { failed: false };
  }

  private updateSpeechBubbles(dt: number): void {
    // Update positions to follow NPCs
    for (const bubble of this.speechBubbles) {
      if (bubble.npcId === "chef") bubble.position = this.chef.position;
      else if (bubble.npcId === "butler") bubble.position = this.butler.position;
      else if (bubble.npcId === "guard") bubble.position = this.guard.position;
      else if (bubble.npcId === "li_qing") bubble.position = this.liQing.position;
      else if (bubble.npcId === "li_ying") bubble.position = this.liYing.position;
      bubble.remainingTime -= dt;
    }
    this.speechBubbles = this.speechBubbles.filter((b) => b.remainingTime > 0);
  }

  getPulseInnerRadius(pulse: SoundPulse): number {
    if (pulse.age >= pulse.expandTime) return pulse.innerMaxRadius;
    return (pulse.age / pulse.expandTime) * pulse.innerMaxRadius;
  }

  getPulseOuterRadius(pulse: SoundPulse): number {
    if (pulse.age >= pulse.expandTime) return pulse.outerMaxRadius;
    return (pulse.age / pulse.expandTime) * pulse.outerMaxRadius;
  }

  getPulseOpacity(pulse: SoundPulse): number {
    if (pulse.age < pulse.expandTime) return 1.0;
    const fadeProgress = (pulse.age - pulse.expandTime) / pulse.fadeTime;
    return Math.max(0, 1.0 - fadeProgress);
  }

  // ---------------------------------------------------------------------------
  // Guard AI
  // ---------------------------------------------------------------------------

  private updateGuard(playerPos: Vec2, dt: number): { failed: boolean } {
    const guard = this.guard;

    // If guard is sleeping, check outer ring for wake accumulation
    if (this.guardExtendedState === "sleeping") {
      // Inner ring = instant fail
      if (this.checkInnerRingContact(guard.position)) {
        guard.state = "fail";
        this.guardExtendedState = "fail";
        return { failed: true };
      }

      // Outer ring: accumulate wake from sound pulses
      let outerContact = false;
      for (let i = 0; i < this.pulses.length; i++) {
        const pulse = this.pulses[i];
        const outerR = this.getPulseOuterRadius(pulse);
        const d = dist(pulse.origin, guard.position);
        if (d <= outerR) {
          outerContact = true;
          break;
        }
      }

      if (outerContact) {
        this.guardTimeSinceContact = 0;
        guard.wakeValue = Math.min(guard.wakeMax, guard.wakeValue + GUARD_WAKE_RATE * dt);
      } else {
        this.guardTimeSinceContact += dt;
        if (this.guardTimeSinceContact > GUARD_DECAY_DELAY) {
          guard.wakeValue = Math.max(0, guard.wakeValue - GUARD_DECAY_RATE * dt);
        }
      }

      // If wake reaches max, guard wakes up and starts patrol
      if (guard.wakeValue >= guard.wakeMax) {
        guard.wakeValue = 0;
        this.guardSleeping = false;
        this.guardExtendedState = "patrol";
        guard.state = "patrol";
        guard.waypointIndex = 0;
        guard.speed = GUARD_PATROL_SPEED;
        this.guardPath = [];
        this.guardPathIndex = 0;
        this._lastPathTarget = null;
        this.guardPatrolComplete = false;
        this.showSpeechBubble("guard", "嗯？有动静...", 3.0);
      }

      return { failed: false };
    }

    // Inner ring touching patrolling/alert guard = instant detection (fail)
    if (this.checkInnerRingContact(guard.position)) {
      guard.state = "fail";
      this.guardExtendedState = "fail";
      return { failed: true };
    }

    // Check if any pulse's outer ring touches the guard - find newest (for alert behavior)
    let newestAlertPulse: SoundPulse | null = null;
    for (let i = 0; i < this.pulses.length; i++) {
      const pulse = this.pulses[i];
      const outerR = this.getPulseOuterRadius(pulse);
      const d = dist(pulse.origin, guard.position);
      if (d <= outerR) {
        if (!newestAlertPulse || pulse.age < newestAlertPulse.age) {
          newestAlertPulse = pulse;
        }
      }
    }

    if (newestAlertPulse) {
      const newTarget = newestAlertPulse.origin;
      const isSameTarget = guard.alertTarget && dist(guard.alertTarget, newTarget) < 0.5;
      if (!isSameTarget || guard.alertWaitTime > 0) {
        guard.state = "alert";
        this.guardExtendedState = "alert";
        guard.alertTarget = { ...newTarget };
        guard.alertWaitTime = 0;
        guard.speed = GUARD_ALERT_SPEED;
        this.computeGuardPathToTarget(guard.alertTarget);
      }
    }

    if (this.guardExtendedState === "patrol") {
      this.guardIsMoving = true;
      this.moveGuardPatrol(dt);
    } else if (this.guardExtendedState === "alert") {
      this.guardIsMoving = true;
      this.moveGuardAlert(dt);
    } else {
      this.guardIsMoving = false;
    }

    // Flashlight detection (hiding in wardrobe = immune)
    if (!this._isHiding && this.checkFlashlight(guard.position, guard.direction, playerPos)) {
      guard.state = "fail";
      this.guardExtendedState = "fail";
      return { failed: true };
    }

    return { failed: false };
  }

  private moveGuardPatrol(dt: number): void {
    const guard = this.guard;
    const targetRoomId = GUARD_PATROL_ROUTE[guard.waypointIndex];
    const targetRoom = ROOMS.find((r) => r.id === targetRoomId);
    if (!targetRoom) return;

    const target = findClearWaypointInRoom(targetRoom);
    const guardRoom = findRoomForPoint(guard.position);

    if (guardRoom === targetRoomId && dist(guard.position, target) < 1.0) {
      guard.waypointIndex++;
      if (guard.waypointIndex >= GUARD_PATROL_ROUTE.length) {
        this.guardExtendedState = "sleeping";
        this.guardSleeping = true;
        guard.waypointIndex = 0;
        this.guardPatrolComplete = true;
        const gbRoom = ROOMS.find((r) => r.id === "guard_bedroom")!;
        // Snap to bed position (room center, no offset for guard_bedroom)
        guard.position = { ...roomCenter(gbRoom) };
      }
      this.guardPath = [];
      this.guardPathIndex = 0;
      this._lastPathTarget = null;
      return;
    }

    if (this.guardPath.length === 0 || this.guardPathIndex >= this.guardPath.length) {
      const fromRoom = guardRoom || GUARD_PATROL_ROUTE[Math.max(0, guard.waypointIndex - 1)];
      const doorPath = findPath(fromRoom, targetRoomId);
      // Prepend current guard position so makeAxisAligned can insert L-shaped corners from current pos
      const fullPath = [{ ...guard.position }, ...doorPath, target];
      const aligned = makeAxisAligned(fullPath);
      // Remove the first point (guard's current position) from the aligned path
      this.guardPath = aligned.slice(1);
      this.guardPathIndex = 0;
    }

    if (this.guardPathIndex < this.guardPath.length) {
      const nextPoint = this.guardPath[this.guardPathIndex];
      if (this.moveNpcToward(guard, nextPoint, dt)) {
        this.guardPathIndex++;
      }
    }
  }

  private moveGuardAlert(dt: number): void {
    const guard = this.guard;
    if (!guard.alertTarget) {
      this.guardExtendedState = "patrol";
      guard.state = "patrol";
      guard.speed = GUARD_PATROL_SPEED;
      this.guardPath = [];
      this.guardPathIndex = 0;
      this._lastPathTarget = null;
      return;
    }

    const d = dist(guard.position, guard.alertTarget);
    if (d < 1.0) {
      this.guardIsMoving = false;
      guard.alertWaitTime += dt;
      if (guard.alertWaitTime >= GUARD_ALERT_WAIT) {
        this.guardExtendedState = "patrol";
        guard.state = "patrol";
        guard.speed = GUARD_PATROL_SPEED;
        guard.alertTarget = null;
        guard.alertWaitTime = 0;
        this.guardPath = [];
        this.guardPathIndex = 0;
        this._lastPathTarget = null;
      }
      return;
    }

    if (this.guardPath.length === 0 || this.guardPathIndex >= this.guardPath.length) {
      this.computeGuardPathToTarget(guard.alertTarget);
    }

    if (this.guardPathIndex < this.guardPath.length) {
      const nextPoint = this.guardPath[this.guardPathIndex];
      if (this.moveNpcToward(guard, nextPoint, dt)) {
        this.guardPathIndex++;
      }
    }
  }

  // Track committed movement axis per NPC to prevent oscillation
  private _npcCommittedAxis: Map<string, "x" | "y" | null> = new Map();

  /**
   * Move NPC toward a waypoint. No collision detection - NPCs move freely.
   * Movement is restricted to a single axis at a time (horizontal OR vertical).
   * Pathfinding through doors guarantees NPCs only enter rooms via doorways.
   */
  private moveNpcToward(npc: { position: Vec2; direction: Vec2; speed: number }, target: Vec2, dt: number, npcId: string = "guard"): boolean {
    const dx = target.x - npc.position.x;
    const dy = target.y - npc.position.y;
    const d = Math.hypot(dx, dy);

    const step = npc.speed * dt;

    // Smooth arrival: if step overshoots, just move to target (no large snap threshold)
    if (d <= step || d < 0.08) {
      npc.position = { ...target };
      if (Math.abs(dx) >= Math.abs(dy)) {
        npc.direction = { x: dx >= 0 ? 1 : -1, y: 0 };
      } else {
        npc.direction = { x: 0, y: dy >= 0 ? 1 : -1 };
      }
      this._npcCommittedAxis.delete(npcId);
      return true;
    }

    // Determine movement direction - ALWAYS single axis (no diagonal)
    // Use a hysteresis approach: once committed, stay committed until fully aligned
    const COMMIT_THRESHOLD = 0.08; // Threshold to consider "aligned" on an axis
    const CHOOSE_THRESHOLD = 0.08; // Threshold to consider an axis worth moving on
    let committed = this._npcCommittedAxis.get(npcId) || null;

    // Release committed axis ONLY if we've fully aligned on it (very tight threshold)
    if (committed === "x" && Math.abs(dx) < COMMIT_THRESHOLD) {
      committed = null;
    }
    if (committed === "y" && Math.abs(dy) < COMMIT_THRESHOLD) {
      committed = null;
    }

    if (!committed) {
      // Choose axis: prefer the axis with larger difference
      const canMoveX = Math.abs(dx) >= CHOOSE_THRESHOLD;
      const canMoveY = Math.abs(dy) >= CHOOSE_THRESHOLD;

      if (canMoveX && canMoveY) {
        // Strong hysteresis: only switch axis if the other is significantly larger
        committed = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      } else if (canMoveX) {
        committed = "x";
      } else if (canMoveY) {
        committed = "y";
      } else {
        // Both below threshold - move toward whichever is slightly larger
        committed = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      }
    }

    this._npcCommittedAxis.set(npcId, committed);

    // Move along the committed axis with smooth interpolation
    if (committed === "x") {
      const moveAmount = Math.min(step, Math.abs(dx));
      npc.position.x += (dx > 0 ? 1 : -1) * moveAmount;
      npc.direction = { x: dx > 0 ? 1 : -1, y: 0 };
    } else {
      const moveAmount = Math.min(step, Math.abs(dy));
      npc.position.y += (dy > 0 ? 1 : -1) * moveAmount;
      npc.direction = { x: 0, y: dy > 0 ? 1 : -1 };
    }

    return false;
  }

  private computeGuardPathToTarget(target: Vec2): void {
    if (this._lastPathTarget && dist(this._lastPathTarget, target) < 0.3) {
      if (this.guardPath.length > 0 && this.guardPathIndex < this.guardPath.length) {
        return;
      }
    }

    const guardRoom = findRoomForPoint(this.guard.position);
    const targetRoom = findRoomForPoint(target);
    let rawPath: Vec2[];
    if (guardRoom && targetRoom) {
      const doorPath = findPath(guardRoom, targetRoom);
      rawPath = [...doorPath, target];
    } else {
      rawPath = [target];
    }
    // Prepend current guard position so makeAxisAligned can insert corners from current pos
    const fullPath = [{ ...this.guard.position }, ...rawPath];
    const aligned = makeAxisAligned(fullPath);
    // Remove the first point (guard's current position) from the path
    this.guardPath = aligned.slice(1);
    this.guardPathIndex = 0;
    this._lastPathTarget = { ...target };
  }

  private checkFlashlight(npcPos: Vec2, npcDir: Vec2, playerPos: Vec2): boolean {
    const npcRoom = findRoomForPoint(npcPos);
    const playerRoom = findRoomForPoint(playerPos);
    if (!npcRoom || !playerRoom || npcRoom !== playerRoom) return false;

    const d = dist(npcPos, playerPos);
    if (d > FLASHLIGHT_RANGE) return false;

    const tpx = playerPos.x - npcPos.x;
    const tpy = playerPos.y - npcPos.y;
    const invD2 = 1 / d;
    const toPlayerX = tpx * invD2;
    const toPlayerY = tpy * invD2;
    const dot = npcDir.x * toPlayerX + npcDir.y * toPlayerY;
    if (dot < Math.cos(FLASHLIGHT_HALF_ANGLE)) return false;

    const blockingWalls = getFlashlightBlockingSegments(WALLS);
    if (lineIntersectsWalls(npcPos, playerPos, blockingWalls)) return false;

    return true;
  }

  // ---------------------------------------------------------------------------
  // Inner ring contact check (instant detection for any NPC)
  // ---------------------------------------------------------------------------

  private checkInnerRingContact(npcPos: Vec2): boolean {
    for (let i = 0; i < this.pulses.length; i++) {
      const pulse = this.pulses[i];
      const innerR = this.getPulseInnerRadius(pulse);
      const d = dist(pulse.origin, npcPos);
      if (d <= innerR) {
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Outer ring contact check (for sleeping NPCs - gradual wake)
  // ---------------------------------------------------------------------------

  private checkOuterRingContact(npcPos: Vec2): boolean {
    for (let i = 0; i < this.pulses.length; i++) {
      const pulse = this.pulses[i];
      const outerR = this.getPulseOuterRadius(pulse);
      const d = dist(pulse.origin, npcPos);
      if (d <= outerR) {
        return true;
      }
    }
    return false;
  }

  /** Check if a position is inside a specific room */
  private isPlayerInRoom(pos: Vec2, roomId: string): boolean {
    const room = ROOMS.find((r) => r.id === roomId);
    if (!room) return false;
    const b = roomBounds(room);
    return pos.x >= b.x && pos.x <= b.x + b.width && pos.y >= b.y && pos.y <= b.y + b.height;
  }

  // ---------------------------------------------------------------------------
  // Chef AI
  // ---------------------------------------------------------------------------

  private updateChef(playerPos: Vec2, dt: number): { failed: boolean; reason?: string } {
    const chef = this.chef;
    this.chefIsMoving = false;

    switch (chef.state) {
      case "sleeping": {
        // Inner ring = instant fail
        if (this.checkInnerRingContact(chef.position)) {
          chef.wakeValue = chef.wakeMax;
          return { failed: true, reason: "sleeping_npc_woke" };
        }

        // Outer ring = gradual accumulation
        const outerContact = this.checkOuterRingContact(chef.position);
        if (outerContact) {
          chef.isInnerContact = true;
          chef.timeSinceInnerContact = 0;
          chef.wakeValue = Math.min(chef.wakeMax, chef.wakeValue + chef.wakeRate * dt);
        } else {
          if (chef.isInnerContact) {
            chef.isInnerContact = false;
            chef.timeSinceInnerContact = 0;
          }
          chef.timeSinceInnerContact += dt;
          if (chef.timeSinceInnerContact >= chef.decayDelay) {
            chef.wakeValue = Math.max(0, chef.wakeValue - chef.decayRate * dt);
          }
        }

        // Wake max reached → chef enters alert patrol (like guard), not instant fail
        if (chef.wakeValue >= chef.wakeMax) {
          const alertPulse = this.findNewestPulseReaching(chef.position);
          if (alertPulse) {
            chef.state = "patrolling_to_oven"; // reuse patrol state for alert movement
            chef.waypoints = [{ ...alertPulse.origin }];
            chef.waypointIndex = 0;
            chef.wakeValue = 0;
            this.showSpeechBubble("chef", "谁在那里？", 2.5);
          } else {
            // No pulse, just reset wake and stay sleeping
            chef.wakeValue = chef.wakeMax * 0.5;
            this.showSpeechBubble("chef", "嗯...?", 2.0);
          }
        }
        break;
      }

      case "patrolling_to_oven": {
        this.chefIsMoving = true;
        if (chef.waypointIndex < chef.waypoints.length) {
          const target = chef.waypoints[chef.waypointIndex];
          if (this.moveNpcToward(chef, target, dt, "chef")) {
            chef.waypointIndex++;
          }
        } else {
          chef.state = "checking_oven";
          chef.checkTimer = 0;
          chef.roomId = "kitchen";
        }

        // Inner ring = instant detection (fail)
        if (this.checkInnerRingContact(chef.position)) {
          return { failed: true, reason: "sleeping_npc_woke" };
        }
        // Flashlight detection while patrolling (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(chef.position, chef.direction, playerPos)) {
          return { failed: true, reason: "guard_flashlight" };
        }
        break;
      }

      case "checking_oven": {
        chef.checkTimer += dt;
        if (chef.checkTimer >= CHEF_CHECK_DURATION) {
          chef.state = "returning";
          chef.waypoints = buildRouteWaypoints(CHEF_ROUTE_BACK);
          chef.waypointIndex = 0;
        }

        if (this.checkInnerRingContact(chef.position)) {
          return { failed: true, reason: "sleeping_npc_woke" };
        }
        if (!this._isHiding && this.checkFlashlight(chef.position, chef.direction, playerPos)) {
          return { failed: true, reason: "guard_flashlight" };
        }
        break;
      }

      case "returning": {
        this.chefIsMoving = true;
        if (chef.waypointIndex < chef.waypoints.length) {
          const target = chef.waypoints[chef.waypointIndex];
          if (this.moveNpcToward(chef, target, dt, "chef")) {
            chef.waypointIndex++;
          }
        } else {
          chef.state = "sleeping";
          chef.roomId = "chef_bedroom";
          const chefRoom = ROOMS.find((r) => r.id === "chef_bedroom")!;
          chef.position = { ...roomCenter(chefRoom) };
          chef.wakeValue = 0;
          chef.timeSinceInnerContact = 999;
          this.chefIsMoving = false;
        }

        if (this.checkInnerRingContact(chef.position)) {
          return { failed: true, reason: "sleeping_npc_woke" };
        }
        if (!this._isHiding && this.checkFlashlight(chef.position, chef.direction, playerPos)) {
          return { failed: true, reason: "guard_flashlight" };
        }
        break;
      }

      case "sleeping_post":
        break;
    }

    return { failed: false };
  }

  // ---------------------------------------------------------------------------
  // Butler AI (now with flashlight when walking)
  // ---------------------------------------------------------------------------

  private updateButler(playerPos: Vec2, dt: number): { failed: boolean } {
    const butler = this.butler;
    this.butlerIsMoving = false;

    switch (butler.state) {
      case "sleeping": {
        // Inner ring = instant fail
        if (this.checkInnerRingContact(butler.position)) {
          butler.wakeValue = butler.wakeMax;
          return { failed: true };
        }

        // Outer ring = gradual accumulation
        const outerContact = this.checkOuterRingContact(butler.position);
        if (outerContact) {
          butler.isInnerContact = true;
          butler.timeSinceInnerContact = 0;
          butler.wakeValue = Math.min(butler.wakeMax, butler.wakeValue + butler.wakeRate * dt);
        } else {
          if (butler.isInnerContact) {
            butler.isInnerContact = false;
            butler.timeSinceInnerContact = 0;
          }
          butler.timeSinceInnerContact += dt;
          if (butler.timeSinceInnerContact >= butler.decayDelay) {
            butler.wakeValue = Math.max(0, butler.wakeValue - butler.decayRate * dt);
          }
        }

        // Wake max → enter alert mode (patrol to sound source), not instant fail
        if (butler.wakeValue >= butler.wakeMax) {
          const alertPulse = this.findNewestPulseReaching(butler.position);
          if (alertPulse) {
            butler.previousState = "sleeping";
            butler.previousWaypoints = [];
            butler.previousWaypointIndex = 0;
            butler.state = "alert";
            butler.alertTarget = { ...alertPulse.origin };
            butler.alertWaitTime = 0;
            butler.speed = BUTLER_ALERT_SPEED;
            butler.wakeValue = 0;
            this.showSpeechBubble("butler", "谁在那里？", 2.5);
          } else {
            // No pulse found, reset wake partially
            butler.wakeValue = butler.wakeMax * 0.5;
            this.showSpeechBubble("butler", "嗯...?", 2.0);
          }
        }
        break;
      }

      case "walking_to_bathroom": {
        this.butlerIsMoving = true;
        // Check for sound pulses - enter alert (chase sound source)
        const walkAlertPulse = this.findNewestPulseReaching(butler.position);
        if (walkAlertPulse) {
          const newTarget = walkAlertPulse.origin;
          const isSameTarget = butler.alertTarget && dist(butler.alertTarget, newTarget) < 0.5;
          if (!isSameTarget || butler.alertWaitTime > 0) {
            butler.previousState = "walking_to_bathroom";
            butler.previousWaypoints = [...butler.waypoints];
            butler.previousWaypointIndex = butler.waypointIndex;
            butler.state = "alert";
            butler.alertTarget = { ...newTarget };
            butler.alertWaitTime = 0;
            butler.speed = BUTLER_ALERT_SPEED;
            this.showSpeechBubble("butler", "什么声音？", 2.0);
            break;
          }
        }

        if (butler.waypointIndex < butler.waypoints.length) {
          const target = butler.waypoints[butler.waypointIndex];
          if (this.moveNpcToward(butler, target, dt, "butler")) {
            butler.waypointIndex++;
          }
        } else {
          butler.state = "bathroom_stay";
          butler.roomId = "bathroom_2";
          const stayMinutes = this.toiletPaperTaken
            ? BUTLER_STAY_GAME_MINUTES_NO_PAPER
            : BUTLER_STAY_GAME_MINUTES_NORMAL;
          butler.stayDuration = stayMinutes * REAL_SECONDS_PER_GAME_MINUTE;
          butler.stayTimer = 0;
          // Speech bubble based on toilet paper
          if (this.toiletPaperTaken) {
            this.showSpeechBubble("butler", "谁用完了纸又没补。", 4.0);
          } else {
            this.showSpeechBubble("butler", "好困", 3.0);
          }
        }

        // Inner ring = instant fail when walking
        if (this.checkInnerRingContact(butler.position)) {
          return { failed: true };
        }
        // Butler has flashlight when walking (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(butler.position, butler.direction, playerPos)) {
          return { failed: true };
        }
        break;
      }

      case "bathroom_stay": {
        // If toilet paper is taken, butler stays indefinitely in bathroom
        // She only detects the player if they physically enter bathroom_2
        if (this.toiletPaperTaken) {
          // No alert from sound pulses - she's distracted/stuck
          // Only detect player if player is in bathroom_2 (inner ring contact)
          if (this.checkInnerRingContact(butler.position)) {
            return { failed: true };
          }
          // Flashlight detection only if player is in the same room (bathroom_2)
          if (!this._isHiding && this.isPlayerInRoom(playerPos, "bathroom_2") && this.checkFlashlight(butler.position, butler.direction, playerPos)) {
            return { failed: true };
          }
          // Never leave bathroom - stay indefinitely
          break;
        }

        // Normal behavior (toilet paper NOT taken): respond to sounds and eventually return
        const bathAlertPulse = this.findNewestPulseReaching(butler.position);
        if (bathAlertPulse) {
          const newTarget = bathAlertPulse.origin;
          const isSameTarget = butler.alertTarget && dist(butler.alertTarget, newTarget) < 0.5;
          if (!isSameTarget || butler.alertWaitTime > 0) {
            butler.previousState = "bathroom_stay";
            butler.previousWaypoints = [...butler.waypoints];
            butler.previousWaypointIndex = butler.waypointIndex;
            butler.state = "alert";
            butler.alertTarget = { ...newTarget };
            butler.alertWaitTime = 0;
            butler.speed = BUTLER_ALERT_SPEED;
            this.showSpeechBubble("butler", "谁在那里？", 2.0);
            break;
          }
        }

        butler.stayTimer += dt;
        if (butler.stayTimer >= butler.stayDuration) {
          butler.state = "returning";
          butler.waypoints = buildRouteWaypoints(BUTLER_ROUTE_BACK);
          butler.waypointIndex = 0;
        }

        // Inner ring = instant fail when in bathroom
        if (this.checkInnerRingContact(butler.position)) {
          return { failed: true };
        }
        // Butler has flashlight when in bathroom (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(butler.position, butler.direction, playerPos)) {
          return { failed: true };
        }
        break;
      }

      case "returning": {
        this.butlerIsMoving = true;
        // Check for sound pulses - enter alert (chase sound source)
        const retAlertPulse = this.findNewestPulseReaching(butler.position);
        if (retAlertPulse) {
          const newTarget = retAlertPulse.origin;
          const isSameTarget = butler.alertTarget && dist(butler.alertTarget, newTarget) < 0.5;
          if (!isSameTarget || butler.alertWaitTime > 0) {
            butler.previousState = "returning";
            butler.previousWaypoints = [...butler.waypoints];
            butler.previousWaypointIndex = butler.waypointIndex;
            butler.state = "alert";
            butler.alertTarget = { ...newTarget };
            butler.alertWaitTime = 0;
            butler.speed = BUTLER_ALERT_SPEED;
            this.showSpeechBubble("butler", "谁在那里？", 2.0);
            break;
          }
        }

        if (butler.waypointIndex < butler.waypoints.length) {
          const target = butler.waypoints[butler.waypointIndex];
          if (this.moveNpcToward(butler, target, dt, "butler")) {
            butler.waypointIndex++;
          }
        } else {
          butler.state = "sleeping";
          butler.roomId = "butler_bedroom";
          // Use bed position (room center + BED_OFFSET) to match initial spawn
          const butlerRoom = ROOMS.find((r) => r.id === "butler_bedroom")!;
          const butlerBedOff = { dx: -1, dy: 0 }; // matches BED_OFFSET["butler_bedroom"]
          const bCenter = roomCenter(butlerRoom);
          butler.position = { x: bCenter.x + butlerBedOff.dx, y: bCenter.y + butlerBedOff.dy };
          butler.wakeValue = 0;
          butler.timeSinceInnerContact = 999;
        }

        // Inner ring = instant fail when returning
        if (this.checkInnerRingContact(butler.position)) {
          return { failed: true };
        }
        // Butler has flashlight when returning too (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(butler.position, butler.direction, playerPos)) {
          return { failed: true };
        }
        break;
      }

      case "alert": {
        this.butlerIsMoving = true;
        // Butler chases sound source like guard
        if (!butler.alertTarget) {
          // No target, return to previous state
          this.butlerReturnFromAlert();
          break;
        }

        const dToTarget = dist(butler.position, butler.alertTarget);
        if (dToTarget < 1.0) {
          // Reached target, wait then return
          butler.alertWaitTime += dt;
          if (butler.alertWaitTime >= BUTLER_ALERT_WAIT) {
            this.butlerReturnFromAlert();
          }
        } else {
          // Move toward alert target using BFS pathfinding
          this.moveButlerTowardTarget(butler.alertTarget, dt);
        }

        // Check for newer pulse while in alert - re-target
        const alertPulse = this.findNewestPulseReaching(butler.position);
        if (alertPulse) {
          const newTarget = alertPulse.origin;
          const isSameTarget = butler.alertTarget && dist(butler.alertTarget, newTarget) < 0.5;
          if (!isSameTarget) {
            butler.alertTarget = { ...newTarget };
            butler.alertWaitTime = 0;
            this.butlerPath = [];
            this.butlerPathIndex = 0;
          }
        }

        // Inner ring = instant fail when alert
        if (this.checkInnerRingContact(butler.position)) {
          return { failed: true };
        }
        // Butler has flashlight when alert (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(butler.position, butler.direction, playerPos)) {
          return { failed: true };
        }
        break;
      }
    }

    return { failed: false };
  }

  // ---------------------------------------------------------------------------
  // Butler Alert Helpers
  // ---------------------------------------------------------------------------

  private findNewestPulseReaching(position: Vec2): SoundPulse | null {
    let newest: SoundPulse | null = null;
    for (let i = 0; i < this.pulses.length; i++) {
      const pulse = this.pulses[i];
      const outerR = this.getPulseOuterRadius(pulse);
      const d = dist(pulse.origin, position);
      if (d <= outerR) {
        if (!newest || pulse.age < newest.age) {
          newest = pulse;
        }
      }
    }
    return newest;
  }

  private butlerReturnFromAlert(): void {
    const butler = this.butler;
    const prev = butler.previousState as "sleeping" | "walking_to_bathroom" | "returning" | "bathroom_stay";
    if (prev === "sleeping") {
      // Return to bedroom and sleep (at left-shifted bed position)
      butler.state = "returning";
      const butlerRoom = ROOMS.find((r) => r.id === "butler_bedroom")!;
      const bBounds2 = roomBounds(butlerRoom);
      butler.waypoints = [{ x: bBounds2.x + bBounds2.width * 0.3, y: bBounds2.y + bBounds2.height / 2 }];
      butler.waypointIndex = 0;
    } else if (prev === "bathroom_stay") {
      // Return to bathroom and resume stay
      butler.state = "bathroom_stay";
      butler.roomId = "bathroom_2";
      // Resume stay with remaining time (stayTimer continues from where it was)
    } else {
      butler.state = prev;
      butler.waypoints = butler.previousWaypoints;
      butler.waypointIndex = butler.previousWaypointIndex;
    }
    butler.speed = BUTLER_MOVE_SPEED;
    butler.alertTarget = null;
    butler.alertWaitTime = 0;
    butler.wakeValue = 0;
    this.butlerPath = [];
    this.butlerPathIndex = 0;
  }

  private moveButlerTowardTarget(target: Vec2, dt: number): void {
    const butler = this.butler;
    const d = dist(butler.position, target);
    if (d < 0.3) return;

    // Use BFS pathfinding like guard, with axis-aligned post-processing
    if (this.butlerPath.length === 0 || this.butlerPathIndex >= this.butlerPath.length) {
      const butlerRoom = findRoomForPoint(butler.position);
      const targetRoom = findRoomForPoint(target);
      let rawPath: Vec2[];
      if (butlerRoom && targetRoom && butlerRoom !== targetRoom) {
        const doorPath = findPath(butlerRoom, targetRoom);
        rawPath = [...doorPath, target];
      } else {
        // Same room or unknown, move directly
        rawPath = [target];
      }
      // Prepend current position and make axis-aligned
      const fullPath = [{ ...butler.position }, ...rawPath];
      const aligned = makeAxisAligned(fullPath);
      this.butlerPath = aligned.slice(1);
      this.butlerPathIndex = 0;
    }

    if (this.butlerPathIndex < this.butlerPath.length) {
      const nextPoint = this.butlerPath[this.butlerPathIndex];
      if (this.moveNpcToward(butler, nextPoint, dt, "butler")) {
        this.butlerPathIndex++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Permanent Sleeping NPC (Li Qing, Li Ying)
  // ---------------------------------------------------------------------------

  private permanentSleeperPaths: Map<string, { path: Vec2[]; pathIndex: number; lastTarget: Vec2 | null }> = new Map();

  private updatePermanentSleeper(npc: PermanentSleepingNPC, dt: number): { failed: boolean } {
    switch (npc.state) {
      case "sleeping": {
        // Inner ring = instant fail
        if (this.checkInnerRingContact(npc.position)) {
          return { failed: true };
        }

        // Outer ring = gradual accumulation
        const outerContact = this.checkOuterRingContact(npc.position);
        if (outerContact) {
          npc.isContact = true;
          npc.timeSinceContact = 0;
          npc.wakeValue = Math.min(npc.wakeMax, npc.wakeValue + npc.wakeRate * dt);
        } else {
          if (npc.isContact) {
            npc.isContact = false;
            npc.timeSinceContact = 0;
          }
          npc.timeSinceContact += dt;
          if (npc.timeSinceContact >= npc.decayDelay) {
            npc.wakeValue = Math.max(0, npc.wakeValue - npc.decayRate * dt);
          }
        }

        // Wake max reached → enter alert mode (patrol to sound source)
        if (npc.wakeValue >= npc.wakeMax) {
          // Find the newest pulse reaching this NPC for alert target
          const alertPulse = this.findNewestPulseReaching(npc.position);
          if (alertPulse) {
            npc.state = "alert";
            npc.alertTarget = { ...alertPulse.origin };
            npc.alertWaitTime = 0;
            npc.wakeValue = 0;
            this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
            this.showSpeechBubble(npc.id, "什么声音？", 2.5);
          } else {
            // No pulse found, just enter alert toward player's last known direction
            npc.state = "alert";
            npc.alertTarget = null;
            npc.alertWaitTime = 0;
            npc.wakeValue = 0;
            this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
            this.showSpeechBubble(npc.id, "谁在那里？", 2.5);
          }
        }
        break;
      }

      case "alert": {
        // Inner ring = instant fail
        if (this.checkInnerRingContact(npc.position)) {
          return { failed: true };
        }

        // Flashlight detection while alert (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(npc.position, npc.direction, this.getPlayerPosForFlashlight())) {
          return { failed: true };
        }

        // Check for newer pulse - re-target
        const newerPulse = this.findNewestPulseReaching(npc.position);
        if (newerPulse && npc.alertTarget) {
          const newTarget = newerPulse.origin;
          const isSameTarget = dist(npc.alertTarget, newTarget) < 0.5;
          if (!isSameTarget) {
            npc.alertTarget = { ...newTarget };
            npc.alertWaitTime = 0;
            this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
          }
        }

        if (!npc.alertTarget) {
          // No target, wait briefly then return
          npc.alertWaitTime += dt;
          if (npc.alertWaitTime >= 3.0) {
            npc.state = "returning";
            this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
          }
          break;
        }

        const dToTarget = dist(npc.position, npc.alertTarget);
        if (dToTarget < 1.0) {
          // Reached target, wait then return home
          npc.alertWaitTime += dt;
          if (npc.alertWaitTime >= 3.0) {
            npc.state = "returning";
            this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
          }
        } else {
          // Move toward alert target using BFS pathfinding
          this.movePermanentSleeperToward(npc, npc.alertTarget, dt);
        }
        break;
      }

      case "returning": {
        // Inner ring = instant fail
        if (this.checkInnerRingContact(npc.position)) {
          return { failed: true };
        }

        // Flashlight detection while returning (hiding = immune)
        if (!this._isHiding && this.checkFlashlight(npc.position, npc.direction, this.getPlayerPosForFlashlight())) {
          return { failed: true };
        }

        // Check for new sound while returning - re-enter alert
        const retPulse = this.findNewestPulseReaching(npc.position);
        if (retPulse) {
          npc.state = "alert";
          npc.alertTarget = { ...retPulse.origin };
          npc.alertWaitTime = 0;
          this.permanentSleeperPaths.set(npc.id, { path: [], pathIndex: 0, lastTarget: null });
          this.showSpeechBubble(npc.id, "又有声音！", 2.0);
          break;
        }

        const dHome = dist(npc.position, npc.homePosition);
        if (dHome < 0.5) {
          // Arrived home, go back to sleep
          npc.state = "sleeping";
          npc.position = { ...npc.homePosition };
          npc.wakeValue = 0;
          npc.timeSinceContact = 999;
          npc.isContact = false;
          npc.alertTarget = null;
          npc.alertWaitTime = 0;
        } else {
          this.movePermanentSleeperToward(npc, npc.homePosition, dt);
        }
        break;
      }
    }

    return { failed: false };
  }

  private movePermanentSleeperToward(npc: PermanentSleepingNPC, target: Vec2, dt: number): void {
    let pathData = this.permanentSleeperPaths.get(npc.id);
    if (!pathData) {
      pathData = { path: [], pathIndex: 0, lastTarget: null };
      this.permanentSleeperPaths.set(npc.id, pathData);
    }

    if (pathData.path.length === 0 || pathData.pathIndex >= pathData.path.length ||
        !pathData.lastTarget || dist(pathData.lastTarget, target) > 0.5) {
      const npcRoom = findRoomForPoint(npc.position);
      const targetRoom = findRoomForPoint(target);
      if (npcRoom && targetRoom && npcRoom !== targetRoom) {
        const doorPath = findPath(npcRoom, targetRoom);
        pathData.path = [...doorPath, target];
      } else {
        pathData.path = [target];
      }
      pathData.pathIndex = 0;
      pathData.lastTarget = { ...target };
    }

    if (pathData.pathIndex < pathData.path.length) {
      const nextPoint = pathData.path[pathData.pathIndex];
      if (this.moveNpcToward(npc, nextPoint, dt, npc.id)) {
        pathData.pathIndex++;
      }
    }
  }

  // Track player position for flashlight checks on permanent sleepers
  private _lastPlayerPos: Vec2 = { x: 0, y: 0 };
  private getPlayerPosForFlashlight(): Vec2 {
    return this._lastPlayerPos;
  }

  // ---------------------------------------------------------------------------
  // Time system integration
  // ---------------------------------------------------------------------------

  /** Called by engine on each game minute change */
  onGameMinuteChanged(clockMinutesOfDay: number): void {
    // Guard patrol: every 30 minutes from 2:00 (120), including 2:00 itself
    const elapsed = clockMinutesOfDay - 120;
    if (elapsed >= 0 && elapsed % GUARD_PATROL_INTERVAL_MINUTES === 0) {
      if (this.guardExtendedState === "sleeping") {
        this.startGuardPatrol();
      }
    }
  }

  /** Called by engine when schedule triggers */
  onScheduleTriggered(scheduleId: string): void {
    if (scheduleId === "butler_night_toilet") {
      this.startButlerNightRoutine();
    }
  }

  /** Reset for new run */
  resetAll(): void {
    this.calmValue = CALM_INITIAL;
    this.pulses = [];
    this.pulseTimer = 0;
    this.failed = false;
    this.failReason = null;
    this.speechBubbles = [];

    // Bed offsets (must match BED_OFFSET in renderer.ts)
    const BED_OFFSET_RESET: Record<string, { dx: number; dy: number }> = {
      butler_bedroom: { dx: -1, dy: 0 },
      master_bedroom: { dx: 0, dy: -2 },
    };

    // Reset guard
    const guardRoom = ROOMS.find((r) => r.id === "guard_bedroom")!;
    const guardOffR = BED_OFFSET_RESET["guard_bedroom"] || { dx: 0, dy: 0 };
    this.guard.position = { x: roomCenter(guardRoom).x + guardOffR.dx, y: roomCenter(guardRoom).y + guardOffR.dy };
    this.guard.direction = { x: 0, y: -1 };
    this.guard.state = "patrol";
    this.guard.waypointIndex = 0;
    this.guard.alertTarget = null;
    this.guard.alertWaitTime = 0;
    this.guard.speed = GUARD_PATROL_SPEED;
    this.guardExtendedState = "sleeping";
    this.guardSleeping = true;
    this.guardPath = [];
    this.guardPathIndex = 0;
    this._lastPathTarget = null;
    this.guardPatrolComplete = false;

    // Reset chef
    const chefRoom = ROOMS.find((r) => r.id === "chef_bedroom")!;
    const chefOffR = BED_OFFSET_RESET["chef_bedroom"] || { dx: 0, dy: 0 };
    this.chef.position = { x: roomCenter(chefRoom).x + chefOffR.dx, y: roomCenter(chefRoom).y + chefOffR.dy };
    this.chef.direction = { x: 0, y: -1 };
    this.chef.state = "sleeping";
    this.chef.wakeValue = 0;
    this.chef.timeSinceInnerContact = 999;
    this.chef.isInnerContact = false;
    this.chef.waypoints = [];
    this.chef.waypointIndex = 0;
    this.chef.checkTimer = 0;
    this.chef.roomId = "chef_bedroom";

    // Reset butler (at bed position = room center + offset)
    const butlerRoom = ROOMS.find((r) => r.id === "butler_bedroom")!;
    const butlerOffR = BED_OFFSET_RESET["butler_bedroom"] || { dx: 0, dy: 0 };
    this.butler.position = { x: roomCenter(butlerRoom).x + butlerOffR.dx, y: roomCenter(butlerRoom).y + butlerOffR.dy };
    this.butler.direction = { x: 0, y: -1 };
    this.butler.state = "sleeping";
    this.butler.wakeValue = 0;
    this.butler.timeSinceInnerContact = 999;
    this.butler.isInnerContact = false;
    this.butler.waypoints = [];
    this.butler.waypointIndex = 0;
    this.butler.stayTimer = 0;
    this.butler.stayDuration = 0;
    this.butler.roomId = "butler_bedroom";

    // Reset Li Qing (at bed position = room center + offset)
    const lqRoom = ROOMS.find((r) => r.id === "master_bedroom")!;
    const lqOffR = BED_OFFSET_RESET["master_bedroom"] || { dx: 0, dy: 0 };
    const lqPos = { x: roomCenter(lqRoom).x + lqOffR.dx, y: roomCenter(lqRoom).y + lqOffR.dy };
    this.liQing.position = { ...lqPos };
    this.liQing.homePosition = { ...lqPos };
    this.liQing.wakeValue = 0;
    this.liQing.timeSinceContact = 999;
    this.liQing.isContact = false;
    this.liQing.state = "sleeping";
    this.liQing.alertTarget = null;
    this.liQing.alertWaitTime = 0;

    // Reset Li Ying (at bed/room center)
    const lyRoom = ROOMS.find((r) => r.id === "right_mid_bedroom")!;
    const lyPos = roomCenter(lyRoom);
    this.liYing.position = { ...lyPos };
    this.liYing.homePosition = { ...lyPos };
    this.liYing.wakeValue = 0;
    this.liYing.timeSinceContact = 999;
    this.liYing.isContact = false;
    this.liYing.state = "sleeping";
    this.liYing.alertTarget = null;
    this.liYing.alertWaitTime = 0;

    this.toiletPaperTaken = false;
  }
}

// Export constants for renderer
export const FLASHLIGHT_RANGE_EXPORT = FLASHLIGHT_RANGE;
export const FLASHLIGHT_HALF_ANGLE_EXPORT = FLASHLIGHT_HALF_ANGLE;