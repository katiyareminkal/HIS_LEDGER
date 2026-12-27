import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { Stethoscope, Plus, X, Clock, CheckCircle2 } from 'lucide-react';
import { logActivity } from '../../../localDb/auditLog';

export default function OpdPage() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    patientUhid: '',
    doctorId: '',
    slot: '11:30 AM',
    visitType: 'Walk-in',
    referringDoctor: 'SELF',
  });

  useEffect(() => {
    const load = async () => {
      const [oSnap, pSnap, dSnap] = await Promise.all([
        getDocs(collection(db, 'his_opd')),
        getDocs(collection(db, 'his_patients')),
        getDocs(collection(db, 'his_staff')),
      ]);
      setAppointments(oSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setPatients(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setDoctors(dSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    load();
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => p.uhid === form.patientUhid);
    const doctor = doctors.find((d) => d.staffId === form.doctorId);
    if (!patient || !doctor) return;
    const idx = appointments.length + 1;
    const id = `OPD-${String(idx).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
    const record = {
      token: `T-${String(idx).padStart(2, '0')}`,
      patientUhid: patient.uhid,
      patientName: patient.name,
      doctorName: doctor.name,
      department: doctor.department,
      date: new Date().toISOString().split('T')[0],
      slot: form.slot,
      visitType: form.visitType,
      referringDoctor: form.referringDoctor || 'SELF',
      fee: doctor.fee || 700,
      status: 'Waiting',
    };
    await setDoc(doc(db, 'his_opd', id), record);
    logActivity({
      module: 'HIS',
      action: 'Booked OPD Token',
      target: record.token,
      details: `${patient.name} with ${doctor.name} (${record.visitType})`,
    });
    setAppointments((prev) => [{ id, ...record }, ...prev]);
    setShowModal(false);
  };

  const updateStatus = async (id, status) => {
    await updateDoc(doc(db, 'his_opd', id), { status });
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Stethoscope className="h-6 w-6 text-sky-600" />
            OPD &amp; Appointments
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live outpatient token queue, walk-in bookings, and consultation status workflow.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          New OPD Token
        </button>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Token</th>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">Doctor / Dept</th>
                <th className="px-4 py-3 text-left">Slot</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Referring Doctor</th>
                <th className="px-4 py-3 text-right">Fee</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Advance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => (
                <tr key={a.id} className="hover:bg-sky-50/30 transition">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{a.token}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{a.patientName}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{a.patientUhid}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{a.doctorName}</div>
                    <div className="text-[11px] text-slate-400">{a.department}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-slate-400" /> {a.slot}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{a.visitType}</td>
                  <td className="px-4 py-3 text-slate-600">{a.referringDoctor || 'SELF'}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">₹{Number(a.fee || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      a.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : a.status === 'In Consultation' ? 'bg-sky-50 text-sky-700 border border-sky-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>{a.status}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {a.status === 'Waiting' && (
                      <button onClick={() => updateStatus(a.id, 'In Consultation')} className="brand-btn-secondary px-2.5 py-1 text-[11px]">
                        Start Visit
                      </button>
                    )}
                    {a.status === 'In Consultation' && (
                      <button onClick={() => updateStatus(a.id, 'Completed')} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1 rounded-lg text-[11px]">
                        Complete
                      </button>
                    )}
                    {a.status === 'Completed' && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 text-[11px] font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Done
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Book OPD Appointment</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleBook} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient</label>
                <select required value={form.patientUhid} onChange={(e) => setForm({ ...form, patientUhid: e.target.value })} className="brand-input w-full text-xs">
                  <option value="">Select patient</option>
                  {patients.map((p) => <option key={p.uhid} value={p.uhid}>{p.name} ({p.uhid})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Consulting Doctor</label>
                <select required value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })} className="brand-input w-full text-xs">
                  <option value="">Select doctor</option>
                  {doctors.map((d) => <option key={d.staffId} value={d.staffId}>{d.name} — {d.department} (₹{d.fee})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Time Slot</label>
                  <input value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Type</label>
                  <select value={form.visitType} onChange={(e) => setForm({ ...form, visitType: e.target.value })} className="brand-input w-full text-xs">
                    <option>Walk-in</option><option>New Visit</option><option>Follow-up</option><option>Emergency</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Referring Doctor (for RRCP)</label>
                <input value={form.referringDoctor} onChange={(e) => setForm({ ...form, referringDoctor: e.target.value })} placeholder="Dr. Anil Kumar or SELF" className="brand-input w-full text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Issue Token</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
