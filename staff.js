// Hired staff: dealers run tables, guards patrol and catch cheaters, janitors clean trash.
import { GameState, ENTRANCE, GRID, randomOpenTile, earn, addPopup, objectAt } from './state.js';
import { Mover, dealerTile } from './entities.js';
import { findPath, toNodes, walkable } from './pathfinding.js';
import { sfx } from './sound.js';
import { chatter } from './chatter.js';

let nextId = 10000;
// Saved staff keep their id (their name and trait hang off it, stafflife.js) and hours on the floor.
export const packStaff = st => ({ role: st.role, id: st.id, hours: Math.round((st.hours || 0) * 100) / 100 });
export function unpackStaff(d) {
  const st = new Staff(d.role || d); // older saves stored just the role
  if (d.id) { st.id = d.id; nextId = Math.max(nextId, d.id + 1); }
  st.hours = d.hours || 0;
  return st;
}

export class Staff extends Mover {
  constructor(role) {
    super(ENTRANCE.x + 0.5, ENTRANCE.y + 0.9);
    Object.assign(this, { id: nextId++, kind: 'staff', role, tilt: 0, table: null, atPost: false, job: null, timer: 0, idle: 0, chase: null, sprite: role === 'manager' ? 'mogul' : role });
  }

  get posted() { return this.role === 'dealer' || this.role === 'entertainer'; } // works one table or piano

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
    if (this.posted) {
      this.atPost = true; this.busy = true;
      if (this.table) this.faceToward(this.table.x + this.table.w / 2, this.table.y + this.table.h / 2);
    }
    else if (this.role === 'janitor' && this.job) { this.timer = 2; }
  }

  onBlocked() {
    if (this.posted) this.goToPost();
    else {
      this.path = [];
      if (this.job) { this.job.claimed = false; this.job = null; }
    }
  }

  tickSim() {
    if (this.posted) this.tickDealer();
    else if (this.role === 'guard' || this.role === 'manager') this.tickGuard(); // the manager walks the floor too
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
    if (this.role === 'manager') this.chase = null;
    else if (!this.chase || this.chase.dead || !this.chase.cheater) {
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
        if (c.robber) g.stats.robbersCaught = (g.stats.robbersCaught || 0) + 1;
        chatter(c.robber ? `A guard tackled one of the robbers${loot ? ` and got $${loot.toLocaleString('en-US')} back` : ''}.` : `Security collared a card cheat${loot ? ` and recovered $${loot}` : ''}.`, 'good');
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
      const { x, y } = randomOpenTile();
      if (!walkable(x, y)) continue;
      const p = findPath(this.tx, this.ty, [{ x, y }]);
      if (p && p.length) { this.walk(p); this.idle = 2 + Math.floor(Math.random() * 4); return; }
    }
  }

  tickJanitor() { // dispatchJanitors hands out the jobs; this walks to one and cleans it
    const trash = GameState.trash;
    if (!this.job) return;
    if (!trash.includes(this.job)) { this.job = null; this.path = []; }
    else if (this.timer > 0) {
      if (--this.timer === 0) {
        trash.splice(trash.indexOf(this.job), 1);
        this.job = null;
      }
    } else if (!this.path.length) { // lost its path: retry
      const p = findPath(this.tx, this.ty, [{ x: this.job.x, y: this.job.y }]);
      if (p) { this.walk(p); if (!p.length) this.timer = 2; } else { this.job.claimed = false; this.job = null; }
    }
  }
}

// Litter goes to the idle janitor nearest to it: the closest janitor and piece are paired first, then the next
// closest of those left, so a piece is never handed to whoever comes first in the staff list. Run once a tick,
// before the staff move. No dice: with one janitor it picks what that janitor always picked.
export function dispatchJanitors() {
  const g = GameState;
  const idle = [];
  for (const st of g.staff) {
    if (st.role !== 'janitor') continue;
    if (st.job && !g.trash.includes(st.job)) { st.job = null; st.path = []; }
    if (!st.job) idle.push(st);
  }
  if (!idle.length) return;
  const pieces = g.trash.filter(t => !t.claimed && !objectAt(t.x, t.y));
  while (idle.length && pieces.length) {
    let bi = 0, bp = 0, bd = Infinity;
    for (let i = 0; i < idle.length; i++) {
      for (let p = 0; p < pieces.length; p++) {
        const d = Math.hypot(pieces[p].x - idle[i].x, pieces[p].y - idle[i].y);
        if (d < bd) { bd = d; bi = i; bp = p; }
      }
    }
    const st = idle[bi], t = pieces[bp];
    const path = findPath(st.tx, st.ty, [{ x: t.x, y: t.y }]);
    pieces.splice(bp, 1);
    if (!path) continue; // walled in: nobody is sent this minute (it used to hold up every janitor nearest to it)
    idle.splice(bi, 1);
    t.claimed = true; st.job = t;
    st.walk(path);
    if (!path.length) st.timer = 2;
  }
}
