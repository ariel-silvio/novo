// One interface, two implementations:
//  - firebase: the real shared backend (Realtime Database + anonymous sign-in)
//  - local:    same-browser only (BroadcastChannel + localStorage), for
//              rehearsing without Firebase and for testing.
// Chosen automatically: firebase when js/config.js has a databaseURL, else local.
// Override with ?backend=local in the URL.
import { firebaseConfig } from './config.js';

const params = new URLSearchParams(location.search);

export function backendKind() {
  if (params.get('backend') === 'local') return 'local';
  return firebaseConfig.databaseURL || params.get('emulator') ? 'firebase' : 'local';
}

export async function createBackend() {
  return backendKind() === 'firebase' ? createFirebase() : createLocal();
}

// Counts {v1:{stay,leave}, …} from the raw votes tree {v1:{uid:'stay'}, …}
function tally(tree) {
  const out = {};
  for (const [vote, ballots] of Object.entries(tree || {})) {
    const r = { stay: 0, leave: 0 };
    for (const c of Object.values(ballots || {})) if (c in r) r[c]++;
    out[vote] = r;
  }
  return out;
}

function newRoundId() {
  return 'r' + Date.now().toString(36);
}

// ───────────────────────── Firebase ─────────────────────────
async function createFirebase() {
  const fb = await import('../vendor/firebase.js');
  const emu = params.get('emulator'); // dev only: ?emulator=127.0.0.1:9000,127.0.0.1:9099
  const config = emu
    ? { apiKey: 'demo-key', projectId: 'demo-novo', databaseURL: `http://${emu.split(',')[0]}/?ns=demo-novo` }
    : firebaseConfig;
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.getDatabase(app);
  if (emu) {
    const [dbHost, authHost] = emu.split(',');
    const [h, p] = dbHost.split(':');
    fb.connectDatabaseEmulator(db, h, Number(p));
    if (authHost) fb.connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  }

  const user = await new Promise((resolve, reject) => {
    const stop = fb.onAuthStateChanged(auth, (u) => {
      if (u) { stop(); resolve(u); }
    });
    fb.signInAnonymously(auth).catch(reject);
  });
  const uid = user.uid;

  let round = null, offset = 0;
  fb.onValue(fb.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  const api = {
    kind: 'firebase',
    uid,
    onConnection(cb) {
      return fb.onValue(fb.ref(db, '.info/connected'), (s) => cb(s.val() === true));
    },
    onState(cb) {
      // Read the two public children separately: /state itself is not readable as a whole.
      let st = { round: null, open: {} };
      const u1 = fb.onValue(fb.ref(db, 'state/round'), (s) => { st = { ...st, round: s.val() }; round = st.round; cb(st); });
      const u2 = fb.onValue(fb.ref(db, 'state/open'), (s) => { st = { ...st, open: s.val() || {} }; cb(st); });
      return () => { u1(); u2(); };
    },
    onResults(roundId, cb) {
      return fb.onValue(fb.ref(db, `votes/${roundId}`), (s) => cb(tally(s.val())));
    },
    // Which slide is on screen, and the talk clock. Shared by every screen,
    // speaker view and control panel. {slide:{i,at}, talk:{start,stop}}
    onShow(cb) {
      let sh = { slide: null, talk: null };
      const u1 = fb.onValue(fb.ref(db, 'state/slide'), (s) => { sh = { ...sh, slide: s.val() }; cb(sh); }, (e) => cb({ ...sh, error: e }));
      const u2 = fb.onValue(fb.ref(db, 'state/talk'), (s) => { sh = { ...sh, talk: s.val() }; cb(sh); }, (e) => cb({ ...sh, error: e }));
      return () => { u1(); u2(); };
    },
    onClockOffset(cb) {
      return fb.onValue(fb.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; cb(offset); });
    },
    // One write: the slide, plus any vote changes that go with it.
    showSlide(i, voteChanges = {}, step = 0, at = null) {
      const upd = { slide: { i, at: at ?? Date.now() + offset } };
      if (step > 0) upd.slide.step = step; // left out at 0, so older rules still accept the write
      for (const [k, v] of Object.entries(voteChanges)) upd[`open/${k}`] = v;
      if (Object.keys(voteChanges).length && !round) upd.round = newRoundId();
      return fb.update(fb.ref(db, 'state'), upd);
    },
    setTalk(talk) { // {start, stop} in server ms, or null to reset
      return fb.set(fb.ref(db, 'state/talk'), talk);
    },
    // Edited speaker scripts, shared by every speaker view: {s8:{text,by,at}}
    onScripts(cb) {
      return fb.onValue(fb.ref(db, 'scripts'), (s) => cb(s.val() || {}), (e) => { console.warn(e); cb({}); });
    },
    setScript(n, val) { // val {text, by, at}, or null to go back to the original
      return fb.set(fb.ref(db, `scripts/s${n}`), val);
    },
    async myVote(roundId, voteId) {
      const s = await fb.get(fb.ref(db, `votes/${roundId}/${voteId}/${uid}`));
      return s.val();
    },
    vote(roundId, voteId, choice) {
      return fb.set(fb.ref(db, `votes/${roundId}/${voteId}/${uid}`), choice);
    },
    async isAdmin() {
      try { return (await fb.get(fb.ref(db, `admins/${uid}`))).exists(); }
      catch { return false; }
    },
    registerAdmin(key) {
      return fb.set(fb.ref(db, `admins/${uid}`), key);
    },
    setOpen(changes) { // {v1:true, v2:false}
      const upd = {};
      for (const [k, v] of Object.entries(changes)) upd[`open/${k}`] = v;
      if (!round) upd.round = newRoundId();
      return fb.update(fb.ref(db, 'state'), upd);
    },
    reset() {
      return fb.update(fb.ref(db, 'state'), {
        round: newRoundId(),
        'open/v1': false, 'open/v2': false, 'open/v3': false, 'open/v4': false,
      });
    },
  };
  return api;
}

