export type Point = { x: number; y: number };

const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function key(x: number, y: number): string {
  return `${x},${y}`;
}

export function findPath(
  walkable: boolean[][],
  start: Point,
  goal: Point,
): Point[] {
  const h = walkable.length;
  const w = walkable[0]?.length ?? 0;
  if (!inBounds(start.x, start.y, w, h) || !inBounds(goal.x, goal.y, w, h)) {
    return [];
  }
  if (!walkable[goal.y]?.[goal.x] && !(goal.x === start.x && goal.y === start.y)) {
    return [];
  }

  const open: Point[] = [start];
  const came = new Map<string, string>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();
  const startKey = key(start.x, start.y);
  gScore.set(startKey, 0);
  fScore.set(startKey, heuristic(start, goal));

  while (open.length > 0) {
    open.sort((a, b) => (fScore.get(key(a.x, a.y)) ?? 1e9) - (fScore.get(key(b.x, b.y)) ?? 1e9));
    const current = open.shift() as Point;
    if (current.x === goal.x && current.y === goal.y) {
      return reconstruct(came, current);
    }
    for (const dir of DIRS) {
      const nx = current.x + dir.x;
      const ny = current.y + dir.y;
      if (!inBounds(nx, ny, w, h)) continue;
      if (!walkable[ny]?.[nx] && !(nx === goal.x && ny === goal.y && walkable[ny]?.[nx])) continue;
      if (!walkable[ny]?.[nx]) continue;
      const nk = key(nx, ny);
      const tentative = (gScore.get(key(current.x, current.y)) ?? 1e9) + 1;
      if (tentative < (gScore.get(nk) ?? 1e9)) {
        came.set(nk, key(current.x, current.y));
        gScore.set(nk, tentative);
        fScore.set(nk, tentative + heuristic({ x: nx, y: ny }, goal));
        if (!open.some((p) => p.x === nx && p.y === ny)) {
          open.push({ x: nx, y: ny });
        }
      }
    }
  }
  return [];
}

function reconstruct(came: Map<string, string>, current: Point): Point[] {
  const path: Point[] = [current];
  let ck = key(current.x, current.y);
  while (came.has(ck)) {
    ck = came.get(ck) as string;
    const [x, y] = ck.split(",").map(Number);
    path.push({ x, y });
  }
  path.reverse();
  path.shift();
  return path;
}

function heuristic(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function inBounds(x: number, y: number, w: number, h: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

export function nearestWalkable(
  walkable: boolean[][],
  x: number,
  y: number,
): Point | null {
  const h = walkable.length;
  const w = walkable[0]?.length ?? 0;
  if (walkable[y]?.[x]) return { x, y };
  for (let r = 1; r < 8; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (inBounds(nx, ny, w, h) && walkable[ny]?.[nx]) return { x: nx, y: ny };
      }
    }
  }
  return null;
}
