// Full mansion graybox map for REMiniGame Module 1 + Module 4.
// Rebuilt from the actual scene layout image (20260606-152451.jpeg).
//
// Coordinate system: x right, y down. 1 unit ≈ 1 tile.

import { Door, Interactable, Room, Wall, Vec2 } from "./types";

// Helper to create a rectangular room polygon
function rect(x: number, y: number, w: number, h: number): Vec2[] {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

// ---------------------------------------------------------------------------
// ROOMS
// ---------------------------------------------------------------------------

export const ROOMS: Room[] = [
  // === TOP AREA (y: 0-10) ===
  {
    id: "butler_bedroom",
    name: "管家卧室",
    vertices: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 4 },
      { x: 16, y: 4 },
      { x: 16, y: 10 },
      { x: 0, y: 10 },
    ],
  },
  { id: "storage_4", name: "储物间4", vertices: rect(10, 0, 6, 4) },
  { id: "storage_5", name: "储物间5", vertices: rect(16, 0, 8, 4) },
  { id: "living_room", name: "客厅", vertices: rect(16, 4, 14, 10) },
  {
    id: "master_bedroom",
    name: "主卧",
    vertices: [
      { x: 30, y: 0 },
      { x: 44, y: 0 },
      { x: 44, y: 10 },
      { x: 34, y: 10 },
      { x: 34, y: 16 },
      { x: 30, y: 16 },
    ],
  },
  { id: "balcony_3", name: "阳台3", vertices: rect(44, 0, 5, 5) },
  { id: "study", name: "书房", vertices: rect(34, 10, 8, 5) },
  { id: "bathroom_3", name: "卫生间3", vertices: rect(42, 10, 10, 5) },
  { id: "corridor_2", name: "走廊2", vertices: rect(8, 10, 8, 4) },
  { id: "bathroom_2", name: "卫生间", vertices: rect(12, 14, 4, 3) },
  { id: "balcony_2", name: "阳台2", vertices: rect(0, 14, 4, 7) },
  {
    id: "dining_room",
    name: "餐厅",
    vertices: [
      { x: 4, y: 14 },
      { x: 12, y: 14 },
      { x: 12, y: 20 },
      { x: 8, y: 20 },
      { x: 8, y: 24 },
      { x: 4, y: 24 },
    ],
  },
  { id: "chef_bedroom", name: "厨师卧室", vertices: rect(8, 20, 4, 4) },
  { id: "corridor_1", name: "走廊1", vertices: rect(12, 17, 4, 11) },
  { id: "inner_corridor", name: "内部走廊", vertices: rect(16, 14, 14, 8) },
  { id: "corridor_3", name: "走廊3", vertices: rect(30, 16, 4, 13) },
  { id: "right_mid_bedroom", name: "李颖卧室", vertices: rect(34, 15, 15, 9) },
  { id: "bathroom_1", name: "卫生间1", vertices: rect(34, 24, 6, 5) },
  { id: "guard_bedroom", name: "保安卧室", vertices: rect(40, 24, 9, 5) },
  {
    id: "kitchen",
    name: "厨房",
    vertices: [
      { x: 4, y: 24 },
      { x: 12, y: 24 },
      { x: 12, y: 28 },
      { x: 16, y: 28 },
      { x: 16, y: 37 },
      { x: 4, y: 37 },
    ],
  },
  { id: "storage_3", name: "储物间3", vertices: rect(0, 33, 4, 5) },
  { id: "outer_hall", name: "外厅", vertices: rect(16, 22, 14, 15) },
  { id: "right_bottom_bedroom", name: "南侧次卧", vertices: rect(30, 29, 14, 8) },
  { id: "storage_2", name: "储物间2", vertices: rect(44, 29, 5, 8) },
  { id: "entry_hall", name: "大门门厅", vertices: rect(16, 37, 14, 7) },
  { id: "balcony_1", name: "阳台1", vertices: rect(30, 37, 8, 7) },
];

const roomById = new Map<string, Room>(ROOMS.map((r) => [r.id, r]));

export function getRoom(id: string): Room {
  const r = roomById.get(id);
  if (!r) throw new Error(`Unknown room: ${id}`);
  return r;
}