// ───────────────────────── Local ─────────────────────────
function createLocal() {
  const KEY = 'novo-local-backend';
  const ch = new BroadcastChannel('novo-local-backend');
  let uid = localStorage.getItem('novo-local-uid');
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2); localStorage.setItem('novo-local-uid', uid); }
  // In a test with ?voter=NAME each tab acts as a separate voter.
  if (params.get('voter')) uid = 'u-' + params.get('voter');

  const read = () => JSON.parse(localStorage.getItem(KEY) || '{"state":{"round":null,"open":{}},"votes":{}}');
  const listeners = new Set();
  const write = (fn) => { const d = read(); fn(d); localStorage.setItem(KEY, JSON.stringify(d)); ch.postMessage('changed'); fire(); };
  const fire = () => { const d = read(); listeners.forEach((l) => l(d)); };
  ch.onmessage = fire;
  window.addEventListener('storage', (e) => { if (e.key === KEY) fire(); });
  const sub = (fn) => { listeners.add(fn); fn(read()); return () => listeners.delete(fn); };

  return Promise.resolve({
    kind: 'local',
    uid,
    onConnection(cb) { cb(true); return () => {}; },
    onState(cb) { return sub((d) => cb(d.state)); },
    onResults(roundId, cb) { return sub((d) => cb(tally(d.votes[roundId]))); },
    onShow(cb) { return sub((d) => cb({ slide: d.state.slide ?? null, talk: d.state.talk ?? null })); },
    onClockOffset(cb) { cb(0); return () => {}; },
    async showSlide(i, voteChanges = {}, step = 0, at = null) {
      write((d) => {
        d.state.slide = { i, at: at ?? Date.now(), ...(step > 0 ? { step } : {}) };
        if (Object.keys(voteChanges).length) { Object.assign(d.state.open, voteChanges); d.state.round ||= newRoundId(); }
      });
    },
    async setTalk(talk) { write((d) => { d.state.talk = talk; }); },
    onScripts(cb) { return sub((d) => cb(d.scripts || {})); },
    async setScript(n, val) { write((d) => { d.scripts ||= {}; if (val) d.scripts['s' + n] = val; else delete d.scripts['s' + n]; }); },
    async myVote(roundId, voteId) { return read().votes[roundId]?.[voteId]?.[uid] ?? null; },
    async vote(roundId, voteId, choice) {
      const d = read();
      if (d.state.round !== roundId || !d.state.open[voteId]) throw new Error('This vote is closed.');
      write((d) => { ((d.votes[roundId] ||= {})[voteId] ||= {})[uid] = choice; });
    },
    async isAdmin() { return true; },
    async registerAdmin() {},
    async setOpen(changes) {
      write((d) => { Object.assign(d.state.open, changes); d.state.round ||= newRoundId(); });
    },
    async reset() {
      write((d) => { d.state = { ...d.state, round: newRoundId(), open: {} }; d.votes = {}; });
    },
  });
}
