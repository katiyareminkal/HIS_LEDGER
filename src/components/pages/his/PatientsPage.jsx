import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { Users, Search, UserPlus, X, Phone, HeartPulse, Shield, AlertCircle } from 'lucide-react';
import { logActivity } from '../../../localDb/auditLog';

export default function PatientsPage() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    bloodGroup: 'O+',
    phone: '',
    email: '',
    address: '',
    emergencyContact: '',
    insurance: 'Self Pay',
    allergies: 'None',
    bp: '120/80',
    pulse: '76 bpm',
    temp: '98.4°F',
    spo2: '99%',
  });

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(collection(db, 'his_patients'));
        setPatients(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.uhid || '').toLowerCase().includes(q) ||
        String(p.phone || '').includes(q)
    );
  }, [patients, search]);

  const handleRegister = async (e) => {
    e.preventDefault();
    const nextNum = 1001 + patients.length + Math.floor(Math.random() * 50);
    const uhid = `UHID-${nextNum}`;
    const newPatient = {
      uhid,
      name: form.name.trim(),
      age: Number(form.age) || 0,
      gender: form.gender,
      bloodGroup: form.bloodGroup,
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      emergencyContact: form.emergencyContact.trim(),
      insurance: form.insurance,
      allergies: form.allergies.trim() || 'None',
      registeredAt: new Date().toISOString().split('T')[0],
      vitals: { bp: form.bp, pulse: form.pulse, temp: form.temp, spo2: form.spo2 },
    };
    await setDoc(doc(db, 'his_patients', uhid), newPatient);
    logActivity({
      module: 'HIS',
      action: 'Registered Patient',
      target: uhid,
      details: `${newPatient.name} (${newPatient.age}y ${newPatient.gender})`,
    });
    setPatients((prev) => [{ id: uhid, ...newPatient }, ...prev]);
    setShowModal(false);
    setForm({
      name: '', age: '', gender: 'Male', bloodGroup: 'O+', phone: '', email: '',
      address: '', emergencyContact: '', insurance: 'Self Pay', allergies: 'None',
      bp: '120/80', pulse: '76 bpm', temp: '98.4°F', spo2: '99%',
    });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="h-6 w-6 text-teal-600" />
            Patient Registry (EMR)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Register patients, generate UHIDs, track vitals, allergies, and insurance coverage.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5"
        >
          <UserPlus className="h-4 w-4" />
          Register Patient
        </button>
      </div>

      <div className="brand-card p-4 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by UHID, name, or phone..."
            className="brand-input w-full pl-9 py-2 text-xs"
          />
        </div>
        <span className="text-xs font-semibold text-slate-500">{filtered.length} patients</span>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">UHID</th>
                <th className="px-4 py-3 text-left">Patient Name</th>
                <th className="px-4 py-3 text-left">Age / Gender</th>
                <th className="px-4 py-3 text-center">Blood</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-left">Insurance</th>
                <th className="px-4 py-3 text-left">Allergies</th>
                <th className="px-4 py-3 text-center">EMR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="text-center py-8 text-slate-500">Loading patients...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-8 text-slate-500">No patients found.</td></tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-teal-50/30 transition">
                    <td className="px-4 py-3 font-mono font-bold text-teal-700">{p.uhid}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-slate-600">{p.age}y • {p.gender}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        {p.bloodGroup}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-mono">{p.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{p.insurance}</td>
                    <td className="px-4 py-3">
                      {p.allergies && p.allergies !== 'None' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <AlertCircle className="h-3 w-3" /> {p.allergies}
                        </span>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => setSelectedPatient(p)}
                        className="brand-btn-secondary px-3 py-1 text-[11px]"
                      >
                        View Chart
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Chart Modal */}
      {selectedPatient && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-lg p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="text-[11px] font-mono font-bold text-teal-600">{selectedPatient.uhid}</div>
                <h2 className="text-xl font-bold text-slate-900">{selectedPatient.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPatient.age} years • {selectedPatient.gender} • Blood Group {selectedPatient.bloodGroup}
                </p>
              </div>
              <button onClick={() => setSelectedPatient(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Blood Pressure', value: selectedPatient.vitals?.bp || '—' },
                { label: 'Pulse Rate', value: selectedPatient.vitals?.pulse || '—' },
                { label: 'Temperature', value: selectedPatient.vitals?.temp || '—' },
                { label: 'SpO2', value: selectedPatient.vitals?.spo2 || '—' },
              ].map((v) => (
                <div key={v.label} className="rounded-xl bg-teal-50/70 border border-teal-200/70 p-3">
                  <div className="text-[10px] font-semibold uppercase text-teal-700 flex items-center gap-1">
                    <HeartPulse className="h-3 w-3" /> {v.label}
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1">{v.value}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" /> Phone: <strong>{selectedPatient.phone}</strong></div>
              <div className="flex items-center gap-2"><Shield className="h-3.5 w-3.5 text-slate-400" /> Insurance: <strong>{selectedPatient.insurance}</strong></div>
              <div>Address: <strong>{selectedPatient.address || '—'}</strong></div>
              <div>Emergency Contact: <strong>{selectedPatient.emergencyContact || '—'}</strong></div>
              <div>Known Allergies: <strong className="text-rose-700">{selectedPatient.allergies || 'None'}</strong></div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button onClick={() => setSelectedPatient(null)} className="brand-btn-primary px-4 py-2 text-xs">
                Close Chart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Register New Patient</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Age</label>
                  <input type="number" required value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                  <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="brand-input w-full text-xs">
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group</label>
                  <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="brand-input w-full text-xs">
                    {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map((b) => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                  <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Insurance / TPA</label>
                  <input value={form.insurance} onChange={(e) => setForm({ ...form, insurance: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Allergies</label>
                  <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">BP</label>
                  <input value={form.bp} onChange={(e) => setForm({ ...form, bp: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SpO2</label>
                  <input value={form.spo2} onChange={(e) => setForm({ ...form, spo2: e.target.value })} className="brand-input w-full text-xs" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-5 py-2 text-xs">Create Patient Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
