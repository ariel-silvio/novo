import { createBackend, backendKind } from './backend.js';
import { VOTES, stayShare, total } from './votes.js';
import { watchResults } from './shared.js';
import { createShow, loadSlides, fmt } from './show.js';
import { decorate, paint, fitText } from './live.js';
import { S, PRESENTERS, TALK_SECONDS } from './guide.js';

const $ = (id) => document.getElementById(id);
let shown = -1, res = { results: {}, state: { open: {} } };
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slides = await loadSlides();
const plan = slides.map((s, i) => {
  const g = S[i] || [];
  return { who: g[2], secs: g[3] || 30, start: g[4] || 0, cues: g[6] || [], script: g[7] || [], tips: g[8] || [], rem: g[9] || [], flag: g[10] };
});

// ── slide previews ──
function mount(box) {
  const frame = document.createElement('div');
  frame.className = 'frame';
  box.append(frame);
  new ResizeObserver(() => { frame.style.transform = `scale(${box.clientWidth / 1920})`; }).observe(box);
  return frame;
}
const nowFrame = mount($('now')), nextFrame = mount($('next'));
let lastResults = { results: {}, open: {} };
function preview(frame, i) {
  frame.replaceChildren();
  if (i == null || !slides[i]) return;
  const sec = document.importNode(slides[i].el, true);
  frame.append(sec);
  decorate(frame); paint(frame, lastResults);
  document.fonts.ready.then(() => fitText(frame));
}

// ── who am I ──
$('me').value = localStorage.getItem('novo-me') || '';
$('me').onchange = () => { localStorage.setItem('novo-me', $('me').value); render(); };

// ── teleprompter ──
let mode = localStorage.getItem('novo-prompt-mode') || 'script';
let size = Number(localStorage.getItem('novo-prompt-size')) || 26;
const setSize = (s) => { size = Math.max(16, Math.min(56, s)); localStorage.setItem('novo-prompt-size', size); $('prompt').style.setProperty('--ps', size + 'px'); };
setSize(size);
$('smaller').onclick = () => setSize(size - 2);
$('bigger').onclick = () => setSize(size + 2);
const setMode = (m) => { mode = m; localStorage.setItem('novo-prompt-mode', m); $('modeScript').classList.toggle('on', m === 'script'); $('modeNotes').classList.toggle('on', m === 'notes'); render(); };
$('modeScript').onclick = () => setMode('script');
$('modeNotes').onclick = () => setMode('notes');

// ── navigation ──
const backendP = createBackend();
let st = { index: 0 };
const show = createShow({ slides, backendP, onChange: (s) => { st = s; render(); } });
setMode(mode);
$('prev').onclick = () => show.prev();
$('nextBtn').onclick = () => show.next();
$('dots').innerHTML = slides.map((s, i) => `<button data-i="${i}" class="${s.vote ? 'v' : ''}" style="--pc:${PRESENTERS[plan[i].who]?.color || '#555'}" title="${esc(s.n + '. ' + s.title)}">${s.n}</button>`).join('');
$('dots').onclick = (e) => { const b = e.target.closest('button[data-i]'); if (b) show.goTo(Number(b.dataset.i)); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' '].includes(k)) show.next();
  else if (['ArrowLeft', 'PageUp'].includes(k)) show.prev();
  else if (k === '+' || k === '=') setSize(size + 2);
  else if (k === '-') setSize(size - 2);
  else if (k === 's' || k === 'S') setMode(mode === 'script' ? 'notes' : 'script');
  else return;
  e.preventDefault();
});
$('talkStart').onclick = () => { if (!show.talk || confirmRestart()) show.startTalk(); };
$('talkPause').onclick = () => { const t = show.talk; if (!t) return; t.stop == null ? show.pauseTalk() : show.resumeTalk(); };
let armed = 0;
function confirmRestart() {
  if (Date.now() - armed < 3000) return true;
  armed = Date.now(); $('talkStart').textContent = 'Restart?';
  setTimeout(() => { $('talkStart').textContent = 'Start'; }, 3000);
  return false;
}

