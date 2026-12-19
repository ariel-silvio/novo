// End-to-end test against the Firebase emulator (see README).
// Three "computers" (browser contexts): a speaker who unlocks and drives,
// the screen (not unlocked) that follows, and voters on phones and laptops.
import { chromium, devices } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:8080/';
const EMU = '?emulator=127.0.0.1:9000,127.0.0.1:9099';
const out = process.env.SHOTS || '/tmp/';
const browser = await chromium.launch();
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else log('ok', m); };
const errs = [];
const watch = (p, n) => { p.on('pageerror', (e) => errs.push(n + ' ' + e.message)); p.on('dialog', (d) => { errs.push('dialog ' + d.message()); d.dismiss(); }); };

// Speaker laptop: control panel to unlock, speaker view to drive.
const sp = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const ctl = await sp.newPage(); watch(ctl, 'control');
await ctl.goto(BASE + 'control.html' + EMU);
await ctl.waitForSelector('#adminState.bad', { timeout: 20000 });
assert(true, 'control panel starts view only');
await ctl.fill('#key', 'wrong'); await ctl.click('#register button');
await ctl.waitForFunction(() => document.querySelector('#regMsg').textContent.includes('not accepted'));
assert(true, 'wrong key rejected');
await ctl.fill('#key', 'testkey123'); await ctl.click('#register button');
await ctl.waitForSelector('#adminState.ok', { timeout: 10000 });
assert(true, 'right key unlocks');
await ctl.click('#reset'); await ctl.click('#reset');
await ctl.waitForTimeout(500);
const spk = await sp.newPage(); watch(spk, 'speaker');
await spk.goto(BASE + 'speaker.html' + EMU);
await spk.waitForFunction(() => document.querySelector('#sync').textContent.includes('controls'), null, { timeout: 15000 });
assert(true, 'speaker view can control the screen');

// The sharing laptop: the screen, never unlocked.
const sc = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const screen = await sc.newPage(); watch(screen, 'screen');
await screen.goto(BASE + 'screen.html' + EMU);
await screen.waitForTimeout(2500);
const onScreen = () => screen.evaluate(() => [...document.querySelectorAll('#stage>section')].findIndex((s) => s.classList.contains('active')) + 1);

// A non-unlocked browser cannot move the slide for everyone.
const denied = await screen.evaluate(async () => {
  const { createBackend } = await import('./js/backend.js');
  const b = await createBackend();
  try { await b.showSlide(9, {}); return false; } catch { return true; }
});
assert(denied, 'a browser without the key cannot move the shared slide');

await spk.click('#dots button[data-i="0"]'); await screen.waitForTimeout(800);
for (let i = 0; i < 5; i++) { await spk.click('#nextBtn'); await spk.waitForTimeout(300); }
await screen.waitForTimeout(1200);
assert(await onScreen() === 6, 'screen on another computer follows the speaker to slide 6');
const card0 = await screen.$eval('section.active .youmette', (e) => getComputedStyle(e).opacity);
const label6 = await spk.textContent('#nextBtn');
await screen.screenshot({ path: out + 'screen-slide6-card.png' });

