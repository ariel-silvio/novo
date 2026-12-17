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

let current = -1;
function render(i) {
  if (i === current) return;
  sections[current]?.classList.remove('active');
  current = i;
  sections[i].classList.add('active');
  replayBars(sections[i]);
  history.replaceState(null, '', '#' + (i + 1));
}

const backendP = createBackend();
const slides = await loadSlides();
let status = {};
const show = createShow({
  slides, backendP,
  onChange: (st) => { status = st; render(st.index); title(); },
});
function title() {
  document.title = `Screen · ${current + 1}/${sections.length}${status.synced ? ' · following the speakers' : ' · not synced'}`;
}
// Before the database answers, show the slide in the address bar (…/#6), or the cover.
render(Math.max(0, Math.min(sections.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1)));

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) show.next();
  else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) show.prev();
  else if (k === 'f' || k === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else return;
  e.preventDefault();
});

// Hide the mouse pointer when it is still.
let idle;
addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2000); });

watchResults(backendP, ({ results, state }) => paint(stage, { results, open: state.open || {} }));
