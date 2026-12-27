// Drop-in Supabase persistence layer targeting schema HIS_LEDGER.
// Keeps localStorage as an instant cache so synchronous helpers (auditLog, hisRrcpSync)
// continue working with zero breaking changes.
import { supabase, isSupabaseConfigured, SUPABASE_SCHEMA } from '../lib/supabaseClient';
import { readCollection, serializeValue } from './store';

const TABLE = 'documents';
let hydrationDone = false;
let hydrationPromise = null;

export function isSupabaseActive() {
  return isSupabaseConfigured && Boolean(supabase);
}

export async function upsertSupabaseDoc(collectionName, docId, data) {
  if (!isSupabaseActive() || !collectionName || !docId) return;
  try {
    const payload = {
      collection: collectionName,
      id: String(docId),
      data: serializeValue(data) || {},
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from(TABLE).upsert(payload, {
      onConflict: 'collection,id',
    });
    if (error) {
      console.error(`[Supabase ${SUPABASE_SCHEMA}] upsert failed (${collectionName}/${docId}):`, error.message);
    }
  } catch (err) {
    console.error(`[Supabase ${SUPABASE_SCHEMA}] upsert error:`, err);
  }
}

export async function upsertSupabaseBatch(rows) {
  if (!isSupabaseActive() || !rows || rows.length === 0) return;
  const CHUNK_SIZE = 200;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE).map((r) => ({
      collection: r.collection,
      id: String(r.id),
      data: serializeValue(r.data) || {},
      updated_at: new Date().toISOString(),
    }));
    try {
      const { error } = await supabase.from(TABLE).upsert(chunk, {
        onConflict: 'collection,id',
      });
      if (error) {
        console.error(`[Supabase ${SUPABASE_SCHEMA}] batch upsert failed:`, error.message);
      }
    } catch (err) {
      console.error(`[Supabase ${SUPABASE_SCHEMA}] batch upsert error:`, err);
    }
  }
}

export async function deleteSupabaseDoc(collectionName, docId) {
  if (!isSupabaseActive() || !collectionName || !docId) return;
  try {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .eq('collection', collectionName)
      .eq('id', String(docId));
    if (error) {
      console.error(`[Supabase ${SUPABASE_SCHEMA}] delete failed (${collectionName}/${docId}):`, error.message);
    }
  } catch (err) {
    console.error(`[Supabase ${SUPABASE_SCHEMA}] delete error:`, err);
  }
}

export async function insertSupabaseDemoLead(lead) {
  if (!isSupabaseActive() || !lead) return;
  try {
    const { error } = await supabase.from('demo_leads').insert({
      id: lead.id,
      name: lead.name,
      hospital: lead.hospital,
      contact: lead.contact,
      source: lead.source || 'Product Landing Page',
    });
    if (error) {
      console.error(`[Supabase ${SUPABASE_SCHEMA}] demo_leads insert failed:`, error.message);
    }
  } catch (err) {
    console.error(`[Supabase ${SUPABASE_SCHEMA}] demo_leads insert error:`, err);
  }
}

/**
 * Pulls all documents from HIS_LEDGER.documents into the local cache on app startup.
 * If HIS_LEDGER.documents is completely empty, seeds Supabase from the initial local cache once.
 */
export function hydrateAllFromSupabase() {
  if (!isSupabaseActive()) return Promise.resolve({ mode: 'local' });
  if (hydrationDone) return Promise.resolve({ mode: 'supabase' });
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from(TABLE)
        .select('collection, id, data');

      if (error) {
        console.error(`[Supabase ${SUPABASE_SCHEMA}] hydrate failed:`, error.message);
        return { mode: 'local-fallback', error: error.message };
      }

      if (!data || data.length === 0) {
        // First-time Supabase connection: push seeded local collections into HIS_LEDGER.documents
        const seedCollections = [
          'users',
          'PRO',
          'RMP',
          'assigningDoctor',
          'DoctorMaster',
          'specialDiscountMaster',
          'uploads',
          'his_patients',
          'his_staff',
          'his_opd',
          'his_ipd',
          'his_lab_orders',
          'his_pharmacy',
          'his_invoices',
          'his_prescriptions',
          'his_emergency',
          'his_insurance',
        ];
        const rows = [];
        seedCollections.forEach((colName) => {
          const map = readCollection(colName);
          Object.entries(map).forEach(([id, docData]) => {
            rows.push({ collection: colName, id, data: docData });
          });
        });
        if (rows.length > 0) {
          await upsertSupabaseBatch(rows);
        }
        hydrationDone = true;
        console.info(`[Supabase ${SUPABASE_SCHEMA}] Seeded ${rows.length} initial documents.`);
        return { mode: 'supabase-seeded', count: rows.length };
      }

      // Group rows by collection and update localStorage cache directly
      const grouped = new Map();
      data.forEach((row) => {
        if (!grouped.has(row.collection)) grouped.set(row.collection, {});
        grouped.get(row.collection)[row.id] = row.data;
      });

      const STORAGE_PREFIX = 'rrcp_local_db_v1:';
      for (const [colName, map] of grouped.entries()) {
        localStorage.setItem(`${STORAGE_PREFIX}${colName}`, JSON.stringify(map));
      }

      hydrationDone = true;
      console.info(`[Supabase ${SUPABASE_SCHEMA}] Hydrated ${data.length} documents across ${grouped.size} collections.`);
      return { mode: 'supabase', count: data.length };
    } catch (err) {
      console.error(`[Supabase ${SUPABASE_SCHEMA}] hydrate error:`, err);
      return { mode: 'local-fallback', error: err.message };
    } finally {
      hydrationPromise = null;
    }
  })();

  return hydrationPromise;
}
