import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../Firebase/firebase';
import { logActivity } from '../../localDb/auditLog';
import {
  Settings,
  Save,
  Building2,
  ShieldCheck,
  Download,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';

const DEFAULT_HIS_SETTINGS = {
  hospitalName: 'CareFlow Multi-Specialty Hospital',
  branchCode: 'MCH-NOIDA-01',
  address: 'D-9, Sector-3, Noida, Uttar Pradesh - 201301',
  phone: '+91 9111900007',
  email: 'admin@careflowhis.local',
  gstNumber: '09AABCU9603R1ZM',
  currency: 'INR (₹)',
  defaultOpdFee: 700,
  autoSyncInvoicesToRrcp: false,
  requireAllergyAlert: true,
};

const DEFAULT_RRCP_SETTINGS = {
  suiteName: 'MedLedger — Partner Settlements',
  defaultIncentiveCycle: 7,
  defaultFallbackGroup: 'MAX_DISCOUNT',
  requireAdjustmentApproval: true,
  requireMasterApproval: true,
  defaultBankExportFormat: 'XLSX',
  whatsappHeader: 'MedLedger Partner Payout Statement',
  autoResetPendingOnApprove: true,
};

export default function SettingsPage({ mode = 'HIS' }) {
  const isRrcp = mode === 'RRCP';
  const docId = isRrcp ? 'rrcp_config' : 'his_config';
  const defaults = isRrcp ? DEFAULT_RRCP_SETTINGS : DEFAULT_HIS_SETTINGS;

  const [form, setForm] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'app_settings', docId));
        if (snap.exists()) {
          setForm({ ...defaults, ...snap.data() });
        } else {
          setForm(defaults);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [docId]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await setDoc(doc(db, 'app_settings', docId), {
        ...form,
        updatedAt: new Date().toISOString(),
      });
      logActivity({
        module: isRrcp ? 'RRCP' : 'HIS',
        action: 'Updated Settings',
        target: docId,
        details: `Saved ${isRrcp ? 'RRCP Finance' : 'CareFlow HIS'} configuration`,
      });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
      alert('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = () => {
    const backup = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('rrcp_local_')) {
        backup[key] = localStorage.getItem(key);
      }
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CareFlow_${mode}_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logActivity({
      module: isRrcp ? 'RRCP' : 'HIS',
      action: 'Exported Backup',
      target: 'localStorage',
      details: `Downloaded JSON backup from ${mode} settings`,
    });
  };

  const handleResetLocalDb = () => {
    const ok = window.confirm(
      'Reset ALL local data (HIS + RRCP) back to the default demo seed? This will reload the app.'
    );
    if (!ok) return;
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('rrcp_local_db_v1:')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Loading settings...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            {isRrcp ? (
              <ShieldCheck className="h-6 w-6 text-indigo-600" />
            ) : (
              <Building2 className="h-6 w-6 text-teal-600" />
            )}
            {isRrcp ? 'MedLedger Settings' : 'CareFlow HIS Settings'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isRrcp
              ? 'Configure calculation defaults, approval rules, and export preferences (Super Admin only).'
              : 'Manage hospital profile, contact info, billing defaults, and operational toggles.'}
          </p>
        </div>

        {savedBanner && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            Settings saved
          </span>
        )}
      </div>

      {/* Main Form */}
      <form onSubmit={handleSave} className="brand-card p-6 md:p-7 space-y-6">
        {isRrcp ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Suite Display Name</label>
                <input
                  value={form.suiteName}
                  onChange={(e) => setForm({ ...form, suiteName: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Incentive Cycle (days)</label>
                <input
                  type="number"
                  value={form.defaultIncentiveCycle}
                  onChange={(e) => setForm({ ...form, defaultIncentiveCycle: Number(e.target.value) })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Bank Export Format</label>
                <select
                  value={form.defaultBankExportFormat}
                  onChange={(e) => setForm({ ...form, defaultBankExportFormat: e.target.value })}
                  className="brand-input w-full text-sm"
                >
                  <option value="XLSX">Excel (.xlsx)</option>
                  <option value="CSV">CSV (.csv)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">WhatsApp Statement Header</label>
                <input
                  value={form.whatsappHeader}
                  onChange={(e) => setForm({ ...form, whatsappHeader: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Governance Rules</div>
              {[
                { key: 'requireAdjustmentApproval', label: 'Require Super Admin approval for manual adjustments (userSDis)' },
                { key: 'requireMasterApproval', label: 'Stage master table edits (*_new) for approval before applying' },
                { key: 'autoResetPendingOnApprove', label: 'Reset pending paidAmount to ₹0 after moving to approvedPaymentAmount' },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form[t.key])}
                    onChange={(e) => setForm({ ...form, [t.key]: e.target.checked })}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Hospital Name</label>
                <input
                  value={form.hospitalName}
                  onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Branch Code</label>
                <input
                  value={form.branchCode}
                  onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
                  className="brand-input w-full text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">GST Number</label>
                <input
                  value={form.gstNumber}
                  onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                  className="brand-input w-full text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Contact Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Support Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Hospital Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default OPD Fee (₹)</label>
                <input
                  type="number"
                  value={form.defaultOpdFee}
                  onChange={(e) => setForm({ ...form, defaultOpdFee: Number(e.target.value) })}
                  className="brand-input w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Currency</label>
                <input
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="brand-input w-full text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Operational Toggles</div>
              {[
                { key: 'requireAllergyAlert', label: 'Highlight patient allergy badges prominently in EMR & OPD views' },
                { key: 'autoSyncInvoicesToRrcp', label: 'Auto-queue paid hospital invoices with referring doctors for RRCP sync' },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form[t.key])}
                    onChange={(e) => setForm({ ...form, [t.key]: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="brand-btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Local Data Backup & Reset */}
      <div className="brand-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-slate-600" />
          <h2 className="text-sm font-bold text-slate-900">Data Management (Local DB)</h2>
        </div>
        <p className="text-xs text-slate-500">
          Export a complete JSON snapshot before migrating to Supabase, or reset local storage back to the default demo dataset.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="brand-btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export Local Backup (JSON)
          </button>
          <button
            type="button"
            onClick={handleResetLocalDb}
            className="bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-semibold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
