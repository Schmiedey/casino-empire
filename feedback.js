// The feedback box: a few words from the player, sent with the facts that make them useful (day, stars, screen).
// With FEEDBACK_ENDPOINT set to a form service's URL (one that accepts a JSON POST, such as a Formspree form) it
// sends there and the player needs no account. Left empty, it offers a prefilled GitHub issue and a copy button.
// Any element with a data-feedback attribute opens it.
import { GameState, fmtMoney } from './state.js';
import { netWorth } from './goals.js';

export const FEEDBACK_ENDPOINT = '';
const ISSUES = 'https://github.com/Schmiedey/casino-empire/issues/new';
const MOODS = ['Fun', 'Confusing', 'Too slow', 'Too hard', 'Broken'];

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function context() {
  const s = GameState;
  return `Day ${s.day}, ${s.difficulty}, ${s.reputation.toFixed(1)} stars, net worth ${fmtMoney(netWorth())}, ${s.season ? `season night ${s.season.night}` : `license step ${s.goals.index}`}, screen ${innerWidth}x${innerHeight}, ${navigator.userAgent}`;
}

export const feedbackHTML = () => `<p class="feedback">Something broken, confusing or not fun? <button type="button" data-feedback>Tell me in a few words</button>. It shapes what gets built next.</p>`;

function open() {
  let el = document.getElementById('fb');
  if (!el) { el = document.createElement('div'); el.id = 'fb'; document.body.append(el); el.addEventListener('click', onClick); }
  const direct = !!FEEDBACK_ENDPOINT;
  el.innerHTML = `<div class="fb-box" role="dialog" aria-label="Send feedback">
    <h2>How is it going?</h2>
    <div class="fb-moods">${MOODS.map(m => `<button type="button" class="fb-mood" data-mood="${m}" aria-pressed="false">${m}</button>`).join('')}</div>
    <textarea id="fb-text" rows="5" maxlength="2000" placeholder="What happened, and what did you expect?"></textarea>
    <p class="fb-note">Sent with it: ${esc(context())}. Nothing else.</p>
    <div class="fb-foot"><span id="fb-msg" role="status"></span>
      <button type="button" class="fb-plain" data-fb="close">Close</button>
      <button type="button" class="fb-plain" data-fb="copy">Copy</button>
      <button type="button" class="ink-btn" data-fb="${direct ? 'send' : 'issue'}">${direct ? 'Send' : 'Open a GitHub issue'}</button></div></div>`;
  el.classList.remove('hidden');
  el.querySelector('textarea').focus();
}

async function onClick(e) {
  const el = e.currentTarget, mood = e.target.closest('[data-mood]'), act = e.target.closest('[data-fb]')?.dataset.fb;
  if (mood) return mood.setAttribute('aria-pressed', mood.getAttribute('aria-pressed') !== 'true');
  if (e.target === el || act === 'close') return el.classList.add('hidden');
  if (!act) return;
  const moods = [...el.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.mood), msg = el.querySelector('#fb-msg');
  const text = el.querySelector('textarea').value.trim();
  if (!text && !moods.length) { msg.textContent = 'Pick a word above or write a line first.'; return; }
  const full = `${moods.length ? `[${moods.join(', ')}] ` : ''}${text}\n\n${context()}`;
  if (act === 'copy') {
    try { await navigator.clipboard.writeText(full); msg.textContent = 'Copied. Paste it anywhere I will see it.'; }
    catch { msg.textContent = 'Could not reach the clipboard. Select the text and copy it by hand.'; }
  } else if (act === 'issue') {
    window.open(`${ISSUES}?title=${encodeURIComponent('Feedback: ' + (moods[0] || text.slice(0, 40)))}&body=${encodeURIComponent(full)}`, '_blank', 'noopener');
    msg.textContent = 'Opened in a new tab. Thank you.';
  } else {
    msg.textContent = 'Sending…';
    try {
      const res = await fetch(FEEDBACK_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ message: text, mood: moods.join(', '), context: context() }) });
      if (!res.ok) throw new Error(String(res.status));
      el.querySelector('textarea').value = '';
      msg.textContent = 'Sent. Thank you.';
    } catch { msg.textContent = 'That did not go through. Use Copy and send it another way.'; }
  }
}

if (typeof document !== 'undefined') document.addEventListener('click', e => { if (e.target.closest('[data-feedback]')) open(); });
