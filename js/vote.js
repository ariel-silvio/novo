// The audience page (phone or computer). Shows whichever vote is open.
// When a new question opens it changes picture, says "Vote again", and
// (once the person has tapped "Join") plays a short chime and vibrates.
import { createBackend } from './backend.js';
import { VOTES, CHOICES } from './votes.js';

const app = document.getElementById('app');
const steps = document.getElementById('steps');
const soundBtn = document.getElementById('sound');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const status = (t) => { app.innerHTML = `<p class="status">${t}</p>`; };
const store = (k, v) => { try { localStorage.setItem('novo-vote-' + k, v); } catch {} };
const recall = (k) => { try { return localStorage.getItem('novo-vote-' + k); } catch { return null; } };
const img = (v) => new URL('../' + v.img, import.meta.url).href;
VOTES.forEach((v) => { new Image().src = img(v); }); // preload, so a new question shows at once

// ── sound: needs one tap first (browsers block sound until then) ──
let audio = null, soundOn = recall('sound') !== 'off', joined = false;
function unlockAudio() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
}
function chime() {
  if (!soundOn || !audio) return;
  const t = audio.currentTime;
  [[659.25, 0], [880, 0.16]].forEach(([f, d]) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.6);
    o.connect(g).connect(audio.destination);
    o.start(t + d); o.stop(t + d + 0.65);
  });
}
function paintSound() { soundBtn.textContent = soundOn ? '🔔' : '🔕'; soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.title = soundOn ? 'Sound on: tap to mute' : 'Sound off: tap to turn on'; }
soundBtn.onclick = () => { soundOn = !soundOn; store('sound', soundOn ? 'on' : 'off'); unlockAudio(); paintSound(); if (soundOn) chime(); };
paintSound();

// Flash the tab title when the page is in the background (computer voters).
let flash = null;
function alertTitle(v) {
  clearInterval(flash);
  if (!document.hidden) return;
  let on = false;
  flash = setInterval(() => { document.title = (on = !on) ? `🔔 ${v.label}: vote now` : 'Vote · Would Mette stay?'; }, 900);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { clearInterval(flash); document.title = 'Vote · Would Mette stay?'; } });

let backend;
try {
  backend = await createBackend();
} catch (err) {
  console.warn(err);
  status('Can’t connect right now. Check your signal and reload this page.');
  throw err;
}

let state = { round: null, open: {} }, first = true, shownId = null, isNew = false;
const seen = new Set(); // `${round}/${vote}` that were open at some point
const mine = {};        // `${round}/${vote}` -> choice

backend.onState(async (s) => {
  state = s;
  const open = VOTES.filter((v) => s.open?.[v.id]);
  const top = open[open.length - 1] || null; // the newest open vote
  for (const v of open) {
    const k = `${s.round}/${v.id}`;
    if (!(k in mine)) mine[k] = recall(k) || (await backend.myVote(s.round, v.id).catch(() => null));
  }
  const key = top && `${s.round}/${top.id}`;
  isNew = !!top && !seen.has(key) && !first;
  for (const v of open) seen.add(`${s.round}/${v.id}`);
  first = false;
  if (isNew) { chime(); navigator.vibrate?.([200, 100, 200]); alertTitle(top); }
  if (!joined && !top) return renderJoin();
  render(top);
});

function paintSteps(top) {
  steps.innerHTML = VOTES.map((v, i) => {
    const done = !!mine[`${state.round}/${v.id}`];
    return `<i class="${done ? 'done' : ''} ${top?.id === v.id ? 'now' : ''}" title="${v.label}${done ? ': voted' : ''}">${i + 1}</i>`;
  }).join('');
}

