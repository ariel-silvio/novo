// Fills the live parts of the slides: QR codes, vote badges, results.
// Used by the screen and by the slide previews in the speaker view.
import { VOTES, stayShare, total } from './votes.js';
import { votePageUrl, qrSvg } from './shared.js';

const byId = Object.fromEntries(VOTES.map((v) => [v.id, v]));
let qr = null;

export function decorate(root) {
  qr ||= qrSvg(votePageUrl());
  for (const el of root.querySelectorAll('.qrslot')) el.innerHTML = qr;
}

// Claude Slides shrinks the words of a text box that has a fixed height until
// they fit it. Do the same here, so a box sized in the editor looks the same.
export function fitText(root) {
  for (const el of root.querySelectorAll('h1[style*="height"],h2[style*="height"],p[style*="height"]')) {
    const sec = el.closest('section');
    const hidden = getComputedStyle(sec).display === 'none';
    if (hidden) sec.style.display = 'block';
    const h = parseFloat(el.style.height);
    let size = parseFloat(getComputedStyle(el).fontSize);
    el.style.overflow = 'visible';
    for (let k = 0; k < 80 && el.scrollHeight > h + 1 && size > 12; k++) { size -= 2; el.style.fontSize = size + 'px'; }
    if (hidden) sec.style.display = '';
  }
}

// results: {v1:{stay,leave}}, open: {v1:true}
export function paint(root, { results = {}, open = {} }) {
  for (const el of root.querySelectorAll('.mvote[data-vote]')) {
    const id = el.dataset.vote, v = byId[id], isOpen = !!open[id], n = total(results[id]);
    el.classList.toggle('is-open', isOpen);
    el.classList.toggle('is-closed', !isOpen);
    const head = el.querySelector('.qt2 span');
    if (head) head.textContent = `${v.label.toUpperCase()} · ${isOpen ? 'SCAN TO VOTE' : 'CLOSED'} · ${n} VOTE${n === 1 ? '' : 'S'}`;
  }
  for (const el of root.querySelectorAll('[data-pct]')) {
    const p = stayShare(results[el.dataset.pct]);
    el.textContent = p == null ? '–' : p + '%';
  }
  for (const el of root.querySelectorAll('[data-bar]')) {
    const p = stayShare(results[el.dataset.bar]);
    el.classList.toggle('has', p != null);
    el.dataset.p = p ?? 0;
    const sec = el.closest('section');
    // Bars grow when their slide is on screen (see screen.js); previews show them at once.
    if (!sec?.parentElement?.id || sec.classList.contains('active')) el.firstElementChild.style.height = (p ?? 0) + '%';
  }
}

// Reset bars on a slide so they grow again when it appears.
export function replayBars(section) {
  const bars = [...section.querySelectorAll('[data-bar]')];
  bars.forEach((b) => { b.firstElementChild.style.height = '0%'; });
  requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b) => { b.firstElementChild.style.height = (b.dataset.p || 0) + '%'; })));
}
