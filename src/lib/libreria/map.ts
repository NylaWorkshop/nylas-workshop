import { TILE, px } from "./sprites";

export const MAP_W = 32;
export const MAP_H = 22;
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;

export const enum Tile {
  Wall = 0,
  Floor = 1,
  Window = 2,
  Shelf = 3,
  Counter = 4,
  Sofa = 5,
  Table = 6,
  Chair = 7,
  Rug = 8,
  Door = 9,
  Plant = 10,
  Ladder = 11,
  Chalk = 12,
  Neon = 13,
  Lantern = 14,
}

export type ShopMap = {
  tiles: Tile[][];
  walkable: boolean[][];
  door: { x: number; y: number };
  spots: {
    counter: Array<{ x: number; y: number }>;
    sofa: Array<{ x: number; y: number }>;
    shelf: Array<{ x: number; y: number }>;
    table: Array<{ x: number; y: number }>;
    rain: Array<{ x: number; y: number }>;
    wander: Array<{ x: number; y: number }>;
    cat: Array<{ x: number; y: number }>;
  };
};

const BLOCKED = new Set<Tile>([
  Tile.Wall,
  Tile.Window,
  Tile.Shelf,
  Tile.Counter,
  Tile.Sofa,
  Tile.Table,
  Tile.Chair,
  Tile.Plant,
  Tile.Ladder,
  Tile.Chalk,
  Tile.Neon,
]);

export function buildShopMap(): ShopMap {
  const tiles: Tile[][] = Array.from({ length: MAP_H }, () => Array<Tile>(MAP_W).fill(Tile.Floor));

  for (let x = 0; x < MAP_W; x += 1) {
    tiles[0][x] = Tile.Wall;
    tiles[1][x] = Tile.Wall;
    tiles[MAP_H - 1][x] = Tile.Wall;
  }
  for (let y = 0; y < MAP_H; y += 1) {
    tiles[y][0] = Tile.Wall;
    tiles[y][MAP_W - 1] = Tile.Wall;
  }

  // arched rainy windows along the back wall
  const windows = [2, 3, 7, 8, 12, 13, 18, 19, 23, 24, 28, 29];
  for (const x of windows) {
    tiles[0][x] = Tile.Window;
    tiles[1][x] = Tile.Window;
  }

  // packed bookshelves
  placeRect(tiles, 2, 3, 4, 2, Tile.Shelf);
  placeRect(tiles, 8, 3, 4, 2, Tile.Shelf);
  placeRect(tiles, 20, 3, 4, 2, Tile.Shelf);
  placeRect(tiles, 26, 3, 4, 2, Tile.Shelf);
  placeRect(tiles, 2, 7, 3, 3, Tile.Shelf);
  placeRect(tiles, 27, 8, 3, 3, Tile.Shelf);
  placeRect(tiles, 14, 14, 4, 2, Tile.Shelf);

  tiles[6][6] = Tile.Ladder;
  tiles[6][24] = Tile.Ladder;
  tiles[3][14] = Tile.Plant;
  tiles[3][17] = Tile.Plant;
  tiles[12][29] = Tile.Plant;
  tiles[16][2] = Tile.Plant;

  // red velvet sofa nook
  placeRect(tiles, 21, 7, 4, 2, Tile.Sofa);

  // tea table
  placeRect(tiles, 21, 11, 3, 2, Tile.Table);
  tiles[10][21] = Tile.Chair;
  tiles[10][23] = Tile.Chair;
  tiles[13][21] = Tile.Chair;
  tiles[13][23] = Tile.Chair;

  // checkout counter
  placeRect(tiles, 8, 10, 6, 2, Tile.Counter);

  // rugs
  placeRect(tiles, 4, 14, 6, 3, Tile.Rug);
  placeRect(tiles, 16, 8, 4, 3, Tile.Rug);

  // lanterns (drawn as hanging, occupy wall-adjacent floor visually but block a pixel of walk)
  tiles[5][13] = Tile.Lantern;
  tiles[5][18] = Tile.Lantern;
  tiles[9][16] = Tile.Lantern;

  // entrance
  tiles[MAP_H - 2][15] = Tile.Door;
  tiles[MAP_H - 2][16] = Tile.Door;
  tiles[MAP_H - 3][15] = Tile.Door;
  tiles[MAP_H - 3][16] = Tile.Door;
  tiles[MAP_H - 2][4] = Tile.Chalk;
  tiles[MAP_H - 2][27] = Tile.Neon;
  tiles[MAP_H - 3][27] = Tile.Neon;

  const walkable = tiles.map((row) => row.map((tile) => !BLOCKED.has(tile)));
  const door = { x: 15, y: MAP_H - 3 };

  const spots = {
    counter: collectAdjacent(walkable, tiles, Tile.Counter),
    sofa: collectAdjacent(walkable, tiles, Tile.Sofa),
    shelf: collectAdjacent(walkable, tiles, Tile.Shelf),
    table: collectAdjacent(walkable, tiles, Tile.Table),
    rain: collectRainSpots(walkable),
    wander: collectWander(walkable),
    cat: collectWander(walkable).filter((p) => p.y > 12),
  };

  return { tiles, walkable, door, spots };
}

