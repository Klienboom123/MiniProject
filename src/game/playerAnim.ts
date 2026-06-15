// Player sprite animation system
// Sprite sheets: walkLeft (4x4=16 frames), walkAhead (4x5=20 frames), walkBehand (4x4=16 frames)
// Directions: left uses walkLeft, right uses walkLeft flipped, down uses walkAhead, up uses walkBehand

export type PlayerDirection = "left" | "right" | "up" | "down";

interface SpriteSheet {
  image: HTMLImageElement | null;
  cols: number;
  rows: number;
  totalFrames: number;
  loaded: boolean;
}

const FRAME_DURATION = 0.051; // ~20 fps animation (+30% faster)

const sheets: Record<string, SpriteSheet> = {
  walkLeft: { image: null, cols: 4, rows: 4, totalFrames: 16, loaded: false },
  walkAhead: { image: null, cols: 4, rows: 5, totalFrames: 20, loaded: false },
  walkBehand: { image: null, cols: 4, rows: 4, totalFrames: 16, loaded: false },
};

let sheetsInitialized = false;

function initSheets(): void {
  if (sheetsInitialized) return;
  sheetsInitialized = true;

  for (const key of Object.keys(sheets)) {
    const sheet = sheets[key];
    const img = new Image();
    img.src = `/sprites/${key}.png`;
    img.onload = () => {
      sheet.image = img;
      sheet.loaded = true;
    };
    sheet.image = img;
  }
}

// Animation state
let currentDirection: PlayerDirection = "down";
let currentFrame = 0;
let frameTimer = 0;
let isAnimating = false;

export function updatePlayerAnim(dt: number, moving: boolean, facingX: number, facingY: number): void {
  initSheets();

  // Determine direction from facing vector
  let dir: PlayerDirection = currentDirection;
  if (moving) {
    if (facingX < 0) dir = "left";
    else if (facingX > 0) dir = "right";
    else if (facingY < 0) dir = "up";
    else if (facingY > 0) dir = "down";
  }

  // If direction changed, reset frame
  if (dir !== currentDirection) {
    currentDirection = dir;
    currentFrame = 0;
    frameTimer = 0;
  }

  isAnimating = moving;

  if (moving) {
    frameTimer += dt;
    if (frameTimer >= FRAME_DURATION) {
      frameTimer -= FRAME_DURATION;
      const sheet = getSheetForDirection(currentDirection);
      currentFrame = (currentFrame + 1) % sheet.totalFrames;
    }
  } else {
    // Idle: show frame 0
    currentFrame = 0;
    frameTimer = 0;
  }
}

function getSheetForDirection(dir: PlayerDirection): SpriteSheet {
  switch (dir) {
    case "left":
    case "right":
      return sheets.walkLeft;
    case "down":
      return sheets.walkAhead;
    case "up":
      return sheets.walkBehand;
  }
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  scale: number
): boolean {
  initSheets();

  const sheet = getSheetForDirection(currentDirection);
  if (!sheet.loaded || !sheet.image || sheet.image.naturalWidth === 0) {
    return false; // Not loaded yet, caller should draw fallback
  }

  const frameW = sheet.image.naturalWidth / sheet.cols;
  const frameH = sheet.image.naturalHeight / sheet.rows;

  const col = currentFrame % sheet.cols;
  const row = Math.floor(currentFrame / sheet.cols);

  const srcX = col * frameW;
  const srcY = row * frameH;

  // Size the sprite: make it about 1.8 world units tall (75% of doubled size)
  const spriteWorldH = 1.8;
  const spriteScreenH = spriteWorldH * scale;
  const spriteScreenW = spriteScreenH * (frameW / frameH);

  const drawX = screenX - spriteScreenW / 2;
  const drawY = screenY - spriteScreenH * 0.65; // offset so feet are near center

  ctx.save();
  // Disable image smoothing for pixel art
  ctx.imageSmoothingEnabled = false;

  if (currentDirection === "right") {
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

export function resetPlayerAnim(): void {
  currentDirection = "down";
  currentFrame = 0;
  frameTimer = 0;
  isAnimating = false;
}