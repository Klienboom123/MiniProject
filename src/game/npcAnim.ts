// NPC sprite animation system (guard + butler + chef)
// Guard sheets: guardWalkAhead (4x3=11 valid), guardWalkBack (4x5=17 valid), guardWalkRight (4x5=19 valid)
// Empty frames are skipped (last frame(s) in each sheet are transparent)
// Butler (guanjia) sheets: guanjiaWalkAhead (4x4=16 valid), guanjiaWalkBack (4x5=19 valid), guanjiaWalkRight (4x6=21 valid)
// Chef sheets: chefWalkAhead (4x5=18 valid), chefWalkBack (4x4=13 valid), chefWalkLeft (4x4=13 valid)
// Directions: Guard+Butler use WalkRight flipped for left; Chef uses WalkLeft flipped for right

export type NpcDirection = "left" | "right" | "up" | "down";

interface NpcSpriteSheet {
  image: HTMLImageElement | null;
  cols: number;
  rows: number;
  totalFrames: number;
  loaded: boolean;
}

const FRAME_DURATION = 0.051; // ~20 fps animation (+30% faster)

// Guard sprite sheets
const guardSheets: Record<string, NpcSpriteSheet> = {
  guardWalkAhead: { image: null, cols: 4, rows: 3, totalFrames: 11, loaded: false },
  guardWalkBack: { image: null, cols: 4, rows: 5, totalFrames: 17, loaded: false },
  guardWalkRight: { image: null, cols: 4, rows: 5, totalFrames: 19, loaded: false },
};

// Butler (guanjia) sprite sheets
// guanjiaWalkAhead: 4320x7680 → 4 cols × 4 rows (1080x1920 per frame), 16 valid frames
// guanjiaWalkBack: 4320x9600 → 4 cols × 5 rows (1080x1920 per frame), 19 valid frames (last cell empty)
// guanjiaWalkRight: 4320x11520 → 4 cols × 6 rows (1080x1920 per frame), 21 valid frames
const butlerSheets: Record<string, NpcSpriteSheet> = {
  guanjiaWalkAhead: { image: null, cols: 4, rows: 4, totalFrames: 16, loaded: false },
  guanjiaWalkBack: { image: null, cols: 4, rows: 5, totalFrames: 19, loaded: false },
  guanjiaWalkRight: { image: null, cols: 4, rows: 6, totalFrames: 21, loaded: false },
};

// Chef sprite sheets
// chefWalkAhead: 18 frames, 4 cols, 5 rows (4+4+4+4+2)
// chefWalkBack: 13 frames, 4 cols, 4 rows (4+4+4+1)
// chefWalkLeft: 13 frames, 4 cols, 4 rows (4+4+4+1)
const chefSheets: Record<string, NpcSpriteSheet> = {
  chefWalkAhead: { image: null, cols: 4, rows: 5, totalFrames: 18, loaded: false },
  chefWalkBack: { image: null, cols: 4, rows: 4, totalFrames: 13, loaded: false },
  chefWalkLeft: { image: null, cols: 4, rows: 4, totalFrames: 13, loaded: false },
};

// Li Qing sprite sheets
// liqingWalkAhead: 14 frames, 4 cols, 4 rows (4+4+4+2)
// liqingWalkBack: 19 frames, 4 cols, 5 rows (4+4+4+4+3)
// liqingWalkLeft: 18 frames, 4 cols, 5 rows (4+4+4+4+2)
const liqingSheets: Record<string, NpcSpriteSheet> = {
  liqingWalkAhead: { image: null, cols: 4, rows: 4, totalFrames: 14, loaded: false },
  liqingWalkBack: { image: null, cols: 4, rows: 5, totalFrames: 19, loaded: false },
  liqingWalkLeft: { image: null, cols: 4, rows: 5, totalFrames: 18, loaded: false },
};

let guardSheetsInitialized = false;
let butlerSheetsInitialized = false;
let chefSheetsInitialized = false;
let liqingSheetsInitialized = false;

function initGuardSheets(): void {
  if (guardSheetsInitialized) return;
  guardSheetsInitialized = true;

  for (const key of Object.keys(guardSheets)) {
    const sheet = guardSheets[key];
    const img = new Image();
    img.src = `/sprites/${key}.png`;
    img.onload = () => {
      sheet.image = img;
      sheet.loaded = true;
    };
    sheet.image = img;
  }
}

function initButlerSheets(): void {
  if (butlerSheetsInitialized) return;
  butlerSheetsInitialized = true;

  for (const key of Object.keys(butlerSheets)) {
    const sheet = butlerSheets[key];
    const img = new Image();
    img.src = `/sprites/${key}.png`;
    img.onload = () => {
      sheet.image = img;
      sheet.loaded = true;
    };
    sheet.image = img;
  }
}

function initChefSheets(): void {
  if (chefSheetsInitialized) return;
  chefSheetsInitialized = true;

  for (const key of Object.keys(chefSheets)) {
    const sheet = chefSheets[key];
    const img = new Image();
    img.src = `/sprites/${key}.png`;
    img.onload = () => {
      sheet.image = img;
      sheet.loaded = true;
    };
    sheet.image = img;
  }
}

function initLiqingSheets(): void {
  if (liqingSheetsInitialized) return;
  liqingSheetsInitialized = true;

  for (const key of Object.keys(liqingSheets)) {
    const sheet = liqingSheets[key];
    const img = new Image();
    img.src = `/sprites/${key}.png`;
    img.onload = () => {
      sheet.image = img;
      sheet.loaded = true;
    };
    sheet.image = img;
  }
}

// Per-NPC animation state
interface NpcAnimState {
  direction: NpcDirection;
  frame: number;
  frameTimer: number;
  isMoving: boolean;
}

