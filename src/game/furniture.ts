// Furniture placement system
// Each furniture piece has: roomId, image filename, position (relative to room: 0-1), size (world units), rotation

export interface FurniturePlacement {
  roomId: string;
  image: string; // filename in /sprites/furniture/
  /** Position relative to room bounds (0-1 range for x and y) */
  relX: number;
  relY: number;
  /** Size in world units (width) */
  worldWidth: number;
  /** Optional rotation in radians */
  rotation?: number;
}

// Furniture placements across the mansion - optimized to harmonize with interactable positions
export const FURNITURE_PLACEMENTS: FurniturePlacement[] = [
  // ===================== Living Room (16,4,14,10) =====================
  // Interactables: battery(22,8), coffee(26,11), birthday_box(20,9.5), photo_wall(26,5)
  //   phone_book(18,6), family_rules(24,12)
  // Layout: TV top-center, tea table center enlarged, desk2 top-left, side sofa at (26,9), flower pots
  { roomId: "living_room", image: "茶几.png", relX: 0.5, relY: 0.5, worldWidth: 2.25 },
  { roomId: "living_room", image: "电视机.png", relX: 0.5, relY: 0.15, worldWidth: 2.0 },
  { roomId: "living_room", image: "书桌2.png", relX: 0.143, relY: 0.2, worldWidth: 2.0 },
  { roomId: "living_room", image: "花盆1.png", relX: 0.9, relY: 0.85, worldWidth: 0.8 },
  { roomId: "living_room", image: "花盆1.png", relX: 0.9, relY: 0.1, worldWidth: 0.8 },
  { roomId: "living_room", image: "侧边沙发.png", relX: 0.714, relY: 0.5, worldWidth: 1.5 },

  // ===================== Dining Room (4,14,8,7) =====================
  // Interactables: birthday_note(8,17)→relX0.5,relY0.43, butler_note(6,19)→relX0.25,relY0.71
  //   clock(5,15)→relX0.125,relY0.14
  // Layout: table center, two flower pots at top-right area, no chairs
  { roomId: "dining_room", image: "饭桌.png", relX: 0.375, relY: 0.429, worldWidth: 3.0 },
  { roomId: "dining_room", image: "花盆2.png", relX: 0.875, relY: 0.857, worldWidth: 0.8 },
  { roomId: "dining_room", image: "花盆2.png", relX: 0.875, relY: 0.143, worldWidth: 0.8 },

  // ===================== Kitchen (L-shape: bounding box x:4-16, y:24-37, w:12, h:13) =====================
  // Interactables: coffee(11,32), knife_cabinet(5,30), oven(5,27), oven_manual(8,32), recipe(9,32)
  // Layout: stove at (10,25) rotated CW90°, 盥洗盆2 at (5,24.5), 茶几 at (10,32), 花盆 at (15,29)&(15,36)
  { roomId: "kitchen", image: "灶台.png", relX: 0.5, relY: 0.1, worldWidth: 2.8 },
  { roomId: "kitchen", image: "茶几.png", relX: 0.5, relY: 0.615, worldWidth: 3.0 },
  { roomId: "kitchen", image: "盥洗盆2.png", relX: 0.083, relY: 0.115, worldWidth: 1.5 },
  { roomId: "kitchen", image: "花盆1.png", relX: 0.917, relY: 0.385, worldWidth: 0.8 },
  { roomId: "kitchen", image: "花盆1.png", relX: 0.917, relY: 0.923, worldWidth: 0.8 },

  // ===================== Master Bedroom (30,0,14,10) =====================
  // Interactables: safe(37,1.5)→relX0.5,relY0.15, diary(34,5)→relX0.29,relY0.5
  //   photo(36,2)→relX0.43,relY0.2, chef_note(40,6)→relX0.71,relY0.6
  //   safe_note(37,2.5)→relX0.5,relY0.25, old_clothes(41,6)→relX0.786,relY0.6
  //   wardrobe(32,3)→relX0.14,relY0.3
  // Layout: nightstand at (34,3), computer desk at (41,1.7), side sofa at (41,4)
  { roomId: "master_bedroom", image: "床头柜.png", relX: 0.286, relY: 0.3, worldWidth: 1.08 },
  { roomId: "master_bedroom", image: "电脑桌.png", relX: 0.786, relY: 0.17, worldWidth: 3.0 },
  { roomId: "master_bedroom", image: "侧边沙发.png", relX: 0.786, relY: 0.4, worldWidth: 1.5 },

  // ===================== Butler Bedroom (L-shape, bounding box 0,0,16,10) =====================
  // Interactables: chef_note(14.3,7.5), daily_routine(2.3,2), li_qing_note(7,3), mansion_map(1.8,5)
  // Layout: nightstand at (2,2), desk2 at (2,5), flower pot at (9,1), side sofa at (14.5,7)
  { roomId: "butler_bedroom", image: "床头柜.png", relX: 0.125, relY: 0.2, worldWidth: 0.9 },
  { roomId: "butler_bedroom", image: "书桌2.png", relX: 0.125, relY: 0.5, worldWidth: 2.0 },
  { roomId: "butler_bedroom", image: "花盆1.png", relX: 0.5625, relY: 0.1, worldWidth: 0.8 },
  { roomId: "butler_bedroom", image: "侧边沙发.png", relX: 0.906, relY: 0.7, worldWidth: 1.5 },

  // ===================== Guard Bedroom (40,24,9,5) =====================
  // Interactables: li_qing_key(46.5,25.6), guard_rules(42,25)
  // Layout: nightstand left of bed, desk at (41.5,25)
  { roomId: "guard_bedroom", image: "床头柜.png", relX: 0.739, relY: 0.3, worldWidth: 0.9 },
  { roomId: "guard_bedroom", image: "书桌2.png", relX: 0.167, relY: 0.2, worldWidth: 2.0 },

  // ===================== Chef Bedroom (8,20,4,4) =====================
  // Interactables: knife_cabinet_key(11.2,22.5), chef_diary(10.7,22.5)
  // Layout: nightstand at (23,8.5)→relX0.75,relY0.5 (user coords), diary and key clustered near nightstand
  { roomId: "chef_bedroom", image: "床头柜.png", relX: 0.75, relY: 0.5, worldWidth: 0.63 },

  // ===================== Study (34,10,8,5) =====================
  // Interactables: zhang_diary(37,12)→relX0.375,relY0.4, university_photo(39,11)→relX0.625,relY0.2
  // Layout: desk center-left (near diary), bookshelf left wall (books context), chair in front of desk
  { roomId: "study", image: "书桌.png", relX: 0.5875, relY: 0.6, worldWidth: 2.0 },
  { roomId: "study", image: "书柜.png", relX: 0.1, relY: 0.3, worldWidth: 1.5 },
  { roomId: "study", image: "椅子1.png", relX: 0.5875, relY: 0.8, worldWidth: 0.8 },

  // ===================== Right Mid Bedroom / Li Ying (34,15,15,9) =====================
  // Room bounds: x:34..49, y:15..24, w:15, h:9
  // Interactables: fake_diary(40,18), trash(44.5,19), awards_wall(38,16), wardrobe(47,16.5)
  // Layout: chair at (35,16), computer desk at (46,22), nightstand at (39,18), flower pot at (36,23)
  { roomId: "right_mid_bedroom", image: "椅子2.png", relX: 0.067, relY: 0.111, worldWidth: 0.8 },
  { roomId: "right_mid_bedroom", image: "电脑桌.png", relX: 0.8, relY: 0.778, worldWidth: 3.0 },
  { roomId: "right_mid_bedroom", image: "床头柜.png", relX: 0.333, relY: 0.333, worldWidth: 0.9 },
  { roomId: "right_mid_bedroom", image: "花盆2.png", relX: 0.133, relY: 0.889, worldWidth: 0.8 },

  // ===================== Right Bottom Bedroom (30,29,14,8) =====================
  // Interactables: battery(35.5,32)→relX0.39,relY0.375, safe(38,30)→relX0.57,relY0.125
  //   painting(34,30)→relX0.29,relY0.125, clock(31,30)→relX0.07,relY0.125
  //   wardrobe(42,33)→relX0.86,relY0.5
  // Layout: nightstand at (35,32)
  { roomId: "right_bottom_bedroom", image: "床头柜.png", relX: 0.357, relY: 0.375, worldWidth: 0.9 },

  // ===================== Entry Hall (16,37,14,7) =====================
  // Interactables: exit(23,42)→relX0.5,relY0.71, shoe_cabinet(20,38)→relX0.29,relY0.14
  // Layout: umbrella moved right+up, flower pot moved up, new flower pot at (18,39.5)
  { roomId: "entry_hall", image: "雨伞.png", relX: 0.7, relY: 0.18, worldWidth: 0.7 },
  { roomId: "entry_hall", image: "花盆1.png", relX: 0.8, relY: 0.214, worldWidth: 0.8 },
  { roomId: "entry_hall", image: "花盆1.png", relX: 0.143, relY: 0.214, worldWidth: 0.8 },

  // ===================== Outer Hall (16,22,14,15) =====================
  // Interactables: family_photo(23.5,29), business_photo(28.5,25), newspaper(22,27), clock(18,24)
  // Layout: sofa2, tea tables, side sofa, nightstand, bookshelf, flower pot 2 (花盆1 removed)
  { roomId: "outer_hall", image: "沙发2.png", relX: 0.5, relY: 0.2, worldWidth: 2.2 },
  { roomId: "outer_hall", image: "茶几2.png", relX: 0.5, relY: 0.333, worldWidth: 2.6 },
  { roomId: "outer_hall", image: "茶几2.png", relX: 0.5, relY: 0.467, worldWidth: 2.6 },
  { roomId: "outer_hall", image: "侧边沙发.png", relX: 0.714, relY: 0.4, worldWidth: 1.5 },
  { roomId: "outer_hall", image: "床头柜.png", relX: 0.679, relY: 0.2, worldWidth: 0.9 },
  { roomId: "outer_hall", image: "书柜.png", relX: 0.857, relY: 0.2, worldWidth: 1.5 },
  { roomId: "outer_hall", image: "花盆2.png", relX: 0.357, relY: 0.2, worldWidth: 0.8 },

  // ===================== Corridor 2 (8,10,8,4) =====================
  // No interactables - decorative flower pot
  { roomId: "corridor_2", image: "花盆1.png", relX: 0.5, relY: 0.5, worldWidth: 0.7 },

  // ===================== Bathrooms =====================
  // bathroom_1 (34,24,6,5): interactable storage4_key(37,27)→relX0.5,relY0.6
  // Layout: toilet left, basin right, key is on floor center
  { roomId: "bathroom_1", image: "马桶.png", relX: 0.25, relY: 0.3, worldWidth: 1.0 },
  { roomId: "bathroom_1", image: "盥洗盆.png", relX: 0.75, relY: 0.25, worldWidth: 2.0 },

  // bathroom_2 (12,14,4,3): interactable toilet_paper(14,15.5)→relX0.5,relY0.5
  // Layout: toilet left (near paper), basin right
  { roomId: "bathroom_2", image: "马桶.png", relX: 0.25, relY: 0.35, worldWidth: 1.0 },
  { roomId: "bathroom_2", image: "盥洗盆2.png", relX: 0.75, relY: 0.3, worldWidth: 1.0 },

  // bathroom_3 (42,10,10,5): interactable medicine(46,12)→relX0.4,relY0.4
  // Layout: toilet left, basin right (medicine near basin)
  { roomId: "bathroom_3", image: "马桶.png", relX: 0.2, relY: 0.4, worldWidth: 1.0 },
  { roomId: "bathroom_3", image: "盥洗盆.png", relX: 0.7, relY: 0.3, worldWidth: 2.0 },

  // ===================== Balcony 2 (0,14,4,7) =====================
  // Interactables: coffee(2,16)
  // Layout: two flower pots at top and bottom, chair in middle
  { roomId: "balcony_2", image: "花盆1.png", relX: 0.5, relY: 0.143, worldWidth: 0.8 },
  { roomId: "balcony_2", image: "花盆1.png", relX: 0.5, relY: 0.714, worldWidth: 0.8 },
  { roomId: "balcony_2", image: "椅子1.png", relX: 0.5, relY: 0.5, worldWidth: 0.8 },

  // ===================== Inner Corridor (16,14,14,8) =====================
  // No interactables - decorative: 4 flower pots at corners
  { roomId: "inner_corridor", image: "花盆1.png", relX: 0.071, relY: 0.125, worldWidth: 0.7 },
  { roomId: "inner_corridor", image: "花盆1.png", relX: 0.929, relY: 0.875, worldWidth: 0.7 },
  { roomId: "inner_corridor", image: "花盆2.png", relX: 0.071, relY: 0.875, worldWidth: 0.7 },
  { roomId: "inner_corridor", image: "花盆2.png", relX: 0.929, relY: 0.125, worldWidth: 0.7 },

  // ===================== Corridor 1 (12,17,4,11) =====================
  // Four flower pots at corners
  { roomId: "corridor_1", image: "花盆1.png", relX: 0.25, relY: 0.091, worldWidth: 0.8 },
  { roomId: "corridor_1", image: "花盆1.png", relX: 0.75, relY: 0.091, worldWidth: 0.8 },
  { roomId: "corridor_1", image: "花盆1.png", relX: 0.25, relY: 0.909, worldWidth: 0.8 },
  { roomId: "corridor_1", image: "花盆1.png", relX: 0.75, relY: 0.909, worldWidth: 0.8 },
];

