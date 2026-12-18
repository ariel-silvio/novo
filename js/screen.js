import { createBackend } from './backend.js';
import { watchResults } from './shared.js';
import { createShow, loadSlides } from './show.js';
import { decorate, paint, replayBars, fitText } from './live.js';

const stage = document.getElementById('stage');
const sections = [...stage.querySelectorAll(':scope > section')];
decorate(stage);
document.fonts.ready.then(() => fitText(stage));

function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit); fit();

let current = -1, curStep = -1;
function render(i, step = 0) {
  if (i === current && step === curStep) return;
  const sec = sections[i], steps = Number(sec.dataset.steps) || 1;
  if (i !== current) {
    sections[current]?.classList.remove('active');
    current = i;
    sec.classList.add('active');
    history.replaceState(null, '', '#' + (i + 1));
  }
  curStep = step;
  if (steps > 1) sec.dataset.step = step; // slide 9: step 0 chart only, last step the votes
  if (steps === 1 || step === steps - 1) replayBars(sec);
}

const backendP = createBackend();
const slides = await loadSlides();
let status = {};
const show = createShow({
  slides, backendP,
  onChange: (st) => { status = st; render(st.index, st.step || 0); title(); },
});
function title() {
  document.title = `Screen · ${current + 1}/${sections.length}${status.synced ? ' · following the speakers' : ' · not synced'}`;
}
// Before the database answers, show the slide in the address bar (…/#6), or the cover.
render(Math.max(0, Math.min(sections.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1)));

// Full screen by default: browsers only allow it after a click or key press,
// so the first one turns it on. P (or F) turns it on and off.
const hint = document.getElementById('fsHint');
const isFull = () => !!document.fullscreenElement;
const goFull = () => document.documentElement.requestFullscreen?.().catch(() => {});
const toggleFull = () => (isFull() ? document.exitFullscreen() : goFull());
let autoFull = true;
const showHint = () => { hint.hidden = isFull() || !document.fullscreenEnabled; };
document.addEventListener('fullscreenchange', showHint); showHint();
addEventListener('pointerdown', () => { if (autoFull && !isFull()) goFull(); autoFull = false; });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'p' || k === 'P' || k === 'f' || k === 'F') { autoFull = false; toggleFull(); e.preventDefault(); return; }
  if (autoFull && !isFull() && k !== 'Escape') goFull();
  autoFull = false;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) show.next();
  else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) show.prev();
  else return;
  e.preventDefault();
});

// Hide the mouse pointer when it is still.
let idle;
addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2000); });

watchResults(backendP, ({ results, state }) => paint(stage, { results, open: state.open || {} }));
