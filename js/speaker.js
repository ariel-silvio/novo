import { createBackend, backendKind } from './backend.js';
import { VOTES, stayShare, total } from './votes.js';
import { watchResults } from './shared.js';
import { createShow, loadSlides, fmt } from './show.js';
import { decorate, paint, fitText } from './live.js';
import { S, PRESENTERS, TALK_SECONDS } from './guide.js';
import { createRecorder, openReport } from './rehearsal.js';
import { initTour } from './tour.js';
import { openQA } from './qaview.js';

const PRACTICE = new URLSearchParams(location.search).has('practice');
document.body.classList.toggle('practice', PRACTICE);

const $ = (id) => document.getElementById(id);
let shown = -1, shownStep = -1, res = { results: {}, state: { open: {} } };
let editing = null, edits = {}; // script editing (see the end of this file)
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
function preview(frame, i, step = null) {
  frame.replaceChildren();
  if (i == null || !slides[i]) return;
  const sec = document.importNode(slides[i].el, true);
  if (step != null && slides[i].steps > 1) sec.dataset.step = step;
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
// Centre (default on): narrow column in the middle, under the camera.
let centre = localStorage.getItem('novo-prompt-centre') !== '0';
const setCentre = (c) => { centre = c; localStorage.setItem('novo-prompt-centre', c ? '1' : '0'); $('prompt').classList.toggle('centre', c); $('centreBtn').classList.toggle('on', c); };
setCentre(centre);
$('centreBtn').onclick = () => setCentre(!centre);
// Roll: the script scrolls by itself, paced so the whole text passes in
// about 90% of the slide's planned time, times a speed factor (− / +).
// It moves only while the talk clock runs and nobody is editing; it starts
// from the top on every slide. Scrolling by hand still works.
let roll = localStorage.getItem('novo-prompt-roll') === '1';
let rollF = Number(localStorage.getItem('novo-prompt-rollf')) || 1;
let rollPos = 0, rollLast = 0;
function rollUi() {
  $('rollBtn').textContent = roll ? `❚❚ ${rollF.toFixed(1)}×` : '▶ Roll';
  $('rollBtn').classList.toggle('on', roll);
  $('prompt').classList.toggle('rolling', roll);
}
const setRoll = (r) => { roll = r; localStorage.setItem('novo-prompt-roll', r ? '1' : '0'); rollPos = $('prompt').scrollTop; rollUi(); };
const setRollF = (f) => { rollF = Math.round(Math.max(0.3, Math.min(3, f)) * 10) / 10; localStorage.setItem('novo-prompt-rollf', rollF); rollUi(); };
$('rollBtn').onclick = () => setRoll(!roll);
$('rollSlow').onclick = () => setRollF(rollF - 0.1);
$('rollFast').onclick = () => setRollF(rollF + 0.1);
rollUi();
function rollFrame(t) {
  const el = $('prompt'), dt = rollLast ? Math.min(0.1, (t - rollLast) / 1000) : 0; rollLast = t;
  if (roll && editing == null && show.talkState() === 'running') {
    const max = el.scrollHeight - el.clientHeight;
    const secs = (plan[st.index ?? 0]?.secs || 60) * 0.9;
    if (Math.abs(el.scrollTop - rollPos) > 2) rollPos = el.scrollTop; // scrolled by hand: carry on from there
    if (max > 0 && rollPos < max) { rollPos = Math.min(max, rollPos + (max / secs) * rollF * dt); el.scrollTop = rollPos; }
  }
  requestAnimationFrame(rollFrame);
}
requestAnimationFrame(rollFrame);
$('smaller').onclick = () => setSize(size - 2);
$('bigger').onclick = () => setSize(size + 2);
const setMode = (m) => { mode = m; localStorage.setItem('novo-prompt-mode', m); $('modeScript').classList.toggle('on', m === 'script'); $('modeNotes').classList.toggle('on', m === 'notes'); render(); };
$('modeScript').onclick = () => setMode('script');
$('modeNotes').onclick = () => setMode('notes');

// ── navigation ──
const backendP = createBackend();
let st = { index: 0 };
const show = createShow({ slides, backendP, isolated: PRACTICE, onChange: (s) => { st = s; render(); } });
const rec = createRecorder({ slides, plan, presenters: PRESENTERS, key: PRACTICE ? 'practice' : 'live' });

// ── practice alone ──
const practiceUrl = (on) => { const u = new URL(location.href); on ? u.searchParams.set('practice', '1') : u.searchParams.delete('practice'); return u.href; };
$('practice').hidden = PRACTICE;
$('practiceBar').hidden = !PRACTICE;
$('practice').onclick = () => { location.href = practiceUrl(true); };
$('practiceExit').onclick = () => { location.href = practiceUrl(false); };
if (PRACTICE) document.title = 'Practice · Grow, Cut, Rebuild';
$('reportBtn').onclick = () => openReport(rec, { presenters: PRESENTERS });
setMode(mode);
$('prev').onclick = () => show.prev();
// On the last slide Next opens the Q&A answers here; the screen stays on slide 16.
$('nextBtn').onclick = () => ((st.index ?? 0) === slides.length - 1 && !((st.step || 0) < (slides[st.index].steps || 1) - 1) ? openQA() : show.next());
$('qaBtn').onclick = () => openQA();
$('dots').innerHTML = slides.map((s, i) => `<button data-i="${i}" class="${s.vote ? 'v' : ''}" style="--pc:${PRESENTERS[plan[i].who]?.color || '#555'}" title="${esc(s.n + '. ' + s.title)}">${s.n}</button>`).join('');
$('dots').onclick = (e) => { const b = e.target.closest('button[data-i]'); if (b) show.goTo(Number(b.dataset.i)); };
addEventListener('keydown', (e) => {
  if (['SELECT', 'TEXTAREA', 'INPUT'].includes(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.querySelector('dialog[open]')) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' '].includes(k)) show.next();
  else if (['ArrowLeft', 'PageUp'].includes(k)) show.prev();
  else if (k === '+' || k === '=') setSize(size + 2);
  else if (k === '-') setSize(size - 2);
  else if (k === 's' || k === 'S') setMode(mode === 'script' ? 'notes' : 'script');
  else if (k === 'e' || k === 'E') startEdit();
  else if (k === 'c' || k === 'C') setCentre(!centre);
  else if (k === 'r' || k === 'R') setRoll(!roll);
  else if (k === 'q' || k === 'Q') openQA();
  else if (k === '[') setRollF(rollF - 0.1);
  else if (k === ']') setRollF(rollF + 0.1);
  else return;
  e.preventDefault();
});
// One button for the clock: Start → Pause ↔ Resume. "Prepare to start" resets
// everything for a fresh run (asks for a second click once a run has begun).
$('talkMain').onclick = () => {
  const s = show.talkState();
  if (s === 'ready') show.startTalk(); else if (s === 'running') show.pauseTalk(); else show.resumeTalk();
  tick();
};
let armed = 0;
$('talkPrep').onclick = () => {
  const fresh = show.talkState() === 'ready' && (st.index ?? 0) === 0;
  if (!fresh && Date.now() - armed > 3000) {
    armed = Date.now(); $('talkPrep').textContent = PRACTICE ? 'Click again to restart' : 'Click again: resets clock and votes';
    $('talkPrep').classList.add('armed');
    setTimeout(() => { $('talkPrep').textContent = 'Prepare to start'; $('talkPrep').classList.remove('armed'); }, 3000);
    return;
  }
  armed = 0; $('talkPrep').textContent = 'Prepare to start'; $('talkPrep').classList.remove('armed');
  if (PRACTICE) practiceRes = {};
  show.prepare();
};

