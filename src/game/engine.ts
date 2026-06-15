// Game engine for REMiniGame.
// Handles: 4-direction movement, wall/door collision, follow-camera clamping,
// nearest-interactable detection, F-key door opening with lock checks,
// stealth system integration, inventory, time system, success condition,
// wardrobe hiding, G-key coffee use, door lock hints (mansion_map gated).

import {
  DOORS,
  INTERACTABLES,
  ROOMS,
  SPAWN_POINT,
  WALLS,
  WORLD_BOUNDS,
} from "./mapData";
import {
  Door,
  GameEventName,
  GameEvents,
  Interactable,
  Vec2,
  Wall,
} from "./types";
import { StealthSystem, notifyDoorStateChange } from "./stealth";
import { Inventory, IMPORTANT_ITEMS } from "./inventory";
import { InfiltrationTimeSystem } from "./timeSystem";
import { getFurnitureCollisionAABBs, getInteractableCollisionAABBs, resetFurnitureCollisionCache, resetInteractableCollisionCache, FurnitureAABB } from "./furniture";

/**
 * Resets all shared module-level game state (INTERACTABLES, DOORS) without
 * needing an engine instance. Call this when GameScene is unmounted (e.g.
 * during court scenes) and a full run reset is needed before remounting.
 */
export function resetSharedGameState(): void {
  // Reset interactables
  for (const it of INTERACTABLES) {
    it.consumed = false;
  }
  resetFurnitureCollisionCache();
  resetInteractableCollisionCache();

  // Reset doors
  for (const door of DOORS) {
    if (door.initialState) {
      door.state = door.initialState;
    } else {
      door.state = "closed";
    }
  }
  notifyDoorStateChange();
}

const PLAYER_RADIUS = 0.27;
const MOVE_SPEED = 3.78; // -10% from 4.2
const INTERACT_DISTANCE = 1.8;
const DOOR_INTERACT_DISTANCE = 1.8;
const AUTO_CLOSE_DISTANCE = 2.5;

const STEALTH_UPDATE_INTERVAL = 0; // Run every frame for smooth NPC movement
const NEAREST_UPDATE_INTERVAL = 0.1;

// --------------------------- Event bus -------------------------------------

type Handler<K extends GameEventName> = (payload: GameEvents[K]) => void;

class EventBus {
  private handlers: { [K in GameEventName]?: Set<Handler<K>> } = {};

  on<K extends GameEventName>(name: K, handler: Handler<K>): () => void {
    if (!this.handlers[name]) this.handlers[name] = new Set();
    (this.handlers[name] as Set<Handler<K>>).add(handler);
    return () => {
      (this.handlers[name] as Set<Handler<K>>)?.delete(handler);
    };
  }

  emit<K extends GameEventName>(name: K, payload: GameEvents[K]): void {
    const set = this.handlers[name] as Set<Handler<K>> | undefined;
    if (!set) return;
    set.forEach((h) => h(payload));
  }
}

// --------------------------- Geometry helpers -------------------------------

function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) return { x: a.x, y: a.y };
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + abx * t, y: a.y + aby * t };
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function doorBlockSegment(door: Door): Wall {
  const half = door.width / 2;
  if (door.orientation === "horizontal") {
    return {
      a: { x: door.position.x - half, y: door.position.y },
      b: { x: door.position.x + half, y: door.position.y },
    };
  }
  return {
    a: { x: door.position.x, y: door.position.y - half },
    b: { x: door.position.x, y: door.position.y + half },
  };
}

// --------------------------- Line-of-sight helper ---------------------------

/** Check if two line segments (p1-p2) and (p3-p4) intersect */
function segmentsIntersect(p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2): boolean {
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-10) return false;
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom;
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom;
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99;
}

// --------------------------- Engine -----------------------------------------

export class GameEngine {
  player: Vec2;
  facingDirection: Vec2 = { x: 0, y: 1 }; // default facing down
  readonly bus = new EventBus();
  readonly stealth: StealthSystem;
  readonly inventory: Inventory;
  readonly timeSystem: InfiltrationTimeSystem;
  isMoving = false;
  isHiding = false;
  success = false;
  liQingKilled = false;
  liqingSafeOpened = false;

  private nearestId: string | null = null;
  private nearestDoorId: string | null = null;
  private _nearLiQingWithKnife = false;