// Before any vote: meet Mette, and one tap that turns the sound on.
function renderJoin() {
  paintSteps(null);
  const m = VOTES[0];
  app.innerHTML = `<section class="card waiting">
    <div class="pic"><img src="${new URL('../img/phone/mette-portrait.jpg', import.meta.url).href}" alt="Mette, a fictional senior scientist, in her lab"><span class="badge">Meet Mette</span></div>
    <div>
      <h1>Would Mette stay?</h1>
      <p class="ctx">Mette is a senior scientist at Novo (fictional). During the talk you will vote four times on whether she stays. Each new question appears here on its own.</p>
      <button class="join" id="join">I’m in: tell me when a vote opens 🔔</button>
      <p class="msg">Keep this page open. ${'vibrate' in navigator ? 'Your phone will chime and buzz' : 'You will hear a chime'} for each new question.</p>
    </div></section>`;
  document.getElementById('join').onclick = () => { joined = true; unlockAudio(); soundOn = true; store('sound', 'on'); paintSound(); chime(); render(null); };
  void m;
}

function render(top) {
  paintSteps(top);
  if (top?.id !== shownId) shownId = top?.id ?? null;
  if (!state.round || !top) {
    const anyVoted = Object.values(mine).some(Boolean);
    app.innerHTML = `<section class="card waiting">
      <div class="pic"><img src="${new URL('../img/phone/mette-portrait.jpg', import.meta.url).href}" alt="Mette, a fictional senior scientist, in her lab"></div>
      <div><h1>${anyVoted ? 'Thanks. Next question soon.' : 'Waiting for the first question'}</h1>
      <p class="ctx">Keep this page open: the next vote pops up here on its own${soundOn ? ', with a chime' : ''}.</p></div></section>`;
    return;
  }
  const v = top, k = `${state.round}/${v.id}`, pick = mine[k];
  const n = VOTES.indexOf(v) + 1;
  app.innerHTML = `<section class="card ${isNew ? 'new' : ''}" data-id="${v.id}">
    <div class="pic"><img src="${img(v)}" alt="${esc(v.alt)}"><span class="badge">${n === 1 ? 'Question 1 of 4' : 'New question · ' + n + ' of 4'}</span></div>
    <div>
      ${n > 1 && !pick ? '<p class="again">Something changed. Vote again</p>' : ''}
      <h1>${esc(v.question)}</h1>
      <p class="ctx">${esc(v.context)}</p>
      <div class="choices ${pick ? 'done' : ''}">
        ${CHOICES.map((c) => `<button class="${c.id} ${pick === c.id ? 'picked' : ''}" data-choice="${c.id}">${c.label}</button>`).join('')}
      </div>
      <p class="msg ${pick ? 'ok' : ''}">${pick ? 'Vote counted. Tap the other one to change it. The next question will pop up here.' : ''}</p>
    </div></section>`;
}

app.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-choice]');
  if (!btn) return;
  unlockAudio(); joined = true;
  const sec = btn.closest('.card');
  const id = sec.dataset.id, choice = btn.dataset.choice, round = state.round;
  const msg = sec.querySelector('.msg');
  const k = `${round}/${id}`;
  const before = mine[k];
  mine[k] = choice;
  sec.querySelector('.choices').classList.add('done');
  sec.querySelectorAll('.choices button').forEach((b) => b.classList.toggle('picked', b === btn));
  msg.className = 'msg'; msg.textContent = 'Sending…';
  try {
    await backend.vote(round, id, choice);
    store(k, choice);
    msg.className = 'msg ok';
    msg.textContent = 'Vote counted. Tap the other one to change it. The next question will pop up here.';
    sec.querySelector('.again')?.remove();
    paintSteps(VOTES.find((v) => v.id === id));
    navigator.vibrate?.(30);
  } catch (err) {
    console.warn(err);
    mine[k] = before;
    msg.className = 'msg err';
    msg.textContent = state.open?.[id] ? 'That didn’t go through. Tap again.' : 'This vote has just closed.';
    if (!before) { sec.querySelector('.choices').classList.remove('done'); btn.classList.remove('picked'); }
  }
});
