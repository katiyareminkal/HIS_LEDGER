// Local replacement for firebase/firestore backed by localStorage.
import {
  LocalTimestamp,
  readCollection,
  writeCollection,
  generateId,
  deepClone,
} from './store';
import {
  upsertSupabaseDoc,
  upsertSupabaseBatch,
  deleteSupabaseDoc,
  hydrateAllFromSupabase,
} from './supabaseSync';

const DELETE_FIELD_SENTINEL = { __deleteField: true };
const SERVER_TIMESTAMP_SENTINEL = { __serverTimestamp: true };
const DOCUMENT_ID_FIELD = { __documentId: true };

export function getFirestore() {
  return { type: 'local-firestore' };
}

export function collection(_dbOrRef, ...segments) {
  const basePath =
    typeof _dbOrRef === 'object' && _dbOrRef?.path ? `${_dbOrRef.path}/` : '';
  return {
    type: 'collection',
    path: `${basePath}${segments.join('/')}`.replace(/\/+/g, '/'),
  };
}

export function doc(dbOrCollection, ...segments) {
  if (dbOrCollection?.type === 'collection' && segments.length === 0) {
    const id = generateId(dbOrCollection.path);
    return {
      type: 'doc',
      collectionPath: dbOrCollection.path,
      id,
      path: `${dbOrCollection.path}/${id}`,
    };
  }

  let fullSegments = [];
  if (dbOrCollection?.type === 'collection') {
    fullSegments = [dbOrCollection.path, ...segments];
  } else if (dbOrCollection?.type === 'doc') {
    fullSegments = [dbOrCollection.path, ...segments];
  } else {
    fullSegments = [...segments];
  }

  const joined = fullSegments.join('/').replace(/\/+/g, '/');
  const parts = joined.split('/');
  const id = parts.pop();
  const collectionPath = parts.join('/');

  return {
    type: 'doc',
    collectionPath,
    id,
    path: joined,
  };
}

export function documentId() {
  return DOCUMENT_ID_FIELD;
}

export function deleteField() {
  return DELETE_FIELD_SENTINEL;
}

export function serverTimestamp() {
  return SERVER_TIMESTAMP_SENTINEL;
}

export function where(field, op, value) {
  return { type: 'where', field, op, value };
}

export function query(colRef, ...constraints) {
  return {
    type: 'query',
    collectionPath: colRef.path,
    constraints,
  };
}

function resolveSentinels(target, incoming) {
  const result = { ...target };
  for (const [k, v] of Object.entries(incoming || {})) {
    if (v === DELETE_FIELD_SENTINEL || v?.__deleteField) {
      delete result[k];
    } else if (v === SERVER_TIMESTAMP_SENTINEL || v?.__serverTimestamp) {
      result[k] = LocalTimestamp.now();
    } else {
      result[k] = deepClone(v);
    }
  }
  return result;
}

function makeDocSnapshot(colPath, id, rawData) {
  const exists = rawData !== undefined;
  return {
    id,
    ref: { type: 'doc', collectionPath: colPath, id, path: `${colPath}/${id}` },
    exists: () => exists,
    data: () => (exists ? deepClone(rawData) : undefined),
  };
}

function matchesConstraint(id, data, constraint) {
  if (!constraint || constraint.type !== 'where') return true;
  const { field, op, value } = constraint;
  const docVal = field === DOCUMENT_ID_FIELD ? id : data?.[field];

  switch (op) {
    case '==':
      return docVal === value;
    case '!=':
      return docVal !== value;
    case 'in':
      return Array.isArray(value) && value.includes(docVal);
    case 'not-in':
      return Array.isArray(value) && !value.includes(docVal);
    case '<':
      return docVal < value;
    case '<=':
      return docVal <= value;
    case '>':
      return docVal > value;
    case '>=':
      return docVal >= value;
    case 'array-contains':
      return Array.isArray(docVal) && docVal.includes(value);
    default:
      return true;
  }
}

