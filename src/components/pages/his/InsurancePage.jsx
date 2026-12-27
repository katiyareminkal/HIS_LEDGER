import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { logActivity } from '../../../localDb/auditLog';
import { ShieldPlus, Plus, X } from 'lucide-react';

export default function InsurancePage() {
  const [claims, setClaims] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ patientName: '', tpa: 'Star Health', policyNo: '', claimedAmount: 50000, approvedAmount: 0 });

  useEffect(() => {
    getDocs(collection(db, 'his_insurance_claims')).then((snap) => {
      setClaims(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    const claimId = `TPA-${Date.now().toString().slice(-4)}`;
    const record = {
      claimId,
      date: new Date().toISOString().split('T')[0],
      patientName: form.patientName,
      tpa: form.tpa,
      policyNo: form.policyNo,
      claimedAmount: Number(form.claimedAmount || 0),
      approvedAmount: Number(form.approvedAmount || 0),
      status: 'Pre-Auth Requested',
    };
    await setDoc(doc(db, 'his_insurance_claims', claimId), record);
    logActivity({ module: 'HIS', action: 'Submitted TPA Claim', target: claimId, details: `${form.patientName} — ${form.tpa} ₹${record.claimedAmount}` });
    setClaims((prev) => [{ id: claimId, ...record }, ...prev]);
    setShowModal(false);
  };

  const updateStatus = async (claim, status) => {
    const approvedAmount = status === 'Approved' || status === 'Settled' ? claim.claimedAmount : claim.approvedAmount;
    await updateDoc(doc(db, 'his_insurance_claims', claim.claimId), { status, approvedAmount });
    logActivity({ module: 'HIS', action: 'Updated TPA Claim', target: claim.claimId, details: `Status changed to ${status}` });
    setClaims((prev) => prev.map((c) => (c.claimId === claim.claimId ? { ...c, status, approvedAmount } : c)));
  };

  const totalClaimed = claims.reduce((s, c) => s + Number(c.claimedAmount || 0), 0);
  const totalApproved = claims.reduce((s, c) => s + Number(c.approvedAmount || 0), 0);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <ShieldPlus className="h-6 w-6 text-indigo-600" />
            Insurance &amp; TPA Claims
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track cashless pre-authorizations, approved amounts, and TPA settlements.
          </p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> New Pre-Auth Claim
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="brand-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Claims</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 mt-1">{claims.length}</div>
        </div>
        <div className="brand-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Claimed Amount</div>
          <div className="text-2xl font-bold tabular-nums text-indigo-600 mt-1">₹{totalClaimed.toLocaleString('en-IN')}</div>
        </div>
        <div className="brand-card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Approved Amount</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600 mt-1">₹{totalApproved.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Claim ID</th>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">TPA / Policy</th>
                <th className="px-4 py-3 text-right">Claimed</th>
                <th className="px-4 py-3 text-right">Approved</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {claims.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-slate-500">No TPA claims submitted yet.</td></tr>
              ) : (
                claims.map((c) => (
                  <tr key={c.claimId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{c.claimId}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{c.patientName}</td>
                    <td className="px-4 py-3 text-slate-600">{c.tpa} • <span className="font-mono text-[11px]">{c.policyNo}</span></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">₹{Number(c.claimedAmount || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">₹{Number(c.approvedAmount || 0).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        c.status === 'Settled' || c.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : c.status === 'Rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}>{c.status}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex gap-1.5">
                        {c.status === 'Pre-Auth Requested' && (
                          <button onClick={() => updateStatus(c, 'Approved')} className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-semibold">Approve</button>
                        )}
                        {c.status === 'Approved' && (
                          <button onClick={() => updateStatus(c, 'Settled')} className="bg-slate-900 text-white px-2.5 py-1 rounded-lg text-[11px] font-semibold">Settle</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">New Pre-Auth Claim</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <input required placeholder="Patient Name" value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} className="brand-input w-full text-xs" />
              <input required placeholder="TPA / Insurer (e.g. Star Health)" value={form.tpa} onChange={(e) => setForm({ ...form, tpa: e.target.value })} className="brand-input w-full text-xs" />
              <input required placeholder="Policy Number" value={form.policyNo} onChange={(e) => setForm({ ...form, policyNo: e.target.value })} className="brand-input w-full text-xs" />
              <input required type="number" placeholder="Claimed Amount (₹)" value={form.claimedAmount} onChange={(e) => setForm({ ...form, claimedAmount: e.target.value })} className="brand-input w-full text-xs" />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Submit Claim</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