  nearestInteractable: Interactable | null = null;
  nearestDoor: Door | null = null;

  private _blockingSegments: Wall[] | null = null;
  private _doorStateVersion = 0;
  private _cachedDoorVersion = -1;

  private _stealthAccum = 0;
  private _nearestAccum = 0;
  private _failEmitted = false;

  timedAction: { id: string; remaining: number } | null = null;
  private _recentlyOpenedDoors: Map<string, number> = new Map();

  constructor() {
    this.player = { ...SPAWN_POINT };
    this.stealth = new StealthSystem();
    this.inventory = new Inventory();
    this.timeSystem = new InfiltrationTimeSystem();
    this._rebuildBlockingSegments();

    this.timeSystem.onGameMinuteChanged((clockMinutesOfDay) => {
      this.stealth.onGameMinuteChanged(clockMinutesOfDay);
    });

    this.timeSystem.onScheduleTriggered((scheduleId) => {
      this.stealth.onScheduleTriggered(scheduleId);
    });
  }

  private _rebuildBlockingSegments(): void {
    const blocking: Wall[] = [];
    for (let i = 0; i < WALLS.length; i++) {
      blocking.push(WALLS[i]);
    }
    for (const door of DOORS) {
      if (door.state !== "open") {
        blocking.push(doorBlockSegment(door));
      }
    }
    this._blockingSegments = blocking;
    this._cachedDoorVersion = this._doorStateVersion;
  }

  private getBlockingSegments(): Wall[] {
    if (this._cachedDoorVersion !== this._doorStateVersion) {
      this._rebuildBlockingSegments();
    }
    return this._blockingSegments!;
  }

