// Which slide is showing, shared by the screen (screen.html), the speaker view
// and the control panel, on any number of computers.
//
// The slide lives in Firebase (state/slide), so a speaker in one city moves
// the screen shared from another. A browser can move it once it is unlocked
// with the presenter key (control.html). Windows of the same browser also sync
// directly, so one laptop still works if the database is unreachable.
import { createBackend } from './backend.js';
import { VOTES } from './votes.js';
import { settings } from './shared.js';

const channel = new BroadcastChannel('novo-show');

function headline(s) {
  const h = s.querySelector('h1,h2')?.cloneNode(true);
  if (!h) return s.id;
  h.querySelectorAll('br').forEach((b) => b.replaceWith(' '));
  return h.textContent.replace(/\s+/g, ' ').trim();
}

// Slide list read from screen.html: id, title, who opens/closes which vote.
export async function loadSlides(base = '') {
  const html = await (await fetch(base + 'screen.html')).text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return [...doc.querySelectorAll('#stage > section')].map((s, i) => ({
    n: i + 1, id: s.id, el: s,
    title: headline(s),
    vote: s.dataset.vote || null,
    closeVotes: 'closeVotes' in s.dataset,
    notes: s.querySelector('aside')?.textContent.trim() || '',
    steps: Number(s.dataset.steps) || 1, // build steps: clicks before Next leaves the slide
    nextLabel: s.dataset.next || null, // Next button before the last step
    nextWhat: s.dataset.nextWhat || null, // "next" preview line before the last step
    stepNotes: s.dataset.stepNotes ? s.dataset.stepNotes.split('|') : null,
    auto: Number(s.dataset.auto) * 1000 || 0, // step 0 moves on by itself after this many ms (slide 6 card)
  }));
}

// What the votes should be when slide `slide` appears (with auto mode on).
export function voteChangesFor(slide) {
  if (!slide || !settings.auto) return {};
  if (slide.vote) return Object.fromEntries(VOTES.map((v) => [v.id, v.id === slide.vote]));
  if (slide.closeVotes) return Object.fromEntries(VOTES.map((v) => [v.id, false]));
  return {};
}

