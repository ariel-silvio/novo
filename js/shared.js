// Shared between the deck (screen.html) and the presenter window (presenter.html).
import { voteLink } from './config.js';
import { total } from './votes.js';
import qrcode from '../vendor/qrcode.js';

export const channel = new BroadcastChannel('novo-deck');

export function votePageUrl() {
  return voteLink || new URL('v/', new URL('..', import.meta.url)).href;
}
export function prettyLink(url) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
// QR code as an SVG that fills its box: deep blue on white, quiet zone of 2.
export function qrSvg(text, { color = '#0A0E7A', bg = '#FFFFFF', margin = 2 } = {}) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg viewBox="${-margin} ${-margin} ${n + 2 * margin} ${n + 2 * margin}" style="width:100%;height:100%;display:block" shape-rendering="crispEdges" role="img" aria-label="QR code: ${text}"><rect x="${-margin}" y="${-margin}" width="${n + 2 * margin}" height="${n + 2 * margin}" fill="${bg}"/><path d="${d}" fill="${color}"/></svg>`;
}

// Settings the presenter window changes and the deck follows.
export const settings = {
  get source() { return localStorage.getItem('novo-source') || 'auto'; }, // auto | live | recorded
  set source(v) { localStorage.setItem('novo-source', v); channel.postMessage({ type: 'settings' }); },
  get auto() { return localStorage.getItem('novo-auto') !== 'off'; },
  set auto(v) { localStorage.setItem('novo-auto', v ? 'on' : 'off'); channel.postMessage({ type: 'settings' }); },
};

const OFFLINE_AFTER_MS = 6000;

// Watches live results and decides what to show.
// onChange({ results, source: 'live'|'cached'|'recorded', label, connected, state })
export function watchResults(backendPromise, onChange) {
  let backend = null, connected = false, offline = false, offlineTimer = null;
  let state = { round: null, open: {} }, live = {}, liveLoaded = false, unsubResults = null;
  let recorded = null;

  const cached = () => { try { return JSON.parse(localStorage.getItem('novo-last-live')); } catch { return null; } };
  const anyVotes = (r) => Object.values(r || {}).some((x) => total(x) > 0);

  function emit() {
    const mode = settings.source;
    let out;
    const liveOk = backend && !offline && liveLoaded;
    if (mode === 'recorded' || (mode === 'auto' && !liveOk && !anyVotes(cached()?.results))) {
      out = { results: recorded?.results || {}, source: 'recorded', label: recorded?.label || 'Recorded results' };
    } else if (mode === 'live' || liveOk) {
      out = { results: live, source: 'live', label: 'Live results' };
    } else {
      const c = cached();
      out = { results: c.results, source: 'cached', label: `Last live results, saved ${new Date(c.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` };
    }
    onChange({ ...out, connected: !!backend && connected, offline, state, backend });
  }

  fetch(new URL('../data/recorded.json', import.meta.url)).then((r) => r.json())
    .then((j) => { recorded = j; emit(); }).catch(() => {});
  channel.addEventListener('message', (e) => { if (e.data?.type === 'settings') emit(); });
  window.addEventListener('storage', (e) => { if (e.key?.startsWith('novo-')) emit(); });

  offlineTimer = setTimeout(() => { offline = true; emit(); }, OFFLINE_AFTER_MS);
  backendPromise.then((b) => {
    backend = b;
    b.onConnection((ok) => {
      connected = ok;
      clearTimeout(offlineTimer);
      if (ok) offline = false;
      else offlineTimer = setTimeout(() => { offline = true; emit(); }, OFFLINE_AFTER_MS);
      emit();
    });
    b.onState((s) => {
      const roundChanged = s.round !== state.round;
      state = s;
      if (roundChanged) {
        unsubResults?.();
        live = {}; liveLoaded = !s.round;
        if (s.round) unsubResults = b.onResults(s.round, (r) => {
          live = r; liveLoaded = true;
          if (anyVotes(r)) localStorage.setItem('novo-last-live', JSON.stringify({ round: s.round, results: r, at: Date.now() }));
          emit();
        });
      }
      emit();
    });
  }).catch((err) => {
    console.warn('Backend unavailable, showing recorded results:', err);
    offline = true; clearTimeout(offlineTimer); emit();
  });
  emit();
}
