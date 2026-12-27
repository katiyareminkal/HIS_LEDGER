import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../Firebase/firebase';
import { Pill, Plus, X, AlertTriangle, CheckCircle2, FilePlus2 } from 'lucide-react';
import { logActivity } from '../../../localDb/auditLog';

export default function PharmacyPage() {
  const [items, setItems] = useState([]);
  const [pendingRxs, setPendingRxs] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'Antibiotic', batch: 'BT-2026Z', expiry: '2028-01', stock: 100, reorderLevel: 50, unitPrice: 10 });

  useEffect(() => {
    const load = async () => {
      const [mSnap, rxSnap] = await Promise.all([
        getDocs(collection(db, 'his_pharmacy')),
        getDocs(collection(db, 'his_prescriptions')),
      ]);
      setItems(mSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setPendingRxs(
        rxSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((rx) => (rx.medicines || []).length > 0 && rx.dispenseStatus !== 'Dispensed')
      );
    };
    load();
  }, []);

  const dispenseRx = async (rx) => {
    const updatedItems = [...items];
    for (const med of rx.medicines || []) {
      const idx = updatedItems.findIndex(
        (i) => String(i.name || '').trim().toLowerCase() === String(med.name || '').trim().toLowerCase()
      );
      if (idx !== -1) {
        const nextStock = Math.max(0, Number(updatedItems[idx].stock || 0) - 10);
        await updateDoc(doc(db, 'his_pharmacy', updatedItems[idx].sku), { stock: nextStock });
        updatedItems[idx] = { ...updatedItems[idx], stock: nextStock };
      }
    }
    setItems(updatedItems);
    await updateDoc(doc(db, 'his_prescriptions', rx.rxId), { dispenseStatus: 'Dispensed' });
    setPendingRxs((prev) => prev.filter((r) => r.rxId !== rx.rxId));
    logActivity({
      module: 'HIS',
      action: 'Dispensed E-Prescription',
      target: rx.rxId,
      details: `${rx.patientName} — ${(rx.medicines || []).length} medicine(s) dispensed from stock`,
    });
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const sku = `MED-${String(items.length + 1).padStart(2, '0')}`;
    const record = { sku, ...form, stock: Number(form.stock), reorderLevel: Number(form.reorderLevel), unitPrice: Number(form.unitPrice) };
    await setDoc(doc(db, 'his_pharmacy', sku), record);
    setItems((prev) => [{ id: sku, ...record }, ...prev]);
    setShowModal(false);
  };

  const adjustStock = async (sku, delta) => {
    const item = items.find((i) => i.sku === sku);
    if (!item) return;
    const next = Math.max(0, Number(item.stock) + delta);
    await updateDoc(doc(db, 'his_pharmacy', sku), { stock: next });
    setItems((prev) => prev.map((i) => (i.sku === sku ? { ...i, stock: next } : i)));
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Pill className="h-6 w-6 text-rose-600" />
            Pharmacy &amp; Inventory
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Batch tracking, expiry dates, dispense/restock actions, and low-stock alerts.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add Medicine
        </button>
      </div>

      {/* Auto-Fetched Pending E-Prescription Queue */}
      {pendingRxs.length > 0 && (
        <div className="brand-card p-4 border-l-4 border-l-teal-500 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FilePlus2 className="h-4 w-4 text-teal-600" />
              Pending E-Prescription Queue ({pendingRxs.length})
            </h2>
            <span className="text-[11px] font-semibold text-teal-700">Auto-fetched from Consultations</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingRxs.map((rx) => (
              <div key={rx.rxId} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex items-start justify-between gap-3">
                <div className="text-xs space-y-1">
                  <div className="font-mono font-bold text-teal-700">{rx.rxId} • {rx.date}</div>
                  <div className="font-bold text-slate-900">{rx.patientName} <span className="font-normal text-slate-500">({rx.doctorName})</span></div>
                  <div className="text-slate-600">
                    {(rx.medicines || []).map((m) => m.name).filter(Boolean).join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dispenseRx(rx)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition flex-shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Dispense
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">SKU</th>
                <th className="px-4 py-3 text-left">Medicine</th>
                <th className="px-4 py-3 text-left">Batch / Expiry</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-center">Stock</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((m) => {
                const isLow = Number(m.stock) <= Number(m.reorderLevel);
                return (
                  <tr key={m.sku} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-mono font-bold text-slate-700">{m.sku}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-400">{m.category}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-mono">{m.batch} • {m.expiry}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">₹{Number(m.unitPrice).toFixed(2)}</td>
                    <td className="px-4 py-3 text-center font-bold tabular-nums text-slate-900">{m.stock}</td>
                    <td className="px-4 py-3 text-center">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertTriangle className="h-3 w-3" /> Low Stock
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">In Stock</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => adjustStock(m.sku, -10)} className="brand-btn-secondary px-2 py-1 text-[11px]">-10</button>
                        <button onClick={() => adjustStock(m.sku, 50)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2 py-1 rounded-lg text-[11px]">+50</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Add Medicine</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3.5">
              <input required placeholder="Medicine Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="brand-input w-full text-xs" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="brand-input text-xs" />
                <input placeholder="Batch" value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="brand-input text-xs" />
                <input type="number" placeholder="Initial Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="brand-input text-xs" />
                <input type="number" placeholder="Unit Price (₹)" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className="brand-input text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Save Medicine</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
