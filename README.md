# Grow, Cut, Rebuild · live deck

Group D's presentation on Novo (IE EMBA, Managing People in the Digital Era), as one web app. The 16 slides are copied from the Claude Slides deck, with four live votes on Mette's choices.

Start at `https://ariel-silvio.github.io/novo/`: it links to the four pages.

| Page | Who | What it does |
|---|---|---|
| **Screen** (`screen.html`) | Whoever shares in Zoom (e.g. Saja) | Shows the slides. Follows whatever slide the speakers pick. QR codes, live vote counts, results on slides 9 and 16. |
| **Speaker view** (`speaker.html`) | Amjad, Ariel, Rebecca, each on their own laptop | Back / Next buttons and slide numbers that move the screen for everyone. Talk clock (15:00) and slide clock with the plan from the speaker guide, "on time / late" status, whose turn it is, teleprompter (script or deck notes, A− / A+, ⇔ Centre for a narrow column under the camera), cues, tips and reminders, current and next slide, vote progress. |
| **Control panel** (`control.html`) | Anyone in the group | Unlock a browser, open or close votes by hand, reset, results source, jump to any slide, start / pause / reset the talk clock, copy the links and the Zoom chat message. |
| **Voting** (`v/`) | The audience, on a phone or a computer | One tap per vote. Each new question comes with a new picture of Mette, "Something changed. Vote again", a chime and a buzz (after the first tap on "I'm in"), and a flashing tab title on a computer. |

Static files only, hosted on GitHub Pages. Votes, the current slide and the talk clock go through a free Firebase Realtime Database, so the speakers and the screen can be on different computers.

## How it runs on the day

