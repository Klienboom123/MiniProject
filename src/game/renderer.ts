// Canvas renderer for REMiniGame.
// Draws: rooms, walls, doors, player, sound pulses, guard + flashlight,
// chef NPC (sleeping or patrolling with flashlight), butler NPC (with flashlight when walking),
// Li Qing & Li Ying (permanent sleeping NPCs in their bedrooms), interactables, speech bubbles, timed action progress.
// Beds are drawn at the center of each rug; sleeping NPCs are positioned on their beds.

import { DOORS, INTERACTABLES, ROOMS, roomBounds, roomCenter } from "./mapData";
import { Door, Interactable, Room, Vec2 } from "./types";
import { StealthSystem, FLASHLIGHT_RANGE_EXPORT, FLASHLIGHT_HALF_ANGLE_EXPORT } from "./stealth";
import { getSpriteImage } from "./sprites";
import { getRoomFloorType, getFloorFilename, getTileImage } from "./floorTiles";
import { getFurnitureForRoom, getFurnitureImage } from "./furniture";
import { updateNpcAnim, drawNpcSprite } from "./npcAnim";
import { drawPlayer, updatePlayerAnim } from "./playerAnim";



// Rug system: one rug per designated room, drawn centered on top of floor tiles
const RUG_ROOM_MAP: Record<string, string> = {
  living_room: "Rug_00",
  master_bedroom: "Rug_02",
  right_mid_bedroom: "Rug_03",    // 李颖卧室
  right_bottom_bedroom: "Rug_04", // 南侧次卧
  butler_bedroom: "Rug_05",
  guard_bedroom: "Rug_01",        // 保安卧室
  chef_bedroom: "Rug_06",         // 厨师卧室
  entry_hall: "Rug_07",           // 大门门厅
  inner_corridor: "Rug_03",      // 内部走廊
  outer_hall: "Rug_04",          // 外厅
};

// Rug position offsets in world units (from room center)
const RUG_OFFSET: Record<string, { dx: number; dy: number }> = {
  butler_bedroom: { dx: -1, dy: 0 },  // left 1 unit
  outer_hall: { dx: 0, dy: 4 },        // down 4 units (y-1)
  master_bedroom: { dx: 0, dy: -2 },   // up 2 units
};

// Bed position offsets in world units (from room center)
const BED_OFFSET: Record<string, { dx: number; dy: number }> = {
  butler_bedroom: { dx: -1, dy: 0 },  // same as rug offset
  master_bedroom: { dx: 0, dy: -2 },  // up 2 units, same as rug
};

// Bed positions: center of each rug (room center) + offset - used for sleeping NPC positioning
export function getBedPosition(roomId: string): Vec2 | null {
  if (!RUG_ROOM_MAP[roomId]) return null;
  const room = ROOMS.find(r => r.id === roomId);
  if (!room) return null;
  const c = roomCenter(room);
  const off = BED_OFFSET[roomId] || { dx: 0, dy: 0 };
  return { x: c.x + off.dx, y: c.y + off.dy };
}

const rugCache: Map<string, HTMLImageElement> = new Map();
const rugLoadingSet: Set<string> = new Set();

function getRugImage(filename: string): HTMLImageElement | null {
  if (rugCache.has(filename)) return rugCache.get(filename)!;
  if (!rugLoadingSet.has(filename)) {
    rugLoadingSet.add(filename);
    const img = new Image();
    img.src = `/rugs/${filename}.png`;
    img.onload = () => { rugCache.set(filename, img); };
  }
  return null;
}

// Bed image cache
let bedImage: HTMLImageElement | null = null;
let bedImageLoading = false;

function getBedImage(): HTMLImageElement | null {
  if (bedImage) return bedImage;
  if (!bedImageLoading) {
    bedImageLoading = true;
    const img = new Image();
    img.src = "/sprites/bed.png";
    img.onload = () => { bedImage = img; };
  }
  return null;
}

const COLOR_ROOM_FILL = "#1a1f2e";
const COLOR_ROOM_STROKE = "#334155";
const COLOR_WALL = "#64748b";
const COLOR_PLAYER = "#38bdf8";
const COLOR_DOOR_OPEN = "#22c55e";
const COLOR_DOOR_CLOSED = "#eab308";
const COLOR_DOOR_LOCKED = "#ef4444";
const COLOR_GUARD = "#ef4444";
const COLOR_CHEF = "#a855f7";
const COLOR_BUTLER = "#f97316";
const COLOR_LI_QING = "#06b6d4";
const COLOR_LI_YING = "#ec4899";
const COLOR_INTERACTABLE = "#fbbf24";
const COLOR_PICKUP = "#34d399";
const COLOR_SAFE = "#f472b6";

function doorColor(door: Door): string {
  if (door.state === "open") return COLOR_DOOR_OPEN;
  if (door.state === "locked") return COLOR_DOOR_LOCKED;
  return COLOR_DOOR_CLOSED;
}

function interactableColor(it: Interactable): string {
  if (it.kind === "pickup") return COLOR_PICKUP;
  if (it.kind === "safe") return COLOR_SAFE;
  return COLOR_INTERACTABLE;
}

function isRoomVisible(room: Room, camX: number, camY: number, halfW: number, halfH: number): boolean {
  const b = roomBounds(room);
  const margin = 5;
  return !(
    b.x + b.width < camX - halfW - margin ||
    b.x > camX + halfW + margin ||
    b.y + b.height < camY - halfH - margin ||
    b.y > camY + halfH + margin
  );
}

