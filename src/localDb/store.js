// Lightweight localStorage-backed document store (drop-in replacement for Firestore during local dev).
// Swap this module with a Supabase client when ready to migrate.

const STORAGE_PREFIX = 'rrcp_local_db_v1:';
const INDEX_KEY = `${STORAGE_PREFIX}__collections__`;

export class LocalTimestamp {
  constructor(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    const ms = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
    this.seconds = Math.floor(ms / 1000);
    this.nanoseconds = (ms % 1000) * 1_000_000;
  }

  toDate() {
    return new Date(this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000));
  }

  toJSON() {
    return {
      __localTimestamp: true,
      seconds: this.seconds,
      nanoseconds: this.nanoseconds,
    };
  }

  static now() {
    return new LocalTimestamp(new Date());
  }

  static fromDate(date) {
    return new LocalTimestamp(date);
  }
}

export function hydrateValue(val) {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.map(hydrateValue);
  if (typeof val === 'object') {
    if (val.__localTimestamp === true && typeof val.seconds === 'number') {
      const ts = new LocalTimestamp(0);
      ts.seconds = val.seconds;
      ts.nanoseconds = val.nanoseconds || 0;
      return ts;
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = hydrateValue(v);
    }
    return out;
  }
  return val;
}

export function serializeValue(val) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (val instanceof Date) {
    return new LocalTimestamp(val).toJSON();
  }
  if (val instanceof LocalTimestamp) {
    return val.toJSON();
  }
  if (typeof val?.toDate === 'function' && typeof val.seconds === 'number') {
    return {
      __localTimestamp: true,
      seconds: val.seconds,
      nanoseconds: val.nanoseconds || 0,
    };
  }
  if (Array.isArray(val)) return val.map(serializeValue);
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      const sv = serializeValue(v);
      if (sv !== undefined) out[k] = sv;
    }
    return out;
  }
  return val;
}

function getCollectionIndex() {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCollectionIndex(list) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify([...new Set(list)]));
  } catch (err) {
    console.error('Failed to save collection index:', err);
  }
}

export function readCollection(name) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${name}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return hydrateValue(parsed) || {};
  } catch (err) {
    console.error(`Failed to read local collection "${name}":`, err);
    return {};
  }
}

export function writeCollection(name, map) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${name}`, JSON.stringify(serializeValue(map)));
    const idx = getCollectionIndex();
    if (!idx.includes(name)) {
      idx.push(name);
      saveCollectionIndex(idx);
    }
  } catch (err) {
    console.error(`Failed to write local collection "${name}":`, err);
  }
}

export function hasSeeded() {
  return localStorage.getItem(`${STORAGE_PREFIX}__seeded__`) === '1';
}

export function markSeeded() {
  localStorage.setItem(`${STORAGE_PREFIX}__seeded__`, '1');
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function deepClone(obj) {
  return hydrateValue(serializeValue(obj));
}
