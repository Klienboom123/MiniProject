// Floor tile system: two textures only
// - tile_floor: bathrooms, kitchen, corridors, entry_hall
// - wood_floor: bedrooms, living_room, study, dining, outer_hall, balconies, storage

export type FloorType = "tile" | "wood";

/** Room ID -> floor type */
export const ROOM_FLOOR_TYPE: Record<string, FloorType> = {
  // Tile floor rooms
  entry_hall: "tile",
  kitchen: "tile",
  corridor_1: "tile",
  corridor_2: "tile",
  corridor_3: "tile",
  inner_corridor: "tile",
  bathroom_1: "tile",
  bathroom_2: "tile",
  bathroom_3: "tile",
  // Wood floor rooms
  outer_hall: "wood",
  living_room: "wood",
  dining_room: "wood",
  chef_bedroom: "wood",
  master_bedroom: "wood",
  butler_bedroom: "wood",
  guard_bedroom: "wood",
  right_mid_bedroom: "wood",
  right_bottom_bedroom: "wood",
  study: "wood",
  balcony_1: "wood",
  balcony_2: "wood",
  balcony_3: "wood",
  storage_2: "wood",
  storage_3: "wood",
  storage_4: "wood",
  storage_5: "wood",
};

// Cache for loaded tile images
const tileCache: Map<string, HTMLImageElement> = new Map();
const loadingSet: Set<string> = new Set();

function loadTileImage(filename: string): void {
  if (loadingSet.has(filename)) return;
  loadingSet.add(filename);
  const img = new Image();
  img.src = `/floors/${filename}.png`;
  img.onload = () => {
    tileCache.set(filename, img);
  };
}

/** Get a loaded tile image by filename, or null if not yet loaded */
export function getTileImage(filename: string): HTMLImageElement | null {
  return tileCache.get(filename) || null;
}

/** Get the floor type for a room */
export function getRoomFloorType(roomId: string): FloorType | null {
  return ROOM_FLOOR_TYPE[roomId] || null;
}

/** Get the tile image filename for a floor type */
export function getFloorFilename(floorType: FloorType): string {
  return floorType === "tile" ? "tile_floor" : "wood_floor";
}

/** Preload all floor tile images */
export function preloadFloorTiles(): void {
  loadTileImage("tile_floor");
  loadTileImage("wood_floor");
}