function placeRect(tiles: Tile[][], x: number, y: number, w: number, h: number, tile: Tile): void {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      tiles[yy][xx] = tile;
    }
  }
}

function collectAdjacent(walkable: boolean[][], tiles: Tile[][], kind: Tile): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      if (!walkable[y][x]) continue;
      if (
        tiles[y - 1]?.[x] === kind ||
        tiles[y + 1]?.[x] === kind ||
        tiles[y]?.[x - 1] === kind ||
        tiles[y]?.[x + 1] === kind
      ) {
        out.push({ x, y });
      }
    }
  }
  return out;
}

function collectRainSpots(walkable: boolean[][]): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let x = 1; x < MAP_W - 1; x += 1) {
    if (walkable[2][x]) out.push({ x, y: 2 });
  }
  return out;
}

function collectWander(walkable: boolean[][]): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let y = 2; y < MAP_H - 2; y += 1) {
    for (let x = 1; x < MAP_W - 1; x += 1) {
      if (walkable[y][x]) out.push({ x, y });
    }
  }
  return out;
}

const BOOK_COLORS = ["#c45a3a", "#3a6a8a", "#c9a227", "#7d9a72", "#8a3a6a", "#d8c8a0", "#4a6a4a", "#a05040", "#3a4a7a", "#e8c97a"];

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  map: ShopMap,
  tick: number,
  rain: Array<{ x: number; y: number; s: number }>,
): void {
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      drawTile(ctx, map.tiles[y][x], x, y, tick);
    }
  }

  drawHangingLanterns(ctx, tick);
  drawRainOnWindows(ctx, map, rain);
  drawNeonSpill(ctx, tick);
  drawSigns(ctx, tick);
}

function drawTile(ctx: CanvasRenderingContext2D, tile: Tile, tx: number, ty: number, tick: number): void {
  const x = tx * TILE;
  const y = ty * TILE;
  switch (tile) {
    case Tile.Wall:
      drawWall(ctx, x, y, tx, ty);
      break;
    case Tile.Window:
      drawWindow(ctx, x, y, ty, tick);
      break;
    case Tile.Floor:
      drawFloor(ctx, x, y, tx, ty);
      break;
    case Tile.Rug:
      drawFloor(ctx, x, y, tx, ty);
      drawRug(ctx, x, y, tx, ty);
      break;
    case Tile.Shelf:
      drawFloor(ctx, x, y, tx, ty);
      drawShelf(ctx, x, y, tx, ty);
      break;
    case Tile.Counter:
      drawFloor(ctx, x, y, tx, ty);
      drawCounter(ctx, x, y, tx, ty, tick);
      break;
    case Tile.Sofa:
      drawFloor(ctx, x, y, tx, ty);
      drawSofa(ctx, x, y, tx, ty);
      break;
    case Tile.Table:
      drawFloor(ctx, x, y, tx, ty);
      drawTable(ctx, x, y);
      break;
    case Tile.Chair:
      drawFloor(ctx, x, y, tx, ty);
      drawChair(ctx, x, y);
      break;
    case Tile.Door:
      drawFloor(ctx, x, y, tx, ty);
      drawDoor(ctx, x, y, tx, ty, tick);
      break;
    case Tile.Plant:
      drawFloor(ctx, x, y, tx, ty);
      drawPlant(ctx, x, y, tick);
      break;
    case Tile.Ladder:
      drawFloor(ctx, x, y, tx, ty);
      drawLadder(ctx, x, y);
      break;
    case Tile.Chalk:
      drawFloor(ctx, x, y, tx, ty);
      drawChalk(ctx, x, y);
      break;
    case Tile.Neon:
      drawFloor(ctx, x, y, tx, ty);
      drawNeonSign(ctx, x, y, tick);
      break;
    case Tile.Lantern:
      drawFloor(ctx, x, y, tx, ty);
      break;
    default:
      drawFloor(ctx, x, y, tx, ty);
  }
}

