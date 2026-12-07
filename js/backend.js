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

  let round = null;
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
      write((d) => { d.state = { round: newRoundId(), open: {} }; d.votes = {}; });
    },
  });
}
