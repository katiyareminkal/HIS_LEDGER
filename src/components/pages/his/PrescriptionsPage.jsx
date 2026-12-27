import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { logActivity } from '../../../localDb/auditLog';
import { downloadPrescriptionPDF } from './hisPdfGenerator';
import { FilePlus2, Plus, Download, X, Trash2, Pill, FlaskConical } from 'lucide-react';

export default function PrescriptionsPage() {
  const [rxs, setRxs] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    patientUhid: '',
    doctorName: '',
    complaints: '',
    diagnosis: '',
    notes: '',
    followUpDate: '',
    meds: [{ name: '', dosage: '1 Tab', frequency: '1-0-1', duration: '5 days' }],
    testsRaw: '',
  });

  useEffect(() => {
    const load = async () => {
      const [rxSnap, pSnap, dSnap, mSnap] = await Promise.all([
        getDocs(collection(db, 'his_prescriptions')),
        getDocs(collection(db, 'his_patients')),
        getDocs(collection(db, 'his_staff')),
        getDocs(collection(db, 'his_pharmacy')),
      ]);
      setRxs(rxSnap.docs.map((d) => ({ id: d.id, ...d.data() })).reverse());
      setPatients(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setDoctors(dSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setMedicines(mSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => p.uhid === form.patientUhid);
    if (!patient) return;
    const rxId = `RX-${2001 + rxs.length + Math.floor(Math.random() * 50)}`;
    const tests = form.testsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const today = new Date().toISOString().split('T')[0];
    const record = {
      rxId,
      date: today,
      patientUhid: patient.uhid,
      patientName: patient.name,
      doctorName: form.doctorName || doctors[0]?.name || 'Consultant',
      complaints: form.complaints,
      diagnosis: form.diagnosis,
      medicines: form.meds.filter((m) => m.name.trim()),
      tests,
      notes: form.notes,
      followUpDate: form.followUpDate,
      dispenseStatus: form.meds.some((m) => m.name.trim()) ? 'Pending' : 'None',
    };

    await setDoc(doc(db, 'his_prescriptions', rxId), record);

    // Automatically push advised tests into Lab & Radiology (LIS/RIS)!
    for (const testName of tests) {
      const orderId = `LAB-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 99)}`;
      await setDoc(doc(db, 'his_lab_orders', orderId), {
        orderId,
        patientUhid: patient.uhid,
        patientName: patient.name,
        doctorName: record.doctorName,
        category: /mri|ct|x-?ray|usg/i.test(testName) ? 'Radiology' : 'Pathology',
        testName,
        orderedAt: today,
        priority: 'Routine',
        price: /mri/i.test(testName) ? 6000 : /ct/i.test(testName) ? 4500 : 800,
        status: 'Ordered',
        result: '',
      });
    }

    logActivity({
      module: 'HIS',
      action: 'Created E-Prescription',
      target: rxId,
      details: `${patient.name} — ${record.medicines.length} med(s), ${tests.length} lab order(s) auto-created`,
    });

    setRxs((prev) => [{ id: rxId, ...record }, ...prev]);
    setShowModal(false);
    setForm({
      patientUhid: '', doctorName: '', complaints: '', diagnosis: '', notes: '', followUpDate: '',
      meds: [{ name: '', dosage: '1 Tab', frequency: '1-0-1', duration: '5 days' }],
      testsRaw: '',
    });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <FilePlus2 className="h-6 w-6 text-teal-600" />
            E-Prescription &amp; Consultation Pad
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Write digital prescriptions, auto-create Lab/Radiology orders, and print branded Rx PDFs.
          </p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> New Prescription
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rxs.length === 0 ? (
          <div className="lg:col-span-2 brand-card p-10 text-center text-sm text-slate-500">
            No prescriptions written yet. Click <strong>New Prescription</strong> to start a consultation.
          </div>
        ) : (
          rxs.map((rx) => (
            <div key={rx.rxId} className="brand-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-mono font-bold text-teal-700">{rx.rxId} • {rx.date}</div>
                  <div className="text-base font-bold text-slate-900">{rx.patientName}</div>
                  <div className="text-xs text-slate-500">{rx.doctorName}</div>
                </div>
                <button
                  onClick={() => downloadPrescriptionPDF(rx)}
                  className="brand-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" /> Rx PDF
                </button>
              </div>
              <div className="text-xs space-y-1 text-slate-700">
                <div><strong>Complaints:</strong> {rx.complaints || '—'}</div>
                <div><strong>Diagnosis:</strong> {rx.diagnosis || '—'}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(rx.medicines || []).map((m, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-medium">
                    <Pill className="h-3 w-3" /> {m.name} ({m.frequency})
                  </span>
                ))}
                {(rx.tests || []).map((t, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
                    <FlaskConical className="h-3 w-3" /> {t}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">New E-Prescription</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Patient</label>
                  <select required value={form.patientUhid} onChange={(e) => setForm({ ...form, patientUhid: e.target.value })} className="brand-input w-full text-xs">
                    <option value="">Select patient</option>
                    {patients.map((p) => <option key={p.uhid} value={p.uhid}>{p.name} ({p.uhid})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Consulting Doctor</label>
                  <select required value={form.doctorName} onChange={(e) => setForm({ ...form, doctorName: e.target.value })} className="brand-input w-full text-xs">
                    <option value="">Select doctor</option>
                    {doctors.map((d) => <option key={d.staffId} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Chief Complaints</label>
                  <input required value={form.complaints} onChange={(e) => setForm({ ...form, complaints: e.target.value })} placeholder="Fever, headache for 2 days" className="brand-input w-full text-xs" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnosis</label>
                  <input required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="Viral Fever" className="brand-input w-full text-xs" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Medicines (from Pharmacy)</label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, meds: [...form.meds, { name: '', dosage: '1 Tab', frequency: '1-0-1', duration: '5 days' }] })}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >+ Add Medicine</button>
                </div>
                {form.meds.map((m, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      list="his-med-list"
                      placeholder="Medicine name"
                      value={m.name}
                      onChange={(e) => {
                        const meds = [...form.meds]; meds[idx].name = e.target.value; setForm({ ...form, meds });
                      }}
                      className="brand-input col-span-5 text-xs py-1.5"
                    />
                    <input
                      placeholder="1-0-1"
                      value={m.frequency}
                      onChange={(e) => {
                        const meds = [...form.meds]; meds[idx].frequency = e.target.value; setForm({ ...form, meds });
                      }}
                      className="brand-input col-span-3 text-xs py-1.5"
                    />
                    <input
                      placeholder="5 days"
                      value={m.duration}
                      onChange={(e) => {
                        const meds = [...form.meds]; meds[idx].duration = e.target.value; setForm({ ...form, meds });
                      }}
                      className="brand-input col-span-3 text-xs py-1.5"
                    />
                    <button type="button" onClick={() => setForm({ ...form, meds: form.meds.filter((_, i) => i !== idx) })} className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <datalist id="his-med-list">
                  {medicines.map((md) => <option key={md.sku} value={md.name} />)}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Advised Lab / Radiology Tests <span className="text-slate-400 font-normal">(comma-separated — auto-creates LIS orders)</span>
                </label>
                <input value={form.testsRaw} onChange={(e) => setForm({ ...form, testsRaw: e.target.value })} placeholder="CBC, MRI BRAIN" className="brand-input w-full text-xs" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Advice / Notes</label>
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Rest & hydration" className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Follow-up Date</label>
                  <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="brand-input w-full text-xs" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-5 py-2 text-xs">Save &amp; Create Lab Orders</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