function drawFloor(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number): void {
  const plank = (ty + Math.floor(tx / 2)) % 2 === 0 ? "#8a5a32" : "#7a4e2a";
  px(ctx, x, y, plank, TILE, TILE);
  px(ctx, x, y, "#6a4022", TILE, 1);
  px(ctx, x, y + 8, "#6a4022", TILE, 1);
  px(ctx, x + ((tx * 5) % 12), y + 3, "#9a6a3c", 2, 1);
  if ((tx + ty) % 7 === 0) px(ctx, x + 11, y + 12, "#5a3418", 1, 1);
}

function drawRug(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number): void {
  px(ctx, x, y, "#6a2030", TILE, TILE);
  px(ctx, x + 1, y + 1, "#8a3040", TILE - 2, TILE - 2);
  if ((tx + ty) % 2 === 0) px(ctx, x + 6, y + 6, "#c9a227", 4, 4);
  else px(ctx, x + 5, y + 5, "#e8c97a", 2, 2);
}

function drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number): void {
  px(ctx, x, y, "#3a2818", TILE, TILE);
  px(ctx, x, y, "#4a3420", TILE, 2);
  px(ctx, x, y + 14, "#2a1c10", TILE, 2);
  if ((tx + ty) % 3 === 0) {
    px(ctx, x + 2, y + 4, "#3d5a38", 3, 2);
    px(ctx, x + 8, y + 9, "#4a6a40", 4, 2);
  }
  if (ty === 1) {
    px(ctx, x, y + 12, "#5a3a22", TILE, 4);
  }
}

function drawWindow(ctx: CanvasRenderingContext2D, x: number, y: number, ty: number, tick: number): void {
  px(ctx, x, y, "#4a3420", TILE, TILE);
  px(ctx, x + 1, y + 1, "#7ec8e8", 14, 14);
  px(ctx, x + 1, y + 1, "#9ad8f0", 14, 5);
  // rainy cyber skyline
  px(ctx, x + 2, y + 8, "#2a1848", 3, 6);
  px(ctx, x + 6, y + 6, "#241848", 4, 8);
  px(ctx, x + 11, y + 7, "#301850", 3, 7);
  const neonA = Math.sin(tick / 18 + ty) > 0 ? "#e85ad0" : "#ff7ae0";
  const neonB = Math.sin(tick / 22) > 0 ? "#4ad0e8" : "#7af0ff";
  px(ctx, x + 3, y + 9, neonA, 1, 2);
  px(ctx, x + 7, y + 7, neonB, 2, 1);
  px(ctx, x + 12, y + 8, "#e8c97a", 1, 1);
  px(ctx, x + 4, y + 3, "#d8f4ff", 1, 3);
  px(ctx, x + 9, y + 2, "#d8f4ff", 1, 4);
  px(ctx, x + 13, y + 4, "#d8f4ff", 1, 3);
  if (ty === 0) {
    px(ctx, x + 2, y, "#6a4428", 12, 2);
    px(ctx, x + 1, y + 1, "#6a4428", 2, 2);
    px(ctx, x + 13, y + 1, "#6a4428", 2, 2);
  }
  px(ctx, x + 7, y + 1, "#6a4428", 2, 14);
  px(ctx, x + 1, y + 8, "#6a4428", 14, 1);
}