export function roomBounds(room: Room): { x: number; y: number; width: number; height: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of room.vertices) {
    if (v.x < minX) minX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.x > maxX) maxX = v.x;
    if (v.y > maxY) maxY = v.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function roomCenter(room: Room): Vec2 {
  const b = roomBounds(room);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

// ---------------------------------------------------------------------------
// DOORS
// All doors require F to open. Some need keys (mansion_keyring, li_qing_bedroom_key, etc).
// autoClose=true means door closes after player passes (requires F each time).
// ---------------------------------------------------------------------------

export const DOORS: Door[] = [
  // --- 管家卧室 connections ---
  {
    id: "door_butler_storage4",
    name: "管家卧室-储物间4门",
    fromRoom: "butler_bedroom",
    toRoom: "storage_4",
    position: { x: 13, y: 4 },
    width: 2,
    orientation: "horizontal",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "storage_4_key",
    autoClose: true,
  },
  {
    id: "door_butler_corridor2",
    name: "管家卧室-走廊2门",
    fromRoom: "butler_bedroom",
    toRoom: "corridor_2",
    position: { x: 12, y: 10 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 走廊2 connections ---
  {
    id: "door_corridor2_dining",
    name: "走廊2-餐厅门",
    fromRoom: "corridor_2",
    toRoom: "dining_room",
    position: { x: 10, y: 14 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_corridor2_living",
    name: "走廊2-客厅门",
    fromRoom: "corridor_2",
    toRoom: "living_room",
    position: { x: 16, y: 12 },
    width: 2,
    orientation: "vertical",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "mansion_keyring",
    autoClose: true,
  },

  // --- 餐厅 connections ---
  {
    id: "door_dining_balcony2",
    name: "餐厅-阳台2门",
    fromRoom: "dining_room",
    toRoom: "balcony_2",
    position: { x: 4, y: 17 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_dining_corridor1",
    name: "餐厅-走廊1门",
    fromRoom: "dining_room",
    toRoom: "corridor_1",
    position: { x: 12, y: 18 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_dining_chef",
    name: "餐厅-厨师卧室门",
    fromRoom: "dining_room",
    toRoom: "chef_bedroom",
    position: { x: 8, y: 21 },
    width: 2,
    orientation: "vertical",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "mansion_keyring",
    autoClose: true,
  },
  {
    id: "door_dining_kitchen",
    name: "餐厅-厨房门",
    fromRoom: "dining_room",
    toRoom: "kitchen",
    position: { x: 6, y: 24 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 走廊1 connections ---
  {
    id: "door_corridor1_bathroom2",
    name: "走廊1-卫生间门",
    fromRoom: "corridor_1",
    toRoom: "bathroom_2",
    position: { x: 14, y: 17 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_corridor1_innercorridor",
    name: "走廊1-内部走廊门",
    fromRoom: "corridor_1",
    toRoom: "inner_corridor",
    position: { x: 16, y: 19 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_corridor1_kitchen",
    name: "走廊1-厨房门",
    fromRoom: "corridor_1",
    toRoom: "kitchen",
    position: { x: 14, y: 28 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_corridor1_outer",
    name: "走廊1-外厅门",
    fromRoom: "corridor_1",
    toRoom: "outer_hall",
    position: { x: 16, y: 25 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 内部走廊 connections ---
  {
    id: "door_innercorridor_living",
    name: "内部走廊-客厅门",
    fromRoom: "inner_corridor",
    toRoom: "living_room",
    position: { x: 23, y: 14 },
    width: 2,
    orientation: "horizontal",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "mansion_keyring",
    autoClose: true,
  },
  {
    id: "door_innercorridor_corridor3",
    name: "内部走廊-走廊3门",
    fromRoom: "inner_corridor",
    toRoom: "corridor_3",
    position: { x: 30, y: 19 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_innercorridor_outer",
    name: "内部走廊-外厅门",
    fromRoom: "inner_corridor",
    toRoom: "outer_hall",
    position: { x: 23, y: 22 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 客厅 connections ---
  {
    id: "door_living_storage5",
    name: "客厅-储物间5门",
    fromRoom: "living_room",
    toRoom: "storage_5",
    position: { x: 20, y: 4 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_living_master",
    name: "客厅-主卧门",
    fromRoom: "living_room",
    toRoom: "master_bedroom",
    position: { x: 30, y: 7 },
    width: 2,
    orientation: "vertical",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "li_qing_bedroom_key",
    autoClose: true,
  },

  // --- 主卧 connections ---
  {
    id: "door_master_balcony3",
    name: "主卧-阳台3门",
    fromRoom: "master_bedroom",
    toRoom: "balcony_3",
    position: { x: 44, y: 3 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_master_study",
    name: "主卧-书房门",
    fromRoom: "master_bedroom",
    toRoom: "study",
    position: { x: 38, y: 10 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_master_corridor3",
    name: "主卧-走廊3通道",
    fromRoom: "master_bedroom",
    toRoom: "corridor_3",
    position: { x: 32, y: 16 },
    width: 4,
    orientation: "horizontal",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "li_qing_bedroom_key",
    autoClose: true,
  },

  // --- 书房 connections ---
  {
    id: "door_study_bathroom3",
    name: "书房-卫生间3门",
    fromRoom: "study",
    toRoom: "bathroom_3",
    position: { x: 42, y: 12 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 走廊3 connections ---
  {
    id: "door_corridor3_rightmid",
    name: "走廊3-李颖卧室门",
    fromRoom: "corridor_3",
    toRoom: "right_mid_bedroom",
    position: { x: 34, y: 19 },
    width: 2,
    orientation: "vertical",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "li_ying_bedroom_key",
    autoClose: true,
  },
  {
    id: "door_corridor3_bathroom1",
    name: "走廊3-卫生间1门",
    fromRoom: "corridor_3",
    toRoom: "bathroom_1",
    position: { x: 34, y: 26 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 保安卧室 connections ---
  {
    id: "door_guard_rightbottom",
    name: "保安卧室-南侧次卧门",
    fromRoom: "guard_bedroom",
    toRoom: "right_bottom_bedroom",
    position: { x: 42, y: 29 },
    width: 2,
    orientation: "horizontal",
    kind: "locked",
    state: "locked",
    lockType: "item",
    requiredItem: "mansion_keyring",
    autoClose: true,
  },

  // --- 南侧次卧 connections ---
  {
    id: "door_corridor3_rightbottom",
    name: "走廊3-南侧次卧门",
    fromRoom: "corridor_3",
    toRoom: "right_bottom_bedroom",
    position: { x: 32, y: 29 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_rightbottom_outer",
    name: "南侧次卧-外厅门",
    fromRoom: "right_bottom_bedroom",
    toRoom: "outer_hall",
    position: { x: 30, y: 33 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_rightbottom_storage2",
    name: "南侧次卧-储物间2门",
    fromRoom: "right_bottom_bedroom",
    toRoom: "storage_2",
    position: { x: 44, y: 33 },
    width: 2,
    orientation: "vertical",
    kind: "locked",
    state: "locked",
    lockType: "sealed",
    requiredItem: "knife",
    autoClose: true,
  },
  {
    id: "door_rightbottom_balcony1",
    name: "南侧次卧-阳台1门",
    fromRoom: "right_bottom_bedroom",
    toRoom: "balcony_1",
    position: { x: 34, y: 37 },
    width: 2,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 外厅 & 大门门厅 ---
  {
    id: "door_outer_entry",
    name: "外厅-大门门厅门",
    fromRoom: "outer_hall",
    toRoom: "entry_hall",
    position: { x: 23, y: 37 },
    width: 3,
    orientation: "horizontal",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_entry_balcony1",
    name: "大门门厅-阳台1门",
    fromRoom: "entry_hall",
    toRoom: "balcony_1",
    position: { x: 30, y: 41 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },

  // --- 厨房 connections ---
  {
    id: "door_kitchen_storage3",
    name: "厨房-储物间3门",
    fromRoom: "kitchen",
    toRoom: "storage_3",
    position: { x: 4, y: 35 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
  {
    id: "door_kitchen_outer",
    name: "厨房-外厅门",
    fromRoom: "kitchen",
    toRoom: "outer_hall",
    position: { x: 16, y: 32 },
    width: 2,
    orientation: "vertical",
    kind: "door",
    state: "closed",
    autoClose: true,
  },
];

// ---------------------------------------------------------------------------
// WALLS: Generated from polygon room edges minus door openings.
// ---------------------------------------------------------------------------

const EPS = 0.4;

function isHorizontal(a: Vec2, b: Vec2): boolean {
  return Math.abs(a.y - b.y) < 0.01;
}

function isVertical(a: Vec2, b: Vec2): boolean {
  return Math.abs(a.x - b.x) < 0.01;
}

function doorOnEdge(
  edgeA: Vec2,
  edgeB: Vec2
): { start: number; end: number }[] {
  const gaps: { start: number; end: number }[] = [];
  if (isHorizontal(edgeA, edgeB)) {
    const y = edgeA.y;
    const minX = Math.min(edgeA.x, edgeB.x);
    const maxX = Math.max(edgeA.x, edgeB.x);
    for (const door of DOORS) {
      if (door.orientation === "horizontal" && Math.abs(door.position.y - y) < EPS) {
        if (door.position.x >= minX - EPS && door.position.x <= maxX + EPS) {
          gaps.push({
            start: door.position.x - door.width / 2,
            end: door.position.x + door.width / 2,
          });
        }
      }
    }
  } else if (isVertical(edgeA, edgeB)) {
    const x = edgeA.x;
    const minY = Math.min(edgeA.y, edgeB.y);
    const maxY = Math.max(edgeA.y, edgeB.y);
    for (const door of DOORS) {
      if (door.orientation === "vertical" && Math.abs(door.position.x - x) < EPS) {
        if (door.position.y >= minY - EPS && door.position.y <= maxY + EPS) {
          gaps.push({
            start: door.position.y - door.width / 2,
            end: door.position.y + door.width / 2,
          });
        }
      }
    }
  }
  return gaps;
}

function subtractGaps(
  from: number,
  to: number,
  gaps: { start: number; end: number }[]
): { from: number; to: number }[] {
  const sorted = [...gaps].sort((a, b) => a.start - b.start);
  const spans: { from: number; to: number }[] = [];
  let cursor = from;
  for (const g of sorted) {
    const gs = Math.max(from, g.start);
    const ge = Math.min(to, g.end);
    if (ge <= cursor) continue;
    if (gs > cursor) spans.push({ from: cursor, to: gs });
    cursor = Math.max(cursor, ge);
  }
  if (cursor < to) spans.push({ from: cursor, to });
  return spans;
}

function buildWalls(): Wall[] {
  const walls: Wall[] = [];
  for (const room of ROOMS) {
    const verts = room.vertices;
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % verts.length];
      const gaps = doorOnEdge(a, b);

      if (isHorizontal(a, b)) {
        const minX = Math.min(a.x, b.x);
        const maxX = Math.max(a.x, b.x);
        const spans = subtractGaps(minX, maxX, gaps);
        for (const s of spans) {
          if (s.to - s.from > 0.01) {
            walls.push({ a: { x: s.from, y: a.y }, b: { x: s.to, y: a.y } });
          }
        }
      } else if (isVertical(a, b)) {
        const minY = Math.min(a.y, b.y);
        const maxY = Math.max(a.y, b.y);
        const spans = subtractGaps(minY, maxY, gaps);
        for (const s of spans) {
          if (s.to - s.from > 0.01) {
            walls.push({ a: { x: a.x, y: s.from }, b: { x: a.x, y: s.to } });
          }
        }
      } else {
        walls.push({ a: { ...a }, b: { ...b } });
      }
    }
  }
  return walls;
}

export const WALLS: Wall[] = buildWalls();

// ---------------------------------------------------------------------------
// Interactables (Module 4: mainline items, safes, investigation points)
// ---------------------------------------------------------------------------

export const INTERACTABLES: Interactable[] = [
  // ===================== PICKUP ITEMS =====================

  // 卫生间1: 储物间4钥匙
  {
    id: "pickup_storage4_key",
    label: "储物间4钥匙",
    roomId: "bathroom_1",
    position: { x: 37, y: 27 },
    kind: "pickup",
    itemId: "storage_4_key",
  },
  // 管家卧室储物间4内: 宅邸钥匙串
  {
    id: "pickup_mansion_keyring",
    label: "宅邸钥匙串",
    roomId: "storage_4",
    position: { x: 13, y: 2 },
    kind: "pickup",
    itemId: "mansion_keyring",
  },
  // 保安卧室: 李青卧室钥匙
  {
    id: "pickup_li_qing_key",
    label: "李青卧室钥匙",
    roomId: "guard_bedroom",
    position: { x: 46.5, y: 25.6 },
    kind: "pickup",
    itemId: "li_qing_bedroom_key",
  },
  // 厨师卧室: 刀柜钥匙 (clustered near nightstand)
  {
    id: "pickup_knife_cabinet_key",
    label: "刀柜钥匙",
    roomId: "chef_bedroom",
    position: { x: 11.2, y: 22 },
    kind: "pickup",
    itemId: "knife_cabinet_key",
  },
  // 客厅: 电池×1
  {
    id: "pickup_battery_living",
    label: "电池",
    roomId: "living_room",
    position: { x: 22, y: 8 },
    kind: "pickup",
    itemId: "battery_1",
  },
  // 南侧次卧: 电池×1
  {
    id: "pickup_battery_south",
    label: "电池",
    roomId: "right_bottom_bedroom",
    position: { x: 35.5, y: 32 },
    kind: "pickup",
    itemId: "battery_2",
  },
  // 咖啡 (厨房)
  {
    id: "pickup_coffee_kitchen",
    label: "咖啡",
    roomId: "kitchen",
    position: { x: 11, y: 32 },
    kind: "pickup",
    itemId: "coffee",
  },
  // 咖啡 (客厅)
  {
    id: "pickup_coffee_living",
    label: "咖啡",
    roomId: "living_room",
    position: { x: 23.5, y: 9.5 },
    kind: "pickup",
    itemId: "coffee",
  },
  // 咖啡 (阳台2)
  {
    id: "pickup_coffee_balcony2",
    label: "咖啡",
    roomId: "balcony_2",
    position: { x: 2, y: 16 },
    kind: "pickup",
    itemId: "coffee",
  },
  // 卫生间2: 卫生纸
  {
    id: "pickup_toilet_paper",
    label: "卫生纸",
    roomId: "bathroom_2",
    position: { x: 14, y: 15.5 },
    kind: "pickup",
    itemId: "toilet_paper",
  },

  // ===================== SAFES =====================

  // 主卧保险箱 (密码20070319)
  {
    id: "safe_master",
    label: "主卧保险箱",
    roomId: "master_bedroom",
    position: { x: 37, y: 1.5 },
    kind: "safe",
    safePassword: "20070319",
    safeItems: ["zhang_xiaohong_will", "li_ying_bedroom_key"],
  },
  // 南侧次卧保险箱 (密码20200529)
  {
    id: "safe_south_bedroom",
    label: "南侧次卧保险箱",
    roomId: "right_bottom_bedroom",
    position: { x: 38, y: 30 },
    kind: "safe",
    safePassword: "20200529",
    itemId: "odd_canvas_shoes",
    message: "里面放着李颖的异色帆布鞋，和一张合影，合影上是张晓红和另外一个不知名男性，除此之外还有一张李颖的照片。",
  },

  // ===================== INTERACT (special) =====================

  // 厨房: 刀柜 (需要刀柜钥匙) - moved up
  {
    id: "interact_knife_cabinet",
    label: "刀柜",
    roomId: "kitchen",
    position: { x: 5, y: 30 },
    kind: "interact",
    itemId: "knife",
  },
  // 厨房: 烤箱 (引诱厨师) - moved up+right
  {
    id: "interact_oven",
    label: "烤箱",
    roomId: "kitchen",
    position: { x: 5, y: 27.7 },
    kind: "oven",
  },
  // 客厅: 生日惊喜礼盒 (需2电池启动，吸引保安)
  {
    id: "interact_birthday_box",
    label: "生日惊喜礼盒",
    roomId: "living_room",
    position: { x: 20, y: 9.5 },
    kind: "birthday_box",
    message: "一个包装精美的礼盒，需要2节电池才能启动。启动后会发出巨大声响。",
  },

  // 大门出口
  {
    id: "interact_exit",
    label: "大门出口",
    roomId: "entry_hall",
    position: { x: 23, y: 42 },
    kind: "interact",
  },

  // ===================== INVESTIGATION (text clues) =====================

  // --- 管家卧室 ---
  {
    id: "investigate_chef_note",
    label: "厨师给管家的纸条",
    roomId: "butler_bedroom",
    position: { x: 14.3, y: 7.5 },
    kind: "investigate",
    message: "张姨，真不好意思，上次你给我用的储物间钥匙串，我好像给丢了。我只记得今天中午还在我兜里来着，后来去了一趟卫生间就不见了。。。今天晚了我明天去给你找找，你今天先用临时钥匙吧。",
  },
  {
    id: "investigate_daily_routine",
    label: "每日例行事项",
    roomId: "butler_bedroom",
    position: { x: 2.3, y: 2 },
    kind: "investigate",
    message: "管家每日例行事项：1.检查宅邸中每个房间的卫生情况，安全隐患（李总的房间事务交给保安全权负责，有单独的钥匙，如果要进李总房间需要提前申请）2.每日晚上总结家务开支，记在账本上 3.每天早上修缮花园。4.采买家中所需物资。",
  },
  {
    id: "investigate_li_qing_note_butler",
    label: "李青留下的纸条",
    roomId: "butler_bedroom",
    position: { x: 7, y: 3 },
    kind: "investigate",
    message: "张姨，我最近身体不太好，晚上需要安静休息。麻烦你嘱咐大家，夜里十二点之后不要在走廊和我房间附近走动。另外，我书房的门锁好像有点问题，你帮我找人看看。钥匙你先收着，别给其他人。——李青",
  },
  {
    id: "pickup_mansion_map",
    label: "宅邸地图",
    roomId: "butler_bedroom",
    position: { x: 1.8, y: 5 },
    kind: "pickup",
    itemId: "mansion_map",
    message: "一张略显陈旧的宅邸地图。大部分房间和走廊都被标了出来，但保安卧室和几个小房间没有收录。",
  },

  // --- 储物间4 ---
  {
    id: "investigate_butler_diary",
    label: "管家日记",
    roomId: "storage_4",
    position: { x: 14, y: 1.5 },
    kind: "investigate",
    message: "自从那天以来，我一晚上好觉没睡过。我还记得那天晚上夫人的眼睛，如此的绝望。以至于我现在看小姐都觉得愧疚。为了我的工作我忍了，瞒了，可是同样的事情会不会再一次发生？昨天晚上又起夜了，这或许是上天对我的惩罚吧。————2022年1月2日\n每天晚上保安都会在家中巡逻，我知道他已经很小心了，但是还是会有点吵到我。不知道这样的日子还会持续多久。。。————2026年1月2日\n家中的地图需要更新了，保安的卧室和一些小房间都没有收录。只不过我找不到之前的老地图在哪里了，上一次好像是放到床头柜里面了。。。————2026年4月2日",
  },

  // --- 保安卧室 ---
  {
    id: "investigate_guard_rules",
    label: "保安守则",
    roomId: "guard_bedroom",
    position: { x: 42, y: 25 },
    kind: "investigate",
    message: "从晚上12点开始每隔一个小时在家中巡逻一次。路线为:保安卧室-南侧次卧-阳台1-走廊3-客厅-内部走廊-外厅-厨房-走廊1-餐厅-阳台2-餐厅-走廊2-客厅-储物间5-客厅-走廊3-南侧次卧-保安卧室。\n例行事项：1.检查南侧次卧长明灯是否熄灭 2.检查部分门锁（走廊2通卫生间的门不锁）3.夜间保持绝对安静 4.李总特别交代：如果李总本人发生意外，第一优先事项不是报警，而是立刻处理主卧、书房和南侧次卧内所有与张晓红有关的物品。",
  },

  // --- 主卧 ---
  {
    id: "investigate_li_qing_diary",
    label: "李青日记",
    roomId: "master_bedroom",
    position: { x: 34, y: 5 },
    kind: "investigate",
    message: "晓红，女儿跟你越来越像了，你为什么要离开我。————2021年3月19号\n晓红，那天我是喝醉了。。。说话失了分寸，你何必这样呢？就算为了女儿。————2022年3月19号\n晓红，我想明白了，不管怎么样，你就是不爱我。你如此绝情，我也有我的做法。————2024年3月19号\n晓红，又是一年结婚纪念日，我依旧跟女儿拍了照，既然你不在，就让女儿来替你吧。————2026年3月19号",
  },
  {
    id: "investigate_zhang_photo",
    label: "张晓红照片",
    roomId: "master_bedroom",
    position: { x: 36, y: 2 },
    kind: "investigate",
    message: "照片里的女人穿着红色连衣裙，表情很温柔。照片边缘被反复摩挲过，已经有些发白。",
  },
  {
    id: "investigate_chef_note_master",
    label: "厨师给李青的纸条",
    roomId: "master_bedroom",
    position: { x: 40, y: 6 },
    kind: "investigate",
    message: "李总您让我准备的菜我已经准备好了，难得您愿意亲自下厨给小姐做饭。只是一定注意安全，刀柜平时是锁着的，如果您要用就直接到我的卧室里去拿。如果烤箱旁边也贴了使用说明，有不会的可以问我。",
  },
  {
    id: "investigate_safe_note",
    label: "保险箱纸条",
    roomId: "master_bedroom",
    position: { x: 37, y: 2.5 },
    kind: "investigate",
    message: "从那一天重来。",
  },
  {
    id: "investigate_old_clothes",
    label: "旧衣装",
    roomId: "master_bedroom",
    position: { x: 41, y: 6 },
    kind: "investigate",
    message: "旧衣服被收纳得很整齐，布料上有淡淡的香水味。款式和那些红色连衣裙很像。",
  },

  // --- 客厅 ---
  {
    id: "investigate_photo_wall",
    label: "照片墙",
    roomId: "living_room",
    position: { x: 26, y: 5 },
    kind: "investigate",
    message: "墙上是李青一家人的照片，下面写着拍摄年份。从2007年开始到今年，每年都有一张照片。从2021年开始，照片里就只剩李青和李颖两人。",
  },
  {
    id: "investigate_phone_book",
    label: "电话簿",
    roomId: "living_room",
    position: { x: 18, y: 6 },
    kind: "investigate",
    message: "电话簿里大部分号码被黑笔划掉。只剩下李青公司、安保室、私人律师和一家本地报社。",
  },
  {
    id: "investigate_family_rules",
    label: "家庭守则",
    roomId: "living_room",
    position: { x: 26, y: 9 },
    kind: "investigate",
    message: "宅邸的客厅中贴着一张家庭守则：1.所有家庭成员在晚上十点之前必须回家 2.家庭成员在12点必须上床睡觉 3.所有人吃饭的时候不准说话 4.李颖在家时要陪爸爸看新闻联播",
  },

  // --- 外厅 ---
  {
    id: "investigate_family_photo_outer",
    label: "家庭合照",
    roomId: "outer_hall",
    position: { x: 23.5, y: 29 },
    kind: "investigate",
    message: "一张装裱精致的家庭合照。照片里的每个人都在笑，但笑容像是被固定在脸上的。",
  },
  {
    id: "investigate_business_photo",
    label: "企业家合影",
    roomId: "outer_hall",
    position: { x: 28.5, y: 25 },
    kind: "investigate",
    message: "李青站在人群中央，和几位衣着体面的企业家握手合影。照片下方印着慈善晚宴的日期。",
  },
  {
    id: "investigate_newspaper",
    label: "报纸",
    roomId: "outer_hall",
    position: { x: 22, y: 27 },
    kind: "investigate",
    message: "\"本市青年企业家李青再度捐助失踪儿童救助基金会。\"副版角落有一则不起眼的新闻：\"三年前某家庭纠纷案调查停滞，相关人员拒绝接受采访。\"",
  },
  {
    id: "investigate_clock_outer",
    label: "时钟",
    roomId: "outer_hall",
    position: { x: 18, y: 24 },
    kind: "interact",
    message: "",
  },

  // --- 餐厅 ---
  {
    id: "investigate_birthday_note",
    label: "生日当天安排",
    roomId: "dining_room",
    position: { x: 8, y: 17 },
    kind: "investigate",
    message: "潜行后的第二天中午，李青会举办一场家庭内的小型宴会。只有管家厨师李青和李颖参加。大家会一起为李颖庆生。备注：其中有一个生日惊喜礼盒，那个是给李颖小姐留的惊喜，系的不牢固很容易触发，搬运的时候请小心。",
  },
  {
    id: "investigate_butler_note_dining",
    label: "管家纸条",
    roomId: "dining_room",
    position: { x: 6, y: 19 },
    kind: "investigate",
    message: "明天中午的生日宴会过后，所有人离开宅邸，家中只留下李总和李颖两人，李总要单独给李颖庆祝生日。所有人在后天12点之前不许回到家中。李总不希望被人打扰。还有，这边厕所的纸你用完了记得补，上次可给我害惨了。",
  },
  {
    id: "investigate_clock_dining",
    label: "时钟",
    roomId: "dining_room",
    position: { x: 5, y: 15 },
    kind: "interact",
    message: "",
  },

  // --- 厨房 ---
  {
    id: "investigate_oven_manual",
    label: "烤箱使用说明",
    roomId: "kitchen",
    position: { x: 10, y: 31 },
    kind: "investigate",
    message: "使用前请确认旋钮归零。低温档声音较小，适合提前预热。高温档会触发排风扇与蜂鸣器，声音会传到厨房外侧走廊。蜂鸣响起后，厨房负责人必须立刻检查烤箱。禁止夜间无人看管时使用高温档。管家备注：李先生不喜欢厨房出错。蜂鸣响起时，先处理烤箱，不要惊动二楼。",
  },
  {
    id: "investigate_daily_recipe",
    label: "每日食谱",
    roomId: "kitchen",
    position: { x: 9, y: 32 },
    kind: "investigate",
    message: "早餐：燕麦粥、温牛奶、煎蛋。午餐：清汤、烤鱼、青菜。晚餐：生日宴冷盘、奶油蛋糕、红酒炖肉。\n特别备注：李先生的餐食分开准备：枸杞炖鸡，韭菜鸡蛋，烤生蚝，少盐。\n李颖小姐：牛奶必须由管家亲自送达，不得经厨房转交。\n角落有一行被油污盖住的小字：\"若小姐拒绝喝牛奶，通知李先生。\"",
  },
  {
    id: "investigate_chef_diary",
    label: "厨师日记",
    roomId: "chef_bedroom",
    position: { x: 10.7, y: 22 },
    kind: "investigate",
    message: "厨师对于当前李青状态的担忧。最近李青经常让他准备一些补阳气的食物。就好像回到了夫人在的时候，老爷不会在外面有人了吧。",
  },

  // --- 书房 ---
  {
    id: "investigate_zhang_diary",
    label: "张晓红日记",
    roomId: "study",
    position: { x: 38.5, y: 12.5 },
    kind: "investigate",
    message: "女儿，你已经11岁啦，我希望你快快长大，能够做自己想做的事情，穿自己喜欢的衣服。————2020年3月12日\n我今天带女儿去买了她人生中的第一双帆布鞋，她最近吵着要我给她买好久了，我终于说服了他，亲自带她去挑自己喜欢的帆布鞋，她笑得好开心，这也是我有生以来最幸福的一天————2020年5月29日",
  },
  {
    id: "investigate_university_photo",
    label: "大学合影",
    roomId: "study",
    position: { x: 35, y: 11 },
    kind: "investigate",
    message: "一张大学时期的合影，照片中几个年轻人笑容灿烂。其中一个人的面容和张晓红很像。",
  },

  // --- 阳台3 ---
  {
    id: "investigate_bracelet",
    label: "手镯",
    roomId: "balcony_3",
    position: { x: 46, y: 2 },
    kind: "investigate",
    message: "一只女性手镯，被遗落在阳台角落。",
  },
  {
    id: "investigate_rope_gloves",
    label: "绳子和手套",
    roomId: "balcony_3",
    position: { x: 47, y: 3.5 },
    kind: "investigate",
    message: "橡胶手套内侧还有淡淡的消毒水味，像刚被清洗过。",
  },

  // --- 卫生间3 ---
  {
    id: "investigate_unlabeled_medicine",
    label: "没有标签的药",
    roomId: "bathroom_3",
    position: { x: 46, y: 12 },
    kind: "investigate",
    message: "药瓶标签被撕掉一半，只剩\"镇静\"\"睡前\"\"不得混用酒精\"等字样。",
  },

  // --- 李颖卧室 ---
  {
    id: "investigate_fake_diary",
    label: "李颖假日记",
    roomId: "right_mid_bedroom",
    position: { x: 39.5, y: 18 },
    kind: "investigate",
    message: "爸爸最近给我买了好多的衣服，我的生日快到了，希望能跟爸爸一起度过。————6月12日",
  },
  {
    id: "investigate_trash",
    label: "垃圾桶",
    roomId: "right_mid_bedroom",
    position: { x: 44.5, y: 19 },
    kind: "investigate",
    message: "一张揉碎的纸团，纸团上有南侧次卧地毯的红色纤维。\n纸团内容：爸爸最近给我买了好多的衣服，其中有些款式看着很奇怪，爸爸对我的关心使我有些不安，我好想跟妈妈一起过生日。。妈妈你在哪里。————6月12日",
  },
  {
    id: "investigate_awards_wall",
    label: "奖状墙",
    roomId: "right_mid_bedroom",
    position: { x: 38, y: 16 },
    kind: "investigate",
    message: "墙上贴满了奖状，每一张都被装裱得很平整。它们不像纪念，更像展品。",
  },


  // --- 大门门厅 ---
  {
    id: "investigate_shoe_cabinet",
    label: "鞋柜",
    roomId: "entry_hall",
    position: { x: 20, y: 38.5 },
    kind: "investigate",
    message: "门厅鞋柜里整齐摆放多双鞋，但没有你寻找的异色帆布鞋。",
  },

  // --- 南侧次卧 ---
  {
    id: "investigate_painting",
    label: "陌生女人画像",
    roomId: "right_bottom_bedroom",
    position: { x: 34, y: 30 },
    kind: "investigate",
    message: "画像里的女人看起来很年轻，眉眼和张晓红有几分相似。画框背面有被拆开又重新封上的痕迹。",
  },


  {
    id: "investigate_clock_south",
    label: "时钟",
    roomId: "right_bottom_bedroom",
    position: { x: 31, y: 30 },
    kind: "interact",
    message: "",
  },

  // --- 储物间2 ---
  {
    id: "investigate_true_diary",
    label: "李颖真日记",
    roomId: "storage_2",
    position: { x: 46, y: 33 },
    kind: "investigate",
    message: "妈妈我好想你，我好想跟你说话。你给我留下的箱子里，那张照片里的男人是谁？————2月14日\n妈妈我有的时候也好恨你，你走了为什么什么都不给我留下，为什么爸爸张姨什么都不告诉我？————2月19日\n爸爸今天又看到我穿帆布鞋出门了，又被骂了。。。但是我还要穿。我这次把帆布鞋藏在了一个他打不开的保险箱里，密码是我跟妈妈最珍贵的回忆————5月18日\n我总感觉爸爸最近看我的眼神有些奇怪，靠越来越近了，虽然这样讲有些奇怪，但是我现在真的很害怕。。害怕自己的爸爸————6月14日",
  },

  // --- Wardrobe hiding spots ---
  {
    id: "wardrobe_master",
    label: "主卧衣柜（可躲藏）",
    name: "衣柜",
    roomId: "master_bedroom",
    position: { x: 32, y: 2 },
    kind: "wardrobe",
    message: "",
  },
  {
    id: "wardrobe_south",
    label: "南侧次卧衣柜（可躲藏）",
    name: "衣柜",
    roomId: "right_bottom_bedroom",
    position: { x: 42, y: 33 },
    kind: "wardrobe",
    message: "",
  },
  {
    id: "wardrobe_liying",
    label: "李颖房间衣柜（可躲藏）",
    name: "衣柜",
    roomId: "right_mid_bedroom",
    position: { x: 47, y: 16.5 },
    kind: "wardrobe",
    message: "",
  },
];

// ---------------------------------------------------------------------------
// Spawn point
// ---------------------------------------------------------------------------

function spawnCenter(roomId: string, offX = 0, offY = 0): Vec2 {
  const r = getRoom(roomId);
  const c = roomCenter(r);
  return { x: c.x + offX, y: c.y + offY };
}

export const SPAWN_POINT: Vec2 = spawnCenter("entry_hall", 0, 0);

// World bounds
export const WORLD_BOUNDS = {
  minX: -1,
  minY: -1,
  maxX: 53,
  maxY: 45,
};