import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { logActivity } from '../../../localDb/auditLog';
import { Siren, Plus, X } from 'lucide-react';

const TRIAGE_STYLES = {
  Red: 'bg-rose-50 border-rose-300 text-rose-800',
  Yellow: 'bg-amber-50 border-amber-300 text-amber-800',
  Green: 'bg-emerald-50 border-emerald-300 text-emerald-800',
};

export default function EmergencyPage() {
  const [cases, setCases] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ patientName: '', age: '', complaint: '', triage: 'Red', vitals: 'BP 110/70, SpO2 94%', doctorName: 'Dr. Anil Kumar' });

  useEffect(() => {
    getDocs(collection(db, 'his_emergency')).then((snap) => {
      setCases(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    const erId = `ER-${Date.now().toString().slice(-4)}`;
    const record = {
      erId,
      ...form,
      arrivalTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      status: 'Active',
    };
    await setDoc(doc(db, 'his_emergency', erId), record);
    logActivity({ module: 'HIS', action: 'ER Arrival Logged', target: erId, details: `${form.patientName} — Triage ${form.triage}` });
    setCases((prev) => [{ id: erId, ...record }, ...prev]);
    setShowModal(false);
    setForm({ patientName: '', age: '', complaint: '', triage: 'Red', vitals: '', doctorName: 'Dr. Anil Kumar' });
  };

  const setStatus = async (erId, status) => {
    await updateDoc(doc(db, 'his_emergency', erId), { status });
    logActivity({ module: 'HIS', action: 'ER Status Updated', target: erId, details: `Moved to ${status}` });
    setCases((prev) => prev.map((c) => (c.erId === erId ? { ...c, status } : c)));
  };

  const counts = {
    Red: cases.filter((c) => c.triage === 'Red' && c.status === 'Active').length,
    Yellow: cases.filter((c) => c.triage === 'Yellow' && c.status === 'Active').length,
    Green: cases.filter((c) => c.triage === 'Green' && c.status === 'Active').length,
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Siren className="h-6 w-6 text-rose-600" />
            Emergency (ER) Triage Board
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Color-coded casualty intake, critical vitals, and rapid IPD transfer tracking.
          </p>
        </div>
        <button onClick={() => setShowModal(true)} className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 transition">
          <Plus className="h-4 w-4" /> Log ER Arrival
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { level: 'Red', label: 'Critical / Resuscitation', cls: 'border-rose-300 bg-rose-50 text-rose-700' },
          { level: 'Yellow', label: 'Urgent Observation', cls: 'border-amber-300 bg-amber-50 text-amber-800' },
          { level: 'Green', label: 'Stable / Minor', cls: 'border-emerald-300 bg-emerald-50 text-emerald-700' },
        ].map((t) => (
          <div key={t.level} className={`rounded-2xl border p-5 ${t.cls}`}>
            <div className="text-[11px] font-bold uppercase tracking-wider">{t.level} Triage</div>
            <div className="text-3xl font-bold tabular-nums mt-1">{counts[t.level]}</div>
            <div className="text-xs opacity-80 mt-0.5">{t.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cases.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 brand-card p-10 text-center text-sm text-slate-500">
            No active emergency arrivals. Click <strong>Log ER Arrival</strong> to register a casualty case.
          </div>
        ) : (
          cases.map((c) => (
            <div key={c.erId} className={`rounded-2xl border p-5 space-y-3 ${TRIAGE_STYLES[c.triage] || 'bg-white border-slate-200'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-[11px] font-bold">{c.erId} • {c.arrivalTime}</span>
                  <div className="text-base font-bold text-slate-900 mt-0.5">{c.patientName} ({c.age || '?'}y)</div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 border border-current">{c.status}</span>
              </div>
              <div className="text-xs text-slate-800"><strong>Complaint:</strong> {c.complaint}</div>
              <div className="text-xs text-slate-700"><strong>Vitals:</strong> {c.vitals || '—'}</div>
              <div className="text-xs text-slate-700"><strong>ER Doctor:</strong> {c.doctorName}</div>
              {c.status === 'Active' && (
                <div className="flex gap-2 pt-2">
                  <button onClick={() => setStatus(c.erId, 'Transferred to IPD')} className="flex-1 bg-slate-900 text-white py-1.5 rounded-lg text-[11px] font-semibold">Transfer to IPD</button>
                  <button onClick={() => setStatus(c.erId, 'Discharged')} className="flex-1 bg-white border border-slate-300 text-slate-800 py-1.5 rounded-lg text-[11px] font-semibold">Discharge</button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Log Emergency Arrival</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <input required placeholder="Patient Name" value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} className="brand-input w-full text-xs" />
              <div className="grid grid-cols-2 gap-3">
                <input type="number" placeholder="Age" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} className="brand-input text-xs" />
                <select value={form.triage} onChange={(e) => setForm({ ...form, triage: e.target.value })} className="brand-input text-xs">
                  <option value="Red">Red (Critical)</option>
                  <option value="Yellow">Yellow (Urgent)</option>
                  <option value="Green">Green (Stable)</option>
                </select>
              </div>
              <input required placeholder="Chief Complaint" value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} className="brand-input w-full text-xs" />
              <input placeholder="Vitals (BP, Pulse, SpO2)" value={form.vitals} onChange={(e) => setForm({ ...form, vitals: e.target.value })} className="brand-input w-full text-xs" />
              <input placeholder="Assigned ER Doctor" value={form.doctorName} onChange={(e) => setForm({ ...form, doctorName: e.target.value })} className="brand-input w-full text-xs" />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2 rounded-xl text-xs">Admit to Triage</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
