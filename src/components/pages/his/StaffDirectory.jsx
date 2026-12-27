import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { UserCog, Plus, X, Phone, Clock } from 'lucide-react';
import { syncAllHisToRrcp } from '../../../localDb/hisRrcpSync';
import { logActivity } from '../../../localDb/auditLog';

export default function StaffDirectory() {
  const [staff, setStaff] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', role: 'Consultant', department: 'General Medicine', qualification: 'MBBS, MD', cabin: 'OPD-101', timings: '09:00 AM – 03:00 PM', fee: 700, phone: '', status: 'Available' });

  useEffect(() => {
    getDocs(collection(db, 'his_staff')).then((snap) => {
      setStaff(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    const staffId = `DOC-${101 + staff.length + Math.floor(Math.random() * 50)}`;
    const record = { staffId, ...form, fee: Number(form.fee || 0) };
    await setDoc(doc(db, 'his_staff', staffId), record);
    syncAllHisToRrcp();
    logActivity({
      module: 'HIS',
      action: 'Added Doctor (Auto-Synced)',
      target: staffId,
      details: `${record.name} (${record.department}) synced to RRCP DoctorMaster`,
    });
    setStaff((prev) => [{ id: staffId, ...record }, ...prev]);
    setShowModal(false);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <UserCog className="h-6 w-6 text-indigo-600" />
            Doctors &amp; Staff Directory
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Hospital consultants, departments, cabins, OPD schedules, and consultation fees.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add Doctor
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {staff.map((s) => (
          <div key={s.staffId} className="brand-card brand-card-hover p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center">
                  {s.name.replace(/^dr\.?\s*/i, '').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">{s.name}</div>
                  <div className="text-xs text-slate-500">{s.department} • {s.cabin}</div>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                s.status === 'Available' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : s.status === 'In Consultation' ? 'bg-sky-50 text-sky-700 border border-sky-200'
                : 'bg-slate-100 text-slate-600'
              }`}>{s.status}</span>
            </div>
            <div className="text-xs text-slate-600">{s.qualification} • {s.role}</div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-slate-500"><Clock className="h-3.5 w-3.5" /> {s.timings}</span>
              <span className="font-bold tabular-nums text-slate-900">₹{Number(s.fee || 0)}</span>
            </div>
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {s.phone || '—'}</div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Add Doctor / Staff</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <input required placeholder="Dr. Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="brand-input w-full text-xs" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="brand-input text-xs" />
                <input placeholder="Cabin" value={form.cabin} onChange={(e) => setForm({ ...form, cabin: e.target.value })} className="brand-input text-xs" />
                <input placeholder="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="brand-input text-xs" />
                <input type="number" placeholder="Fee (₹)" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} className="brand-input text-xs" />
              </div>
              <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="brand-input w-full text-xs" />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Save Doctor</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
