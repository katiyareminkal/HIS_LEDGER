import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { BedDouble, X, CheckCircle2 } from 'lucide-react';
import { logActivity } from '../../../localDb/auditLog';

export default function IpdPage() {
  const [beds, setBeds] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [admitBed, setAdmitBed] = useState(null);
  const [form, setForm] = useState({ patientUhid: '', doctorName: '', diagnosis: '' });

  useEffect(() => {
    const load = async () => {
      const [bSnap, pSnap, dSnap] = await Promise.all([
        getDocs(collection(db, 'his_beds')),
        getDocs(collection(db, 'his_patients')),
        getDocs(collection(db, 'his_staff')),
      ]);
      setBeds(bSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.bedId.localeCompare(b.bedId)));
      setPatients(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setDoctors(dSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    load();
  }, []);

  const wards = useMemo(() => {
    const map = {};
    beds.forEach((b) => {
      if (!map[b.ward]) map[b.ward] = [];
      map[b.ward].push(b);
    });
    return Object.entries(map);
  }, [beds]);

  const handleAdmit = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => p.uhid === form.patientUhid);
    if (!patient || !admitBed) return;
    const payload = {
      status: 'Occupied',
      patientUhid: patient.uhid,
      patientName: patient.name,
      doctorName: form.doctorName,
      diagnosis: form.diagnosis,
      admittedAt: new Date().toISOString().split('T')[0],
    };
    await updateDoc(doc(db, 'his_beds', admitBed.bedId), payload);
    logActivity({
      module: 'HIS',
      action: 'Admitted Patient',
      target: admitBed.bedId,
      details: `${patient.name} admitted to ${admitBed.ward} ward`,
    });
    setBeds((prev) => prev.map((b) => (b.bedId === admitBed.bedId ? { ...b, ...payload } : b)));
    setAdmitBed(null);
    setForm({ patientUhid: '', doctorName: '', diagnosis: '' });
  };

  const handleDischarge = async (bedId) => {
    const payload = { status: 'Cleaning', patientUhid: '', patientName: '', doctorName: '', diagnosis: '', admittedAt: '' };
    await updateDoc(doc(db, 'his_beds', bedId), payload);
    logActivity({
      module: 'HIS',
      action: 'Discharged Patient',
      target: bedId,
      details: `Bed ${bedId} moved to Cleaning`,
    });
    setBeds((prev) => prev.map((b) => (b.bedId === bedId ? { ...b, ...payload } : b)));
  };

  const markReady = async (bedId) => {
    await updateDoc(doc(db, 'his_beds', bedId), { status: 'Available' });
    setBeds((prev) => prev.map((b) => (b.bedId === bedId ? { ...b, status: 'Available' } : b)));
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <BedDouble className="h-6 w-6 text-indigo-600" />
            IPD &amp; Visual Bed Board
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitor ward occupancy in real time, admit patients, discharge, and mark beds ready.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Occupied</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Cleaning</span>
        </div>
      </div>

      {wards.map(([wardName, wardBeds]) => (
        <div key={wardName} className="brand-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">{wardName} Ward</h2>
            <span className="text-xs font-medium text-slate-500">
              ₹{wardBeds[0]?.ratePerDay?.toLocaleString('en-IN')}/day • {wardBeds.filter((b) => b.status === 'Occupied').length}/{wardBeds.length} occupied
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {wardBeds.map((b) => (
              <div
                key={b.bedId}
                className={`rounded-xl border p-3.5 flex flex-col justify-between min-h-[132px] transition ${
                  b.status === 'Occupied'
                    ? 'bg-indigo-50/70 border-indigo-200'
                    : b.status === 'Cleaning'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-emerald-50/40 border-emerald-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900">{b.bedId}</span>
                    <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      b.status === 'Occupied' ? 'bg-indigo-100 text-indigo-700'
                      : b.status === 'Cleaning' ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-700'
                    }`}>{b.status}</span>
                  </div>
                  {b.status === 'Occupied' ? (
                    <div className="mt-2.5 text-[11px] space-y-0.5">
                      <div className="font-bold text-slate-900 truncate">{b.patientName}</div>
                      <div className="text-slate-600 truncate">{b.doctorName}</div>
                      <div className="text-slate-500 truncate">{b.diagnosis}</div>
                    </div>
                  ) : (
                    <div className="mt-4 text-[11px] text-slate-500">
                      {b.status === 'Cleaning' ? 'Sanitizing bed...' : 'Ready for admission'}
                    </div>
                  )}
                </div>
                <div className="mt-3">
                  {b.status === 'Available' && (
                    <button onClick={() => setAdmitBed(b)} className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-600 text-white text-[11px] font-semibold transition">
                      Admit
                    </button>
                  )}
                  {b.status === 'Occupied' && (
                    <button onClick={() => handleDischarge(b.bedId)} className="w-full py-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-[11px] font-semibold transition">
                      Discharge
                    </button>
                  )}
                  {b.status === 'Cleaning' && (
                    <button onClick={() => markReady(b.bedId)} className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition">
                      <CheckCircle2 className="h-3 w-3" /> Mark Ready
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {admitBed && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Admit to {admitBed.bedId} ({admitBed.ward})</h2>
              <button onClick={() => setAdmitBed(null)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient</label>
                <select required value={form.patientUhid} onChange={(e) => setForm({ ...form, patientUhid: e.target.value })} className="brand-input w-full text-xs">
                  <option value="">Select patient</option>
                  {patients.map((p) => <option key={p.uhid} value={p.uhid}>{p.name} ({p.uhid})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Admitting Doctor</label>
                <select required value={form.doctorName} onChange={(e) => setForm({ ...form, doctorName: e.target.value })} className="brand-input w-full text-xs">
                  <option value="">Select doctor</option>
                  {doctors.map((d) => <option key={d.staffId} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Diagnosis</label>
                <input required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="e.g. Pneumonia Observation" className="brand-input w-full text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setAdmitBed(null)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Confirm Admission</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