function drawShelf(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number): void {
  px(ctx, x, y, "#5a3a22", TILE, TILE);
  px(ctx, x + 1, y + 1, "#3a2414", 14, 14);
  for (let row = 0; row < 3; row += 1) {
    const by = y + 2 + row * 4;
    px(ctx, x + 1, by + 3, "#6a4428", 14, 1);
    for (let i = 0; i < 6; i += 1) {
      const color = BOOK_COLORS[(tx * 3 + ty * 5 + row * 7 + i) % BOOK_COLORS.length];
      const h = 2 + ((tx + i + row) % 2);
      px(ctx, x + 2 + i * 2, by + (3 - h), color, 2, h);
    }
  }
}

function drawCounter(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, tick: number): void {
  px(ctx, x, y + 4, "#6a4428", TILE, 12);
  px(ctx, x, y + 4, "#8a5a34", TILE, 2);
  px(ctx, x, y + 14, "#4a2e18", TILE, 2);
  if (tx === 9 && ty === 10) {
    px(ctx, x + 3, y + 6, "#f5f0e6", 8, 6);
    px(ctx, x + 4, y + 7, "#c9a227", 6, 1);
    px(ctx, x + 4, y + 9, "#8a7a60", 5, 1);
  }
  if (tx === 12 && ty === 10) {
    const flicker = Math.sin(tick / 8) > 0.2 ? "#f0d78c" : "#e8c97a";
    px(ctx, x + 6, y + 2, "#5a3a22", 3, 4);
    px(ctx, x + 5, y + 1, flicker, 5, 3);
  }
}

function drawSofa(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number): void {
  px(ctx, x, y + 2, "#5a1824", TILE, 12);
  px(ctx, x + 1, y + 3, "#8a2034", 14, 4);
  px(ctx, x + 1, y + 7, "#a0283c", 14, 5);
  px(ctx, x + 2, y + 8, "#c04050", 5, 3);
  px(ctx, x + 9, y + 8, "#c04050", 5, 3);
  if (tx === 21 || tx === 24) {
    px(ctx, x, y + 2, "#4a101c", 3, 12);
    px(ctx, x + 1, y + 3, "#6a1828", 2, 8);
  }
  px(ctx, x + 2, y + 13, "#c9a227", 2, 2);
  px(ctx, x + 12, y + 13, "#c9a227", 2, 2);
}

function drawTable(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x + 1, y + 4, "#6a4428", 14, 9);
  px(ctx, x + 2, y + 5, "#8a5a34", 12, 6);
  px(ctx, x + 6, y + 6, "#f5f0e6", 4, 3);
  px(ctx, x + 7, y + 5, "#e8c97a", 2, 1);
}

function drawChair(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x + 4, y + 6, "#5a3a22", 8, 6);
  px(ctx, x + 5, y + 4, "#6a4428", 6, 3);
  px(ctx, x + 5, y + 11, "#3a2414", 2, 3);
  px(ctx, x + 9, y + 11, "#3a2414", 2, 3);
}

function drawDoor(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, tick: number): void {
  px(ctx, x, y, "#4a2e18", TILE, TILE);
  px(ctx, x + 1, y + 1, "#6a4428", 14, 14);
  px(ctx, x + 3, y + 3, "#3a2414", 10, 10);
  if (tx === 16) px(ctx, x + 2, y + 8, "#e8c97a", 2, 2);
  const glow = 0.25 + Math.sin(tick / 16) * 0.08;
  ctx.fillStyle = `rgba(232, 90, 208, ${glow})`;
  ctx.fillRect(x, y + 12, TILE, 4);
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
  px(ctx, x + 5, y + 10, "#5a3a22", 6, 5);
  const sway = Math.sin(tick / 20) > 0 ? 1 : 0;
  px(ctx, x + 4 + sway, y + 4, "#3d6a40", 8, 7);
  px(ctx, x + 6, y + 2, "#4a7a48", 4, 4);
  px(ctx, x + 3, y + 6, "#2f5a34", 3, 3);
}

