// Timing recorder for rehearsals (and the real talk): how long each slide
// actually took, against the plan in js/guide.js. Kept in this browser
// (localStorage). A run ends when the clock is reset ("Prepare to start").
import { fmt } from './show.js';

const MAX_RUNS = 8;

export function createRecorder({ slides, plan, presenters, key }) {
  const CUR = `novo-run-${key}`, HIST = `novo-runs-${key}`;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  let run = load(CUR, null), last = null;

  const save = () => localStorage.setItem(CUR, JSON.stringify(run));
  const history = () => load(HIST, []);

  function finish() {
    if (run && total(run) > 20000) {
      const h = [run, ...history()].slice(0, MAX_RUNS);
      localStorage.setItem(HIST, JSON.stringify(h));
    }
    run = null; last = null; localStorage.removeItem(CUR);
  }

  // Call often (every tick) with the slide on screen, talk elapsed (ms) and state.
  function update(index, te, state) {
    if (state === 'ready') { if (run) finish(); return; }
    if (last && te < last.te - 2000) finish(); // clock went back: a new run
    if (state === 'paused') { last = null; return; }
    if (!run) run = { at: Date.now(), ms: {} };
    if (last && last.i === index) run.ms[index] = (run.ms[index] || 0) + (te - last.te);
    else if (last) run.ms[last.i] = (run.ms[last.i] || 0) + (te - last.te); // time up to the slide change
    last = { i: index, te };
    run.end = te; save();
  }

  const total = (r) => Object.values(r?.ms || {}).reduce((a, b) => a + b, 0);

  // Report as rows, for the table and the text copy.
  function report(r) {
    const rows = slides.map((s, i) => {
      const actual = r?.ms?.[i] || 0, planned = (plan[i].secs || 0) * 1000;
      return { n: s.n, title: s.title, who: plan[i].who, planned, actual, diff: actual - planned };
    });
    const by = {};
    for (const x of rows) {
      const b = (by[x.who] ||= { who: x.who, planned: 0, actual: 0 });
      b.planned += x.planned; b.actual += x.actual;
    }
    const people = Object.values(by).map((b) => ({ ...b, diff: b.actual - b.planned }));
    const planned = rows.reduce((a, x) => a + x.planned, 0), actual = rows.reduce((a, x) => a + x.actual, 0);
    return { rows, people, planned, actual, diff: actual - planned };
  }

  const name = (w) => presenters[w]?.name || '–';
  function asText(r, label) {
    const rep = report(r);
    const line = (a, b, c, d) => `${a.padEnd(46)} ${b.padStart(6)} ${c.padStart(6)} ${d.padStart(6)}`;
    const out = [label, '', line('Slide', 'Plan', 'Actual', '±')];
    for (const x of rep.rows) out.push(line(`${x.n}. ${x.title}`.slice(0, 46), fmt(x.planned), x.actual ? fmt(x.actual) : '–', x.actual ? fmt(x.diff, true) : ''));
    out.push('');
    for (const p of rep.people) out.push(line(name(p.who), fmt(p.planned), fmt(p.actual), fmt(p.diff, true)));
    out.push(line('Total', fmt(rep.planned), fmt(rep.actual), fmt(rep.diff, true)));
    return out.join('\n');
  }

  return { update, finish, report, asText, history, get current() { return run; }, name };
}

// The report dialog. Opens over the speaker view.
export function openReport(rec, { presenters }) {
  const runs = [...(rec.current ? [{ ...rec.current, live: true }] : []), ...rec.history()];
  const dlg = document.createElement('dialog');
  dlg.className = 'report';
  const label = (r) => `${r.live ? 'This run' : 'Run'} · ${new Date(r.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;
  dlg.innerHTML = `<div class="rhead"><h2>Timing report</h2>
    <select id="runSel">${runs.map((r, i) => `<option value="${i}">${label(r)}</option>`).join('') || '<option>No runs yet</option>'}</select>
    <span class="grow"></span><button id="copyRep">Copy as text</button><button id="closeRep">Close</button></div>
    <p class="muted">Time each slide was on screen while the talk clock ran, against the plan. A run ends when someone presses “Prepare to start”. Kept on this laptop only.</p>
    <div id="repBody"></div>`;
  document.body.append(dlg);
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cls = (d, planned) => Math.abs(d) < Math.max(5000, planned * 0.15) ? 'ok' : d > 0 ? 'late' : 'early';
  function draw() {
    const r = runs[Number(dlg.querySelector('#runSel').value)];
    if (!r) { dlg.querySelector('#repBody').innerHTML = '<p>No timed run yet. Start the talk clock (or click Next on slide 1) and go through the slides.</p>'; return; }
    const rep = rec.report(r);
    dlg.querySelector('#repBody').innerHTML = `<table><thead><tr><th>Slide</th><th>Who</th><th>Plan</th><th>Actual</th><th>±</th></tr></thead><tbody>
      ${rep.rows.map((x) => `<tr><td>${x.n}. ${esc(x.title)}</td><td><span class="who" style="--pc:${presenters[x.who]?.color}">${rec.name(x.who)}</span></td><td>${fmt(x.planned)}</td><td>${x.actual ? fmt(x.actual) : '–'}</td><td class="${x.actual ? cls(x.diff, x.planned) : ''}">${x.actual ? fmt(x.diff, true) : ''}</td></tr>`).join('')}
      </tbody><tbody class="sum">
      ${rep.people.map((p) => `<tr><td colspan="2"><b>${rec.name(p.who)}</b></td><td>${fmt(p.planned)}</td><td>${fmt(p.actual)}</td><td class="${cls(p.diff, p.planned)}">${fmt(p.diff, true)}</td></tr>`).join('')}
      <tr><td colspan="2"><b>Total</b></td><td>${fmt(rep.planned)}</td><td>${fmt(rep.actual)}</td><td class="${cls(rep.diff, rep.planned)}">${fmt(rep.diff, true)}</td></tr>
      </tbody></table>`;
  }
  dlg.querySelector('#runSel').onchange = draw;
  dlg.querySelector('#closeRep').onclick = () => dlg.close();
  dlg.querySelector('#copyRep').onclick = async (e) => {
    const r = runs[Number(dlg.querySelector('#runSel').value)];
    if (!r) return;
    await navigator.clipboard.writeText(rec.asText(r, 'Grow, Cut, Rebuild · ' + label(r))).catch(() => {});
    e.target.textContent = 'Copied';
  };
  dlg.addEventListener('close', () => dlg.remove());
  draw(); dlg.showModal();
}
