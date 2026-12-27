// Unified audit logger for both CareFlow HIS and RefCalc RRCP (persisted in localStorage).
// Ready to swap with a Supabase `audit_logs` table insert later.
import { readCollection, writeCollection, generateId } from './store';
import { authInstance } from './auth';

const LOGS_COLLECTION = 'audit_logs';
const MAX_LOGS = 500;

export function logActivity({ module = 'HIS', action = 'Action', details = '', target = '' }) {
  try {
    const user = authInstance.currentUser;
    const users = readCollection('users');
    const profile = user ? users[user.uid] : null;

    const logs = readCollection(LOGS_COLLECTION);
    const id = generateId('log');

    logs[id] = {
      id,
      module, // 'HIS' | 'RRCP' | 'AUTH'
      action,
      target,
      details,
      userName: profile?.name || user?.displayName || 'System',
      userEmail: user?.email || 'system@local.dev',
      userRole: profile?.role || 'Unknown',
      timestamp: new Date().toISOString(),
    };

    // Keep only the latest MAX_LOGS entries so localStorage stays lean
    const entries = Object.entries(logs).sort(
      (a, b) => new Date(b[1].timestamp) - new Date(a[1].timestamp)
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_LOGS));
    writeCollection(LOGS_COLLECTION, trimmed);
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export function getActivityLogs(moduleFilter = 'ALL') {
  const logs = readCollection(LOGS_COLLECTION);
  return Object.values(logs)
    .filter((entry) => moduleFilter === 'ALL' || entry.module === moduleFilter)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}