/** Point-in-polygon test (ray casting) to determine which room a point is in */
function pointInPolygon(px: number, py: number, verts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x, yi = verts[i].y;
    const xj = verts[j].x, yj = verts[j].y;
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Find the room containing the given world-space point */
function findPlayerRoom(worldX: number, worldY: number): Room | null {
  for (let i = 0; i < ROOMS.length; i++) {
    if (pointInPolygon(worldX, worldY, ROOMS[i].vertices)) {
      return ROOMS[i];
    }
  }
  return null;
}

/** Build a screen-space clip path for a room polygon on a canvas context */
function clipToRoom(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, room: Room, scale: number, offsetX: number, offsetY: number): void {
  const verts = room.vertices;
  c.beginPath();
  c.moveTo(verts[0].x * scale + offsetX, verts[0].y * scale + offsetY);
  for (let i = 1; i < verts.length; i++) {
    c.lineTo(verts[i].x * scale + offsetX, verts[i].y * scale + offsetY);
  }
  c.closePath();
  c.clip();
}

/** Draw a bed image at the center of a room (on top of rug) */
function drawBed(ctx: CanvasRenderingContext2D, room: Room, scale: number, offsetX: number, offsetY: number): void {
  const bed = getBedImage();
  if (!bed) return;

  const b = roomBounds(room);
  const bedOff = BED_OFFSET[room.id] || { dx: 0, dy: 0 };
  const bedCenterX = (b.x + b.width / 2 + bedOff.dx) * scale + offsetX;
  const bedCenterY = (b.y + b.height / 2 + bedOff.dy) * scale + offsetY;

  // Fixed minimum bed size (in world units) so small rooms still have visible beds
  const bedAspect = bed.naturalWidth / bed.naturalHeight;
  const roomW = b.width * scale;
  const roomH = b.height * scale;
  // Use a minimum of 2.5 world units width for the bed (chef_bedroom: 30% smaller)
  const minBedW = 2.5 * scale;
  const bedSizeFactor = room.id === "chef_bedroom" ? 0.7 : room.id === "guard_bedroom" ? 0.7 : room.id === "master_bedroom" ? 0.7 : 1.0;
  const targetW = Math.max(roomW * 0.35, minBedW) * bedSizeFactor;
  const targetH = Math.max(roomH * 0.4, minBedW / bedAspect) * bedSizeFactor;
  let bedW: number, bedH: number;
  if (targetW / bedAspect <= targetH) {
    bedW = targetW;
    bedH = targetW / bedAspect;
  } else {
    bedH = targetH;
    bedW = targetH * bedAspect;
  }

  ctx.drawImage(bed, bedCenterX - bedW / 2, bedCenterY - bedH / 2, bedW, bedH);
}

/** Draw a sleeping NPC on a bed (lying down - uses sprite if available, rotated 90°) */
function drawSleepingNpcOnBed(
  ctx: CanvasRenderingContext2D,
  npcScreenX: number,
  npcScreenY: number,
  scale: number,
  color: string,
  strokeColor: string,
  npcType: string
): void {
  // Try to draw the NPC sprite rotated to look like lying down
  // Use the "ahead" (downward-facing) frame as the sleeping pose
  const spriteDrawn = drawSleepingSprite(ctx, npcType, npcScreenX, npcScreenY, scale);
  if (!spriteDrawn) {
    // Fallback: draw NPC as a vertical oval to represent sleeping upright
    const npcR = 0.3 * scale;
    ctx.save();
    ctx.translate(npcScreenX, npcScreenY);
    ctx.beginPath();
    ctx.ellipse(0, 0, npcR * 0.7, npcR * 1.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

/** Draw a sleeping NPC sprite (rotated 90° to look like lying on bed) */
function drawSleepingSprite(
  ctx: CanvasRenderingContext2D,
  npcType: string,
  screenX: number,
  screenY: number,
  scale: number
): boolean {
  // Map npcType to the sprite sheet used for "ahead" (front-facing) animation
  let sheetKey: string | null = null;
  if (npcType === "guard") sheetKey = "guardWalkAhead";
  else if (npcType === "butler") sheetKey = "guanjiaWalkAhead";
  else if (npcType === "chef") sheetKey = "chefWalkAhead";
  else if (npcType === "li_ying") sheetKey = "liyingSleep";
  else if (npcType === "li_qing") sheetKey = "liqingWalkAhead";
  else return false;

  const img = sleepingSpriteCache.get(sheetKey) ?? null;
  if (!img) {
    // Try to load it
    if (!sleepingSpriteLoading.has(sheetKey)) {
      sleepingSpriteLoading.add(sheetKey);
      const loadImg = new Image();
      loadImg.src = `/sprites/${sheetKey}.png`;
      loadImg.onload = () => { sleepingSpriteCache.set(sheetKey!, loadImg); };
    }
    return false;
  }

  // Li Ying uses a single full image (not a sprite sheet)
  if (npcType === "li_ying") {
    const frameW = img.naturalWidth;
    const frameH = img.naturalHeight;
    const drawH = 1.68 * scale;
    const drawW = drawH * (frameW / frameH);

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(
      img,
      0, 0, frameW, frameH,
      -drawW / 2, -drawH / 2, drawW, drawH
    );
    ctx.globalAlpha = 1.0;
    ctx.restore();
    return true;
  }

  // Use first frame of the sprite sheet (top-left cell)
  // Guard sheets: 4 cols, walkAhead has 3 rows
  // Butler sheets: 4 cols, walkAhead has 4 rows
  // Chef sheets: 4 cols, walkAhead has 5 rows
  const cols = 4;
  let rows = 4;
  if (npcType === "guard") rows = 3;
  else if (npcType === "chef") rows = 5;
  const frameW = img.naturalWidth / cols;
  const frameH = img.naturalHeight / rows;

  // Draw size (same as walking sprite size)
  const drawH = 1.68 * scale;
  const drawW = drawH * (frameW / frameH);

  ctx.save();
  ctx.translate(screenX, screenY);
  // No rotation - NPC sleeps in vertical/upright orientation
  ctx.globalAlpha = 0.85;
  ctx.drawImage(
    img,
    0, 0, frameW, frameH, // source: first frame
    -drawW / 2, -drawH / 2, drawW, drawH // dest: centered
  );
  ctx.globalAlpha = 1.0;
  ctx.restore();
  return true;
}

// Cache for sleeping sprite images
const sleepingSpriteCache: Map<string, HTMLImageElement> = new Map();
const sleepingSpriteLoading: Set<string> = new Set();

export function render(
  ctx: CanvasRenderingContext2D,
  player: Vec2,
  nearestInteractable: Interactable | null,
  nearestDoor: Door | null,
  viewWidth: number,
  stealth?: StealthSystem,
  timedAction?: { id: string; remaining: number } | null,
  debugLabels?: boolean,
  facingDirection?: Vec2,
  dt?: number,
  isMoving?: boolean,
  debugDarkness?: boolean,
  debugGrid?: boolean
): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;

  const scale = cw / viewWidth;
  const viewHeight = ch / scale;

  const camX = player.x;
  const camY = player.y;
  const halfW = viewWidth / 2;
  const halfH = viewHeight / 2;

  const offsetX = (halfW - camX) * scale;
  const offsetY = (halfH - camY) * scale;

  // Clear
  ctx.fillStyle = "#0a0e17";
  ctx.fillRect(0, 0, cw, ch);

  // Draw rooms (with background images when available)
  for (let ri = 0; ri < ROOMS.length; ri++) {
    const room = ROOMS[ri];
    if (!isRoomVisible(room, camX, camY, halfW, halfH)) continue;
    const verts = room.vertices;

    // Build room path
    ctx.beginPath();
    ctx.moveTo(verts[0].x * scale + offsetX, verts[0].y * scale + offsetY);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts[i].x * scale + offsetX, verts[i].y * scale + offsetY);
    }
    ctx.closePath();

    // Draw tiled floor texture (two types: tile_floor or wood_floor)
    const floorType = getRoomFloorType(room.id);
    const floorFilename = floorType ? getFloorFilename(floorType) : null;
    const floorImg = floorFilename ? getTileImage(floorFilename) : null;

    if (floorImg && floorImg.naturalWidth > 0) {
      // Fill with dark base first
      ctx.fillStyle = COLOR_ROOM_FILL;
      ctx.fill();

      // Clip to room polygon and tile the floor
      ctx.save();
      ctx.clip();
      const b = roomBounds(room);
      const drawX = b.x * scale + offsetX;
      const drawY = b.y * scale + offsetY;
      const drawW = b.width * scale;
      const drawH = b.height * scale;

      // Tile size: scale to ~2 world units per tile
      const tileWorldSize = 2.0;
      const tileW = tileWorldSize * scale;
      const tileH = tileWorldSize * scale;
      for (let ty = drawY; ty < drawY + drawH; ty += tileH) {
        for (let tx = drawX; tx < drawX + drawW; tx += tileW) {
          ctx.drawImage(floorImg, tx, ty, tileW, tileH);
        }
      }

      ctx.restore();
    } else {
      // Fallback: solid color fill
      ctx.fillStyle = COLOR_ROOM_FILL;
      ctx.fill();
    }

    // Draw rug if this room has one (on top of floor, below walls/items)
    const rugFile = RUG_ROOM_MAP[room.id];
    if (rugFile) {
      const rugImg = getRugImage(rugFile);
      if (rugImg) {
        ctx.save();
        // Clip to room polygon
        ctx.beginPath();
        ctx.moveTo(verts[0].x * scale + offsetX, verts[0].y * scale + offsetY);
        for (let i = 1; i < verts.length; i++) {
          ctx.lineTo(verts[i].x * scale + offsetX, verts[i].y * scale + offsetY);
        }
        ctx.closePath();
        ctx.clip();

        const b3 = roomBounds(room);
        const roomCenterX = (b3.x + b3.width / 2) * scale + offsetX;
        const roomCenterY = (b3.y + b3.height / 2) * scale + offsetY;
        const roomW = b3.width * scale;
        const roomH = b3.height * scale;
        // Rug covers ~60% of the room (72% for entry_hall, 72% for chef_bedroom), maintaining aspect ratio
        const rugAspect = rugImg.naturalWidth / rugImg.naturalHeight;
        let rugW: number, rugH: number;
        const rugScale = (room.id === "entry_hall" || room.id === "chef_bedroom") ? 0.72
          : (room.id === "inner_corridor" || room.id === "outer_hall") ? 0.5
          : room.id === "guard_bedroom" ? 0.72
          : 0.6;
        const targetW = roomW * rugScale;
        const targetH = roomH * rugScale;
        if (targetW / rugAspect <= targetH) {
          rugW = targetW;
          rugH = targetW / rugAspect;
        } else {
          rugH = targetH;
          rugW = targetH * rugAspect;
        }
        const rugOff = RUG_OFFSET[room.id] || { dx: 0, dy: 0 };
        const rugDrawX = roomCenterX + rugOff.dx * scale - rugW / 2;
        const rugDrawY = roomCenterY + rugOff.dy * scale - rugH / 2;
        ctx.drawImage(rugImg, rugDrawX, rugDrawY, rugW, rugH);
        ctx.restore();
      }

      // Draw bed on top of rug (only in bedroom rooms, not entry_hall/living_room)
      const BEDROOM_ROOM_IDS = ["master_bedroom", "right_mid_bedroom", "right_bottom_bedroom", "butler_bedroom", "guard_bedroom", "chef_bedroom"];
      if (BEDROOM_ROOM_IDS.includes(room.id)) {
        drawBed(ctx, room, scale, offsetX, offsetY);
      }
    }

    // Draw furniture for this room
    const roomFurniture = getFurnitureForRoom(room.id);
    for (const furn of roomFurniture) {
      const furnImg = getFurnitureImage(furn.image);
      if (!furnImg || furnImg.naturalWidth === 0) continue;
      const bFurn = roomBounds(room);
      const fx = (bFurn.x + bFurn.width * furn.relX) * scale + offsetX;
      const fy = (bFurn.y + bFurn.height * furn.relY) * scale + offsetY;
      const fw = furn.worldWidth * scale;
      const aspect = furnImg.naturalHeight / furnImg.naturalWidth;
      const fh = fw * aspect;
      if (furn.rotation) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(furn.rotation);
        ctx.drawImage(furnImg, -fw / 2, -fh / 2, fw, fh);
        ctx.restore();
      } else {
        ctx.drawImage(furnImg, fx - fw / 2, fy - fh / 2, fw, fh);
      }
    }

    // Room border
    ctx.beginPath();
    ctx.moveTo(verts[0].x * scale + offsetX, verts[0].y * scale + offsetY);
    for (let i = 1; i < verts.length; i++) {
      ctx.lineTo(verts[i].x * scale + offsetX, verts[i].y * scale + offsetY);
    }
    ctx.closePath();
    ctx.strokeStyle = COLOR_ROOM_STROKE;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Room name
    const b2 = roomBounds(room);
    if (debugLabels) {
      const cx = (b2.x + b2.width / 2) * scale + offsetX;
      const cy = (b2.y + b2.height / 2) * scale + offsetY;
      ctx.fillStyle = "rgba(148, 163, 184, 0.4)";
      ctx.font = `${Math.max(8, scale * 0.6)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(room.name, cx, cy);
    }
  }

  // Draw walls (room edges)
  ctx.strokeStyle = COLOR_WALL;
  ctx.lineWidth = Math.max(2, scale * 0.15);
  ctx.lineCap = "round";
  for (let ri = 0; ri < ROOMS.length; ri++) {
    const room = ROOMS[ri];
    if (!isRoomVisible(room, camX, camY, halfW, halfH)) continue;
    const verts = room.vertices;
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i];
      const b2 = verts[(i + 1) % verts.length];
      ctx.beginPath();
      ctx.moveTo(a.x * scale + offsetX, a.y * scale + offsetY);
      ctx.lineTo(b2.x * scale + offsetX, b2.y * scale + offsetY);
      ctx.stroke();
    }
  }

  // Draw doors
  for (let di = 0; di < DOORS.length; di++) {
    const door = DOORS[di];
    const sx = door.position.x * scale + offsetX;
    const sy = door.position.y * scale + offsetY;
    const hw = (door.width / 2) * scale;
    ctx.strokeStyle = doorColor(door);
    ctx.lineWidth = Math.max(3, scale * 0.25);
    ctx.beginPath();
    if (door.orientation === "horizontal") {
      ctx.moveTo(sx - hw, sy);
      ctx.lineTo(sx + hw, sy);
    } else {
      ctx.moveTo(sx, sy - hw);
      ctx.lineTo(sx, sy + hw);
    }
    ctx.stroke();
  }

  // Draw interactables
  for (let ii = 0; ii < INTERACTABLES.length; ii++) {
    const it = INTERACTABLES[ii];
    if (it.consumed) continue;
    const ix = it.position.x * scale + offsetX;
    const iy = it.position.y * scale + offsetY;
    const ir = 0.25 * scale;

    if (ix < -ir || ix > cw + ir || iy < -ir || iy > ch + ir) continue;

    // Try to draw sprite image
    const sprite = getSpriteImage(it.id);
    if (sprite) {
      // Draw sprite centered at interactable position, sized to fit nicely
      const baseSize = ir * 2.8; // slightly larger than old circle
      // Size multipliers per item type
      let sizeMultiplier = 1.0;
      if (it.id.includes("wardrobe")) {
        sizeMultiplier = 4.0; // base*2 (was large) * 2 (+100%)
      } else if (it.id === "interact_knife_cabinet") {
        sizeMultiplier = 2.5; // reduced 50% from 5.0
      } else if (it.id === "investigate_bookshelf_south") {
        sizeMultiplier = 4.0; // base*2 (was large) * 2 (+100%)
      } else if (it.id === "safe_master") {
        sizeMultiplier = 3.6 * 0.7; // 30% smaller
      } else if (it.id === "safe_south_bedroom") {
        sizeMultiplier = 3.6 * 0.7; // 30% smaller
      } else if (it.id === "investigate_safe_note") {
        sizeMultiplier = 1.5; // note paper: reduced 50% from 3.0
      } else if (it.id.includes("safe")) {
        sizeMultiplier = 3.6; // base*2 (was large) * 1.8 (+80%)
      } else if (it.id === "investigate_shoe_cabinet") {
        sizeMultiplier = 3.5; // shoe cabinet is a large furniture piece
      } else if (it.id.includes("clock") || it.id === "investigate_photo_wall") {
        sizeMultiplier = 2.0; // previously "large"
      } else if (it.id === "interact_oven") {
        sizeMultiplier = 2.6; // +30% from 2.0
      } else if (it.id === "investigate_chef_diary") {
        sizeMultiplier = 0.8; // 20% smaller
      } else if (it.id === "investigate_awards_wall") {
        sizeMultiplier = 2.0; // doubled scale
      }
      const spriteSize = baseSize * sizeMultiplier;
      ctx.drawImage(
        sprite,
        ix - spriteSize / 2,
        iy - spriteSize / 2,
        spriteSize,
        spriteSize
      );
    } else {
      // Fallback: yellow circle (for unmapped or loading sprites)
      ctx.beginPath();
      ctx.arc(ix, iy, ir, 0, Math.PI * 2);
      ctx.fillStyle = interactableColor(it);
      ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = interactableColor(it);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Label (debug only)
    if (debugLabels) {
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = `${Math.max(7, scale * 0.35)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(it.label, ix, iy - ir - 2);
    }
  }

  // Sound pulses are drawn AFTER the darkness overlay (see below)

  if (stealth) {

    // Draw Chef NPC
    const chef = stealth.chef;
    const chefX = chef.position.x * scale + offsetX;
    const chefY = chef.position.y * scale + offsetY;
    const chefR = 0.3 * scale;

    // Update chef animation
    updateNpcAnim("chef", dt, stealth.chefIsMoving, chef.direction.x, chef.direction.y);

    if (chef.state === "sleeping" || chef.state === "sleeping_post") {
      // Sleeping chef: draw on bed (lying down)
      drawSleepingNpcOnBed(ctx, chefX, chefY, scale, COLOR_CHEF, "#7c3aed", "chef");
    } else {
      const chefSpriteDrawn = drawNpcSprite(ctx, "chef", chefX, chefY, scale);
      if (!chefSpriteDrawn) {
        ctx.beginPath();
        ctx.arc(chefX, chefY, chefR, 0, Math.PI * 2);
        ctx.fillStyle = COLOR_CHEF;
        ctx.fill();
        ctx.strokeStyle = "#7c3aed";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Chef state label
    ctx.fillStyle = "#c4b5fd";
    ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    let chefLabel = "厨师 Zzz";
    if (chef.state === "patrolling_to_oven") chefLabel = "厨师 前往烤箱";
    else if (chef.state === "checking_oven") chefLabel = "厨师 检查中";
    else if (chef.state === "returning") chefLabel = "厨师 返回";
    ctx.fillText(chefLabel, chefX, chefY - chefR - 40);

    // Chef wake bar above NPC
    if (chef.wakeValue > 0 && chef.state === "sleeping") {
      drawWakeBar(ctx, chefX, chefY, chefR, scale, chef.wakeValue, chef.wakeMax, "#a855f7");
    }

    // Draw Butler NPC
    const butler = stealth.butler;
    const butlerX = butler.position.x * scale + offsetX;
    const butlerY = butler.position.y * scale + offsetY;
    const butlerR = 0.3 * scale;

    // Update butler animation
    updateNpcAnim("butler", dt, stealth.butlerIsMoving, butler.direction.x, butler.direction.y);

    // Try to draw sprite; fallback to circle if not loaded
    if (butler.state === "sleeping") {
      // Sleeping butler: draw on bed (lying down)
      drawSleepingNpcOnBed(ctx, butlerX, butlerY, scale, COLOR_BUTLER, "#ea580c", "butler");
    } else if (butler.state === "bathroom_stay") {
      // Bathroom stay: draw at full opacity (butler is awake, has flashlight)
      const spriteDrawn = drawNpcSprite(ctx, "butler", butlerX, butlerY, scale);
      if (!spriteDrawn) {
        ctx.beginPath();
        ctx.arc(butlerX, butlerY, butlerR, 0, Math.PI * 2);
        ctx.fillStyle = COLOR_BUTLER;
        ctx.fill();
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      const spriteDrawn = drawNpcSprite(ctx, "butler", butlerX, butlerY, scale);
      if (!spriteDrawn) {
        ctx.beginPath();
        ctx.arc(butlerX, butlerY, butlerR, 0, Math.PI * 2);
        ctx.fillStyle = COLOR_BUTLER;
        ctx.fill();
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Butler state label
    ctx.fillStyle = "#fed7aa";
    ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    let butlerLabel = "管家 Zzz";
    if (butler.state === "walking_to_bathroom") butlerLabel = "管家 起夜中";
    else if (butler.state === "bathroom_stay") butlerLabel = "管家 卫生间";
    else if (butler.state === "returning") butlerLabel = "管家 返回";
    else if (butler.state === "alert") butlerLabel = "管家 警觉！";
    ctx.fillText(butlerLabel, butlerX, butlerY - butlerR - 40);

    // Butler wake bar above NPC
    if (butler.wakeValue > 0 && butler.state === "sleeping") {
      drawWakeBar(ctx, butlerX, butlerY, butlerR, scale, butler.wakeValue, butler.wakeMax, "#f97316");
    }

    // Draw Guard NPC (always visible, dimmer when sleeping)
    {
      const guard = stealth.guard;
      const guardX = guard.position.x * scale + offsetX;
      const guardY = guard.position.y * scale + offsetY;
      const guardR = 0.35 * scale;

      // Update guard animation
      updateNpcAnim("guard", dt, stealth.guardIsMoving, guard.direction.x, guard.direction.y);

      if (stealth.guardSleeping) {
        // Sleeping guard: draw on bed (lying down)
        drawSleepingNpcOnBed(ctx, guardX, guardY, scale, "#7f1d1d", "#991b1b", "guard");
      } else {
        const spriteDrawn = drawNpcSprite(ctx, "guard", guardX, guardY, scale);
        if (!spriteDrawn) {
          ctx.beginPath();
          ctx.arc(guardX, guardY, guardR, 0, Math.PI * 2);
          ctx.fillStyle = COLOR_GUARD;
          ctx.fill();
          ctx.strokeStyle = "#b91c1c";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Guard label
      ctx.fillStyle = stealth.guardSleeping ? "#fca5a580" : "#fca5a5";
      ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      let guardLabel = "保安 Zzz";
      if (!stealth.guardSleeping) {
        guardLabel = guard.state === "alert" ? "保安 !" : "保安 巡逻";
      }
      ctx.fillText(guardLabel, guardX, guardY - guardR - 40);

      // Guard wake bar above NPC (only when sleeping and wakeValue > 0)
      if (stealth.guardSleeping && guard.wakeValue > 0) {
        drawWakeBar(ctx, guardX, guardY, guardR, scale, guard.wakeValue, guard.wakeMax, "#ef4444");
      }
    }

    // Draw Li Qing (permanent sleeper / alert)
    const lq = stealth.liQing;
    const lqX = lq.position.x * scale + offsetX;
    const lqY = lq.position.y * scale + offsetY;
    const lqR = 0.3 * scale;

    updateNpcAnim("li_qing", dt, stealth.liQingIsMoving, lq.direction.x, lq.direction.y);

    if (lq.state === "sleeping") {
      drawSleepingNpcOnBed(ctx, lqX, lqY, scale, COLOR_LI_QING, "#0891b2", "li_qing");
    } else {
      const lqSpriteDrawn = drawNpcSprite(ctx, "li_qing", lqX, lqY, scale);
      if (!lqSpriteDrawn) {
        ctx.beginPath();
        ctx.arc(lqX, lqY, lqR, 0, Math.PI * 2);
        ctx.fillStyle = "#ef4444";
        ctx.fill();
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#67e8f9";
    ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const lqLabel = lq.state === "sleeping" ? "李青 Zzz" : "李青 ⚠";
    ctx.fillText(lqLabel, lqX, lqY - lqR - 40);
    if (lq.state === "sleeping" && lq.wakeValue > 0) {
      drawWakeBar(ctx, lqX, lqY, lqR, scale, lq.wakeValue, lq.wakeMax, "#06b6d4");
    }


    // Draw Li Ying (permanent sleeper / alert)
    const ly = stealth.liYing;
    const lyX = ly.position.x * scale + offsetX;
    const lyY = ly.position.y * scale + offsetY;
    const lyR = 0.3 * scale;

    if (ly.state === "sleeping") {
      drawSleepingNpcOnBed(ctx, lyX, lyY, scale, COLOR_LI_YING, "#be185d", "li_ying");
    } else {
      ctx.beginPath();
      ctx.arc(lyX, lyY, lyR, 0, Math.PI * 2);
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = "#f9a8d4";
    ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const lyLabel = ly.state === "sleeping" ? "李颖 Zzz" : "李颖 ⚠";
    ctx.fillText(lyLabel, lyX, lyY - lyR - 40);
    if (ly.state === "sleeping" && ly.wakeValue > 0) {
      drawWakeBar(ctx, lyX, lyY, lyR, scale, ly.wakeValue, ly.wakeMax, "#ec4899");
    }


    // Speech bubbles drawn AFTER darkness overlay (see below)
  }

  // Draw player (animated sprite or fallback circle)
  const px = player.x * scale + offsetX;
  const py = player.y * scale + offsetY;
  const pr = 0.27 * scale;

  // Update animation state
  const fDir = facingDirection || { x: 0, y: 1 };
  const playerMoving = isMoving ?? false;
  const animDt = dt ?? 0.016;
  updatePlayerAnim(animDt, playerMoving, fDir.x, fDir.y);

  // Try to draw sprite; fall back to circle if not loaded
  const spriteDrawn = drawPlayer(ctx, px, py, scale);
  if (!spriteDrawn) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = COLOR_PLAYER;
    ctx.fill();
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Interaction prompt (no names, 50% smaller font, offset much higher to avoid sprite overlap)
  if (nearestInteractable && !nearestInteractable.consumed) {
    ctx.fillStyle = "#fbbf24";
    ctx.font = `bold ${Math.max(6, scale * 0.25)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("按E查看", px, py - pr - 48);
  } else if (nearestDoor) {
    ctx.fillStyle = doorColor(nearestDoor);
    ctx.font = `bold ${Math.max(6, scale * 0.25)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("按F开门", px, py - pr - 48);
  }

  // Timed action progress bar
  if (timedAction) {
    const barW = 2.0 * scale;
    const barH = 0.2 * scale;
    const barX = px - barW / 2;
    const barY = py + pr + 6;
    const progress = 1 - timedAction.remaining / 4.0;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, progress)), barH);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);
  }

  // Flashlight darkness overlay using offscreen canvas
  // Draw a dark mask on a separate canvas, punch holes for lit areas, then composite onto main canvas
  const facing = facingDirection || { x: 0, y: 1 };
  if (!debugDarkness) {
  const AMBIENT_RADIUS = 2.0 * scale; // small circle always visible
  const CONE_LENGTH = 5.5 * scale; // flashlight reach
  const CONE_HALF_ANGLE = Math.PI / 4.5; // ~40 degree half-angle (80 total)
  const coneAngle = Math.atan2(facing.y, facing.x);

  // Create offscreen canvas for the darkness mask
  let offscreen = (render as unknown as { _offscreen?: OffscreenCanvas })._offscreen;
  if (!offscreen || offscreen.width !== cw || offscreen.height !== ch) {
    offscreen = new OffscreenCanvas(cw, ch);
    (render as unknown as { _offscreen?: OffscreenCanvas })._offscreen = offscreen;
  }
  const mctx = offscreen.getContext("2d")!;
  mctx.clearRect(0, 0, cw, ch);

  // Fill entire mask with dark color
  mctx.globalCompositeOperation = "source-over";
  mctx.fillStyle = "rgba(0, 0, 0, 0.93)";
  mctx.fillRect(0, 0, cw, ch);

  // Punch out lit areas using destination-out (only affects the mask canvas)
  mctx.globalCompositeOperation = "destination-out";

  // Determine player's current room for light clipping
  const playerRoom = findPlayerRoom(player.x, player.y);

  // 1. Ambient circle with soft edge (clipped to current room)
  mctx.save();
  if (playerRoom) {
    clipToRoom(mctx, playerRoom, scale, offsetX, offsetY);
  }
  const ambientGrad = mctx.createRadialGradient(px, py, 0, px, py, AMBIENT_RADIUS);
  ambientGrad.addColorStop(0, "rgba(0,0,0,1)");
  ambientGrad.addColorStop(0.6, "rgba(0,0,0,0.9)");
  ambientGrad.addColorStop(1, "rgba(0,0,0,0)");
  mctx.fillStyle = ambientGrad;
  mctx.beginPath();
  mctx.arc(px, py, AMBIENT_RADIUS, 0, Math.PI * 2);
  mctx.fill();
  mctx.restore();

  // 2. Flashlight cone with gradient falloff (clipped to current room)
  mctx.save();
  if (playerRoom) {
    clipToRoom(mctx, playerRoom, scale, offsetX, offsetY);
  }
  const coneGrad = mctx.createRadialGradient(px, py, 0, px, py, CONE_LENGTH);
  coneGrad.addColorStop(0, "rgba(0,0,0,1)");
  coneGrad.addColorStop(0.5, "rgba(0,0,0,0.8)");
  coneGrad.addColorStop(1, "rgba(0,0,0,0)");
  mctx.fillStyle = coneGrad;
  mctx.beginPath();
  mctx.moveTo(px, py);
  mctx.arc(px, py, CONE_LENGTH, coneAngle - CONE_HALF_ANGLE, coneAngle + CONE_HALF_ANGLE);
  mctx.closePath();
  mctx.fill();
  mctx.restore();

  // 3. NPC flashlight holes - punch out lit areas for active NPCs (same style as player)
  const NPC_AMBIENT_RADIUS = 1.5 * scale;
  const NPC_CONE_LENGTH = FLASHLIGHT_RANGE_EXPORT * scale;
  const NPC_CONE_HALF_ANGLE = FLASHLIGHT_HALF_ANGLE_EXPORT;

  // Helper to punch NPC flashlight hole in darkness mask (clipped to NPC's room)
  const punchNpcFlashlight = (npcScreenX: number, npcScreenY: number, dir: Vec2, npcWorldX: number, npcWorldY: number) => {
    const npcRoom = findPlayerRoom(npcWorldX, npcWorldY);
    const npcConeAngle = Math.atan2(dir.y, dir.x);
    // NPC ambient circle (clipped to NPC's room)
    mctx.save();
    if (npcRoom) {
      clipToRoom(mctx, npcRoom, scale, offsetX, offsetY);
    }
    const npcAmbGrad = mctx.createRadialGradient(npcScreenX, npcScreenY, 0, npcScreenX, npcScreenY, NPC_AMBIENT_RADIUS);
    npcAmbGrad.addColorStop(0, "rgba(0,0,0,1)");
    npcAmbGrad.addColorStop(0.6, "rgba(0,0,0,0.8)");
    npcAmbGrad.addColorStop(1, "rgba(0,0,0,0)");
    mctx.fillStyle = npcAmbGrad;
    mctx.beginPath();
    mctx.arc(npcScreenX, npcScreenY, NPC_AMBIENT_RADIUS, 0, Math.PI * 2);
    mctx.fill();
    mctx.restore();
    // NPC cone (clipped to NPC's room)
    mctx.save();
    if (npcRoom) {
      clipToRoom(mctx, npcRoom, scale, offsetX, offsetY);
    }
    const npcConeGrad = mctx.createRadialGradient(npcScreenX, npcScreenY, 0, npcScreenX, npcScreenY, NPC_CONE_LENGTH);
    npcConeGrad.addColorStop(0, "rgba(0,0,0,1)");
    npcConeGrad.addColorStop(0.5, "rgba(0,0,0,0.7)");
    npcConeGrad.addColorStop(1, "rgba(0,0,0,0)");
    mctx.fillStyle = npcConeGrad;
    mctx.beginPath();
    mctx.moveTo(npcScreenX, npcScreenY);
    mctx.arc(npcScreenX, npcScreenY, NPC_CONE_LENGTH, npcConeAngle - NPC_CONE_HALF_ANGLE, npcConeAngle + NPC_CONE_HALF_ANGLE);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
  };

  if (stealth) {
    // NPC sprite body offset: sprite is 1.68 units tall, anchor at 65% from top,
    // body center at ~40% from top → offset = (0.65-0.40)*1.68 = 0.42 world units up
    const NPC_BODY_OFFSET_Y = 0.42 * scale;

    // Guard flashlight (when not sleeping)
    if (!stealth.guardSleeping) {
      const gx = stealth.guard.position.x * scale + offsetX;
      const gy = stealth.guard.position.y * scale + offsetY - NPC_BODY_OFFSET_Y;
      punchNpcFlashlight(gx, gy, stealth.guard.direction, stealth.guard.position.x, stealth.guard.position.y);
    }
    // Chef flashlight (when patrolling)
    if (stealth.chef.state !== "sleeping" && stealth.chef.state !== "sleeping_post") {
      const cx = stealth.chef.position.x * scale + offsetX;
      const cy = stealth.chef.position.y * scale + offsetY - NPC_BODY_OFFSET_Y;
      punchNpcFlashlight(cx, cy, stealth.chef.direction, stealth.chef.position.x, stealth.chef.position.y);
    }
    // Butler flashlight (all states except sleeping)
    if (stealth.butler.state !== "sleeping") {
      const bx = stealth.butler.position.x * scale + offsetX;
      const by = stealth.butler.position.y * scale + offsetY - NPC_BODY_OFFSET_Y;
      punchNpcFlashlight(bx, by, stealth.butler.direction, stealth.butler.position.x, stealth.butler.position.y);
    }
    // Li Qing flashlight (when not sleeping)
    if (stealth.liQing.state !== "sleeping") {
      const lqx = stealth.liQing.position.x * scale + offsetX;
      const lqy = stealth.liQing.position.y * scale + offsetY - NPC_BODY_OFFSET_Y;
      punchNpcFlashlight(lqx, lqy, stealth.liQing.direction, stealth.liQing.position.x, stealth.liQing.position.y);
    }
    // Li Ying flashlight (when not sleeping)
    if (stealth.liYing.state !== "sleeping") {
      const lyx = stealth.liYing.position.x * scale + offsetX;
      const lyy = stealth.liYing.position.y * scale + offsetY - NPC_BODY_OFFSET_Y;
      punchNpcFlashlight(lyx, lyy, stealth.liYing.direction, stealth.liYing.position.x, stealth.liYing.position.y);
    }
  }

  // Draw the mask onto the main canvas
  ctx.drawImage(offscreen, 0, 0);
  } // end debugDarkness

  // Draw sound pulses AFTER darkness overlay so they are always visible
  if (stealth) {
    for (let pi = 0; pi < stealth.pulses.length; pi++) {
      const pulse = stealth.pulses[pi];
      const opacity = stealth.getPulseOpacity(pulse);
      if (opacity <= 0) continue;

      const innerR = stealth.getPulseInnerRadius(pulse) * scale;
      const outerR = stealth.getPulseOuterRadius(pulse) * scale;
      const pulseX = pulse.origin.x * scale + offsetX;
      const pulseY = pulse.origin.y * scale + offsetY;

      // Outer ring
      if (outerR > 0) {
        ctx.beginPath();
        ctx.arc(pulseX, pulseY, outerR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(100, 150, 255, ${0.35 * opacity})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = `rgba(100, 150, 255, ${0.1 * opacity})`;
        ctx.fill();
      }

      // Inner ring
      if (innerR > 0) {
        ctx.beginPath();
        ctx.arc(pulseX, pulseY, innerR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 100, 100, ${0.5 * opacity})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 100, 100, ${0.15 * opacity})`;
        ctx.fill();
      }
    }

    // Draw speech bubbles AFTER darkness overlay so they are always visible
    for (const bubble of stealth.speechBubbles) {
      const bx = bubble.position.x * scale + offsetX;
      const by = bubble.position.y * scale + offsetY;
      drawSpeechBubble(ctx, bx, by - 0.5 * scale, bubble.text, scale);
    }
  }

  // Debug NPC waypoints visualization (red dots with annotations)
  if (debugLabels && stealth) {
    const npcWaypoints = stealth.debugNpcWaypoints;
    const colors = ["rgba(255, 50, 50, 0.9)", "rgba(255, 120, 50, 0.9)", "rgba(255, 50, 180, 0.9)", "rgba(200, 50, 255, 0.9)"];
    for (let ni = 0; ni < npcWaypoints.length; ni++) {
      const { npcName, waypoints, currentIndex } = npcWaypoints[ni];
      const color = colors[ni % colors.length];
      if (waypoints.length === 0) continue;

      // Draw connecting lines between waypoints
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      const firstWp = waypoints[0];
      ctx.moveTo(firstWp.x * scale + offsetX, firstWp.y * scale + offsetY);
      for (let wi = 1; wi < waypoints.length; wi++) {
        const wp = waypoints[wi];
        ctx.lineTo(wp.x * scale + offsetX, wp.y * scale + offsetY);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Draw waypoint dots and labels
      for (let wi = 0; wi < waypoints.length; wi++) {
        const wp = waypoints[wi];
        const wx = wp.x * scale + offsetX;
        const wy = wp.y * scale + offsetY;

        // Skip if off-screen
        if (wx < -20 || wx > cw + 20 || wy < -20 || wy > ch + 20) continue;

        // Draw dot (larger for current target)
        const isCurrent = wi === currentIndex;
        const dotRadius = isCurrent ? 5 : 3;
        ctx.beginPath();
        ctx.arc(wx, wy, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = isCurrent ? "rgba(255, 255, 0, 0.95)" : color;
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw label: "NpcName [index]"
        ctx.fillStyle = color;
        ctx.font = `${Math.max(8, scale * 0.4)}px sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        const label = `${npcName}[${wi}]`;
        ctx.fillText(label, wx + 6, wy - 2);
      }
    }
  }

  // Debug coordinate grid overlay
  if (debugGrid) {
    ctx.save();
    ctx.strokeStyle = "rgba(0, 255, 255, 0.7)";
    ctx.lineWidth = 0.8;
    ctx.font = "9px monospace";
    ctx.fillStyle = "rgba(0, 255, 255, 0.9)";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    // Determine visible world coordinate range
    const worldLeft = Math.floor(-offsetX / scale);
    const worldTop = Math.floor(-offsetY / scale);
    const worldRight = Math.ceil((cw - offsetX) / scale);
    const worldBottom = Math.ceil((ch - offsetY) / scale);

    // Draw vertical lines (x grid)
    for (let gx = worldLeft; gx <= worldRight; gx++) {
      const sx = gx * scale + offsetX;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, ch);
      ctx.stroke();
      if (gx % 5 === 0) {
        ctx.fillText(`${gx}`, sx + 2, 4);
      }
    }
    // Draw horizontal lines (y grid)
    for (let gy = worldTop; gy <= worldBottom; gy++) {
      const sy = gy * scale + offsetY;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(cw, sy);
      ctx.stroke();
      if (gy % 5 === 0) {
        ctx.fillText(`${gy}`, 4, sy + 2);
      }
    }

    // Draw player coordinate
    ctx.fillStyle = "rgba(255, 255, 0, 0.9)";
    ctx.font = "11px monospace";
    ctx.fillText(`P: (${player.x.toFixed(1)}, ${player.y.toFixed(1)})`, 8, ch - 16);
    ctx.restore();
  }
}



// Helper: draw wake bar above NPC
// ---------------------------------------------------------------------------

function drawWakeBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  npcR: number,
  scale: number,
  wakeValue: number,
  wakeMax: number,
  color: string
): void {
  const wakeBarW = 1.2 * scale;
  const wakeBarH = 0.15 * scale;
  const wakeBarX = x - wakeBarW / 2;
  const wakeBarY = y - npcR - Math.max(12, scale * 0.6) - wakeBarH;
  const wakeFill = Math.min(1, wakeValue / wakeMax);
  ctx.fillStyle = "rgba(30, 30, 30, 0.8)";
  ctx.fillRect(wakeBarX - 1, wakeBarY - 1, wakeBarW + 2, wakeBarH + 2);
  ctx.fillStyle = "#374151";
  ctx.fillRect(wakeBarX, wakeBarY, wakeBarW, wakeBarH);
  ctx.fillStyle = wakeFill > 0.7 ? "#ef4444" : color;
  ctx.fillRect(wakeBarX, wakeBarY, wakeBarW * wakeFill, wakeBarH);
  ctx.strokeStyle = "#6b7280";
  ctx.lineWidth = 0.5;
  ctx.strokeRect(wakeBarX, wakeBarY, wakeBarW, wakeBarH);
}

// ---------------------------------------------------------------------------
// Helper: draw speech bubble
// ---------------------------------------------------------------------------

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  scale: number
): void {
  const fontSize = Math.max(9, scale * 0.45);
  ctx.font = `${fontSize}px sans-serif`;
  const metrics = ctx.measureText(text);
  const textW = metrics.width;
  const padX = 6;
  const padY = 4;
  const bubbleW = textW + padX * 2;
  const bubbleH = fontSize + padY * 2;
  const bx = x - bubbleW / 2;
  const by = y - bubbleH - 10;

  // Bubble background
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.roundRect(bx, by, bubbleW, bubbleH, 4);
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tail
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.moveTo(x - 4, by + bubbleH);
  ctx.lineTo(x, by + bubbleH + 5);
  ctx.lineTo(x + 4, by + bubbleH);
  ctx.closePath();
  ctx.fill();

  // Text
  ctx.fillStyle = "#1e293b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, by + bubbleH / 2);
}