const voters = [];
for (let i = 0; i < 4; i++) {
  const ctx = await browser.newContext(i < 3 ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage(); watch(p, 'voter' + i);
  await p.goto(BASE + 'v/' + EMU);
  voters.push(p);
}
await voters[0].waitForSelector('button.stay', { timeout: 15000 });
assert(true, 'vote 1 opened with slide 6');
await voters[0].screenshot({ path: out + 'phone-vote1.png' });
const vote = async (picks) => { for (let i = 0; i < picks.length; i++) { await voters[i].waitForSelector('button.' + picks[i]); await voters[i].click('button.' + picks[i]); await voters[i].waitForSelector('.msg.ok'); } };
await vote(['stay', 'stay', 'stay', 'leave']);
await screen.waitForTimeout(800);
const badge = await screen.textContent('section.active .mvote .qt2 span');
assert(badge.includes('4 VOTES'), 'screen badge counts 4 votes: ' + badge);

// Slide 6 moved on by itself from the Mette card (10 s), with nobody clicking.
await screen.waitForFunction(() => getComputedStyle(document.querySelector('section.active .youmette')).opacity === '0', null, { timeout: 15000 });
const step6 = await spk.textContent('#nextBtn');
assert(await onScreen() === 6 && card0 === '1' && /Show the slide → \(\d+\)/.test(label6) && step6.startsWith('Next'), `slide 6: Mette card first ("${label6}"), then the slide by itself (button now "${step6}")`);
await spk.waitForTimeout(1200); // a Next within 1 s of the card moving on is swallowed

await spk.click('#nextBtn');
await voters[0].waitForSelector('.again', { timeout: 10000 });
assert(true, 'phone shows "vote again" when vote 2 opens');
await voters[0].screenshot({ path: out + 'phone-vote2.png' });
await vote(['stay', 'stay', 'leave', 'leave']);
await spk.click('#nextBtn'); await voters[0].waitForTimeout(800);
await vote(['stay', 'leave', 'leave', 'leave']);
await spk.click('#nextBtn'); await screen.waitForTimeout(1500);
const hiddenVotes = await screen.$eval('section.active .vpanel', (e) => getComputedStyle(e).opacity);
await screen.screenshot({ path: out + 'screen-slide9-step0.png' });
await spk.click('#nextBtn'); await screen.waitForTimeout(2200);
const shownVotes = await screen.$eval('section.active .vpanel', (e) => getComputedStyle(e).opacity);
assert(await onScreen() === 9 && hiddenVotes === '0' && shownVotes === '1', `slide 9: chart first, votes after a click (opacity ${hiddenVotes} → ${shownVotes})`);
const pcts = await screen.$$eval('section.active [data-pct]', (e) => e.map((x) => x.textContent));
assert(JSON.stringify(pcts) === '["75%","50%","25%"]', 'slide 9 shows 75% → 50% → 25%: ' + pcts);
await screen.screenshot({ path: out + 'screen-slide9.png' });

await spk.click('#dots button[data-i="12"]'); await voters[0].waitForTimeout(1200);
await vote(['stay', 'stay', 'stay', 'stay']);
await spk.click('#dots button[data-i="15"]'); await screen.waitForTimeout(1500);
const c16 = await screen.$$eval('section.active [data-pct]', (e) => e.map((x) => x.textContent));
assert(JSON.stringify(c16) === '["50%","100%"]', 'slide 16 shows vote 2 → vote 4: ' + c16);
// On slide 16, Next opens the Q&A answers on this laptop only.
const lbl16 = await spk.textContent('#nextBtn');
await spk.click('#nextBtn'); await spk.waitForSelector('dialog.qadlg[open]');
await spk.fill('#qFind', 'AI'); await spk.waitForTimeout(200);
const aiHits = await spk.$$eval('dialog.qadlg details.qa:not([hidden])', (d) => d.length);
await spk.click('#closeQA'); await screen.waitForTimeout(500);
assert(lbl16 === 'Q&A answers' && aiHits >= 1 && aiHits <= 6 && await onScreen() === 16, `slide 16: Next opens the Q&A answers (${aiHits} hits for "AI"), screen stays on 16`);
assert(await voters[0].isVisible('text=Next question soon') || await voters[0].isVisible('text=Thanks'), 'phones wait after the last vote closes');
const talk = await spk.textContent('#totalPlan');
assert(!talk.includes('not started'), 'talk clock started: ' + talk);
await screen.screenshot({ path: out + 'screen-slide16.png' });
await spk.screenshot({ path: out + 'speaker.png' });
await ctl.screenshot({ path: out + 'control.png' });

// Script editing: saved by an unlocked speaker, seen by another speaker view.
await spk.click('#editBtn');
await spk.fill('#prompt textarea', 'Edited line one.\n\nSecond paragraph.');
await spk.click('#editSave'); await spk.waitForTimeout(800);
const spk2 = await sc.newPage(); watch(spk2, 'speaker2');
await spk2.goto(BASE + 'speaker.html' + EMU); await spk2.waitForTimeout(2500);
const p2 = await spk2.textContent('#prompt');
assert(p2.includes('Edited line one') && p2.includes('edited by'), 'edited script shows on another speaker laptop');
await spk.click('#editBtn'); await spk.click('#editOrig'); await spk2.waitForTimeout(1200);
assert(!(await spk2.textContent('#prompt')).includes('Edited line one'), '"Use original" brings the guide script back');

// Timing report counts the run.
await spk.click('#reportBtn');
const rows = await spk.$$eval('dialog.report tbody:first-of-type tr', (r) => r.length);
const s6 = await spk.textContent('dialog.report tbody:first-of-type tr:nth-child(6) td:nth-child(4)');
assert(rows === 16 && s6 !== '–', `timing report lists 16 slides, slide 6 timed ${s6}`);
await spk.screenshot({ path: out + 'speaker-report.png' });
await spk.click('#closeRep');

// Practice alone moves nothing shared.
const before = await onScreen();
await spk2.goto(BASE + 'speaker.html' + EMU + '&practice=1'); await spk2.waitForTimeout(1500);
for (let i = 0; i < 3; i++) { await spk2.click('#nextBtn'); await spk2.waitForTimeout(200); }
await screen.waitForTimeout(800);
const own = await spk2.textContent('#nowNum');
assert(await onScreen() === before && own.includes('4 /'), `practice alone: own view on ${own}, screen stays on slide ${before}`);

// Prepare to start: two clicks → cover, clock ready, votes closed.
await spk.click('#talkPrep'); await spk.click('#talkPrep'); await screen.waitForTimeout(1500);
const plan0 = await spk.textContent('#totalPlan');
assert(await onScreen() === 1 && plan0.includes('ready'), 'prepare to start: screen on slide 1, clock ' + plan0);
await spk.click('#nextBtn'); await spk.waitForTimeout(1200);
assert(!(await spk.textContent('#totalPlan')).includes('ready'), 'clock starts on the first Next');

assert(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close();
