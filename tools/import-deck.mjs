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
  't1-cut': { open: 'v1' },
  't2-office': { open: 'v2' },
  't3-leaders': { open: 'v3' },
  'cost': { close: true, results: ['v1', 'v2', 'v3'], steps: 2 }, // step 0: chart only; click: votes come in
  'r2-recs': { open: 'v4' },
  'r5-close': { close: true, results: ['v1', 'v4'] },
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
  return h;
}).join('\n\n');

const indexPath = join(root, 'screen.html');
const page = readFileSync(indexPath, 'utf8');
const a = '<!-- SLIDES:START -->', b = '<!-- SLIDES:END -->';
if (!page.includes(a) || !page.includes(b)) throw new Error('screen.html has no SLIDES markers');
writeFileSync(indexPath, page.slice(0, page.indexOf(a) + a.length) + '\n' + out + '\n' + page.slice(page.indexOf(b)));
console.log(`${deck.order.length} slides written to screen.html`);
if (missing.size) { console.warn('! pictures without a file:', [...missing].join(', ')); process.exitCode = 1; }
