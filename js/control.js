import { createBackend, backendKind } from './backend.js';
import { VOTES, stayShare } from './votes.js';
import { votePageUrl, settings, watchResults, channel } from './shared.js';
import { createShow, loadSlides, fmt } from './show.js';
import { decorate, paint, fitText } from './live.js';
import { S, PRESENTERS, TALK_SECONDS } from './guide.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const backendP = createBackend();
let backend = null, state = { round: null, open: {} }, shown = {};
const slides = await loadSlides();

// ── slides ──
const box = $('now'), frame = document.createElement('div');
frame.className = 'frame'; box.append(frame);
new ResizeObserver(() => { frame.style.transform = `scale(${box.clientWidth / 1920})`; }).observe(box);
let st = { index: 0 }, cur = -1, curStep = -1, last = { results: {}, open: {} };
const show = createShow({ slides, backendP, onChange: (s) => { st = s; render(); } });
$('slideList').innerHTML = slides.map((s, i) => {
  const p = PRESENTERS[S[i]?.[2]];
  const v = s.vote ? ` · opens ${s.vote.replace('v', 'vote ')}` : s.closeVotes ? ' · closes votes' : '';
  return `<button data-i="${i}" style="--pc:${p?.color || '#555'}"><b>${s.n} · ${p?.name || ''}${v}</b>${esc(s.title)}</button>`;
}).join('');
$('slideList').onclick = (e) => { const b = e.target.closest('button[data-i]'); if (b) show.goTo(Number(b.dataset.i)); };
$('prev').onclick = () => show.prev();
$('next').onclick = () => show.next();
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (['ArrowRight', 'PageDown'].includes(e.key)) { show.next(); e.preventDefault(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { show.prev(); e.preventDefault(); }
});
function render() {
  const i = st.index ?? 0;
  const step = st.step || 0;
  if (i !== cur || step !== curStep) {
    cur = i; curStep = step;
    const sec = document.importNode(slides[i].el, true);
    if (slides[i].steps > 1) sec.dataset.step = step;
    frame.replaceChildren(sec);
    decorate(frame); paint(frame, last); document.fonts.ready.then(() => fitText(frame));
  }
  $('nowTitle').textContent = `Slide ${i + 1} of ${slides.length}: ${slides[i].title}` + (slides[i].steps > 1 ? (step < slides[i].steps - 1 ? ' · votes hidden: Next shows them' : ' · votes shown') : '');
  for (const b of $('slideList').children) b.classList.toggle('cur', Number(b.dataset.i) === i);
  $('warn').hidden = !st.error; $('warn').textContent = st.error || '';
  tick();
}

// ── talk clock ──
$('talkMain').onclick = () => {
  const s = show.talkState();
  if (s === 'ready') show.startTalk(); else if (s === 'running') show.pauseTalk(); else show.resumeTalk();
  tick();
};
let prepArmed = 0;
$('talkPrep').onclick = () => {
  const fresh = show.talkState() === 'ready' && (st.index ?? 0) === 0;
  if (!fresh && Date.now() - prepArmed > 3000) {
    prepArmed = Date.now(); $('talkPrep').textContent = 'Click again: resets clock and votes'; $('talkPrep').classList.add('armed');
    setTimeout(() => { $('talkPrep').textContent = 'Prepare to start'; $('talkPrep').classList.remove('armed'); }, 3000);
    return;
  }
  prepArmed = 0; $('talkPrep').textContent = 'Prepare to start'; $('talkPrep').classList.remove('armed');
  show.prepare();
};
function tick() {
  const te = show.talkElapsed(), t = show.talk;
  $('totalTime').textContent = fmt(te);
  $('totalBar').style.width = Math.min(100, te / (TALK_SECONDS * 10)) + '%';
  $('totalPlan').textContent = !t ? ((st.index ?? 0) === 0 ? 'ready · starts on Next' : 'not started') : t.stop != null ? 'paused' : `of ${fmt(TALK_SECONDS * 1000)}`;
  const ts = show.talkState();
  $('talkMain').textContent = ts === 'ready' ? 'Start' : ts === 'running' ? 'Pause' : 'Resume';
}
setInterval(tick, 500);

// ── vote table ──
$('voteRows').innerHTML = VOTES.map((v) => `<tr data-id="${v.id}">
  <td><b>${v.label}</b> <small>slide ${v.slide} · ${esc(v.question)}</small></td>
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

// ── links ──
const q = backendKind() === 'local' ? '?backend=local' : '';
const base = new URL('.', location.href).href;
const links = { lScreen: base + 'screen.html' + q, lSpeaker: base + 'speaker.html' + q, lVote: votePageUrl() + q };
for (const [id, url] of Object.entries(links)) { $(id).href = url; $(id).textContent = url.replace(/^https?:\/\//, ''); }
$('chatText').textContent = `Vote on Mette's choices here (phone or computer), and keep the page open: ${links.lVote}`;
document.querySelectorAll('[data-copy]').forEach((b) => {
  b.onclick = async () => {
    const el = $(b.dataset.copy);
    await navigator.clipboard.writeText(el.href || el.textContent).catch(() => {});
    b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500);
  };
});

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
  pill.textContent = backend.kind === 'local' ? 'local test mode (this browser only)' : ok ? 'unlocked: can control' : 'view only';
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
    new BroadcastChannel('novo-show').postMessage({ type: 'admin' });
    show.refreshAdmin();
  } catch {
    $('regMsg').textContent = 'That key was not accepted.';
  }
  refreshAdmin();
};
function showError(err) {
  console.warn(err);
  $('warn').hidden = false; $('warn').textContent = 'That did not work: ' + (err?.message || err);
}
backendP.then((b) => { backend = b; refreshAdmin(); }).catch((err) => {
  $('adminState').textContent = 'backend failed to load';
  $('adminState').className = 'pill bad';
  console.warn(err);
});

// ── live state ──
watchResults(backendP, (r) => {
  shown = r; state = r.state;
  last = { results: r.results, open: r.state.open || {} };
  paint(frame, last);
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
void channel;