export function fmt(ms, sign = false) {
  const neg = ms < 0; ms = Math.abs(ms);
  const s = Math.floor(ms / 1000);
  return (neg ? '−' : sign ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// createShow({ slides, onChange }) → controller
// onChange({ index, at, talk, admin, synced, error })
// isolated: true = practice alone. Nothing is shared: no database, no other windows.
export function createShow({ slides, onChange, backendP = createBackend(), isolated = false }) {
  let backend = null, admin = isolated, offset = 0;
  let index = 0, step = 0, at = Date.now(), talk = null, synced = isolated, error = null, remote = false;
  const emit = () => { armAuto(); onChange?.({ index, step, at, talk, admin, synced, error, backend, isolated }); };

  // Auto step (slide 6's Mette card): step 0 moves to step 1 by itself
  // `auto` ms after the slide appeared. Every window counts from the same
  // shared `at`, so they all move together; unlocked ones also write it
  // (same value from each, so it doesn't matter who is first). Going Back to
  // the card later does not bounce: only fires close to the deadline.
  const AUTO_GRACE = 1500;
  let autoTimer = null, autoDone = null, autoFiredAt = 0; // autoDone: the slide visit (index:at) that already moved on
  const autoDue = () => {
    const s = slides[index];
    if (autoDone === index + ':' + at) return null; // went Back to the card: stay there
    return s?.auto && step === 0 && (s.steps || 1) > 1 ? at + s.auto : null;
  };
  function armAuto() {
    clearTimeout(autoTimer); autoTimer = null;
    if (step > 0) autoDone = index + ':' + at;
    const due = autoDue(); if (due == null) return;
    const wait = due - now();
    if (wait < -AUTO_GRACE) return;
    const i = index, a = at;
    autoTimer = setTimeout(() => {
      if (index !== i || at !== a || step !== 0) return;
      autoDone = i + ':' + a; autoFiredAt = Date.now();
      if (admin || isolated) goTo(i, 1); else { step = 1; emit(); }
    }, Math.max(0, wait));
  }
  const post = (m) => { if (!isolated) channel.postMessage(m); };
  if (isolated) backendP = new Promise(() => {});

  if (!isolated) channel.onmessage = (e) => {
    const m = e.data || {};
    if (m.type === 'slide' && (!remote || !synced)) { index = m.index; step = m.step || 0; at = m.at; emit(); }
    if (m.type === 'talk' && !synced) { talk = m.talk; emit(); }
    if (m.type === 'admin') refreshAdmin();
  };

  async function refreshAdmin() { if (backend) { admin = await backend.isAdmin(); emit(); } }

  backendP.then((b) => {
    backend = b;
    b.onClockOffset?.((o) => { offset = o; });
    b.onShow((sh) => {
      if (sh.error) { error = 'Slide sync is blocked: publish the new database rules (README, step 3).'; emit(); return; }
      remote = true; synced = true; error = null;
      if (sh.slide && typeof sh.slide.i === 'number') { index = Math.min(sh.slide.i, slides.length - 1); step = sh.slide.step || 0; at = sh.slide.at; }
      talk = sh.talk || null;
      emit();
    });
    refreshAdmin();
  }).catch((e) => { error = 'No connection to the database: this browser only.'; console.warn(e); emit(); });

  const now = () => Date.now() + offset;

  async function goTo(i, toStep = 0) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    toStep = Math.max(0, Math.min((slides[i].steps || 1) - 1, toStep));
    const sameSlide = i === index;
    const t = sameSlide ? at : now(); // a build step keeps the slide clock running
    // Start the talk clock when the talk moves past the cover, if nobody did.
    if (!talk && i > 0 && index === 0) setTalk({ start: now() });
    const changes = sameSlide ? {} : voteChangesFor(slides[i]);
    index = i; step = toStep; at = t; emit();
    post({ type: 'slide', index: i, step: toStep, at: t });
    if (backend && admin) {
      try { await backend.showSlide(i, changes, toStep, t); error = null; }
      catch (e) {
        console.warn(e);
        error = 'Could not move the shared screen. Publish the new database rules (README, step 3).';
        // Older rules: still open/close votes on their own.
        if (Object.keys(changes).length) backend.setOpen(changes).catch(() => {});
        emit();
      }
    } else if (backend && !admin && !isolated) {
      error = 'This browser is not unlocked: it moves only its own windows. Unlock it in the control panel.';
      emit();
    }
  }

  async function setTalk(t) {
    talk = t; emit();
    post({ type: 'talk', talk: t });
    if (backend && admin) await backend.setTalk(t).catch((e) => { console.warn(e); });
  }
  const talkElapsed = () => !talk ? 0 : (talk.stop ?? now()) - talk.start;
  // ready (not started) · running · paused
  const talkState = () => !talk ? 'ready' : talk.stop != null ? 'paused' : 'running';

  // Prepare to start: clock back to 0:00 (it starts on the first Next), the
  // cover on screen, and a fresh vote round with every vote closed.
  async function prepare() {
    await setTalk(null);
    await goTo(0);
    if (backend && admin && !isolated) await backend.reset().catch((e) => console.warn(e));
  }

  return {
    goTo,
    // Next shows the slide's next build step first (slide 9: the votes), then the next slide.
    // A Next pressed just as the card moved on by itself was meant for the
    // card: swallow it, so it doesn't skip the slide (Ariel, 19 Dec).
    next: () => {
      if (Date.now() - autoFiredAt < 1000) return;
      return step < (slides[index].steps || 1) - 1 ? goTo(index, step + 1) : goTo(index + 1);
    },
    prev: () => (step > 0 ? goTo(index, step - 1) : goTo(index - 1, (slides[index - 1]?.steps || 1) - 1)),
    get index() { return index; }, get step() { return step; }, get admin() { return admin; }, now, refreshAdmin,
    get backend() { return backend; },
    talkElapsed,
    // The slide clock runs only while the talk clock runs: 0:00 before Start,
    // frozen while paused.
    slideElapsed: () => !talk ? 0 : Math.max(0, (talk.stop ?? now()) - Math.max(at, talk.start)),
    startTalk: () => setTalk({ start: now() }),
    pauseTalk: () => talk && talk.stop == null && setTalk({ start: talk.start, stop: now() }),
    resumeTalk: () => talk && talk.stop != null && setTalk({ start: now() - (talk.stop - talk.start) }),
    resetTalk: () => setTalk(null),
    prepare, talkState,
    get talk() { return talk; },
    // ms until the card moves on by itself, or null
    autoLeft: () => { const d = autoDue(); if (d == null) return null; const l = d - now(); return l < -AUTO_GRACE ? null : Math.max(0, l); },
  };
}
