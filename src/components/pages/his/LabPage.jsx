import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { FlaskConical, Plus, X, FileCheck2, FileDown } from 'lucide-react';
import { downloadLabReportPDF } from './hisPdfGenerator';

export default function LabPage() {
  const [orders, setOrders] = useState([]);
  const [patients, setPatients] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [reportOrder, setReportOrder] = useState(null);
  const [resultText, setResultText] = useState('');
  const [form, setForm] = useState({ patientUhid: '', doctorName: '', category: 'Radiology', testName: '', priority: 'Routine', price: 1500 });

  useEffect(() => {
    const load = async () => {
      const [lSnap, pSnap] = await Promise.all([
        getDocs(collection(db, 'his_lab_orders')),
        getDocs(collection(db, 'his_patients')),
      ]);
      setOrders(lSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setPatients(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    load();
  }, []);

  const handleOrder = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => p.uhid === form.patientUhid);
    if (!patient) return;
    const orderId = `LAB-${501 + orders.length + Math.floor(Math.random() * 50)}`;
    const record = {
      orderId,
      patientUhid: patient.uhid,
      patientName: patient.name,
      doctorName: form.doctorName || 'Dr. Anil Kumar',
      category: form.category,
      testName: form.testName,
      orderedAt: new Date().toISOString().split('T')[0],
      priority: form.priority,
      price: Number(form.price || 0),
      status: 'Ordered',
      result: '',
    };
    await setDoc(doc(db, 'his_lab_orders', orderId), record);
    setOrders((prev) => [{ id: orderId, ...record }, ...prev]);
    setShowModal(false);
  };

  const advance = async (orderId, status) => {
    await updateDoc(doc(db, 'his_lab_orders', orderId), { status });
    setOrders((prev) => prev.map((o) => (o.orderId === orderId ? { ...o, status } : o)));
  };

  const saveReport = async (e) => {
    e.preventDefault();
    await updateDoc(doc(db, 'his_lab_orders', reportOrder.orderId), { status: 'Reported', result: resultText });
    setOrders((prev) => prev.map((o) => (o.orderId === reportOrder.orderId ? { ...o, status: 'Reported', result: resultText } : o)));
    setReportOrder(null);
    setResultText('');
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <FlaskConical className="h-6 w-6 text-amber-600" />
            Lab &amp; Radiology (LIS / RIS)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Track diagnostic orders from collection to verified clinical reports.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> New Order
        </button>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Order ID</th>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">Test / Modality</th>
                <th className="px-4 py-3 text-left">Ordered By</th>
                <th className="px-4 py-3 text-center">Priority</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.orderId} className="hover:bg-amber-50/30 transition">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{o.orderId}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{o.patientName}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{o.testName}</div>
                    <div className="text-[11px] text-slate-400">{o.category}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.doctorName}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      o.priority === 'STAT' ? 'bg-rose-100 text-rose-700'
                      : o.priority === 'Urgent' ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600'
                    }`}>{o.priority}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">₹{Number(o.price || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      o.status === 'Reported' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : o.status === 'Sample Collected' ? 'bg-sky-50 text-sky-700 border border-sky-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>{o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="inline-flex items-center gap-2">
                      {o.status === 'Ordered' && (
                        <button onClick={() => advance(o.orderId, 'Sample Collected')} className="brand-btn-secondary px-2.5 py-1 text-[11px]">Collect</button>
                      )}
                      {o.status === 'Sample Collected' && (
                        <button onClick={() => { setReportOrder(o); setResultText(o.result || ''); }} className="brand-btn-primary px-2.5 py-1 text-[11px]">Enter Report</button>
                      )}
                      {o.status === 'Reported' && (
                        <button onClick={() => { setReportOrder(o); setResultText(o.result || ''); }} className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px] hover:underline">
                          <FileCheck2 className="h-3.5 w-3.5" /> View
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadLabReportPDF(o)}
                        title="Download Report PDF"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-900 hover:text-white text-[11px] font-semibold transition"
                      >
                        <FileDown className="h-3.5 w-3.5" /> PDF
                      </button>
                    </div>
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
              <h2 className="text-base font-bold text-slate-900">New Diagnostic Order</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleOrder} className="space-y-3.5">
              <select required value={form.patientUhid} onChange={(e) => setForm({ ...form, patientUhid: e.target.value })} className="brand-input w-full text-xs">
                <option value="">Select patient</option>
                {patients.map((p) => <option key={p.uhid} value={p.uhid}>{p.name} ({p.uhid})</option>)}
              </select>
              <input required placeholder="Test Name (e.g. MRI BRAIN)" value={form.testName} onChange={(e) => setForm({ ...form, testName: e.target.value })} className="brand-input w-full text-xs" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="brand-input text-xs">
                  <option>Radiology</option><option>Pathology</option><option>Cardiology</option>
                </select>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="brand-input text-xs">
                  <option>Routine</option><option>Urgent</option><option>STAT</option>
                </select>
              </div>
              <input type="number" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="brand-input w-full text-xs" />
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Place Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportOrder && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-base font-bold text-slate-900 mb-1">{reportOrder.testName}</h2>
            <p className="text-xs text-slate-500 mb-4">{reportOrder.patientName} • {reportOrder.orderId}</p>
            <form onSubmit={saveReport} className="space-y-4">
              <textarea required rows={4} value={resultText} onChange={(e) => setResultText(e.target.value)} placeholder="Enter clinical findings / impression..." className="brand-input w-full text-xs" />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => downloadLabReportPDF({ ...reportOrder, result: resultText })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-900 hover:text-white text-xs font-semibold transition"
                >
                  <FileDown className="h-3.5 w-3.5" /> PDF
                </button>
                <button type="button" onClick={() => setReportOrder(null)} className="brand-btn-secondary px-4 py-2 text-xs">Close</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Save Report</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