1. **Before:** every laptop that should move slides (the sharing laptop and the three speakers') opens `control.html` once and enters the presenter key. Then one of you presses **Prepare to start** (speaker view or control panel, click twice): slide 1 on screen, clock at 0:00, a fresh vote round with every vote closed.
2. **Whoever shares in Zoom** opens the screen and clicks once (or presses any key): it goes full screen. **P** (or F) turns full screen on and off. Share that window in Zoom.
3. **Amjad, Ariel, Rebecca** open `speaker.html`, pick their name under "I am". The clock says "ready · starts on Next" and starts itself on the first **Next** (or press **Start**). Then the same button is **Pause** / **Resume**.
4. Whoever is speaking clicks **Next →** (or →, Space, a clicker). The screen and every speaker view move together.
5. With "Open and close votes with the slides" on (control panel, default on):
   - slide 6 opens vote 1 and first shows a **Now you are Mette** card (vote on the next 3 slides, phone or computer, big QR); after 10 seconds the slide comes by itself (the Next button counts down; **Show the slide →** goes sooner);
   - slide 7 opens vote 2, slide 8 vote 3 (each closes the one before);
   - slide 9 closes the votes and first shows only the headcount chart; the next click (**Show the votes →**) shrinks it and brings in 1 → 2 → 3;
   - slide 13 opens vote 4 (it stays open on 14 and 15);
   - slide 16 closes it and shows vote 2 → vote 4. Leave it up for Q&A.
6. The chat host posts the voting link in the Zoom chat on slide 4 (copy it from the control panel), and again on 6 and 13.

**Scripts.** In the speaker view, **✎ Edit script** (or E) edits the script of the slide on screen: a blank line starts a new paragraph, **Save** (or Ctrl/Cmd+Enter) shares it with every speaker view, **Use original** goes back to the speaker guide's text. An unlocked browser saves to the database; otherwise the edit stays on that laptop and says so.

**New to the speaker view?** Press **? Tour** (it also opens by itself the first time, or add `?tour=1` to the address): a 15-step walk through every part of the page.

**Rehearsing.** **Practice** (speaker view) runs the deck just for you: nothing moves the shared screen, the clock or the votes of the others, and the votes show example numbers. **Timing** shows, for the current run and the last eight, how long each slide and each presenter took against the plan, and copies it as text. A run ends when someone presses **Prepare to start**. Reports stay on the laptop that recorded them.

If a speaker's view says **view only**, that laptop isn't unlocked: open the control panel there and enter the key. Windows of the same browser stay in step even without the database.

## Changing the slides

The slides are generated from the Claude Slides deck ("Group D · Grow, Cut, Rebuild (full deck)"). Every change to the deck has to be copied here:

1. Download the deck's `project/` files (`deck.json`, `deck.css`, `slides/*.html`) into `deck-src/`.
2. A new picture in the deck shows up as `/_blob/<id>`: save the picture in `img/` and add `"<id>": "img/<name>"` to `tools/blobs.json`.
3. Run `node tools/import-deck.mjs`. Besides the deck, it adds the app-only parts: the cover QR code, slide 6's "Now you are Mette" card and slide 9's two steps. It rewrites the slides in `screen.html` and `css/slides.css`, swaps the deck's QR codes for live ones and fills in the vote numbers. It warns about any picture it can't find.
4. If a slide's script or timing changed, update it in `js/guide.js` (copied from the Speaker guide); the speaker view also shows the deck's own notes ("Deck notes").
5. If a vote moves to another slide, change `VOTES` in `tools/import-deck.mjs` and `slide` in `js/votes.js`.

The wording of the four votes and their pictures are in `js/votes.js`.

## If the connection fails

The deck never shows a blank result:

- **Auto** (default): live results. If the database is unreachable for 6 seconds, it shows the last live results this browser saw, or else the recorded results in `data/recorded.json`. The speaker view and the control panel say which one is on screen.
- **Recorded**: force the recorded results (control panel → Results on screen).

`data/recorded.json` holds **example numbers** until you replace it. After a rehearsal, click **Download results** in the control panel and commit the file as `data/recorded.json`.

## One-time setup (about 10 minutes)

### 1. Firebase project

At [console.firebase.google.com](https://console.firebase.google.com):

1. **Create a project**, e.g. `novo-vote`. Google Analytics: off. The free Spark plan is enough.
2. **Build → Realtime Database → Create Database.** Location: Belgium (`europe-west1`). Start in **locked mode**.
3. In the database, **Rules** tab: replace everything with the contents of [`database.rules.json`](database.rules.json) and click **Publish**. **Do this again whenever `database.rules.json` changes** (last change 18 Dec 2026: edited scripts and the slide 9 build step. Before that, 17 Dec: the shared slide and talk clock. Without the latest rules, edits stay on one laptop, and without the 17 Dec ones the screen won't follow the speakers).
4. **Data** tab: add a child to the root named `adminKeys`, and under it a child whose **name is your presenter key** and whose value is `true`.
   Pick a key of letters, digits and dashes (for example `mette-2026-ab7k`). Share it only with the group. Nobody else needs it, and it is not stored in this repo.
5. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
6. **Project settings (gear) → General → Your apps → Web (`</>`)**. Register an app (any name, no Firebase Hosting). Copy the `firebaseConfig` values into [`js/config.js`](js/config.js).
   Check that `databaseURL` is filled in. If it isn’t, copy the URL shown at the top of the Realtime Database Data tab.

The config values are public identifiers, not secrets: every visitor’s browser receives them. What protects the votes is the database rules.

### 2. GitHub Pages

Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save.** The site appears at `https://ariel-silvio.github.io/novo/` after a minute or two.

### 3. Unlock each presenter browser

Open `control.html` on each laptop that will move slides (the screen and the three speakers), enter the presenter key once, and click **Unlock**. That browser can now move the slide for everyone, open, close and reset votes.

## What the rules allow

- Anyone can read which votes are open and the vote counts.
- A phone can only vote in an **open** vote, only `stay` or `leave`, and only once per vote (it can change its answer while the vote is open). Each phone signs in anonymously, so reloading doesn’t give extra votes. A private window does, which is fine for a class.
- Only unlocked browsers can move the slide, run the talk clock, open or close votes or reset. Reset starts a new round, so old votes stop counting without deleting anything.

Free plan limit: 100 phones connected at the same time. Enough for the cohort.

## Group survey

`survey/` is a short survey for the six group members (Amjad, Ariel, Ignacio, Qhakazile, Rebecca, Saja) on the decisions behind our recommendations and risks: `https://ariel-silvio.github.io/novo/survey/`.

- Answers save automatically to the same Firebase database, under `survey/responses/<uid>`, one entry per browser (anonymous sign-in). Coming back on the same device loads and updates the same entry.
- The group tally appears only after someone submits, so nobody is swayed before answering.
- Anyone with the link can read the answers. The rules only let each browser write its own entry.
- If saving fails, **Copy my answers** copies the answers as text to paste in the group chat.
- It needs the updated `database.rules.json` published (Realtime Database → Rules) and Anonymous sign-in enabled (step 5 above).

## Rehearsal checklist

- [ ] Screen on one laptop, speaker view on another: Next on the speaker view moves the screen.
- [ ] The control panel shows **connected** and **unlocked**.
- [ ] Two or three of you vote from phones and a laptop; the phone chimes on each new vote, counts move on the slide.
- [ ] Turn Wi-Fi off on the presenting laptop for 10 seconds: the chart label switches to saved results, then back to live.
- [ ] Download results, commit them as `data/recorded.json`.
- [ ] Each speaker does a run in **Practice** and checks **Timing**.
- [ ] **Prepare to start** (click twice) before the real talk.

## Working on it locally

```sh
python3 -m http.server 8080   # then open http://localhost:8080
```

Add `?backend=local` to any page for **local test mode**: slides and votes only travel between tabs of the same browser. Open `http://localhost:8080/v/?backend=local&voter=a` (change `voter=` per tab) to vote.

End-to-end test against the Firebase emulator (needs Java and Node):

```sh
npx firebase-tools emulators:start --only database,auth --project demo-novo
curl -X PUT -H "Authorization: Bearer owner" "http://127.0.0.1:9000/.settings/rules.json?ns=demo-novo" --data-binary @database.rules.json
curl -X PUT -H "Authorization: Bearer owner" "http://127.0.0.1:9000/adminKeys.json?ns=demo-novo" -d '{"testkey123":true}'
python3 -m http.server 8080 &
node tools/e2e.mjs            # needs the playwright package
```

After changing a CSS or JS file of the speaker view, raise the `?v=` number (now 15) on the links in `speaker.html`, `control.html` and `screen.html`, so browsers fetch the new files instead of cached ones.

## Files

| Path | What it is |
|---|---|
| `screen.html`, `js/screen.js` | Screen. The slides between the `SLIDES` markers are generated: don't edit them by hand. |
| `speaker.html`, `js/speaker.js`, `css/speaker.css` | Speaker view |
| `control.html`, `js/control.js`, `css/control.css` | Control panel (`presenter.html` now points here) |
| `v/index.html`, `js/vote.js`, `css/vote.css` | Voting page |
| `deck-src/`, `tools/import-deck.mjs`, `tools/blobs.json` | The Slides deck's files and the script that copies them in |
| `css/slides.css` | The deck's CSS, scoped to the slides (generated) |
| `css/stage.css`, `css/live.css`, `js/live.js` | Slide frame, Slides text defaults, live QR codes, counts and result bars |
| `js/show.js` | Shared slide and talk clock (Firebase, with a same-browser fallback) |
| `js/rehearsal.js` | Timing recorder and report (practice and real runs) |
| `js/guide.js` | Per-slide speaking plan (script, timing, cues, tips) |
| `js/votes.js` | Wording and pictures of the four votes |
| `img/`, `img/phone/` | Slide pictures, and smaller ones for the voting page |
| `js/config.js` | Firebase settings and an optional custom short link |
| `js/backend.js` | Firebase and local test backends |
| `database.rules.json` | Database security rules |
| `data/recorded.json` | Fallback results |
| `vendor/` | Firebase SDK and QR code generator, bundled so the deck needs no CDN (`tools/build-vendor.sh` rebuilds them) |

## Q&A answers

`js/qa.js` holds likely questions with short answers, grouped by theme, with who answers and the slide to point at. Speakers open them with the **Q&A** button (key Q) in the speaker view, or with Next on slide 16; the screen stays on slide 16. `qa.html` shows the same as a page. Never share either in Zoom.