export async function getDoc(docRef) {
  await hydrateAllFromSupabase();
  const col = readCollection(docRef.collectionPath);
  const raw = col[docRef.id];
  return makeDocSnapshot(docRef.collectionPath, docRef.id, raw);
}

export async function getDocs(queryOrCol) {
  await hydrateAllFromSupabase();
  const colPath = queryOrCol.collectionPath || queryOrCol.path;
  const constraints = queryOrCol.constraints || [];
  const col = readCollection(colPath);

  const docs = [];
  for (const [id, data] of Object.entries(col)) {
    const ok = constraints.every((c) => matchesConstraint(id, data, c));
    if (ok) {
      docs.push(makeDocSnapshot(colPath, id, data));
    }
  }

  return {
    docs,
    size: docs.length,
    empty: docs.length === 0,
    forEach: (cb) => docs.forEach(cb),
  };
}

export async function setDoc(docRef, data, options = {}) {
  const col = readCollection(docRef.collectionPath);
  if (options?.merge && col[docRef.id]) {
    col[docRef.id] = resolveSentinels(col[docRef.id], data);
  } else {
    col[docRef.id] = resolveSentinels({}, data);
  }
  writeCollection(docRef.collectionPath, col);
  await upsertSupabaseDoc(docRef.collectionPath, docRef.id, col[docRef.id]);
}

export async function addDoc(colRef, data) {
  const id = generateId(colRef.path);
  const ref = {
    type: 'doc',
    collectionPath: colRef.path,
    id,
    path: `${colRef.path}/${id}`,
  };
  await setDoc(ref, data);
  return ref;
}

export async function updateDoc(docRef, data) {
  const col = readCollection(docRef.collectionPath);
  if (!col[docRef.id]) {
    throw new Error(`No document to update: ${docRef.path}`);
  }
  col[docRef.id] = resolveSentinels(col[docRef.id], data);
  writeCollection(docRef.collectionPath, col);
  await upsertSupabaseDoc(docRef.collectionPath, docRef.id, col[docRef.id]);
}

export async function deleteDoc(docRef) {
  const col = readCollection(docRef.collectionPath);
  delete col[docRef.id];
  writeCollection(docRef.collectionPath, col);
  await deleteSupabaseDoc(docRef.collectionPath, docRef.id);
}

export function writeBatch() {
  const ops = [];
  return {
    set(docRef, data, options = {}) {
      ops.push({ type: 'set', docRef, data, options });
    },
    update(docRef, data) {
      ops.push({ type: 'update', docRef, data });
    },
    delete(docRef) {
      ops.push({ type: 'delete', docRef });
    },
    async commit() {
      const cache = new Map();
      const getCol = (path) => {
        if (!cache.has(path)) cache.set(path, readCollection(path));
        return cache.get(path);
      };

      for (const op of ops) {
        const col = getCol(op.docRef.collectionPath);
        if (op.type === 'set') {
          col[op.docRef.id] =
            op.options?.merge && col[op.docRef.id]
              ? resolveSentinels(col[op.docRef.id], op.data)
              : resolveSentinels({}, op.data);
        } else if (op.type === 'update') {
          if (col[op.docRef.id]) {
            col[op.docRef.id] = resolveSentinels(col[op.docRef.id], op.data);
          }
        } else if (op.type === 'delete') {
          delete col[op.docRef.id];
        }
      }

      for (const [path, col] of cache.entries()) {
        writeCollection(path, col);
      }

      const upserts = [];
      for (const op of ops) {
        if (op.type === 'delete') {
          await deleteSupabaseDoc(op.docRef.collectionPath, op.docRef.id);
        } else {
          const col = cache.get(op.docRef.collectionPath);
          if (col && col[op.docRef.id]) {
            upserts.push({
              collection: op.docRef.collectionPath,
              id: op.docRef.id,
              data: col[op.docRef.id],
            });
          }
        }
      }
      if (upserts.length > 0) {
        await upsertSupabaseBatch(upserts);
      }
      ops.length = 0;
    },
  };
}
