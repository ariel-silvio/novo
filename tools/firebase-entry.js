// Entry point bundled into vendor/firebase.js by tools/build-vendor.sh.
export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export { getDatabase, ref, onValue, set, update, get, connectDatabaseEmulator } from 'firebase/database';
