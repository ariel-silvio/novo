import { createBackend } from './backend.js';
import { VOTES, stayShare, total } from './votes.js';
import { channel, votePageUrl, prettyLink, qrSvg, settings, watchResults } from './shared.js';

const stage = document.getElementById('stage');
const slides = [...stage.querySelectorAll(':scope > section')];
let current = -1;

// ── scaling ──
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit); fit();

// ── vote badges ──
const link = votePageUrl();
const qr = qrSvg(link);
const voteById = Object.fromEntries(VOTES.map((v) => [v.id, v]));
for (const el of document.querySelectorAll('.vote[data-vote]')) {
  const v = voteById[el.dataset.vote];
  el.innerHTML = `<div class="qr">${qr}</div><div class="vt">
    <div class="head"><div class="dot"></div><p><span class="st">${v.label.toUpperCase()}</span> · ${v.question}</p></div>
    <p class="link">${prettyLink(link)}</p>
    <p class="count">0 votes</p></div>`;
}

for (const el of document.querySelectorAll('.join')) {
  el.querySelector('.qr').innerHTML = qr;
  el.querySelector('.link').textContent = prettyLink(link);
}

// ── navigation ──
function show(i, { broadcast = true } = {}) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  if (i === current) return;
  const forward = i > current;
  slides[current]?.classList.remove('active');
  current = i;
  slides[i].classList.add('active');
  history.replaceState(null, '', '#' + (i + 1));
  if (broadcast) channel.postMessage({ type: 'slide', index: i });
  autoVotes(slides[i], forward);
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) show(current + 1);
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) show(current - 1);
  else if (k === 'Home') show(0);
  else if (k === 'End') show(slides.length - 1);
  else if (k === 'f' || k === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else if (k === 'p' || k === 'P') window.open('presenter.html' + location.search, 'novo-presenter', 'width=1200,height=800');
  else return;
  e.preventDefault();
});
stage.addEventListener('click', (e) => { if (!e.target.closest('a')) show(current + 1); });
channel.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'goto') show(m.index);
  if (m.type === 'hello') channel.postMessage({ type: 'slide', index: current });
  if (m.type === 'admin') checkAdmin();
});
setTimeout(() => document.getElementById('hint').style.opacity = 0, 5000);

// ── auto open/close votes as slides change ──
const backendP = createBackend();
let backend = null, admin = false;
async function checkAdmin() { if (backend) admin = await backend.isAdmin(); }
backendP.then(async (b) => { backend = b; await checkAdmin(); autoVotes(slides[current], true); }).catch(() => {});

function autoVotes(slide, forward) {
  if (!backend || !admin || !settings.auto || !slide) return;
  const changes = {};
  if (slide.dataset.vote) {
    for (const v of VOTES) changes[v.id] = v.id === slide.dataset.vote;
  } else if ('closeVotes' in slide.dataset) {
    for (const v of VOTES) changes[v.id] = false;
  } else return;
  backend.setOpen(changes).catch((err) => console.warn('Could not change votes:', err));
}

// ── live results ──
watchResults(backendP, ({ results, source, label, state }) => {
  for (const el of document.querySelectorAll('.vote[data-vote]')) {
    const id = el.dataset.vote, open = !!state.open?.[id];
    const v = voteById[id];
    el.classList.toggle('is-open', open);
    el.classList.toggle('is-closed', !open);
    el.querySelector('.st').textContent = `${v.label.toUpperCase()} ${open ? 'OPEN' : 'CLOSED'}`;
    const n = total(results[id]);
    el.querySelector('.count').textContent = `${n} vote${n === 1 ? '' : 's'}`;
  }
  drawChart(results);
  for (const el of document.querySelectorAll('[data-pct]')) {
    const p = stayShare(results[el.dataset.pct]);
    el.textContent = p == null ? '–' : p + '%';
  }
  const n = VOTES.slice(0, 3).map((v) => total(results[v.id]));
  document.getElementById('src-label').textContent =
    source === 'live' ? `Live results · ${n.join(' / ')} votes` : `${label} · ${n.join(' / ')} votes`;
});

function drawChart(results) {
  const xs = [220, 830, 1440], y = (p) => 480 - p * 3.9;
  const pts = VOTES.slice(0, 3).map((v, i) => ({ x: xs[i], p: stayShare(results[v.id]), v }));
  const known = pts.filter((p) => p.p != null);
  const ink = '#161B26';
  let s = `<line x1="120" y1="480" x2="1560" y2="480" stroke="${ink}" stroke-width="3"/>`;
  pts.forEach((p, i) => {
    const anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle';
    const tx = i === 0 ? 120 : i === 2 ? 1560 : p.x;
    s += `<text x="${tx}" y="530" font-family="JetBrains Mono, monospace" font-size="24" fill="${ink}" text-anchor="${anchor}">${p.v.label} · ${p.v.short}</text>`;
  });
  if (known.length > 1) s += `<polyline points="${known.map((p) => `${p.x},${y(p.p)}`).join(' ')}" fill="none" stroke="${ink}" stroke-width="8" stroke-linejoin="round"/>`;
  for (const p of pts) {
    if (p.p == null) {
      s += `<circle cx="${p.x}" cy="${y(0) - 4}" r="14" fill="none" stroke="${ink}" stroke-width="3" stroke-dasharray="6 6"/>`;
      continue;
    }
    s += `<circle cx="${p.x}" cy="${y(p.p)}" r="18" fill="${ink}"/>`;
    s += `<text x="${p.x}" y="${y(p.p) - 40}" font-family="Space Grotesk, Arial, sans-serif" font-size="56" font-weight="700" fill="${ink}" text-anchor="middle">${p.p}%${p === pts[0] ? ' stay' : ''}</text>`;
  }
  document.getElementById('chart').innerHTML = s;
}

show(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1));
