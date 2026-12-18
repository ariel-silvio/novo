// Draws the Q&A answers (js/qa.js): in the speaker view as a dialog, and on
// qa.html as a page. Speakers only: the shared screen never shows it.
import { QA, QA_RULE } from './qa.js';
import { PRESENTERS } from './guide.js';

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const who = (w) => (w ? `<span class="qwho" style="--pc:${PRESENTERS[w].color}">${PRESENTERS[w].name}</span>` : '<span class="qwho any">Anyone</span>');

export function drawQA(root) {
  root.innerHTML = `<p class="qrule">${esc(QA_RULE)}</p>
    <div class="qtools"><input id="qFind" type="search" placeholder="Find a word, e.g. AI, severance, 13,000" autocomplete="off">
    <div class="qchips">${QA.map((t, i) => `<button data-t="${i}">${esc(t.theme)}</button>`).join('')}</div></div>
    <div class="qlist">${QA.map((t, i) => `<section class="qtheme" id="qt${i}"><h3>${esc(t.theme)} ${who(t.who)}</h3>
      ${t.items.map((x) => `<details class="qa"><summary>${esc(x.q)}${x.s ? `<span class="qs">slide ${x.s}</span>` : ''}</summary><p>${esc(x.a)}</p></details>`).join('')}
    </section>`).join('')}</div>`;
  const find = root.querySelector('#qFind');
  find.oninput = () => {
    const q = find.value.trim().toLowerCase();
    // Short words match whole words only (so "AI" doesn't hit "said").
    const re = q.length <= 3 ? new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])') : null;
    for (const d of root.querySelectorAll('details.qa')) {
      const t = d.textContent.toLowerCase();
      const hit = !q || (re ? re.test(t) : t.includes(q));
      d.hidden = !hit; d.open = !!q && hit;
    }
    for (const s of root.querySelectorAll('.qtheme')) s.hidden = ![...s.querySelectorAll('details.qa')].some((d) => !d.hidden);
  };
  for (const b of root.querySelectorAll('.qchips button')) b.onclick = () => {
    const sec = root.querySelector('#qt' + b.dataset.t);
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    for (const d of sec.querySelectorAll('details.qa')) d.open = true;
  };
  return find;
}

export function openQA() {
  let dlg = document.querySelector('dialog.qadlg');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'report qadlg';
    dlg.innerHTML = `<div class="rhead"><h2>Q&amp;A answers</h2><span class="muted">Only on this laptop: the screen stays on slide 16.</span><span class="grow"></span><a href="qa.html" target="_blank" rel="noopener">Open as a page</a><button id="closeQA">Close</button></div><div class="qabody"></div>`;
    document.body.append(dlg);
    drawQA(dlg.querySelector('.qabody'));
    dlg.querySelector('#closeQA').onclick = () => dlg.close();
  }
  dlg.showModal();
  dlg.querySelector('#qFind').focus();
}