function render() {
  const i = st.index ?? 0, p = plan[i], s = slides[i];
  if (i !== shown) {
    shown = i;
    preview(nowFrame, i); preview(nextFrame, i + 1 < slides.length ? i + 1 : null);
    $('prompt').scrollTop = 0;
  }
  const who = PRESENTERS[p.who];
  $('nowNum').textContent = `Slide ${s.n} / ${slides.length}`;
  $('nowWho').textContent = who ? `${who.name} · ${fmt(p.start * 1000)}–${fmt((p.start + p.secs) * 1000)}` : '';
  $('nowWho').style.setProperty('--pc', who?.color);
  const n = slides[i + 1], np = plan[i + 1];
  $('nextTitle').textContent = n ? `${n.n}. ${n.title}` : 'End of the deck: stay here for Q&A';
  $('nextWho').textContent = n ? PRESENTERS[np.who]?.name || '' : '';
  $('nextWho').style.setProperty('--pc', PRESENTERS[np?.who]?.color);
  $('nextWho').hidden = !n;
  for (const b of $('dots').children) b.classList.toggle('cur', Number(b.dataset.i) === i);
  $('prev').disabled = i === 0; $('nextBtn').disabled = i === slides.length - 1;

  $('cues').innerHTML = p.cues.map((c) => `<span class="cue ${c[0] === 'c' ? '' : c[0]}">${esc(c.slice(2))}</span>`).join('');
  const body = mode === 'script' && p.script.length
    ? p.script.map((x) => `<p>${esc(x).replace(/\[([^\]]+)\]/g, '<span class="brk">[$1]</span>')}</p>`).join('')
    : `<p>${esc(s.notes).replace(/\[([^\]]+)\]/g, '<span class="brk">[$1]</span>').replace(/\n/g, '</p><p>')}</p>`;
  $('prompt').innerHTML = `<div class="meta">${mode === 'script' ? 'SCRIPT' : 'DECK NOTES'} · ${esc(s.title)}</div>${body}`;
  $('tips').innerHTML = p.tips.length ? `<h3>Tips</h3><ul>${p.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  $('reminders').innerHTML = (p.rem.length || p.flag) ? `<h3>Reminders</h3><ul>${[...p.rem, ...(p.flag ? [p.flag] : [])].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

  const pill = $('sync');
  pill.textContent = st.synced ? (st.admin ? 'controls the screen' : 'view only: unlock in control panel') : backendKind() === 'local' ? 'local test mode' : 'not synced';
  pill.className = 'pill ' + (st.synced && st.admin ? 'ok' : st.synced ? 'warn' : backendKind() === 'local' ? 'warn' : 'bad');
  $('warn').hidden = !st.error; $('warn').textContent = st.error || '';
  tick(); paintVotes();
}

// ── clocks (every half second) ──
function tick() {
  const i = st.index ?? 0, p = plan[i];
  const se = show.slideElapsed(), te = show.talkElapsed(), t = show.talk;
  $('slideTime').textContent = fmt(se);
  $('slidePlan').textContent = `of ${fmt(p.secs * 1000)}`;
  const r = se / (p.secs * 1000);
  $('slideBar').style.width = Math.min(100, r * 100) + '%';
  $('slideClock').className = 'clock' + (r > 1 ? ' over' : r > 0.8 ? ' amber' : '');
  $('totalTime').textContent = fmt(te);
  $('totalBar').style.width = Math.min(100, te / (TALK_SECONDS * 10)) + '%';
  let plan_ = `of ${fmt(TALK_SECONDS * 1000)}`, cls = 'clock total';
  if (t) {
    const late = te - 1000 * (p.start + Math.min(se / 1000, p.secs));
    if (Math.abs(late) < 10000) plan_ = 'on time';
    else if (late > 0) { plan_ = `${fmt(late)} late`; cls += late > 30000 ? ' verylate' : ' late'; }
    else plan_ = `${fmt(-late)} ahead`;
    if (te > TALK_SECONDS * 1000) cls += ' over';
    if (t.stop != null) plan_ += ' · paused';
  } else plan_ = 'not started';
  $('totalPlan').textContent = plan_;
  $('totalClock').className = cls;
  $('talkPause').textContent = t?.stop != null ? 'Resume' : 'Pause';
  $('talkPause').disabled = !t;

  // Whose turn
  const me = $('me').value, turn = $('turn');
  if (!me) { turn.hidden = true; return; }
  turn.hidden = false;
  const myFirst = plan.findIndex((x) => x.who === me);
  const myLast = plan.length - 1 - [...plan].reverse().findIndex((x) => x.who === me);
  const next = plan[i + 1];
  if (p.who === me) {
    const hand = next && next.who !== me ? ` At the end of this slide, hand over to ${PRESENTERS[next.who].name}.` : '';
    turn.className = 'turn mine';
    turn.textContent = `You are speaking: slide ${i - myFirst + 1} of ${myLast - myFirst + 1} in your part.${hand}`;
  } else if (next?.who === me) {
    turn.className = 'turn soon';
    turn.textContent = `You're next: ${PRESENTERS[p.who].name} hands over to you after this slide.`;
  } else if (i < myFirst) {
    const inMs = plan[myFirst].start * 1000 - te;
    turn.className = 'turn';
    turn.textContent = `${PRESENTERS[p.who]?.name || 'Someone'} is speaking. You start at slide ${myFirst + 1}${t ? `, in about ${fmt(Math.max(0, inMs))}` : ''}.`;
  } else {
    turn.className = 'turn';
    turn.textContent = `${PRESENTERS[p.who]?.name || 'Someone'} is speaking. Your part is done${i === plan.length - 1 ? ': Q&A next' : ''}.`;
  }
}
setInterval(tick, 500);

// ── votes ──
$('voteRows').innerHTML = VOTES.map((v) => `<div class="vrow" data-id="${v.id}">
  <b>${v.label}</b><span class="st">CLOSED</span><div class="meter"><i></i></div><span class="num"></span></div>`).join('');
function paintVotes() {
  const i = st.index ?? 0;
  for (const row of $('voteRows').children) {
    const id = row.dataset.id, r = res.results[id] || {}, open = !!res.state.open?.[id];
    const n = total(r), p = stayShare(r);
    row.classList.toggle('open', open);
    row.classList.toggle('here', slides[i]?.vote === id);
    row.querySelector('.st').textContent = open ? 'OPEN' : 'CLOSED';
    row.querySelector('.meter i').style.width = (p ?? 0) + '%';
    row.querySelector('.num').innerHTML = `<b>${n}</b> · ${p == null ? '–' : p + '% stay'}`;
  }
  const open = VOTES.filter((v) => res.state.open?.[v.id]);
  const s = slides[i];
  $('voteHint').textContent = open.length
    ? `${open.map((v) => v.label).join(', ')} open now. Bars show how many say she stays.`
    : s.vote ? `${s.vote.toUpperCase().replace('V', 'Vote ')} should be open on this slide: open it in the control panel.` : 'No vote open.';
}
watchResults(backendP, (r) => {
  res = r;
  lastResults = { results: r.results, open: r.state.open || {} };
  paint(nowFrame, lastResults); paint(nextFrame, lastResults);
  $('srcNow').textContent = r.label + (r.offline ? ' (offline)' : '');
  paintVotes();
});