function render() {
  const i = st.index ?? 0, p = plan[i], s = slides[i];
  const step = st.step || 0, more = step < (s.steps || 1) - 1;
  if (i !== shown || step !== shownStep) {
    if (i !== shown) { $('prompt').scrollTop = 0; rollPos = 0; }
    shown = i; shownStep = step;
    preview(nowFrame, i, step);
    // Next preview: this slide's next build step, or the next slide.
    if (more) preview(nextFrame, i, step + 1); else preview(nextFrame, i + 1 < slides.length ? i + 1 : null, 0);
  }
  const who = PRESENTERS[p.who];
  $('nowNum').textContent = `Slide ${s.n} / ${slides.length}`;
  $('nowWho').textContent = who ? `${who.name} · ${fmt(p.start * 1000)}–${fmt((p.start + p.secs) * 1000)}` : '';
  $('nowWho').style.setProperty('--pc', who?.color);
  const n = slides[i + 1], np = plan[i + 1];
  $('nextTitle').textContent = more ? (s.nextWhat || 'Same slide: next step') : n ? `${n.n}. ${n.title}` : 'End of the deck: stay here for Q&A';
  $('nextWho').textContent = n ? PRESENTERS[np.who]?.name || '' : '';
  $('nextWho').style.setProperty('--pc', PRESENTERS[np?.who]?.color);
  $('nextWho').hidden = !n;
  for (const b of $('dots').children) b.classList.toggle('cur', Number(b.dataset.i) === i);
  $('prev').disabled = i === 0 && step === 0; $('nextBtn').disabled = false;
  nextLabel();

  $('cues').innerHTML = p.cues.map((c) => `<span class="cue ${c[0] === 'c' ? '' : c[0]}">${esc(c.slice(2))}</span>`).join('');
  if (editing == null) {
    const sc = scriptFor(i);
    const body = mode === 'script' && sc.paras.length
      ? sc.paras.map((x) => `<p>${esc(x).replace(/\[([^\]]+)\]/g, '<span class="brk">[$1]</span>')}</p>`).join('')
      : `<p>${esc(s.notes).replace(/\[([^\]]+)\]/g, '<span class="brk">[$1]</span>').replace(/\n/g, '</p><p>')}</p>`;
    const ed = mode === 'script' && sc.edit ? `<span class="ed">edited by ${esc(sc.edit.by || '?')}, ${new Date(sc.edit.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${sc.local ? ' · saved on this laptop only' : ''}</span>` : '';
    $('prompt').innerHTML = `<div class="meta">${mode === 'script' ? 'SCRIPT' : 'DECK NOTES'} · ${esc(s.title)}${ed}</div>${body}`;
  } else {
    const m = $('prompt').querySelector('.meta');
    if (m) m.textContent = `EDITING THE SCRIPT OF SLIDE ${editing + 1}` + (editing !== i ? ` · the screen is now on slide ${i + 1}` : '') + ' · blank line = new paragraph';
  }
  $('tips').innerHTML = p.tips.length ? `<h3>Tips</h3><ul>${p.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  $('reminders').innerHTML = (p.rem.length || p.flag) ? `<h3>Reminders</h3><ul>${[...p.rem, ...(p.flag ? [p.flag] : [])].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

  const pill = $('sync');
  if (PRACTICE) { pill.textContent = 'practice alone'; pill.className = 'pill warn'; }
  else pill.textContent = st.synced ? (st.admin ? 'controls the screen' : 'view only: unlock in control panel') : backendKind() === 'local' ? 'local test mode' : 'not synced';
  if (!PRACTICE) pill.className = 'pill ' + (st.synced && st.admin ? 'ok' : st.synced ? 'warn' : backendKind() === 'local' ? 'warn' : 'bad');
  if (!(Date.now() < (flash.until || 0))) { $('warn').hidden = !st.error; $('warn').textContent = st.error || ''; }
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
  } else { plan_ = i === 0 ? 'ready · starts on Next' : 'not started'; cls += ' ready'; }
  $('totalPlan').textContent = plan_;
  $('totalClock').className = cls;
  const ts = show.talkState();
  $('talkMain').textContent = ts === 'ready' ? 'Start' : ts === 'running' ? 'Pause' : 'Resume';
  $('talkMain').classList.toggle('on', ts !== 'running');
  rec.update(i, te, ts);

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
// Next button; on an auto step it counts down (slide 6 card: 10 s).
function nextLabel() {
  const i = st.index ?? 0, s = slides[i], step = st.step || 0, more = step < (s.steps || 1) - 1;
  const left = show.autoLeft?.();
  $('nextBtn').textContent = more ? (s.nextLabel || 'Next step →') + (left != null ? ` (${Math.ceil(left / 1000)})` : '') : i === slides.length - 1 ? 'Q&A answers' : 'Next →';
}
setInterval(tick, 500);
setInterval(nextLabel, 250);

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
let practiceRes = {}, recorded = { results: {} };
if (PRACTICE) {
  fetch('data/recorded.json').then((r) => r.json()).then((j) => { recorded = j; }).catch(() => {});
  setInterval(() => {
    const i = st.index ?? 0, sl = slides[i];
    if (sl.vote) for (const v of VOTES) practiceRes[v.id] = v.id === sl.vote;
    if (sl.closeVotes) for (const v of VOTES) practiceRes[v.id] = false;
    res = { results: recorded.results || {}, state: { open: { ...practiceRes } } };
    lastResults = { results: res.results, open: res.state.open };
    $('srcNow').textContent = 'Practice: example numbers';
    paint(nowFrame, lastResults); paint(nextFrame, lastResults);
    paintVotes();
  }, 500);
}
if (!PRACTICE) watchResults(backendP, (r) => {
  res = r;
  lastResults = { results: r.results, open: r.state.open || {} };
  paint(nowFrame, lastResults); paint(nextFrame, lastResults);
  $('srcNow').textContent = r.label + (r.offline ? ' (offline)' : '');
  paintVotes();
});

// ── editing the script ──
// Saved edits live in the database (scripts/sN), so every speaker sees them.
// If the database refuses (rules not published, browser not unlocked), the
// edit is kept on this laptop and says so.
var LOCAL = 'novo-script-edits';
function localEdits() { try { return JSON.parse(localStorage.getItem('novo-script-edits')) || {}; } catch { return {}; } }
function scriptFor(i) {
  const n = i + 1, db = edits['s' + n], lo = localEdits()['s' + n];
  const e = db && lo ? (lo.at > db.at ? lo : db) : db || lo;
  if (e) return { paras: e.text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), edit: e, local: e === lo && e !== db };
  return { paras: plan[i].script, edit: null };
}
backendP.then((b) => b.onScripts?.((v) => { edits = v; if (editing == null) render(); })).catch(() => {});

