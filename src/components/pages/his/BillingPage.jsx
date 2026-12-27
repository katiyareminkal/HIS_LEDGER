import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { ReceiptIndianRupee, Plus, X, ArrowUpRight, CheckCircle2, Trash2, FileDown, FlaskConical } from 'lucide-react';
import { logActivity } from '../../../localDb/auditLog';
import { syncSingleInvoiceToRrcp } from '../../../localDb/hisRrcpSync';
import { downloadPatientInvoicePDF } from './hisPdfGenerator';

export default function BillingPage() {
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [labOrders, setLabOrders] = useState([]);
  const [pulledLabIds, setPulledLabIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    patientUhid: '',
    referringDoctor: '',
    discount: 0,
    gstPct: 0,
    paymentMode: 'UPI',
    paidAmount: '',
    items: [{ name: 'MRI BRAIN', category: 'Radiology', qty: 1, price: 6000 }],
  });

  useEffect(() => {
    const load = async () => {
      const [iSnap, pSnap, lSnap] = await Promise.all([
        getDocs(collection(db, 'his_invoices')),
        getDocs(collection(db, 'his_patients')),
        getDocs(collection(db, 'his_lab_orders')),
      ]);
      setInvoices(iSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setPatients(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLabOrders(lSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    load();
  }, []);

  const unbilledForPatient = labOrders.filter(
    (l) => l.patientUhid === form.patientUhid && !l.billed && !pulledLabIds.includes(l.orderId)
  );

  const handlePullLabOrders = () => {
    if (unbilledForPatient.length === 0) return;
    const newItems = unbilledForPatient.map((l) => ({
      name: l.testName,
      category: l.category || 'Lab',
      qty: 1,
      price: Number(l.price || 0),
    }));
    const existing = form.items.filter((i) => i.name.trim() && !(form.items.length === 1 && i.name === 'MRI BRAIN' && pulledLabIds.length === 0));
    setForm((prev) => ({
      ...prev,
      referringDoctor: prev.referringDoctor || unbilledForPatient[0].doctorName || '',
      items: [...existing, ...newItems],
    }));
    setPulledLabIds((prev) => [...prev, ...unbilledForPatient.map((l) => l.orderId)]);
  };

  const subtotal = form.items.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0);
  const afterDiscount = Math.max(0, subtotal - Number(form.discount || 0));
  const gstAmt = Math.round((afterDiscount * Number(form.gstPct || 0)) / 100);
  const netTotal = afterDiscount + gstAmt;

  const handleCreate = async (e) => {
    e.preventDefault();
    const patient = patients.find((p) => p.uhid === form.patientUhid);
    if (!patient) return;
    const invoiceId = `INV-${9001 + invoices.length + Math.floor(Math.random() * 90)}`;
    const paid = form.paidAmount === '' ? netTotal : Number(form.paidAmount);
    const balance = Math.max(0, netTotal - paid);
    const status = balance === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
    const record = {
      invoiceId,
      date: new Date().toISOString().split('T')[0],
      patientUhid: patient.uhid,
      patientName: patient.name,
      referringDoctor: form.referringDoctor || 'SELF',
      items: form.items.filter((i) => i.name.trim()),
      subtotal,
      discount: Number(form.discount || 0),
      gst: gstAmt,
      netTotal,
      paidAmount: paid,
      balance,
      paymentMode: form.paymentMode,
      status,
      syncedToRrcp: false,
    };
    await setDoc(doc(db, 'his_invoices', invoiceId), record);
    // Mark pulled Lab/Radiology orders as billed so they aren't double-charged
    for (const orderId of pulledLabIds) {
      await updateDoc(doc(db, 'his_lab_orders', orderId), { billed: true, invoiceId });
    }
    if (pulledLabIds.length > 0) {
      setLabOrders((prev) => prev.map((l) => (pulledLabIds.includes(l.orderId) ? { ...l, billed: true, invoiceId } : l)));
      setPulledLabIds([]);
    }
    // Auto-sync straight to RRCP (zero manual work!)
    syncSingleInvoiceToRrcp(record);
    record.syncedToRrcp = true;
    logActivity({
      module: 'HIS',
      action: 'Created Invoice (Auto-Synced)',
      target: invoiceId,
      details: `${patient.name} — ₹${netTotal.toLocaleString('en-IN')} (${status}) auto-synced to RRCP`,
    });
    setInvoices((prev) => [{ id: invoiceId, ...record }, ...prev]);
    setShowModal(false);
  };

  // One-click bridge: pushes an HIS invoice directly into RRCP's 'uploads' collection
  const syncInvoiceToRrcp = async (inv) => {
    const excelSerial = Date.now() / (86400 * 1000) + 25569;
    const billableNames = (inv.items || []).map((i) => i.name).join(', ');
    await setDoc(doc(db, 'uploads', inv.invoiceId), {
      '#': Math.floor(Date.now() / 1000) % 10000,
      'Visit ID': inv.invoiceId,
      originalVisitId: inv.invoiceId,
      'Visit Date Time': excelSerial,
      'Patient ID': inv.patientUhid,
      'Patient Name': inv.patientName,
      'Referring Doctor': inv.referringDoctor || 'SELF',
      'Billable Items': billableNames,
      '# billable items': (inv.items || []).length || 1,
      'Visit Description': billableNames,
      'Receipt Status': inv.status === 'Paid' ? 'Paid' : 'Unpaid',
      'Total Price': inv.subtotal,
      'Total Discount Amount': inv.discount,
      'Total Net Price': inv.netTotal,
      Net: inv.paidAmount,
      'Balance Amount': inv.balance,
      uploadedAt: new Date().toISOString(),
      source: 'HIS_SYNC',
    });
    await updateDoc(doc(db, 'his_invoices', inv.invoiceId), { syncedToRrcp: true });
    logActivity({
      module: 'RRCP',
      action: 'Synced HIS Invoice',
      target: inv.invoiceId,
      details: `Pushed ${inv.patientName} (₹${inv.netTotal}) from HIS Billing to RRCP`,
    });
    setInvoices((prev) => prev.map((x) => (x.invoiceId === inv.invoiceId ? { ...x, syncedToRrcp: true } : x)));
    alert(`Invoice ${inv.invoiceId} synced to RRCP Engine! Admins can now process it inside RRCP Suite.`);
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <ReceiptIndianRupee className="h-6 w-6 text-emerald-600" />
            Hospital Billing &amp; Invoices
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create itemized patient bills and sync eligible invoices straight into the RRCP Engine (no Excel required).
          </p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Create Invoice
        </button>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Invoice ID</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">Referring Doctor</th>
                <th className="px-4 py-3 text-left">Items</th>
                <th className="px-4 py-3 text-right">Net Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">PDF</th>
                <th className="px-4 py-3 text-center">RRCP Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-emerald-50/30 transition">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{inv.invoiceId}</td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{inv.date}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{inv.patientName}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{inv.patientUhid}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{inv.referringDoctor || 'SELF'}</td>
                  <td className="px-4 py-3 text-slate-600">{(inv.items || []).map((i) => i.name).join(', ')}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">₹{Number(inv.netTotal || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">₹{Number(inv.paidAmount || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-amber-700">₹{Number(inv.balance || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      inv.status === 'Paid' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : inv.status === 'Partial' ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}>{inv.status}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => downloadPatientInvoicePDF(inv)}
                      title="Download Invoice PDF"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-900 hover:text-white text-[11px] font-semibold transition"
                    >
                      <FileDown className="h-3.5 w-3.5" /> PDF
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {inv.syncedToRrcp ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 text-[11px] font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Synced
                      </span>
                    ) : (
                      <button
                        onClick={() => syncInvoiceToRrcp(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white text-[11px] font-semibold transition"
                      >
                        Push <ArrowUpRight className="h-3 w-3" />
                      </button>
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
          <div className="brand-card w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Create Hospital Invoice</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Patient</label>
                  <select required value={form.patientUhid} onChange={(e) => { setForm({ ...form, patientUhid: e.target.value }); setPulledLabIds([]); }} className="brand-input w-full text-xs">
                    <option value="">Select patient</option>
                    {patients.map((p) => <option key={p.uhid} value={p.uhid}>{p.name} ({p.uhid})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Referring Doctor (for RRCP)</label>
                  <input value={form.referringDoctor} onChange={(e) => setForm({ ...form, referringDoctor: e.target.value })} placeholder="Dr. Anil Kumar" className="brand-input w-full text-xs" />
                </div>
              </div>

              {form.patientUhid && unbilledForPatient.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-amber-900">
                    <FlaskConical className="h-4 w-4 text-amber-600 flex-shrink-0" />
                    <span>
                      <strong>{unbilledForPatient.length} unbilled</strong> Lab/Radiology order(s) found for this patient.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePullLabOrders}
                    className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition flex-shrink-0"
                  >
                    Auto-Fetch Orders
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Billable Line Items</label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, items: [...form.items, { name: '', category: 'Lab', qty: 1, price: 0 }] })}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >+ Add Item</button>
                </div>
                {form.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Service / Test Name"
                      value={it.name}
                      onChange={(e) => {
                        const items = [...form.items]; items[idx].name = e.target.value; setForm({ ...form, items });
                      }}
                      className="brand-input col-span-5 text-xs py-1.5"
                    />
                    <select
                      value={it.category}
                      onChange={(e) => {
                        const items = [...form.items]; items[idx].category = e.target.value; setForm({ ...form, items });
                      }}
                      className="brand-input col-span-3 text-xs py-1.5"
                    >
                      <option>Radiology</option><option>Pathology</option><option>Consultation</option><option>Pharmacy</option><option>Bed Charge</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Price"
                      value={it.price}
                      onChange={(e) => {
                        const items = [...form.items]; items[idx].price = Number(e.target.value); setForm({ ...form, items });
                      }}
                      className="brand-input col-span-3 text-xs py-1.5 text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                      className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-center"
                    ><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discount (₹)</label>
                  <input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GST (%)</label>
                  <input type="number" value={form.gstPct} onChange={(e) => setForm({ ...form, gstPct: e.target.value })} className="brand-input w-full text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
                  <select value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })} className="brand-input w-full text-xs">
                    <option>UPI</option><option>Cash</option><option>Card</option><option>Insurance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Paid (₹)</label>
                  <input type="number" placeholder={String(netTotal)} value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} className="brand-input w-full text-xs" />
                </div>
              </div>

              <div className="rounded-xl bg-slate-900 text-white px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-slate-300">Net Payable Total</span>
                <span className="text-xl font-bold tabular-nums">₹{netTotal.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-5 py-2 text-xs">Save Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
