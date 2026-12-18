// Copies the slides of the Claude Slides deck into this app.
//
//   node tools/import-deck.mjs [deck-src]
//
// deck-src/ holds what the Slides artifact is made of: deck.json (slide order),
// deck.css and slides/<id>.html. The script writes:
//   - css/slides.css  (deck.css, unchanged)
//   - screen.html     (the slides, between the SLIDES markers)
// and on the way:
//   - points /_blob/<id> pictures at img/ (tools/blobs.json; a new picture
//     needs a line there and its file in img/)
//   - swaps the deck's fixed QR codes for live ones (.qrslot)
//   - marks which slide opens, closes and shows which vote (VOTES below)
//   - turns the "__%" placeholders into live vote numbers
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] || join(root, 'deck-src');
const blobs = JSON.parse(readFileSync(join(root, 'tools/blobs.json'), 'utf8'));

// What each slide does with the votes. Edit here when votes move.
//   open:    opens this vote (and closes the others) when the slide appears
//   close:   closes every vote when the slide appears
//   results: the votes whose "__%" placeholders this slide fills, in order
const VOTES = {
  // steps: build steps (clicks before Next leaves the slide); next: the Next
  // button's label before the last step; what: the "next" preview line;
  // note: what the control panel says at each step.
  't1-cut': { open: 'v1', steps: 2, auto: 10, next: 'Show the slide →', what: 'Same slide: the slide itself', note: ['"Now you are Mette" card: shows the slide after 10 s or on Next', 'slide shown'] }, // step 0: Mette card (vote 1 already open)
  't2-office': { open: 'v2' },
  't3-leaders': { open: 'v3' },
  'cost': { close: true, results: ['v1', 'v2', 'v3'], steps: 2, next: 'Show the votes →', what: 'Same slide: the votes come in', note: ['votes hidden: Next shows them', 'votes shown'] }, // step 0: chart only; click: votes come in
  'r2-recs': { open: 'v4' },
  'r5-close': { close: true, results: ['v2', 'v4'] }, // Ariel 19 Dec: vote 2 vs vote 4 (was 1 vs 4)
};

const deck = JSON.parse(readFileSync(join(src, 'deck.json'), 'utf8'));
writeFileSync(join(root, 'css/slides.css'), scopeCss(readFileSync(join(src, 'deck.css'), 'utf8')));

// The deck's CSS uses short class names (.card, .vote, .head…). Scope every
// rule to the slides, so it can't restyle the speaker view or control panel.
function scopeCss(css) {
  const scope = ':is(#stage, .frame)';
  return '/* Generated from the deck\'s CSS by tools/import-deck.mjs. Do not edit. */\n' +
    css.replace(/(^|})\s*([^{}@]+)\{/g, (m, end, sel) => {
      const out = sel.split(',').map((x) => {
        x = x.trim();
        if (x === ':root') return scope;
        if (/^section\b/.test(x)) return `${scope} > ${x}`;
        return `${scope} ${x}`;
      }).join(',');
      return `${end}\n${out}{`;
    });
}

const missing = new Set();
const out = deck.order.map((id) => {
  let h = readFileSync(join(src, 'slides', id + '.html'), 'utf8').trim();
  h = h.replace(/\/_blob\/([0-9a-f]+)/g, (m, b) => {
    if (!blobs[b]) { missing.add(b); return m; }
    if (!existsSync(join(root, blobs[b]))) missing.add(b + ' (' + blobs[b] + ' not in repo)');
    return blobs[b];
  });
  h = h.replace(/<svg viewBox="-2 -2 33 33"[\s\S]*?<\/svg>/g, '<span class="qrslot"></span>');
  const v = VOTES[id] || {};
  const attrs = [];
  if (v.open) attrs.push(`data-vote="${v.open}"`);
  if (v.close) attrs.push('data-close-votes');
  if (v.steps) attrs.push(`data-steps="${v.steps}"`);
  const q = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  if (v.auto) attrs.push(`data-auto="${v.auto}"`);
  if (v.next) attrs.push(`data-next="${q(v.next)}"`);
  if (v.what) attrs.push(`data-next-what="${q(v.what)}"`);
  if (v.note) attrs.push(`data-step-notes="${q(v.note.join('|'))}"`);
  h = h.replace(/^<section\b/, `<section ${attrs.join(' ')}`.trimEnd());
  if (v.open) h = h.replace(/class="mvote qr"/, `class="mvote qr" data-vote="${v.open}"`);
  if (v.results) {
    let i = 0;
    h = h.replace(/__%/g, () => `<span data-pct="${v.results[i++]}">–</span>`);
    let j = 0;
    h = h.replace(/<div class="vcol"><\/div>/g, () => `<div class="vcol" data-bar="${v.results[j++]}"><i></i></div>`);
    if (i !== v.results.length) console.warn(`! ${id}: ${i} "__%" placeholders for ${v.results.length} votes`);
  }
  // App-only addition (Ariel, 18 Dec): a live QR on the cover, so people can
  // join the vote before it starts. Kept here so it survives every import.
  if (id === 'g1-cover') h = h.replace(/<aside>/, '<div class="cvqr"><div class="qb"><span class="qrslot"></span></div><p><b>SCAN TO VOTE</b>Join now: four quick votes on Mette</p></div>\n<aside>');
  // App-only addition (Ariel, 18 Dec): before slide 6, a card that makes the
  // audience Mette and tells them how to vote. Step 0 of slide 6.
  if (id === 't1-cut') h = h.replace(/<aside>/, '<div class="youmette"><div class="ym-in"><p class="ym-k">YOUR TURN</p><h2>Now you are Mette.</h2><p class="ym-sub">You will vote on the next 3 slides,<br>on your phone or computer.</p><ol class="ym-steps"><li><b>1</b>The cut</li><li><b>2</b>The office rule</li><li><b>3</b>The new leaders</li></ol></div><div class="ym-qr"><div class="qb"><span class="qrslot"></span></div><p><b>SCAN TO VOTE</b>or open the link in the Zoom chat</p></div></div>\n<aside>');
  return h;
}).join('\n\n');

const indexPath = join(root, 'screen.html');
const page = readFileSync(indexPath, 'utf8');
const a = '<!-- SLIDES:START -->', b = '<!-- SLIDES:END -->';
if (!page.includes(a) || !page.includes(b)) throw new Error('screen.html has no SLIDES markers');
writeFileSync(indexPath, page.slice(0, page.indexOf(a) + a.length) + '\n' + out + '\n' + page.slice(page.indexOf(b)));
console.log(`${deck.order.length} slides written to screen.html`);
if (missing.size) { console.warn('! pictures without a file:', [...missing].join(', ')); process.exitCode = 1; }
