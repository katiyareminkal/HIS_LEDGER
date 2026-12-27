import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Users,
  Stethoscope,
  BedDouble,
  ReceiptIndianRupee,
  FlaskConical,
  Pill,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  CalendarClock,
  Activity,
} from 'lucide-react';
import { isRrcpAdminRole } from '../../auth/ProtectedRoute';

export default function HisDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState('');
  const [metrics, setMetrics] = useState({
    patients: 0,
    opdToday: 0,
    opdWaiting: 0,
    bedsOccupied: 0,
    bedsTotal: 0,
    revenueToday: 0,
    labPending: 0,
    lowStock: 0,
    recentOpd: [],
    wardStats: [],
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (snap.exists()) setUserRole(snap.data()?.role || '');
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const [pSnap, opdSnap, bedSnap, invSnap, labSnap, medSnap] = await Promise.all([
          getDocs(collection(db, 'his_patients')),
          getDocs(collection(db, 'his_opd')),
          getDocs(collection(db, 'his_beds')),
          getDocs(collection(db, 'his_invoices')),
          getDocs(collection(db, 'his_lab_orders')),
          getDocs(collection(db, 'his_pharmacy')),
        ]);

        const opds = opdSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const beds = bedSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const invs = invSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const labs = labSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const meds = medSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        const wardMap = {};
        beds.forEach((b) => {
          if (!wardMap[b.ward]) wardMap[b.ward] = { ward: b.ward, total: 0, occupied: 0 };
          wardMap[b.ward].total += 1;
          if (b.status === 'Occupied') wardMap[b.ward].occupied += 1;
        });

        setMetrics({
          patients: pSnap.size,
          opdToday: opds.length,
          opdWaiting: opds.filter((o) => o.status === 'Waiting').length,
          bedsOccupied: beds.filter((b) => b.status === 'Occupied').length,
          bedsTotal: beds.length,
          revenueToday: invs.reduce((s, i) => s + Number(i.paidAmount || 0), 0),
          labPending: labs.filter((l) => l.status !== 'Reported').length,
          lowStock: meds.filter((m) => Number(m.stock) <= Number(m.reorderLevel)).length,
          recentOpd: opds.slice(0, 6),
          wardStats: Object.values(wardMap),
        });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const occupancyPct = metrics.bedsTotal
    ? Math.round((metrics.bedsOccupied / metrics.bedsTotal) * 100)
    : 0;
  const canAccessRrcp = isRrcpAdminRole(userRole);

  return (
    <div className="space-y-6 pb-10">
      {/* Hospital Command Center Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 text-white p-6 md:p-8 shadow-lg">
        <div className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-indigo-600/20 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-semibold mb-3">
              <Activity className="h-3.5 w-3.5" />
              CareFlow Hospital Command Center
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Hospital Operations Overview
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Manage patients, OPD queues, IPD bed occupancy, diagnostic orders, pharmacy stock, and hospital billing in one unified system.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => navigate('/patients')}
              className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold px-4 py-2.5 rounded-xl text-xs transition"
            >
              + Register Patient
            </button>
            <button
              onClick={() => navigate('/billing')}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold px-4 py-2.5 rounded-xl text-xs transition"
            >
              + New Invoice
            </button>
            {canAccessRrcp && (
              <button
                onClick={() => navigate('/rrcp/dashboard')}
                className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-1.5 shadow-md shadow-indigo-900/40 transition"
              >
                <ShieldCheck className="h-4 w-4" />
                Open MedLedger
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="brand-card p-6 text-sm text-slate-500">Loading hospital metrics...</div>
      ) : (
        <>
          {/* 6-Card Clinical KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {[
              { label: 'Total Registered Patients', value: metrics.patients, sub: 'Active EMR profiles', icon: Users, cls: 'bg-teal-50 text-teal-600', path: '/patients' },
              { label: 'OPD Queue Today', value: metrics.opdToday, sub: `${metrics.opdWaiting} waiting now`, icon: CalendarClock, cls: 'bg-sky-50 text-sky-600', path: '/opd' },
              { label: 'Bed Occupancy', value: `${occupancyPct}%`, sub: `${metrics.bedsOccupied} of ${metrics.bedsTotal} beds occupied`, icon: BedDouble, cls: 'bg-indigo-50 text-indigo-600', path: '/ipd' },
              { label: 'Hospital Collections', value: `₹${metrics.revenueToday.toLocaleString('en-IN')}`, sub: 'Total invoiced receipts', icon: ReceiptIndianRupee, cls: 'bg-emerald-50 text-emerald-600', path: '/billing' },
              { label: 'Pending Lab / Radiology', value: metrics.labPending, sub: 'Orders awaiting reports', icon: FlaskConical, cls: 'bg-amber-50 text-amber-600', path: '/lab-radiology' },
              { label: 'Low Stock Medicines', value: metrics.lowStock, sub: 'Below reorder threshold', icon: Pill, cls: metrics.lowStock > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600', path: '/pharmacy' },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.label}
                  onClick={() => navigate(k.path)}
                  className="brand-card brand-card-hover p-5 text-left flex items-start justify-between gap-4"
                >
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {k.label}
                    </div>
                    <div className="text-2xl font-bold tabular-nums text-slate-900 mt-1.5">
                      {k.value}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{k.sub}</div>
                  </div>
                  <div className={`h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 ${k.cls}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Lower Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* OPD Live Queue */}
            <div className="lg:col-span-7 brand-card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-teal-600" />
                  <h2 className="text-sm font-bold text-slate-900">Today’s OPD Queue</h2>
                </div>
                <button
                  onClick={() => navigate('/opd')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                >
                  Manage Queue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Token</th>
                      <th className="px-4 py-2.5 text-left">Patient</th>
                      <th className="px-4 py-2.5 text-left">Doctor</th>
                      <th className="px-4 py-2.5 text-left">Slot</th>
                      <th className="px-4 py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.recentOpd.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{o.token}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{o.patientName}</td>
                        <td className="px-4 py-3 text-slate-600">{o.doctorName}</td>
                        <td className="px-4 py-3 text-slate-500">{o.slot}</td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              o.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : o.status === 'In Consultation'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Ward Occupancy Bars */}
            <div className="lg:col-span-5 brand-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-sm font-bold text-slate-900">Ward Occupancy</h2>
                </div>
                <button
                  onClick={() => navigate('/ipd')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                >
                  Bed Board <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-4 pt-1">
                {metrics.wardStats.map((w) => {
                  const pct = w.total ? Math.round((w.occupied / w.total) * 100) : 0;
                  return (
                    <div key={w.ward} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{w.ward} Ward</span>
                        <span className="text-slate-500 tabular-nums">
                          {w.occupied}/{w.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 80 ? 'bg-rose-500' : pct >= 40 ? 'bg-indigo-500' : 'bg-teal-500'
                          }`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {metrics.lowStock > 0 && (
                <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-800">
                  <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
                  <span>
                    <strong>{metrics.lowStock} medicine(s)</strong> need restocking in Pharmacy.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Admin-only RRCP Security Callout */}
          {canAccessRrcp && (
            <div className="rounded-2xl bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md border border-slate-800">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                    Super Admin Only
                  </div>
                  <h3 className="text-base font-bold mt-0.5">MedLedger — Partner Settlements</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Access partner matching, revenue share calculations, payouts, bank sheets, WhatsApp statements, and approval queues.
                  </p>
                </div>
              </div>
              <button
                onClick={() => navigate('/rrcp/dashboard')}
                className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-5 py-2.5 rounded-xl text-xs whitespace-nowrap transition inline-flex items-center gap-1.5 self-start sm:self-center"
              >
                Launch MedLedger
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
