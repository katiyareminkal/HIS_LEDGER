// Local replacement for firebase/auth backed by localStorage.
import { generateId, readCollection, writeCollection } from './store';

const SESSION_KEY = 'rrcp_local_auth_session_v1';
const ACCOUNTS_COLLECTION = '__local_auth_accounts__';

const listeners = new Set();

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  try {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch (err) {
    console.error('Failed to persist local session:', err);
  }
}

function notify() {
  const user = authInstance.currentUser;
  listeners.forEach((cb) => {
    try {
      cb(user);
    } catch (err) {
      console.error('Auth listener error:', err);
    }
  });
}

export const authInstance = {
  currentUser: loadSession(),
  onAuthStateChanged(cb) {
    return onAuthStateChanged(authInstance, cb);
  },
  async signOut() {
    authInstance.currentUser = null;
    saveSession(null);
    notify();
  },
};

export function getAuth() {
  return authInstance;
}

export function onAuthStateChanged(_auth, cb) {
  listeners.add(cb);
  // Invoke asynchronously like Firebase Auth so effects finish setting up
  Promise.resolve().then(() => {
    if (listeners.has(cb)) cb(authInstance.currentUser);
  });
  return () => {
    listeners.delete(cb);
  };
}

export function ensureLocalAccount({ uid, email, password, displayName }) {
  const accounts = readCollection(ACCOUNTS_COLLECTION);
  const key = email.trim().toLowerCase();
  if (!accounts[key]) {
    accounts[key] = {
      uid: uid || generateId('usr'),
      email: key,
      password,
      displayName: displayName || email.split('@')[0],
    };
    writeCollection(ACCOUNTS_COLLECTION, accounts);
  }
  return accounts[key];
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  const key = (email || '').trim().toLowerCase();
  const accounts = readCollection(ACCOUNTS_COLLECTION);
  const account = accounts[key];

  if (!account || account.password !== password) {
    const err = new Error('Invalid email or password.');
    err.code = 'auth/invalid-credential';
    throw err;
  }

  // Check if user is disabled in users collection
  const users = readCollection('users');
  const userProfile = users[account.uid];
  if (userProfile && userProfile.status === 'Disabled') {
    const err = new Error('This account has been disabled.');
    err.code = 'auth/user-disabled';
    throw err;
  }

  const user = {
    uid: account.uid,
    email: account.email,
    displayName: userProfile?.name || account.displayName || key,
  };

  authInstance.currentUser = user;
  saveSession(user);
  notify();

  return { user };
}

export async function createUserWithEmailAndPassword(_auth, email, password) {
  const key = (email || '').trim().toLowerCase();
  if (!key || !password) {
    throw new Error('Email and password are required.');
  }

  const accounts = readCollection(ACCOUNTS_COLLECTION);
  if (accounts[key]) {
    const err = new Error('An account with this email already exists.');
    err.code = 'auth/email-already-in-use';
    throw err;
  }

  const uid = generateId('usr');
  accounts[key] = {
    uid,
    email: key,
    password,
    displayName: key.split('@')[0],
  };
  writeCollection(ACCOUNTS_COLLECTION, accounts);

  const user = {
    uid,
    email: key,
    displayName: accounts[key].displayName,
  };

  // Preserve current admin session if someone is already logged in
  if (!authInstance.currentUser) {
    authInstance.currentUser = user;
    saveSession(user);
    notify();
  }

  return { user };
}

export async function sendPasswordResetEmail(_auth, email) {
  const key = (email || '').trim().toLowerCase();
  const accounts = readCollection(ACCOUNTS_COLLECTION);
  if (!accounts[key]) {
    throw new Error('No local account found for that email.');
  }
  console.info(`[Local Auth] Password reset requested for ${key} (current password: ${accounts[key].password})`);
  return true;
}
