// Hired staff: dealers run tables, guards patrol and catch cheaters, janitors clean trash.
import { GameState, ENTRANCE, GRID, floorWidth, earn, addPopup, objectAt } from './state.js';
import { Mover, dealerTile } from './entities.js';
import { findPath, toNodes, walkable } from './pathfinding.js';
import { sfx } from './sound.js';

let nextId = 10000;

export class Staff extends Mover {
  constructor(role) {
    super(0.15, ENTRANCE.y + 0.5);
    Object.assign(this, { id: nextId++, kind: 'staff', role, tilt: 0, table: null, atPost: false, job: null, timer: 0, idle: 0, chase: null, sprite: role });
  }

  walk(tiles) { this.path = toNodes(tiles); }

  goToPost() {
    const tile = this.table && dealerTile(this.table);
    if (!tile) { this.unassign(); return; }
    const path = findPath(this.tx, this.ty, [tile]);
    this.atPost = false;
    if (!path) return;
    this.walk(path);
    if (!path.length) this.atPost = true;
  }

  unassign() {
    if (this.table && this.table.dealer === this) this.table.dealer = null;
    this.table = null; this.atPost = false; this.busy = false;
  }

  onArrive() {
    if (this.role === 'dealer') {
      this.atPost = true; this.busy = true;
      if (this.table) this.faceToward(this.table.x + this.table.w / 2, this.table.y + this.table.h / 2);
    }
    else if (this.role === 'janitor' && this.job) { this.timer = 2; }
  }

  onBlocked() {
    if (this.role === 'dealer') this.goToPost();
    else {
      this.path = [];
      if (this.job) { this.job.claimed = false; this.job = null; }
    }
  }

  tickSim() {
    if (this.role === 'dealer') this.tickDealer();
    else if (this.role === 'guard') this.tickGuard();
    else this.tickJanitor();
  }

  tickDealer() {
    const t = this.table;
    if (!t) return;
    if (!GameState.objects.includes(t)) return this.unassign();
    const spot = dealerTile(t);
    if (!spot) return this.unassign();
    if (this.atPost && (spot.x !== this.tx || spot.y !== this.ty)) this.goToPost();
    else if (!this.atPost && !this.path.length) this.goToPost();
  }

  tickGuard() {
    const g = GameState;
    for (const guest of g.guests) {
      if (Math.hypot(guest.x - this.x, guest.y - this.y) < 3.5) guest.calm = 2;
    }
    if (!this.chase || this.chase.dead || !this.chase.cheater) {
      this.chase = g.guests.find(c => c.cheater && !c.dead && Math.hypot(c.x - this.x, c.y - this.y) < 8 && Math.random() < 0.5) || null;
    }
    const c = this.chase;
    if (c) {
      if (Math.hypot(c.x - this.x, c.y - this.y) < 1.6) {
        const loot = Math.round(c.stolen * 0.75);
        if (loot > 0) { earn(loot, 'security'); addPopup(c.x, c.y, `+$${loot}`, '#a6ecbd'); }
        c.say('Busted', 'bad', 3);
        sfx('alarm');
        c.cheater = false; c.cashedOut = true; c.happiness = Math.max(0, c.happiness - 30);
        c.startLeaving();
        this.say('Got one');
        g.stats.caught++;
        this.chase = null; this.path = []; this.idle = 3;
        return;
      }
      const p = findPath(this.tx, this.ty, [{ x: c.tx, y: c.ty }]);
      if (p) this.walk(p);
      return;
    }
    if (this.path.length) return;
    if (this.idle-- > 0) return;
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(Math.random() * floorWidth()), y = Math.floor(Math.random() * GRID);
      if (!walkable(x, y)) continue;
      const p = findPath(this.tx, this.ty, [{ x, y }]);
      if (p && p.length) { this.walk(p); this.idle = 2 + Math.floor(Math.random() * 4); return; }
    }
  }

  tickJanitor() {
    const trash = GameState.trash;
    if (this.job) {
      if (!trash.includes(this.job)) { this.job = null; this.path = []; }
      else if (this.timer > 0) {
        if (--this.timer === 0) {
          trash.splice(trash.indexOf(this.job), 1);
          this.job = null;
        }
        return;
      } else if (!this.path.length) { // lost its path: retry
        const p = findPath(this.tx, this.ty, [{ x: this.job.x, y: this.job.y }]);
        if (p) { this.walk(p); if (!p.length) this.timer = 2; } else { this.job.claimed = false; this.job = null; }
        return;
      } else return;
    }
    let best = null, bd = Infinity;
    for (const t of trash) {
      if (t.claimed && !(this.job === t)) continue;
      if (objectAt(t.x, t.y)) continue;
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return;
    const p = findPath(this.tx, this.ty, [{ x: best.x, y: best.y }]);
    if (!p) return;
    best.claimed = true; this.job = best;
    this.walk(p);
    if (!p.length) this.timer = 2;
  }
}
