# Would you stay? · live deck

The group presentation on Novo Nordisk’s 2025 layoffs (IE EMBA, Managing People in the Digital Era), as one web app:

- **Deck** (`index.html`): the 12 slides. Vote slides show a QR code, the short link and a live vote count. The “Your votes” slide draws the falling “stay” line live, and the last slide reveals vote 4.
- **Presenter window** (`presenter.html`): speaker notes, timer, next slide, vote controls, reset, and which results show on screen.
- **Voting page** (`v/`): what the audience opens on their phone. One tap per vote, no login. It shows whichever vote is open, so people scan once and keep it open.

Static files only, hosted on GitHub Pages. Votes go through a free Firebase Realtime Database.

## How it runs on the day

1. Open the deck: `https://ariel-silvio.github.io/novo/`. Press **P** to open the presenter window.
2. Share the **deck window** only (in Zoom/Teams: share a window, not the screen). Keep the presenter window on your side.
3. Move with → / ← (or a clicker) in either window. With “Open and close votes with the slides” on:
   - slide 4 (Meet Mette) opens vote 1, slide 5 opens vote 2 and closes vote 1, slide 6 opens vote 3;
   - slide 7 (Your votes) closes all votes and shows the line;
   - slide 11 (the redo) opens vote 4, slide 12 closes it and shows the result.
4. You can still open or close any vote by hand in the presenter window.

Keys in the deck: → / Space / PageDown next, ← / PageUp back, F fullscreen, P presenter window. A link to a slide: `…/novo/#7`.

## If the connection fails

The deck never shows a blank result:

- **Auto** (default): live results. If the database is unreachable for 6 seconds, it shows the last live results this browser saw, or else the recorded results in `data/recorded.json`. The label under the chart always says which one is on screen.
- **Recorded**: force the recorded results (presenter window → Results on screen).

`data/recorded.json` holds **example numbers** until you replace it. After a rehearsal, click **Download results** in the presenter window and commit the file as `data/recorded.json`.

## One-time setup (about 10 minutes)

### 1. Firebase project

At [console.firebase.google.com](https://console.firebase.google.com):

1. **Create a project**, e.g. `novo-vote`. Google Analytics: off. The free Spark plan is enough.
2. **Build → Realtime Database → Create Database.** Location: Belgium (`europe-west1`). Start in **locked mode**.
3. In the database, **Rules** tab: replace everything with the contents of [`database.rules.json`](database.rules.json) and click **Publish**.
4. **Data** tab: add a child to the root named `adminKeys`, and under it a child whose **name is your presenter key** and whose value is `true`.
   Pick a key of letters, digits and dashes (for example `mette-2026-ab7k`). Share it only with the group. Nobody else needs it, and it is not stored in this repo.
5. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
6. **Project settings (gear) → General → Your apps → Web (`</>`)**. Register an app (any name, no Firebase Hosting). Copy the `firebaseConfig` values into [`js/config.js`](js/config.js).
   Check that `databaseURL` is filled in. If it isn’t, copy the URL shown at the top of the Realtime Database Data tab.

The config values are public identifiers, not secrets: every visitor’s browser receives them. What protects the votes is the database rules.

### 2. GitHub Pages

Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save.** The site appears at `https://ariel-silvio.github.io/novo/` after a minute or two.

### 3. Unlock each presenter browser

Open `presenter.html` on the laptop that will present, enter the presenter key once, and click **Unlock**. That browser can now open, close and reset votes. Do it on every laptop that might drive the deck.

## What the rules allow

- Anyone can read which votes are open and the vote counts.
- A phone can only vote in an **open** vote, only `stay` or `leave`, and only once per vote (it can change its answer while the vote is open). Each phone signs in anonymously, so reloading doesn’t give extra votes. A private window does, which is fine for a class.
- Only unlocked presenter browsers can open or close votes or reset. Reset starts a new round, so old votes stop counting without deleting anything.

Free plan limit: 100 phones connected at the same time. Enough for the cohort.

## Group survey

`survey/` is a short survey for the six group members (Amjad, Ariel, Nacho, Qhakazile, Rebecca, Saja) on the decisions behind our recommendations and risks: `https://ariel-silvio.github.io/novo/survey/`.

- Answers save automatically to the same Firebase database, under `survey/responses/<uid>`, one entry per browser (anonymous sign-in). Coming back on the same device loads and updates the same entry.
- The group tally appears only after someone submits, so nobody is swayed before answering.
- Anyone with the link can read the answers. The rules only let each browser write its own entry.
- If saving fails, **Copy my answers** copies the answers as text to paste in the group chat.
- It needs the updated `database.rules.json` published (Realtime Database → Rules) and Anonymous sign-in enabled (step 5 above).

## Rehearsal checklist

- [ ] Open the deck and presenter window; status shows **connected** and **can control votes**.
- [ ] Two or three of you vote from phones through the QR code; counts move on the slide.
- [ ] Turn Wi-Fi off on the presenting laptop for 10 seconds: the chart label switches to saved results, then back to live.
- [ ] Download results, commit them as `data/recorded.json`.
- [ ] **Reset all votes** (click twice) before the real talk.

## Working on it locally

```sh
python3 -m http.server 8080   # then open http://localhost:8080
```

Without a `databaseURL` in `js/config.js`, the app runs in **local test mode**: votes only travel between tabs of the same browser. Open `http://localhost:8080/v/?backend=local&voter=a` (change `voter=` per tab) to vote.

End-to-end test against the Firebase emulator (needs Java and Node):

```sh
npx firebase-tools emulators:start --only database,auth --project demo-novo
curl -X PUT -H "Authorization: Bearer owner" "http://127.0.0.1:9000/.settings/rules.json?ns=demo-novo" --data-binary @database.rules.json
curl -X PUT -H "Authorization: Bearer owner" "http://127.0.0.1:9000/adminKeys.json?ns=demo-novo" -d '{"testkey123":true}'
python3 -m http.server 8080 &
node tools/e2e.mjs            # needs the playwright package
```

## Files

| Path | What it is |
|---|---|
| `index.html`, `css/deck.css`, `js/deck.js` | The deck. Slide text and speaker notes (`<aside>`) live in `index.html`. |
| `presenter.html`, `css/presenter.css`, `js/presenter.js` | Presenter window |
| `v/index.html`, `css/vote.css`, `js/vote.js` | Voting page |
| `js/votes.js` | Wording of the four votes |
| `js/config.js` | Firebase settings and an optional custom short link |
| `js/backend.js` | Firebase and local test backends |
| `database.rules.json` | Database security rules |
| `data/recorded.json` | Fallback results |
| `vendor/` | Firebase SDK and QR code generator, bundled so the deck needs no CDN (`tools/build-vendor.sh` rebuilds them) |