function startEdit() {
  if (editing != null) return;
  if (mode !== 'script') setMode('script');
  editing = st.index ?? 0;
  const text = scriptFor(editing).paras.join('\n\n');
  $('prompt').classList.add('editing'); document.querySelector('.prompt-tools').classList.add('editing');
  $('prompt').innerHTML = '<div class="meta"></div><textarea spellcheck="true"></textarea>';
  const ta = $('prompt').querySelector('textarea');
  ta.value = text; ta.focus();
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); stopEdit(); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveEdit(); }
  });
  $('editBtn').hidden = true; $('editBtns').hidden = false;
  render();
}
function stopEdit() {
  editing = null; $('prompt').classList.remove('editing'); document.querySelector('.prompt-tools').classList.remove('editing'); $('editBtn').hidden = false; $('editBtns').hidden = true;
  shown = -1; render();
}
async function store(n, val) {
  const who = PRESENTERS[$('me').value]?.name || 'someone';
  if (val) val.by = who;
  const lo = localEdits();
  try {
    const b = PRACTICE ? await Promise.race([backendP, new Promise((r) => setTimeout(r, 3000))]) : show.backend;
    if (!b?.setScript || (!show.admin && !PRACTICE)) throw new Error('not unlocked');
    await b.setScript(n, val);
    delete lo['s' + n]; localStorage.setItem(LOCAL, JSON.stringify(lo));
    return true;
  } catch (e) {
    console.warn(e);
    if (val) lo['s' + n] = val; else delete lo['s' + n];
    localStorage.setItem(LOCAL, JSON.stringify(lo));
    return false;
  }
}
async function saveEdit() {
  const ta = $('prompt').querySelector('textarea');
  if (!ta || editing == null) return;
  const n = editing + 1, text = ta.value.trim().slice(0, 8000);
  const same = text === plan[editing].script.join('\n\n');
  const ok = await store(n, same ? null : { text, at: Date.now() });
  flash(ok ? 'Script saved for all speakers.' : 'Saved on this laptop only: unlock this browser in the control panel (and publish the new database rules) to share it.');
  stopEdit();
}
async function useOriginal() {
  if (editing == null) return;
  const ok = await store(editing + 1, null);
  flash(ok ? 'Back to the original script for all speakers.' : 'Back to the original on this laptop.');
  stopEdit();
}
function flash(msg) {
  const w = $('warn'); w.hidden = false; w.textContent = msg; flash.until = Date.now() + 6000;
  clearTimeout(flash.t); flash.t = setTimeout(() => { w.hidden = !st.error; w.textContent = st.error || ''; }, 6000);
}
$('editBtn').onclick = startEdit;
$('editSave').onclick = saveEdit;
$('editCancel').onclick = stopEdit;
$('editOrig').onclick = useOriginal;

initTour();
