// "Walk me through": a guided tour of the speaker view. Opens on the first
// visit, from the "? Tour" button, or with ?tour=1 in the address.
const STEPS = [
  ['#me', 'Who you are', 'Pick your name first. The view then tells you when it is your turn and who comes next.'],
  ['#sync', 'Can this laptop move the slides?', '"controls the screen" means yes: Next on this laptop moves the slides for everyone in Zoom. "view only" means this browser is not unlocked yet: open the control panel once and enter the presenter key.'],
  ['#slideClock', 'This slide', 'Time on the current slide against the plan. It turns amber near the end and red when you run over. It only runs while the talk clock runs.'],
  ['#totalClock', 'The talk', 'The whole talk against 15:00, and whether we are on time, late or ahead of the plan. Everyone sees the same clock.'],
  ['.talkbtns', 'Start and Prepare to start', 'The clock starts on its own at the first Next from slide 1, or press Start. The same button then pauses and resumes. "Prepare to start" (two clicks) puts slide 1 up, the clock back to 0:00 and the votes back to zero: use it before each run.'],
  ['#prompt', 'Your script', 'The words for this slide, right under the camera so you can read and still look at people. A− / A+ change the size; ⇔ Centre (key C) keeps the text in a narrow column in the middle. ▶ Roll (key R) scrolls the script by itself, paced to the slide\'s planned time while the talk clock runs; − / + make it slower or faster. "Notes" shows the notes from the slides instead.'],
  ['#editBtn', 'Change your words', 'Edit the script of the slide on screen and Save: every speaker sees the new version. "Use original" goes back to the speaker guide.'],
  ['.center', 'The slide everyone sees', 'This is exactly what the audience sees in Zoom right now, with the live vote counts.'],
  ['.side.right', 'Your turn, cues and the next slide', 'The banner says when you speak and when to hand over. The chips are cues, like "vote opens". Below: the next slide, so you can lead into it.'],
  ['.votes', 'Votes', 'Which vote is open and how many say Mette stays. Votes open and close by themselves on slides 6, 7, 8 and 13, and the results come up on 9 and 16.'],
  ['.aux', 'Tips and reminders', 'Short tips for this slide and facts to have ready for questions.'],
  ['footer', 'Moving the slides', 'Next and Back move the slides for everyone (keys: → or Space, and ←). The numbers jump straight to a slide, coloured by presenter. On slide 6 the Mette card moves on by itself after 10 seconds (Next counts down and can go sooner), on slide 9 "Show the votes".'],
  ['#practice', 'Practice: rehearse on your own', 'Runs the deck only on your laptop: nothing moves for the others and the votes show example numbers. Good for rehearsing your part.'],
  ['#qaBtn', 'Q&A answers', 'Likely questions with short answers, grouped by theme, with who answers and the slide to point at. Only on your laptop: the screen stays on slide 16. Key Q, and on slide 16 the Next button opens it too.'],
  ['#reportBtn', 'Timing: how did it go?', 'After a run, see how long each slide and each presenter took against the plan, and copy it to the group chat.'],
];

export function initTour() {
  const btn = document.getElementById('tourBtn');
  btn.onclick = () => openTour();
  const params = new URLSearchParams(location.search);
  if (params.has('tour') || (!localStorage.getItem('novo-tour-seen') && !navigator.webdriver)) setTimeout(openTour, 900);
}

export function openTour(start = 0) {
  localStorage.setItem('novo-tour-seen', '1');
  const steps = STEPS.filter(([sel]) => { const el = document.querySelector(sel); return el && el.offsetParent !== null; });
  const dlg = document.createElement('dialog');
  dlg.className = 'tour';
  dlg.innerHTML = '<div class="tour-hole"></div><div class="tour-box" role="document"><p class="tour-n"></p><h3></h3><p class="tour-t"></p><div class="tour-b"><button data-a="skip">Close</button><span class="grow"></span><button data-a="back">← Back</button><button data-a="next" class="on">Next →</button></div></div>';
  document.body.append(dlg);
  const hole = dlg.querySelector('.tour-hole'), box = dlg.querySelector('.tour-box');
  let i = start;

  function place() {
    const [sel, title, text] = steps[i];
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect(), pad = 6;
    Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px' });
    dlg.querySelector('.tour-n').textContent = `${i + 1} of ${steps.length}`;
    dlg.querySelector('h3').textContent = title;
    dlg.querySelector('.tour-t').textContent = text;
    dlg.querySelector('[data-a="back"]').disabled = i === 0;
    dlg.querySelector('[data-a="next"]').textContent = i === steps.length - 1 ? 'Done' : 'Next →';
    // Bubble below the element if there is room, else above, else beside it.
    const bw = Math.min(420, innerWidth - 24), bh = box.offsetHeight || 200;
    let top = r.bottom + 16, left = r.left + r.width / 2 - bw / 2;
    if (top + bh > innerHeight - 12) top = r.top - bh - 16;
    if (top < 12) { top = Math.max(12, Math.min(innerHeight - bh - 12, r.top + r.height / 2 - bh / 2)); left = r.right + 16 + bw < innerWidth ? r.right + 16 : r.left - bw - 16; }
    left = Math.max(12, Math.min(innerWidth - bw - 12, left));
    Object.assign(box.style, { width: bw + 'px', left: left + 'px', top: top + 'px' });
  }
  const go = (d) => { i += d; if (i >= steps.length) return dlg.close(); i = Math.max(0, i); place(); requestAnimationFrame(place); };
  dlg.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'next') go(1); else if (a === 'back') go(-1); else if (a === 'skip') dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (['ArrowRight', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  const onResize = () => place();
  addEventListener('resize', onResize);
  dlg.addEventListener('close', () => { removeEventListener('resize', onResize); dlg.remove(); });
  dlg.showModal(); place(); requestAnimationFrame(place);
  dlg.querySelector('[data-a="next"]').focus();
}