  private collides(pos: Vec2): boolean {
    const segments = this.getBlockingSegments();
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const cp = closestPointOnSegment(pos, seg.a, seg.b);
      if (dist(pos, cp) < PLAYER_RADIUS) return true;
    }
    // Furniture AABB collision
    const aabbs = getFurnitureCollisionAABBs();
    for (let i = 0; i < aabbs.length; i++) {
      const box = aabbs[i];
      // Point-in-expanded-AABB check (expand by player radius)
      if (
        pos.x >= box.minX - PLAYER_RADIUS &&
        pos.x <= box.maxX + PLAYER_RADIUS &&
        pos.y >= box.minY - PLAYER_RADIUS &&
        pos.y <= box.maxY + PLAYER_RADIUS
      ) {
        return true;
      }
    }
    // Interactable AABB collision (large items like wardrobes, bookshelves, safes, etc.)
    const interactableAabbs = getInteractableCollisionAABBs();
    for (let i = 0; i < interactableAabbs.length; i++) {
      const box = interactableAabbs[i];
      if (
        pos.x >= box.minX - PLAYER_RADIUS &&
        pos.x <= box.maxX + PLAYER_RADIUS &&
        pos.y >= box.minY - PLAYER_RADIUS &&
        pos.y <= box.maxY + PLAYER_RADIUS
      ) {
        return true;
      }
    }
    return false;
  }

  private tryMoveAxis(dx: number, dy: number): void {
    const next = { x: this.player.x + dx, y: this.player.y + dy };
    next.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, next.x));
    next.y = Math.max(WORLD_BOUNDS.minY, Math.min(WORLD_BOUNDS.maxY, next.y));
    if (!this.collides(next)) {
      this.player = next;
    }
  }

  update(dir: Vec2, dt: number): void {
    if (this.success) return;

    let { x, y } = dir;

    // Four-directional: keep only one axis
    if (x !== 0 && y !== 0) {
      if (Math.abs(x) >= Math.abs(y)) y = 0;
      else x = 0;
    }

    // If hiding in wardrobe, cannot move
    if (this.isHiding) {
      x = 0;
      y = 0;
    }

    this.isMoving = x !== 0 || y !== 0;

    if (this.isMoving) {
      if (x !== 0) x = x > 0 ? 1 : -1;
      if (y !== 0) y = y > 0 ? 1 : -1;
      // Update facing direction
      this.facingDirection = { x, y };
      const step = MOVE_SPEED * dt;
      this.tryMoveAxis(x * step, 0);
      this.tryMoveAxis(0, y * step);
      this.bus.emit("PlayerMoved", { position: { ...this.player } });
    }

    // Timed action countdown
    if (this.timedAction) {
      this.timedAction.remaining -= dt;
      if (this.timedAction.remaining <= 0) {
        const actionId = this.timedAction.id;
        this.timedAction = null;
        if (actionId.startsWith("seal_")) {
          const doorId = actionId.replace("seal_", "");
          const door = DOORS.find((d) => d.id === doorId);
          if (door) {
            door.state = "open";
            this._doorStateVersion++;
            notifyDoorStateChange();
            this.bus.emit("DoorStateChanged", { doorId: door.id, state: "open" });
          }
        }
      }
    }

    // Time system tick
    this.timeSystem.tick(dt);

    // AutoClose doors
    this.updateAutoCloseDoors(dt);

    // Throttled: stealth system update
    this._stealthAccum += dt;
    if (this._stealthAccum >= STEALTH_UPDATE_INTERVAL) {
      const stealthDt = this._stealthAccum;
      this._stealthAccum = 0;

      const effectiveMoving = this.isMoving && !this.isHiding;
      const result = this.stealth.update(this.player, effectiveMoving, stealthDt, this.isHiding);
      if (result.failed && result.reason && !this._failEmitted) {
        this._failEmitted = true;
        this.bus.emit("FailRequested", { reason: result.reason });
      }
    }

    // Throttled: nearest interactable/door detection
    this._nearestAccum += dt;
    if (this._nearestAccum >= NEAREST_UPDATE_INTERVAL) {
      this._nearestAccum = 0;
      this.updateNearest();
      this.updateNearestDoor();
    }
  }

  private updateAutoCloseDoors(dt: number): void {
    const toClose: string[] = [];
    for (const [doorId, elapsed] of this._recentlyOpenedDoors.entries()) {
      const newElapsed = elapsed + dt;
      this._recentlyOpenedDoors.set(doorId, newElapsed);
      if (newElapsed > 0.5) {
        const door = DOORS.find((d) => d.id === doorId);
        if (door && door.state === "open" && door.autoClose) {
          const d = dist(this.player, door.position);
          if (d > AUTO_CLOSE_DISTANCE) {
            toClose.push(doorId);
          }
        }
      }
    }
    for (const doorId of toClose) {
      const door = DOORS.find((d) => d.id === doorId);
      if (door) {
        door.state = "closed";
        this._doorStateVersion++;
        notifyDoorStateChange();
        this._recentlyOpenedDoors.delete(doorId);
      }
    }
  }

  /** Check if there is a clear line of sight (no wall blocking) between player and target */
  private hasLineOfSight(target: Vec2): boolean {
    const segments = this.getBlockingSegments();
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (segmentsIntersect(this.player, target, seg.a, seg.b)) {
        return false;
      }
    }
    return true;
  }

  private updateNearest(): void {
    let best: Interactable | null = null;
    let bestDist = INTERACT_DISTANCE;
    for (const it of INTERACTABLES) {
      // Allow re-interaction with consumed safes (e.g. re-reading letter)
      if (it.consumed && it.kind !== "safe") continue;
      const d = dist(this.player, it.position);
      if (d <= bestDist) {
        // Check line of sight - wall between player and interactable blocks interaction
        if (!this.hasLineOfSight(it.position)) continue;
        bestDist = d;
        best = it;
      }
    }

    // Check proximity to 李青 for knife kill option
    // Requires: knife in inventory AND master bedroom safe has been opened
    const nearLiQing = !this.liQingKilled
      && this.inventory.hasItem("knife")
      && this.liqingSafeOpened
      && this.stealth.liQing.state === "sleeping"
      && dist(this.player, this.stealth.liQing.position) <= INTERACT_DISTANCE
      && this.hasLineOfSight(this.stealth.liQing.position);

    // If near 李青 with knife and no closer interactable, prioritize kill prompt
    if (nearLiQing && (!best || dist(this.player, this.stealth.liQing.position) < bestDist)) {
      // Override: show kill prompt instead of normal interactable
      this.nearestInteractable = null;
      if (!this._nearLiQingWithKnife) {
        this._nearLiQingWithKnife = true;
        this.nearestId = "__kill_li_qing__";
        this.bus.emit("InteractionAvailable", {
          targetId: "__kill_li_qing__",
          interactionText: "E 杀死李青",
        });
      }
      return;
    }

    // Clear kill prompt if no longer near
    if (this._nearLiQingWithKnife && !nearLiQing) {
      this._nearLiQingWithKnife = false;
      this.nearestId = null;
      this.bus.emit("InteractionAvailable", null);
    }

    this.nearestInteractable = best;
    const newId = best ? best.id : null;
    if (newId !== this.nearestId) {
      this.nearestId = newId;
      if (best) {
        let text = "E 调查";
        if (best.kind === "pickup") text = "E 拾取";
        else if (best.kind === "safe") text = best.consumed ? "E 查看" : "E 打开";
        else if (best.kind === "interact") text = "E 互动";
        else if (best.kind === "oven") text = "E 开启高温";
        else if (best.kind === "wardrobe") text = this.isHiding ? "E 出来" : "E 躲入衣柜";
        else if (best.kind === "birthday_box") text = "E 启动礼盒";
        this.bus.emit("InteractionAvailable", {
          targetId: best.id,
          interactionText: text,
        });
      } else {
        this.bus.emit("InteractionAvailable", null);
      }
    }
  }

  private updateNearestDoor(): void {
    let best: Door | null = null;
    let bestDist = DOOR_INTERACT_DISTANCE;
    for (const door of DOORS) {
      if (door.state === "open") continue;
      const d = dist(this.player, door.position);
      if (d <= bestDist) {
        bestDist = d;
        best = door;
      }
    }
    this.nearestDoor = best;
    const newId = best ? best.id : null;
    if (newId !== this.nearestDoorId) {
      this.nearestDoorId = newId;
      if (best) {
        this.bus.emit("DoorInteractAvailable", { text: "F 开门" });
      } else {
        this.bus.emit("DoorInteractAvailable", null);
      }
    }
  }

  interact(): Interactable | null {
    if (this.success) return null;

    // Handle kill 李青 interaction
    if (this._nearLiQingWithKnife && !this.liQingKilled) {
      this.liQingKilled = true;
      this._nearLiQingWithKnife = false;
      this.nearestId = null;
      this.bus.emit("InteractionAvailable", null);
      this.bus.emit("KillLiQingRequested", {});
      return null;
    }

    const target = this.nearestInteractable;
    if (!target) return null;

    // Wardrobe interaction
    if (target.kind === "wardrobe") {
      if (this.isHiding) {
        // Exit wardrobe - teleport player outside collision bounds to avoid getting stuck
        this.isHiding = false;
        // Calculate safe exit position below the wardrobe collision AABB
        const baseWorldRadius = 0.25;
        const baseSize = baseWorldRadius * 2.8;
        const mult = 4.0; // wardrobe size multiplier
        const worldSize = baseSize * mult;
        const shrink = 0.6;
        const half = (worldSize * shrink) / 2;
        const exitOffset = half + PLAYER_RADIUS + 0.05; // just outside collision
        // Try exiting downward first; if that collides, try up, left, right
        const offsets = [
          { x: 0, y: exitOffset },   // down
          { x: 0, y: -exitOffset },  // up
          { x: -exitOffset, y: 0 },  // left
          { x: exitOffset, y: 0 },   // right
        ];
        let exitPos = { x: target.position.x, y: target.position.y + exitOffset };
        for (const off of offsets) {
          const candidate = { x: target.position.x + off.x, y: target.position.y + off.y };
          if (!this.collides(candidate)) {
            exitPos = candidate;
            break;
          }
        }
        this.player = exitPos;
        this.bus.emit("HidingChanged", { hiding: false });
        this.bus.emit("ShowMessage", { text: "你从衣柜中出来了。", title: "衣柜" });
      } else {
        // Enter wardrobe
        this.isHiding = true;
        this.player = { ...target.position };
        this.bus.emit("HidingChanged", { hiding: true });
        this.bus.emit("ShowMessage", { text: "你躲进了衣柜中。声音减少50%。再按E出来。", title: "衣柜" });
      }
      return target;
    }

    // Oven interaction
    if (target.kind === "oven") {
      this.stealth.lureChefWithOven();
      // Don't consume - allow repeated interactions
      this.bus.emit("ShowMessage", { text: "你打开了烤箱的高温档。蜂鸣声会引来厨师。", title: "烤箱" });
      return target;
    }

    // Safe interaction (both first-time and re-read after consumed)
    if (target.kind === "safe") {
      return target;
    }

    // Pickup interaction
    if (target.kind === "pickup" && target.itemId) {
      this.inventory.addItem(target.itemId);
      target.consumed = true;
      resetInteractableCollisionCache();
      this.bus.emit("InventoryChanged", { items: this.inventory.getItems() });

      const itemName = Inventory.getItemName(target.itemId);
      if (IMPORTANT_ITEMS.has(target.itemId)) {
        this.bus.emit("ItemPickupToast", { itemName });
      }

      // Special: mansion_map reveals lock info
      if (target.itemId === "mansion_map") {
        this.bus.emit("ShowMessage", { text: "获得了宅邸中部分被锁上的房间信息。", title: "宅邸地图" });
      }

      // Special: toilet_paper affects butler stay duration
      if (target.itemId === "toilet_paper") {
        this.stealth.toiletPaperTaken = true;
      }

      // Note: success is triggered by interacting with the exit door, not by picking up shoes

      return target;
    }

    // Birthday box interaction: requires 2 batteries to activate
    if (target.kind === "birthday_box") {
      const hasBattery1 = this.inventory.hasItem("battery_1");
      const hasBattery2 = this.inventory.hasItem("battery_2");
      if (hasBattery1 && hasBattery2) {
        // Consume batteries and activate the box
        this.inventory.removeItem("battery_1");
        this.inventory.removeItem("battery_2");
        target.consumed = true;
        resetInteractableCollisionCache();
        this.bus.emit("InventoryChanged", { items: this.inventory.getItems() });
        // Trigger guard distraction
        this.stealth.triggerBirthdayBox(target.position);
        this.bus.emit("ShowMessage", {
          text: "你装入电池并启动了礼盒。礼盒发出巨大的音乐声！保安被吸引过来了。",
          title: "生日惊喜礼盒",
        });
      } else if (hasBattery1 || hasBattery2) {
        this.bus.emit("ShowMessage", {
          text: "礼盒需要2节电池才能启动。你目前只有1节电池。",
          title: "生日惊喜礼盒",
        });
      } else {
        this.bus.emit("ShowMessage", {
          text: "一个包装精美的礼盒，需要2节电池才能启动。启动后会发出巨大声响。",
          title: "生日惊喜礼盒",
        });
      }
      return target;
    }

    // Exit door interaction
    if (target.id === "interact_exit") {
      if (this.inventory.hasItem("odd_canvas_shoes")) {
        // Has shoes: directly trigger ending, no message
        this.success = true;
        this.bus.emit("SuccessRequested", {});
        return target;
      }
      // No shoes: show hint
      target.message = "还没拿到帆布鞋，现在还不能离开。";
      return target;
    }

    // Investigate / interact
    if (target.kind === "investigate" || target.kind === "interact") {
      // Track investigated items
      this.inventory.markInvestigated(target.id);

      // Special: knife cabinet requires knife_cabinet_key
      if (target.id === "interact_knife_cabinet") {
        if (!this.inventory.hasItem("knife_cabinet_key")) {
          target.message = "这个刀柜被锁上了，里面摆满了刀。";
          return target;
        } else {
          // Has key - give knife
          this.inventory.addItem("knife");
          target.consumed = true;
          resetInteractableCollisionCache();
          target.message = "你用钥匙打开了刀柜，获取了「刀」。";
          return target;
        }
      }
      if (target.consumeOnUse) {
        target.consumed = true;
        resetInteractableCollisionCache();
      }
      return target;
    }

    return target;
  }

  openNearestDoor(): void {
    if (this.success || this.isHiding) return;
    const door = this.nearestDoor;
    if (!door) return;

    // Check lock type
    if (door.lockType === "item" && door.requiredItem) {
      if (!this.inventory.hasItem(door.requiredItem)) {
        // Lock hint: only show generic "locked" until mansion_map is obtained
        if (this.inventory.hasItem("mansion_map")) {
          const keyName = Inventory.getItemName(door.requiredItem);
          this.bus.emit("DoorLocked", { message: `这扇门锁上了。需要「${keyName}」才能打开。` });
        } else {
          this.bus.emit("DoorLocked", { message: "门锁上了。" });
        }
        return;
      }
      // Has key - open door
      door.state = "open";
      this._doorStateVersion++;
      notifyDoorStateChange();
      this._recentlyOpenedDoors.set(door.id, 0);
      this.bus.emit("DoorStateChanged", { doorId: door.id, state: "open" });
      return;
    }

    if (door.lockType === "sealed") {
      if (!this.inventory.hasItem("knife")) {
        this.bus.emit("DoorLocked", { message: "这个门被封条封住了，直接撕开会发出很大声响，需要其他道具。" });
        return;
      }
      // Start cutting
      this.timedAction = { id: `seal_${door.id}`, remaining: 4.0 };
      this.bus.emit("ShowMessage", { text: "正在割开封条...（4秒）", title: "封条" });
      return;
    }

    if (door.lockType === "safe") {
      if (this.inventory.hasItem("mansion_map")) {
        this.bus.emit("DoorLocked", { message: "需要输入密码才能打开。" });
      } else {
        this.bus.emit("DoorLocked", { message: "门锁上了。" });
      }
      return;
    }

    // Normal door (lockType === "none" or closed)
    door.state = "open";
    this._doorStateVersion++;
    notifyDoorStateChange();
    this._recentlyOpenedDoors.set(door.id, 0);
    this.bus.emit("DoorStateChanged", { doorId: door.id, state: "open" });
  }

  submitSafePassword(safeId: string, password: string): boolean {
    const target = INTERACTABLES.find((it) => it.id === safeId && it.kind === "safe");
    if (!target || !target.safePassword) return false;
    if (password !== target.safePassword) return false;

    target.consumed = true;
    resetInteractableCollisionCache();

    // Track if 李青's master bedroom safe was opened (required for kill option)
    if (safeId === "safe_master") {
      this.liqingSafeOpened = true;
    }

    // Show safe message if defined
    if (target.message) {
      this.bus.emit("ShowMessage", { text: target.message, title: target.label || "保险箱" });
    }

    // Give items from safe (single itemId or safeItems array)
    const itemsToGive: string[] = [];
    if (target.itemId) itemsToGive.push(target.itemId);
    if (target.safeItems) itemsToGive.push(...target.safeItems);

    for (const id of itemsToGive) {
      this.inventory.addItem(id);
      const itemName = Inventory.getItemName(id);
      if (IMPORTANT_ITEMS.has(id)) {
        this.bus.emit("ItemPickupToast", { itemName });
      }
      // Note: success is triggered by interacting with the exit door, not by picking up shoes
    }
    if (itemsToGive.length > 0) {
      this.bus.emit("InventoryChanged", { items: this.inventory.getItems() });
    }
    return true;
  }

  useCoffee(): void {
    if (!this.inventory.hasItem("coffee")) {
      this.bus.emit("ShowMessage", { text: "你没有咖啡可以使用。", title: "物品" });
      return;
    }
    this.inventory.removeItem("coffee");
    this.stealth.addCalm(2.0);
    this.bus.emit("InventoryChanged", { items: this.inventory.getItems() });
    this.bus.emit("ShowMessage", { text: "喝了一杯咖啡，冷静值+2。", title: "咖啡" });
  }



  debugUnlockAllDoors(): void {
    for (const door of DOORS) {
      door.state = "open";
    }
    this._doorStateVersion++;
    notifyDoorStateChange();
  }

  resetRun(): void {
    this.player = { ...SPAWN_POINT };
    this.success = false;
    this.isMoving = false;
    this.isHiding = false;
    this.liQingKilled = false;
    this.liqingSafeOpened = false;
    this._nearLiQingWithKnife = false;
    this.nearestId = null;
    this.nearestDoorId = null;
    this.nearestInteractable = null;
    this.nearestDoor = null;
    this.timedAction = null;
    this._recentlyOpenedDoors.clear();

    // Reset inventory
    this.inventory.clearRunItems();
    this.bus.emit("InventoryChanged", { items: [] });

    // Reset interactables
    for (const it of INTERACTABLES) {
      it.consumed = false;
    }
    resetFurnitureCollisionCache(); // Also resets interactable collision cache

    // Reset doors
    for (const door of DOORS) {
      if (door.initialState) {
        door.state = door.initialState;
      } else {
        door.state = "closed";
      }
    }
    this._doorStateVersion++;
    notifyDoorStateChange();

    // Reset stealth
    this.stealth.reset();
    this._failEmitted = false;

    // Reset time
    this.timeSystem.reset();
  }
}