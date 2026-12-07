import { createBackend, backendKind } from './backend.js';
import { VOTES, stayShare } from './votes.js';
import { channel, votePageUrl, settings, watchResults } from './shared.js';

const $ = (id) => document.getElementById(id);
const backendP = createBackend();
let backend = null, state = { round: null, open: {} }, shown = {};

// ── slides and notes, read from the deck itself ──
const deckDoc = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html');
const slides = [...deckDoc.querySelectorAll('#stage > section')].map((s) => ({
  title: (s.querySelector('h1,h2,.subject,.quote')?.textContent || s.id).replace(/\s+/g, ' ').trim(),
  eyebrow: s.querySelector('.eyebrow')?.textContent.trim() || '',
  notes: s.querySelector('aside')?.textContent.trim() || '',
}));
let current = -1;
function render(i) {
  current = i;
  const s = slides[i];
  $('pos').textContent = `Slide ${i + 1} of ${slides.length} · ${s.eyebrow}`;
  $('title').textContent = s.title;
  $('notes').textContent = s.notes;
  $('nextTitle').textContent = slides[i + 1]?.title || 'End';
  if (i > 0 && !timerStart) timerStart = Date.now();
}
channel.addEventListener('message', (e) => { if (e.data?.type === 'slide') render(e.data.index); });
channel.postMessage({ type: 'hello' });
$('prev').onclick = () => channel.postMessage({ type: 'goto', index: Math.max(0, current - 1) });
$('next').onclick = () => channel.postMessage({ type: 'goto', index: current + 1 });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { $('next').click(); e.preventDefault(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { $('prev').click(); e.preventDefault(); }
});
$('deckLink').href = 'index.html' + location.search;

// ── timer ──
let timerStart = null;
$('timer').onclick = () => { timerStart = null; };
setInterval(() => {
  const s = timerStart ? Math.floor((Date.now() - timerStart) / 1000) : 0;
  $('timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}, 500);

// ── vote table ──
$('voteRows').innerHTML = VOTES.map((v) => `<tr data-id="${v.id}">
  <td><b>${v.label}</b><small>${v.question}</small></td>
  <td class="num stay">0</td><td class="num leave">0</td><td class="num pct">–</td>
  <td><button class="toggle">Open</button></td></tr>`).join('');
for (const row of $('voteRows').rows) {
  row.querySelector('.toggle').onclick = () => {
    const id = row.dataset.id;
    backend?.setOpen({ [id]: !state.open?.[id] }).catch(showError);
  };
}

// ── settings ──
$('auto').checked = settings.auto;
$('auto').onchange = () => { settings.auto = $('auto').checked; };
for (const r of document.querySelectorAll('input[name=src]')) {
  r.checked = r.value === settings.source;
  r.onchange = () => { settings.source = r.value; };
}
const link = votePageUrl() + (backendKind() === 'local' ? '?backend=local' : '');
$('voteLink').href = $('voteLink').textContent = link;

// ── reset: click twice ──
let armed = null;
$('reset').onclick = () => {
  if (!armed) {
    $('reset').classList.add('armed'); $('reset').textContent = 'Click again to wipe all votes';
    armed = setTimeout(disarm, 4000);
    return;
  }
  disarm();
  localStorage.removeItem('novo-last-live');
  backend?.reset().catch(showError);
};
function disarm() { clearTimeout(armed); armed = null; $('reset').classList.remove('armed'); $('reset').textContent = 'Reset all votes'; }

// ── download: same shape as data/recorded.json ──
$('download').onclick = () => {
  const data = { label: `Rehearsal, ${new Date().toLocaleString()}`, recordedAt: new Date().toISOString(), example: false, results: shown.results || {} };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = 'recorded.json';
  a.click();
};

// ── access ──
async function refreshAdmin() {
  const ok = await backend.isAdmin();
  const pill = $('adminState');
  pill.textContent = backend.kind === 'local' ? 'local test mode (this browser only)' : ok ? 'can control votes' : 'view only';
  pill.className = 'pill ' + (backend.kind === 'local' ? 'warn' : ok ? 'ok' : 'bad');
  $('register').hidden = ok;
  for (const b of document.querySelectorAll('.toggle,#reset')) b.disabled = !ok;
}
$('register').onsubmit = async (e) => {
  e.preventDefault();
  $('regMsg').textContent = 'Checking…';
  try {
    await backend.registerAdmin($('key').value.trim());
    $('regMsg').textContent = '';
    $('key').value = '';
    channel.postMessage({ type: 'admin' });
  } catch {
    $('regMsg').textContent = 'That key was not accepted.';
  }
  refreshAdmin();
};
function showError(err) { console.warn(err); alert('That did not work: ' + (err?.message || err)); }

backendP.then((b) => { backend = b; refreshAdmin(); }).catch((err) => {
  $('adminState').textContent = 'backend failed to load';
  $('adminState').className = 'pill bad';
  console.warn(err);
});

// ── live state ──
watchResults(backendP, (r) => {
  shown = r; state = r.state;
  const c = $('conn');
  c.textContent = r.offline ? 'offline: showing saved results' : r.connected ? `connected (${backendKind()})` : 'connecting…';
  c.className = 'pill ' + (r.offline ? 'bad' : r.connected ? 'ok' : '');
  $('srcNow').textContent = `On screen now: ${r.label}`;
  for (const row of $('voteRows').rows) {
    const id = row.dataset.id, res = r.results[id] || {};
    row.querySelector('.stay').textContent = res.stay || 0;
    row.querySelector('.leave').textContent = res.leave || 0;
    const p = stayShare(res);
    row.querySelector('.pct').textContent = p == null ? '–' : p + '%';
    const open = !!state.open?.[id];
    const t = row.querySelector('.toggle');
    t.textContent = open ? 'Close' : 'Open';
    t.classList.toggle('on', open);
  }
});
