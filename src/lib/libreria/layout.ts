import { nearestWalkable, type Point } from "./path";

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const CELL = 20;
export const GRID_W = Math.ceil(WORLD_W / CELL);
export const GRID_H = Math.ceil(WORLD_H / CELL);

export type RectPx = { x: number; y: number; w: number; h: number };
export type PointPx = { x: number; y: number };

export type LayoutMetadata = {
  width: number;
  height: number;
  walkableZones: Array<{ px: RectPx }>;
  obstacles: Record<string, { x: number; y: number; w: number; h: number }>;
  pointsOfInterest: {
    entrance: { px: PointPx };
    counter_staff: { px: PointPx };
    counter_customer: { px: PointPx };
    sofa_lounge: { px: PointPx };
    reading_table: { px: PointPx };
    shelves: Array<{ px: PointPx }>;
    window_spots: Array<{ px: PointPx }>;
    cat_spot: { px: PointPx };
  };
  windows: Array<{ id: string; px: RectPx }>;
  lights: Array<{
    id: string;
    color: string;
    px: { x: number; y: number; radius: number };
  }>;
};

export type ShopNav = {
  layout: LayoutMetadata;
  walkable: boolean[][];
  staffWalkable: boolean[][];
  spots: {
    entrance: PointPx;
    counterStaff: PointPx;
    counterCustomer: PointPx;
    sofa: PointPx;
    table: PointPx;
    shelves: PointPx[];
    windows: PointPx[];
    cat: PointPx;
    wander: PointPx[];
  };
};

export async function loadLayout(url: string): Promise<LayoutMetadata> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`No se pudo cargar el plano de la librería (${res.status})`);
  return (await res.json()) as LayoutMetadata;
}

export function buildNav(layout: LayoutMetadata): ShopNav {
  const obstacles = Object.values(layout.obstacles).map((rect) => ({
    x: rect.x * WORLD_W,
    y: rect.y * WORLD_H,
    w: rect.w * WORLD_W,
    h: rect.h * WORLD_H,
  }));

  const walkable = makeGrid((x, y) => {
    if (obstacles.some((rect) => contains(rect, x, y))) return false;
    return layout.walkableZones.some((zone) => contains(zone.px, x, y));
  });

  const staffWalkable = walkable.map((row) => row.slice());
  const staffPocket = {
    x: layout.pointsOfInterest.counter_staff.px.x - 40,
    y: layout.pointsOfInterest.counter_staff.px.y - 16,
    w: 80,
    h: 40,
  };
  const staffCorridor = {
    x: 838,
    y: 286,
    w: 28,
    h: 270,
  };
  const staffBridge = {
    x: 838,
    y: 278,
    w: 150,
    h: 28,
  };
  for (let gy = 0; gy < GRID_H; gy += 1) {
    for (let gx = 0; gx < GRID_W; gx += 1) {
      const { x, y } = cellCenter(gx, gy);
      if (contains(staffPocket, x, y) || contains(staffCorridor, x, y) || contains(staffBridge, x, y)) {
        staffWalkable[gy][gx] = true;
      }
    }
  }

  const wander: PointPx[] = [];
  for (let gy = 0; gy < GRID_H; gy += 1) {
    for (let gx = 0; gx < GRID_W; gx += 1) {
      if (walkable[gy][gx]) wander.push(cellCenter(gx, gy));
    }
  }

  const snap = (point: PointPx, grid = walkable): PointPx => {
    const cell = nearestWalkable(grid, Math.floor(point.x / CELL), Math.floor(point.y / CELL));
    return cell ? cellCenter(cell.x, cell.y) : point;
  };

  return {
    layout,
    walkable,
    staffWalkable,
    spots: {
      entrance: snap(layout.pointsOfInterest.entrance.px),
      counterStaff: snap(layout.pointsOfInterest.counter_staff.px, staffWalkable),
      counterCustomer: snap(layout.pointsOfInterest.counter_customer.px),
      sofa: snap(layout.pointsOfInterest.sofa_lounge.px),
      table: snap(layout.pointsOfInterest.reading_table.px),
      shelves: layout.pointsOfInterest.shelves.map((spot) => snap(spot.px)),
      windows: layout.pointsOfInterest.window_spots.map((spot) => snap(spot.px)),
      cat: snap(layout.pointsOfInterest.cat_spot.px),
      wander,
    },
  };
}

export function worldToCell(point: PointPx): Point {
  return {
    x: clamp(Math.floor(point.x / CELL), 0, GRID_W - 1),
    y: clamp(Math.floor(point.y / CELL), 0, GRID_H - 1),
  };
}

export function cellCenter(gx: number, gy: number): PointPx {
  return { x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2 };
}

function makeGrid(test: (x: number, y: number) => boolean): boolean[][] {
  return Array.from({ length: GRID_H }, (_, gy) =>
    Array.from({ length: GRID_W }, (_, gx) => {
      const { x, y } = cellCenter(gx, gy);
      return test(x, y);
    }),
  );
}

function contains(rect: RectPx, x: number, y: number): boolean {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
