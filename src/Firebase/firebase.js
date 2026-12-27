// Local database entry point (replaces live Firebase for local development).
// All data is persisted in browser localStorage; swap src/localDb/* with Supabase later.
import { getAuth } from '../localDb/auth';
import { getFirestore } from '../localDb/firestore';
import { getStorage, ref, uploadBytesResumable } from '../localDb/storage';
import { seedLocalDatabase } from '../localDb/seed';
import { seedHisDatabase } from '../localDb/hisSeed';
import { hydrateAllFromSupabase } from '../localDb/supabaseSync';

seedLocalDatabase();
seedHisDatabase();
// Syncs with Supabase schema HIS_LEDGER automatically when VITE_SUPABASE_URL/KEY are set
hydrateAllFromSupabase();

const auth = getAuth();
const db = getFirestore();
const storage = getStorage();

export { auth, db, storage, ref, uploadBytesResumable };
