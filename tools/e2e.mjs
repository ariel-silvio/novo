import { chromium, devices } from 'playwright';
const BASE = 'http://127.0.0.1:8080/';
const EMU = '?emulator=127.0.0.1:9000,127.0.0.1:9099';
const out = process.env.SHOTS || '/tmp/';
const browser = await chromium.launch();
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else log('ok', m); };

const admin = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const errs = [];
const pres = await admin.newPage(); pres.on('pageerror', (e) => errs.push('pres ' + e.message));
pres.on('dialog', (d) => { errs.push('dialog ' + d.message()); d.dismiss(); });
await pres.goto(BASE + 'presenter.html' + EMU);
await pres.waitForSelector('#adminState.bad', { timeout: 15000 });
assert(true, 'presenter starts view only');
await pres.fill('#key', 'wrong'); await pres.click('#register button');
await pres.waitForFunction(() => document.querySelector('#regMsg').textContent.includes('not accepted'));
assert(true, 'wrong key rejected');
await pres.fill('#key', 'testkey123'); await pres.click('#register button');
await pres.waitForSelector('#adminState.ok', { timeout: 10000 });
assert(true, 'right key unlocks');

const deck = await admin.newPage(); deck.on('pageerror', (e) => errs.push('deck ' + e.message));
await deck.setViewportSize({ width: 1920, height: 1080 });
await deck.goto(BASE + 'index.html' + EMU + '#1');
await deck.waitForTimeout(3000);
await pres.waitForFunction(() => document.querySelector('#title').textContent.length > 0 && !document.querySelector('#title').textContent.includes('Open the deck'));
assert(true, 'presenter follows deck');

const go = async (n) => { for (let i = 0; i < n; i++) { await pres.click('#next'); await deck.waitForTimeout(250); } };
const voters = [];
for (let i = 0; i < 5; i++) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('voter ' + e.message));
  await p.goto(BASE + 'v/' + EMU);
  voters.push(p);
}
await voters[0].waitForSelector('.status');
await voters[0].screenshot({ path: out + 'phone-waiting.png' });

const plan = { v1: 'SSSSL', v2: 'SSSLL', v3: 'SLLLL', v4: 'SSSSL' };
const castAll = async (vid) => {
  for (let i = 0; i < 5; i++) {
    const p = voters[i];
    await p.waitForSelector(`.vote[data-id=${vid}] button.stay`, { timeout: 10000 });
    await p.click(`.vote[data-id=${vid}] button.${plan[vid][i] === 'S' ? 'stay' : 'leave'}`);
    await p.waitForFunction((v) => document.querySelector(`.vote[data-id=${v}] .msg`)?.textContent.includes('counted'), vid, { timeout: 10000 });
  }
};
await go(3); // slide 4 meet-mette -> v1 opens
await castAll('v1');
await voters[0].screenshot({ path: out + 'phone-voted.png' });
await deck.waitForTimeout(800);
const badge = await deck.textContent('#meet-mette .vote');
assert(badge.includes('5 votes') && badge.includes('OPEN'), 'badge shows open + 5 votes: ' + badge.replace(/\s+/g, ' '));
await deck.screenshot({ path: out + 'deck-meet-mette.png' });

await go(1); await castAll('v2');
// voter 0 changes mind on v2
await voters[0].click('.vote[data-id=v2] button.leave'); await voters[0].waitForTimeout(500);
await go(1); await castAll('v3');
// v1 should be closed now: try voting from devtools path
const closedErr = await voters[1].evaluate(async () => {
  const { createBackend } = await import('/js/backend.js');
  const b = await createBackend();
  const round = await new Promise((r) => b.onState((s) => r(s.round)));
  try { await b.vote(round, 'v1', 'leave'); return 'accepted'; } catch (e) { return 'denied'; }
});
assert(closedErr === 'denied', 'vote on closed vote denied');
const hijack = await voters[1].evaluate(async () => {
  const { createBackend } = await import('/js/backend.js');
  const b = await createBackend();
  try { await b.setOpen({ v1: true }); return 'accepted'; } catch (e) { return 'denied'; }
});
assert(hijack === 'denied', 'non-presenter cannot open votes');
const regHijack = await voters[1].evaluate(async () => {
  const { createBackend } = await import('/js/backend.js');
  const b = await createBackend();
  try { await b.registerAdmin('guess'); return 'accepted'; } catch (e) { return 'denied'; }
});
assert(regHijack === 'denied', 'wrong key cannot register');

await go(1); // your-votes, closes all
await deck.waitForTimeout(1500);
await deck.screenshot({ path: out + 'deck-your-votes.png' });
const chart = await deck.textContent('#chart');
assert(chart.includes('80%') && chart.includes('40%') && chart.includes('20%'), 'chart 80/40/20: ' + chart.replace(/\s+/g, ' '));
await pres.screenshot({ path: out + 'presenter.png' });
await go(4); // redo -> v4
await castAll('v4');
await go(1); await deck.waitForTimeout(1500);
const reveal = await deck.textContent('#reveal');
assert(reveal.includes('80%') , 'reveal: ' + reveal);
await deck.screenshot({ path: out + 'deck-close.png' });
const openAfter = await pres.$$eval('.toggle.on', (b) => b.length);
assert(openAfter === 0, 'all votes closed at the end');

// offline with saved live results (before reset)
const cd0 = await admin.newPage();
await cd0.goto(BASE + 'index.html?emulator=127.0.0.1:9555,127.0.0.1:9099#7');
await cd0.waitForTimeout(8000);
const src0 = await cd0.textContent('#src-label');
assert(src0.includes('Last live'), 'offline deck shows last live results: ' + src0);
await cd0.close();

// reset
await pres.click('#reset'); await pres.click('#reset');
await pres.waitForFunction(() => [...document.querySelectorAll('td.stay')].every((t) => t.textContent === '0'), null, { timeout: 8000 });
assert(true, 'reset zeroes counts');

// fallback: deck with a dead database port, fresh browser -> recorded
const fresh = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const fd = await fresh.newPage();
await fd.goto(BASE + 'index.html?emulator=127.0.0.1:9555,127.0.0.1:9099#7');
await fd.waitForTimeout(8000);
const src = await fd.textContent('#src-label');
assert(src.includes('Example'), 'offline deck shows recorded: ' + src);
await fd.screenshot({ path: out + 'deck-fallback.png' });
// fallback with cache: admin context has last-live cached
const cd = await admin.newPage();
await cd.goto(BASE + 'index.html?emulator=127.0.0.1:9555,127.0.0.1:9099#7');
await cd.waitForTimeout(8000);
const src2 = await cd.textContent('#src-label');
assert(src2.includes('Example'), 'reset clears the saved live results, so offline shows recorded: ' + src2);

console.log('page errors:', errs);
await browser.close();