// Image cache
const furnitureCache: Map<string, HTMLImageElement> = new Map();
const furnitureLoading: Set<string> = new Set();

export function preloadFurniture(): void {
  const uniqueImages = new Set(FURNITURE_PLACEMENTS.map(f => f.image));
  for (const img of uniqueImages) {
    if (furnitureLoading.has(img)) continue;
    furnitureLoading.add(img);
    const el = new Image();
    el.src = `/sprites/furniture/${img}`;
    el.onload = () => {
      furnitureCache.set(img, el);
    };
    el.onerror = (e) => {
      console.error(`[FURNITURE] Failed to load: /sprites/furniture/${img}`, e);
    };
  }
}

export function getFurnitureImage(filename: string): HTMLImageElement | null {
  return furnitureCache.get(filename) || null;
}

/** Get all furniture placements for a given room */
export function getFurnitureForRoom(roomId: string): FurniturePlacement[] {
  return FURNITURE_PLACEMENTS.filter(f => f.roomId === roomId);
}

// ===================== Furniture Collision System =====================

export interface FurnitureAABB {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

// Furniture items that should have collision (large solid objects)
const COLLIDABLE_FURNITURE = new Set([
  "沙发1.png", "沙发2.png", "侧边沙发.png",
  "饭桌.png", "茶几.png", "茶几2.png",
  "电视机.png", "书桌.png", "书桌2.png", "书柜.png",
  "灶台.png", "马桶.png", "盥洗盆.png", "盥洗盆2.png",
  "床头柜.png", "花盆1.png", "花盆2.png", "雨伞.png",
]);

// Aspect ratio approximation for furniture (width:height)
const FURNITURE_ASPECT: Record<string, number> = {
  "沙发1.png": 2.0,
  "沙发2.png": 2.0,
  "侧边沙发.png": 0.5,
  "饭桌.png": 1.2,
  "茶几.png": 1.5,
  "茶几2.png": 1.5,
  "电视机.png": 1.8,
  "书桌.png": 1.5,
  "书桌2.png": 1.5,
  "书柜.png": 0.6,
  "灶台.png": 1.5,
  "马桶.png": 0.8,
  "盥洗盆.png": 1.0,
  "盥洗盆2.png": 1.0,
};

import { ROOMS } from "./mapData";

let _furnitureAABBs: FurnitureAABB[] | null = null;

/** Compute world-space AABBs for all collidable furniture. Cached after first call. */
export function getFurnitureCollisionAABBs(): FurnitureAABB[] {
  if (_furnitureAABBs) return _furnitureAABBs;

  const aabbs: FurnitureAABB[] = [];

  for (const fp of FURNITURE_PLACEMENTS) {
    if (!COLLIDABLE_FURNITURE.has(fp.image)) continue;

    const room = ROOMS.find(r => r.id === fp.roomId);
    if (!room) continue;

    // Compute room bounds from vertices
    const xs = room.vertices.map(v => v.x);
    const ys = room.vertices.map(v => v.y);
    const roomMinX = Math.min(...xs);
    const roomMinY = Math.min(...ys);
    const roomW = Math.max(...xs) - roomMinX;
    const roomH = Math.max(...ys) - roomMinY;

    // World position of furniture center
    const cx = roomMinX + fp.relX * roomW;
    const cy = roomMinY + fp.relY * roomH;

    // Compute dimensions
    const w = fp.worldWidth;
    const aspect = FURNITURE_ASPECT[fp.image] || 1.0;
    const h = w / aspect;

    // Shrink collision box slightly for better gameplay feel (75% of visual size)
    // Height increased by 44% (1.2*1.2) to fix clipping issues
    const shrink = 0.75;
    const halfW = (w * shrink) / 2;
    const halfH = (h * shrink * 1.44) / 2;

    aabbs.push({
      minX: cx - halfW,
      minY: cy - halfH,
      maxX: cx + halfW,
      maxY: cy + halfH,
    });
  }

  _furnitureAABBs = aabbs;
  return aabbs;
}

/** Reset cached AABBs (call if furniture changes at runtime) */
export function resetFurnitureCollisionCache(): void {
  _furnitureAABBs = null;
  _interactableAABBs = null;
}

// ===================== Interactable Collision System =====================

import { INTERACTABLES } from "./mapData";

// Size multiplier per interactable (mirrors renderer logic)
function getInteractableSizeMultiplier(id: string): number {
  if (id.includes("wardrobe")) return 4.0;
  if (id === "interact_knife_cabinet") return 2.5;
  if (id === "investigate_bookshelf_south") return 4.0;
  if (id === "safe_master" || id === "safe_south_bedroom") return 3.6 * 0.7;
  if (id.includes("safe") && id !== "investigate_safe_note") return 3.6;
  if (id === "investigate_safe_note") return 0.42;
  if (id === "investigate_shoe_cabinet") return 3.5;
  if (id.includes("clock") || id === "investigate_photo_wall") return 2.0;
  if (id === "interact_oven") return 2.6;
  if (id === "investigate_awards_wall") return 2.0;
  return 1.0;
}

// Minimum collision size threshold - items smaller than this won't have collision
const MIN_COLLISION_MULTIPLIER = 1.5;

let _interactableAABBs: FurnitureAABB[] | null = null;

/** Compute world-space AABBs for collidable interactables. Cached after first call. */
export function getInteractableCollisionAABBs(): FurnitureAABB[] {
  if (_interactableAABBs) return _interactableAABBs;

  const aabbs: FurnitureAABB[] = [];
  const baseWorldRadius = 0.25; // matches renderer ir in world units
  const baseSize = baseWorldRadius * 2.8;

  for (const it of INTERACTABLES) {
    if (it.consumed) continue;

    const mult = getInteractableSizeMultiplier(it.id);
    // Skip very small items (notes, small pickups) - they shouldn't block movement
    if (mult < MIN_COLLISION_MULTIPLIER) continue;

    const worldSize = baseSize * mult;
    // Shrink collision box to 60% of visual size for better gameplay feel
    // Height increased by 44% (1.2*1.2) to fix clipping issues
    const shrink = 0.6;
    const halfW = (worldSize * shrink) / 2;
    const halfH = (worldSize * shrink * 1.44) / 2;

    aabbs.push({
      minX: it.position.x - halfW,
      minY: it.position.y - halfH,
      maxX: it.position.x + halfW,
      maxY: it.position.y + halfH,
    });
  }

  _interactableAABBs = aabbs;
  return aabbs;
}

/** Reset interactable collision cache (call when items are consumed) */
export function resetInteractableCollisionCache(): void {
  _interactableAABBs = null;
}