const npcStates: Map<string, NpcAnimState> = new Map();

function getOrCreateState(npcId: string): NpcAnimState {
  let state = npcStates.get(npcId);
  if (!state) {
    state = { direction: "down", frame: 0, frameTimer: 0, isMoving: false };
    npcStates.set(npcId, state);
  }
  return state;
}

function getGuardSheetForDirection(dir: NpcDirection): NpcSpriteSheet {
  switch (dir) {
    case "left":
    case "right":
      return guardSheets.guardWalkRight;
    case "down":
      return guardSheets.guardWalkAhead;
    case "up":
      return guardSheets.guardWalkBack;
  }
}

function getButlerSheetForDirection(dir: NpcDirection): NpcSpriteSheet {
  switch (dir) {
    case "left":
    case "right":
      return butlerSheets.guanjiaWalkRight;
    case "down":
      return butlerSheets.guanjiaWalkAhead;
    case "up":
      return butlerSheets.guanjiaWalkBack;
  }
}

function getChefSheetForDirection(dir: NpcDirection): NpcSpriteSheet {
  switch (dir) {
    case "left":
    case "right":
      return chefSheets.chefWalkLeft;
    case "down":
      return chefSheets.chefWalkAhead;
    case "up":
      return chefSheets.chefWalkBack;
  }
}

function getLiqingSheetForDirection(dir: NpcDirection): NpcSpriteSheet {
  switch (dir) {
    case "left":
    case "right":
      return liqingSheets.liqingWalkLeft;
    case "down":
      return liqingSheets.liqingWalkAhead;
    case "up":
      return liqingSheets.liqingWalkBack;
  }
}

export function updateNpcAnim(npcId: string, dt: number, moving: boolean, facingX: number, facingY: number): void {
  initGuardSheets();
  initButlerSheets();
  initChefSheets();
  initLiqingSheets();
  const state = getOrCreateState(npcId);

  // Determine direction from facing vector
  let dir: NpcDirection = state.direction;
  if (moving || (facingX !== 0 || facingY !== 0)) {
    if (Math.abs(facingX) > Math.abs(facingY)) {
      dir = facingX > 0 ? "right" : "left";
    } else {
      dir = facingY > 0 ? "down" : "up";
    }
  }

  // If direction changed, reset frame
  if (dir !== state.direction) {
    state.direction = dir;
    state.frame = 0;
    state.frameTimer = 0;
  }

  state.isMoving = moving;

  if (moving) {
    state.frameTimer += dt;
    if (state.frameTimer >= FRAME_DURATION) {
      state.frameTimer -= FRAME_DURATION;
      let sheet: NpcSpriteSheet;
      if (npcId === "li_qing") {
        sheet = getLiqingSheetForDirection(state.direction);
      } else if (npcId === "chef") {
        sheet = getChefSheetForDirection(state.direction);
      } else if (npcId === "butler") {
        sheet = getButlerSheetForDirection(state.direction);
      } else {
        sheet = getGuardSheetForDirection(state.direction);
      }
      state.frame = (state.frame + 1) % sheet.totalFrames;
    }
  } else {
    // Idle: show frame 0
    state.frame = 0;
    state.frameTimer = 0;
  }
}

export function drawNpcSprite(
  ctx: CanvasRenderingContext2D,
  npcId: string,
  screenX: number,
  screenY: number,
  scale: number
): boolean {
  initGuardSheets();
  initButlerSheets();
  initChefSheets();
  initLiqingSheets();
  const state = getOrCreateState(npcId);

  const isButler = npcId === "butler";
  const isChef = npcId === "chef";
  const isLiqing = npcId === "li_qing";
  let sheet: NpcSpriteSheet;
  if (isLiqing) {
    sheet = getLiqingSheetForDirection(state.direction);
  } else if (isChef) {
    sheet = getChefSheetForDirection(state.direction);
  } else if (isButler) {
    sheet = getButlerSheetForDirection(state.direction);
  } else {
    sheet = getGuardSheetForDirection(state.direction);
  }

  if (!sheet.loaded || !sheet.image || sheet.image.naturalWidth === 0) {
    return false; // Not loaded, caller draws fallback
  }

  const frameW = sheet.image.naturalWidth / sheet.cols;
  const frameH = sheet.image.naturalHeight / sheet.rows;

  const col = state.frame % sheet.cols;
  const row = Math.floor(state.frame / sheet.cols);

  const srcX = col * frameW;
  const srcY = row * frameH;

  // Size the sprite: about 1.68 world units tall (+20% from 1.4)
  const spriteWorldH = 1.68;
  const spriteScreenH = spriteWorldH * scale;
  const spriteScreenW = spriteScreenH * (frameW / frameH);

  const drawX = screenX - spriteScreenW / 2;
  // Per-direction Y offset to align feet consistently across all sprite sheets
  const yOffsetFactor = 0.65;
  const drawY = screenY - spriteScreenH * yOffsetFactor;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Chef and Li Qing use WalkLeft sheet for left direction, flip for right
  // Guard and Butler use WalkRight sheet for right direction, flip for left
  const shouldFlip = (isChef || isLiqing) ? (state.direction === "right") : (state.direction === "left");

  if (shouldFlip) {
    // Flip horizontally
    ctx.translate(screenX, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      sheet.image,
      srcX, srcY, frameW, frameH,
      -spriteScreenW / 2, drawY, spriteScreenW, spriteScreenH
    );
  } else {
    ctx.drawImage(
      sheet.image,
      srcX, srcY, frameW, frameH,
      drawX, drawY, spriteScreenW, spriteScreenH
    );
  }

  ctx.restore();
  return true;
}

export function resetNpcAnim(npcId: string): void {
  npcStates.delete(npcId);
}

export function resetAllNpcAnims(): void {
  npcStates.clear();
}