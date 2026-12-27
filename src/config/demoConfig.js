// Centralized Demo Mode & MedLedger lock configuration for CareFlow HIS + MedLedger.
// Set VITE_DEMO_MODE="true" / VITE_LOCK_MEDLEDGER="true" when deploying a public sandbox,
// or flip the defaults below.

import { insertSupabaseDemoLead } from '../localDb/supabaseSync';

const DEMO_STORAGE_KEY = 'careflow_demo_mode_v1';
const LOCK_STORAGE_KEY = 'careflow_lock_medledger_v1';
const LEADS_STORAGE_KEY = 'careflow_demo_leads_v1';

export const DEMO_BRAND = {
  productName: 'CareFlow HIS + MedLedger',
  company: 'AskMeSolutions',
  website: 'https://askmesolutions.com',
  websiteLabel: 'askmesolutions.com',
  whatsappNumber: '919111900007',
  email: 'sales@askmesolutions.com',
};

// Default to true for the Demo Banner so screenshots always carry brand attribution.
// Default MedLedger lock to false so Super Admin can still test everything locally;
// flip via setMedLedgerLocked(true) or env var VITE_LOCK_MEDLEDGER="true" for public demos.
export function isDemoModeEnabled() {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(DEMO_STORAGE_KEY);
  if (saved !== null) return saved === 'true';
  return import.meta.env.VITE_DEMO_MODE !== 'false';
}

export function setDemoModeEnabled(enabled) {
  localStorage.setItem(DEMO_STORAGE_KEY, enabled ? 'true' : 'false');
}

export function isMedLedgerLocked() {
  if (typeof window === 'undefined') return false;
  const saved = localStorage.getItem(LOCK_STORAGE_KEY);
  if (saved !== null) return saved === 'true';
  return import.meta.env.VITE_LOCK_MEDLEDGER === 'true';
}

export function setMedLedgerLocked(locked) {
  localStorage.setItem(LOCK_STORAGE_KEY, locked ? 'true' : 'false');
}

export function getWhatsAppUrl(customMessage) {
  const msg =
    customMessage ||
    `Hi AskMeSolutions, I would like to book a 15-min private demo of ${DEMO_BRAND.productName}.`;
  return `https://wa.me/${DEMO_BRAND.whatsappNumber}?text=${encodeURIComponent(msg)}`;
}

export function saveDemoLead(lead) {
  try {
    const raw = localStorage.getItem(LEADS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const entry = {
      id: `LEAD_${Date.now().toString(36).toUpperCase()}`,
      name: String(lead.name || '').trim(),
      hospital: String(lead.hospital || '').trim(),
      contact: String(lead.contact || '').trim(),
      source: lead.source || 'Product Landing Page',
      createdAt: new Date().toISOString(),
    };
    list.unshift(entry);
    localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(list));
    insertSupabaseDemoLead(entry);
    return entry;
  } catch (err) {
    console.error('Failed to save demo lead:', err);
    return null;
  }
}

export function getDemoLeads() {
  try {
    const raw = localStorage.getItem(LEADS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