function drawLadder(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x + 4, y + 1, "#8a5a34", 2, 14);
  px(ctx, x + 10, y + 1, "#8a5a34", 2, 14);
  for (let i = 0; i < 5; i += 1) {
    px(ctx, x + 4, y + 2 + i * 3, "#c9a227", 8, 1);
  }
}

function drawChalk(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x + 2, y + 2, "#2a2418", 12, 12);
  px(ctx, x + 3, y + 3, "#1a1810", 10, 10);
  px(ctx, x + 4, y + 5, "#d8d0c0", 8, 1);
  px(ctx, x + 4, y + 7, "#d8d0c0", 7, 1);
  px(ctx, x + 4, y + 9, "#d8d0c0", 8, 1);
}

function drawNeonSign(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
  const on = Math.sin(tick / 14) > -0.7;
  px(ctx, x + 2, y + 3, "#1a1020", 12, 10);
  px(ctx, x + 3, y + 4, on ? "#e85ad0" : "#6a2858", 10, 1);
  px(ctx, x + 3, y + 7, on ? "#c9a0e8" : "#5a3868", 10, 1);
  px(ctx, x + 3, y + 10, on ? "#e85ad0" : "#6a2858", 8, 1);
}

function drawHangingLanterns(ctx: CanvasRenderingContext2D, tick: number): void {
  const spots = [
    { x: 13 * TILE + 6, y: 5 * TILE },
    { x: 18 * TILE + 6, y: 5 * TILE },
    { x: 16 * TILE + 6, y: 9 * TILE },
    { x: 6 * TILE + 4, y: 6 * TILE },
    { x: 25 * TILE + 4, y: 6 * TILE },
  ];
  for (const spot of spots) {
    const flicker = Math.sin(tick / 7 + spot.x) * 0.5 + 0.5;
    px(ctx, spot.x + 2, spot.y - 6, "#5a3a22", 1, 6);
    px(ctx, spot.x, spot.y, "#6a4428", 5, 6);
    px(ctx, spot.x + 1, spot.y + 1, flicker > 0.4 ? "#f0d78c" : "#e8c97a", 3, 4);
    ctx.fillStyle = `rgba(240, 215, 140, ${0.08 + flicker * 0.08})`;
    ctx.fillRect(spot.x - 10, spot.y - 4, 26, 22);
  }
}

function drawRainOnWindows(
  ctx: CanvasRenderingContext2D,
  map: ShopMap,
  rain: Array<{ x: number; y: number; s: number }>,
): void {
  for (const drop of rain) {
    const tx = Math.floor(drop.x / TILE);
    const ty = Math.floor(drop.y / TILE);
    if (map.tiles[ty]?.[tx] === Tile.Window) {
      px(ctx, drop.x, drop.y, "#e8f6ff", 1, drop.s);
    }
  }
}

function drawNeonSpill(ctx: CanvasRenderingContext2D, tick: number): void {
  const pulse = 0.12 + Math.sin(tick / 20) * 0.04;
  ctx.fillStyle = `rgba(232, 90, 208, ${pulse})`;
  ctx.fillRect(24 * TILE, 18 * TILE, 6 * TILE, 3 * TILE);
  ctx.fillStyle = `rgba(74, 208, 232, ${pulse * 0.7})`;
  ctx.fillRect(26 * TILE, 19 * TILE, 4 * TILE, 2 * TILE);
}

function drawSigns(ctx: CanvasRenderingContext2D, tick: number): void {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#e8c97a";
  ctx.font = "7px monospace";
  ctx.fillText("NYLA'S BOOKS & TOMES", 8 * TILE, 20 * TILE + 11);
  ctx.fillStyle = Math.sin(tick / 14) > -0.6 ? "#ff7ae0" : "#e85ad0";
  ctx.fillText("Knowledge is Freedom", 19 * TILE, 20 * TILE + 11);
}

export function tileCenter(tx: number, ty: number): { x: number; y: number } {
  return { x: tx * TILE + 8, y: ty * TILE + 8 };
}
