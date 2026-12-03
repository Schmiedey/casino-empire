// Draws people from the sprite sheet, plus speech bubbles and floor litter.
import { camera, gridToScreen } from './iso.js';
import { blit } from './assets.js';
import { GameState } from './state.js';

const WALK_FRAMES = 6;
// Only five facings are rendered; the other three are mirrored. Key: "dx,dy" in grid space.
const FACE = {
  '1,1': ['s', false], '-1,-1': ['n', false], '1,-1': ['e', false], '-1,1': ['e', true],
  '1,0': ['se', false], '0,1': ['se', true], '0,-1': ['ne', false], '-1,0': ['ne', true],
};

function frameOf(m, t) {
  if (m.moving) return `walk${Math.floor(m.walkPhase / (Math.PI * 2) * WALK_FRAMES) % WALK_FRAMES}`;
  if (m.busy) return `play${Math.floor(t * 1.6 + m.id) % 2}`;
  return 'idle0';
}

export function drawPerson(ctx, m, t) {
  const z = camera.zoom, p = gridToScreen(m.x, m.y);
  ctx.fillStyle = 'rgba(8,2,2,.42)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, 11 * z, 5.5 * z, 0, 0, Math.PI * 2); ctx.fill();
  if (m === GameState.selectedGuest) { // the guest open in the guest card
    ctx.strokeStyle = 'rgba(242,184,75,.95)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 13 * z, 6.5 * z, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (m.isBoss) {
    ctx.strokeStyle = 'rgba(240,215,140,.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 14 * z, 7 * z, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const [dir, flip] = FACE[`${m.fx},${m.fy}`] || FACE['1,1'];
  ctx.imageSmoothingEnabled = false;
  blit(ctx, 'people', `${m.sprite}_${dir}_${frameOf(m, t)}`, p.x, p.y, flip);
  ctx.imageSmoothingEnabled = true;
}

const TONES = {
  good: { bg: 'rgba(18,19,26,.92)', ink: '#5ee08f', edge: 'rgba(94,224,143,.45)' },
  bad: { bg: 'rgba(214,64,82,.94)', ink: '#ffffff', edge: 'rgba(255,150,160,.5)' },
  neutral: { bg: 'rgba(18,19,26,.92)', ink: '#ececf2', edge: 'rgba(255,255,255,.18)' },
};

// Where a person's bubble would sit on screen (renderer.js uses it to keep bubbles from piling up).
export function bubbleRect(ctx, m) {
  const z = Math.max(0.8, camera.zoom), p = gridToScreen(m.x, m.y);
  ctx.save();
  ctx.font = `600 ${12.5 * z}px "Inter", sans-serif`;
  const w = ctx.measureText(m.thoughtBubble.text).width + 14 * z, h = 19 * z;
  ctx.restore();
  return { x: p.x - w / 2, y: p.y - 52 * camera.zoom - h, w, h, p, z };
}

export function drawBubble(ctx, m, r = bubbleRect(ctx, m)) {
  const b = m.thoughtBubble;
  if (!b) return;
  const { x, y, w, h, p, z } = r, tone = TONES[b.tone] || TONES.neutral;
  ctx.save();
  ctx.font = `600 ${12.5 * z}px "Inter", sans-serif`;
  ctx.globalAlpha = Math.min(1, b.timer / 0.3);
  ctx.fillStyle = tone.bg; ctx.strokeStyle = tone.edge; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 3 * z); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x - 3.5 * z, y + h - 0.5); ctx.lineTo(p.x, y + h + 5 * z); ctx.lineTo(p.x + 3.5 * z, y + h - 0.5); ctx.fill();
  ctx.fillStyle = tone.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.text, p.x, y + h / 2 + 0.5);
  ctx.restore();
}

export function drawTrash(ctx, tr) {
  const ox = ((tr.x * 7 + tr.y * 3) % 5) / 10 - 0.2, oy = ((tr.x * 3 + tr.y * 5) % 5) / 10 - 0.2;
  const p = gridToScreen(tr.x + 0.5 + ox, tr.y + 0.5 + oy);
  blit(ctx, 'props', tr.kind === 'spill' ? 'trash_spill_0' : 'trash_cup_0', p.x, p.y);
}
