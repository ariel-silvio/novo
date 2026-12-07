import { createBackend } from './backend.js';
import { VOTES, CHOICES } from './votes.js';

const app = document.getElementById('app');
const status = (t) => { app.innerHTML = `<p class="status">${t}</p>`; };

let backend;
try {
  backend = await createBackend();
} catch (err) {
  console.warn(err);
  status('Can’t connect right now. Check your signal and reload this page.');
  throw err;
}

let state = { round: null, open: {} };
const mine = {}; // `${round}/${vote}` -> choice
const store = (k, v) => { try { localStorage.setItem('novo-vote-' + k, v); } catch {} };
const recall = (k) => { try { return localStorage.getItem('novo-vote-' + k); } catch { return null; } };

backend.onState(async (s) => {
  state = s;
  const open = VOTES.filter((v) => s.open?.[v.id]).reverse(); // newest first
  for (const v of open) {
    const k = `${s.round}/${v.id}`;
    if (!(k in mine)) mine[k] = recall(k) || (await backend.myVote(s.round, v.id).catch(() => null));
  }
  render(open);
});

function render(open) {
  if (!state.round || !open.length) {
    const anyVoted = Object.values(mine).some(Boolean);
    status(anyVoted
      ? 'Thanks. The next vote will appear here on its own: keep this page open.'
      : 'No vote is open right now. Keep this page open: the next vote appears here on its own.');
    return;
  }
  app.innerHTML = open.map((v) => {
    const pick = mine[`${state.round}/${v.id}`];
    return `<section class="vote" data-id="${v.id}">
      <p class="eyebrow">${v.label} · open</p>
      <h1>${v.question}</h1>
      <p class="ctx">${v.context}</p>
      <div class="choices ${pick ? 'done' : ''}">
        ${CHOICES.map((c) => `<button class="${c.id} ${pick === c.id ? 'picked' : ''}" data-choice="${c.id}">${c.label}</button>`).join('')}
      </div>
      <p class="msg">${pick ? 'Vote counted. Tap the other one to change it.' : ''}</p>
    </section>`;
  }).join('');
}

app.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-choice]');
  if (!btn) return;
  const sec = btn.closest('.vote');
  const id = sec.dataset.id, choice = btn.dataset.choice, round = state.round;
  const msg = sec.querySelector('.msg');
  const k = `${round}/${id}`;
  const before = mine[k];
  mine[k] = choice;
  sec.querySelector('.choices').classList.add('done');
  sec.querySelectorAll('button').forEach((b) => b.classList.toggle('picked', b === btn));
  msg.className = 'msg'; msg.textContent = 'Sending…';
  try {
    await backend.vote(round, id, choice);
    store(k, choice);
    msg.textContent = 'Vote counted. Tap the other one to change it.';
    navigator.vibrate?.(30);
  } catch (err) {
    console.warn(err);
    mine[k] = before;
    msg.className = 'msg err';
    msg.textContent = state.open?.[id] ? 'That didn’t go through. Tap again.' : 'This vote has just closed.';
    if (!before) { sec.querySelector('.choices').classList.remove('done'); btn.classList.remove('picked'); }
  }
});
