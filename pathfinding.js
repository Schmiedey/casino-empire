// Grid A* (8-directional, no corner cutting) that routes around placed objects.
import { GRID, objectAt, tileOpen, canStep, roomAt } from './state.js';

export const walkable = (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID && tileOpen(x, y) && !objectAt(x, y);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) {
    const a = this.a;
    a.push(n);
    for (let i = a.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

// Finds the cheapest path from (sx,sy) to the nearest of `goals` ([{x,y}]).
// Returns tiles excluding the start ([] if already on a goal), or null if unreachable.
export function findPath(sx, sy, goals) {
  if (!goals.length) return null;
  const goalSet = new Set(goals.map(g => g.y * GRID + g.x));
  if (goalSet.has(sy * GRID + sx)) return [];
  const h = (x, y) => {
    let m = Infinity;
    for (const g of goals) {
      const dx = Math.abs(g.x - x), dy = Math.abs(g.y - y);
      m = Math.min(m, Math.max(dx, dy) + 0.414 * Math.min(dx, dy));
    }
    return m;
  };
  const best = new Map([[sy * GRID + sx, 0]]);
  const open = new Heap();
  open.push({ x: sx, y: sy, g: 0, f: h(sx, sy), parent: null });
  while (open.size) {
    const n = open.pop(), nk = n.y * GRID + n.x;
    if (n.g > best.get(nk)) continue;
    if (goalSet.has(nk)) {
      const path = [];
      for (let c = n; c.parent; c = c.parent) path.push({ x: c.x, y: c.y });
      return path.reverse();
    }
    for (const [dx, dy] of DIRS) {
      const x = n.x + dx, y = n.y + dy;
      if (!walkable(x, y)) continue;
      if (dx && dy) { // diagonals never cut a corner or pass through a wall
        if (!walkable(n.x + dx, n.y) || !walkable(n.x, n.y + dy)) continue;
        const r = roomAt(n.x, n.y);
        if (roomAt(x, y) !== r || roomAt(n.x + dx, n.y) !== r || roomAt(n.x, n.y + dy) !== r) continue;
      } else if (!canStep(n.x, n.y, x, y)) continue;
      const g = n.g + (dx && dy ? 1.414 : 1), k = y * GRID + x;
      if (best.has(k) && best.get(k) <= g) continue;
      best.set(k, g);
      open.push({ x, y, g, f: g + h(x, y), parent: n });
    }
  }
  return null;
}

// Tiles edge-adjacent to an object's footprint where someone can stand.
export function standTiles(obj) {
  const out = [];
  for (let x = obj.x - 1; x <= obj.x + obj.w; x++) {
    for (let y = obj.y - 1; y <= obj.y + obj.h; y++) {
      const inX = x >= obj.x && x < obj.x + obj.w, inY = y >= obj.y && y < obj.y + obj.h;
      if (inX === inY) continue; // skips the footprint itself and diagonal corners
      if (walkable(x, y)) out.push({ x, y });
    }
  }
  return out;
}

export const toNodes = tiles => tiles.map(t => ({ cx: t.x + 0.5, cy: t.y + 0.5 }));
