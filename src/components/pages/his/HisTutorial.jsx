import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Users,
  Stethoscope,
  BedDouble,
  FlaskConical,
  Pill,
  ReceiptIndianRupee,
  UserCog,
  ArrowRight,
  Check,
  ShieldCheck,
  Activity,
  ScrollText,
} from 'lucide-react';

const HIS_STEPS = [
  {
    id: 1,
    title: 'Register Patients (EMR)',
    path: '/patients',
    icon: Users,
    summary: 'Every hospital journey starts with a unique UHID. Capture demographics, insurance/TPA, blood group, allergies, and baseline vitals.',
    points: [
      'Click + Register Patient to auto-generate a UHID (e.g. UHID-1005).',
      'Click View Chart on any row to inspect vitals, emergency contact, and allergy alerts.',
      'All registrations are automatically recorded in the HIS Audit Logs.',
    ],
  },
  {
    id: 2,
    title: 'Manage OPD & Token Queue',
    path: '/opd',
    icon: Stethoscope,
    summary: 'Book walk-ins or scheduled consultations, issue sequential tokens, and record referring doctors for downstream referral reconciliation.',
    points: [
      'Issue a token with patient, consulting doctor, time slot, and visit type.',
      'Advance visits smoothly: Waiting → In Consultation → Completed.',
      'Entering the Referring Doctor connects the visit seamlessly with RRCP later.',
    ],
  },
  {
    id: 3,
    title: 'Admit & Track IPD Beds',
    path: '/ipd',
    icon: BedDouble,
    summary: 'Operate the real-time visual bed board across ICU, Private, Semi-Private, and General wards.',
    points: [
      'Green beds are Available — click Admit to assign a patient and diagnosis.',
      'Indigo beds are Occupied — click Discharge to move the bed into Cleaning.',
      'Amber beds are Cleaning — click Mark Ready once sanitized.',
    ],
  },
  {
    id: 4,
    title: 'Lab, Radiology & Pharmacy',
    path: '/lab-radiology',
    icon: FlaskConical,
    summary: 'Order diagnostic tests (STAT / Urgent / Routine), collect samples, enter clinical reports, and manage pharmacy inventory levels.',
    points: [
      'In Lab & Radiology, progress orders from Ordered → Sample Collected → Reported.',
      'In Pharmacy, low-stock medicines are automatically flagged with amber/rose alerts.',
      'Use quick -10 / +50 buttons for fast dispensing or restocking.',
    ],
  },
  {
    id: 5,
    title: 'Create Bills & Sync to RRCP',
    path: '/billing',
    icon: ReceiptIndianRupee,
    summary: 'Build itemized invoices with discounts, GST, and payment modes. Eligible bills can be pushed straight into the RRCP suite with one click.',
    points: [
      'Add line items across Radiology, Pathology, Consultation, Pharmacy, or Bed Charge.',
      'Status updates automatically: Paid, Partial, or Unpaid.',
      'Click Push ↗ on any invoice to send it directly to RRCP (no Excel upload needed).',
    ],
  },
];

const HIS_GLOSSARY = [
  { term: 'UHID', def: 'Unique Health Identification Number assigned to every registered patient inside CareFlow HIS.' },
  { term: 'OPD', def: 'Outpatient Department — walk-in or scheduled doctor consultations that do not require an overnight bed.' },
  { term: 'IPD', def: 'Inpatient Department — patients admitted to ICU, Private, Semi-Private, or General ward beds.' },
  { term: 'EMR', def: 'Electronic Medical Record — the digital patient chart storing demographics, vitals, allergies, and insurance.' },
  { term: 'LIS / RIS', def: 'Laboratory / Radiology Information System — manages diagnostic orders, sample collection, and clinical reports.' },
  { term: 'STAT', def: 'Highest clinical priority order (immediate turnaround required, highlighted in red).' },
  { term: 'TPA / Insurance', def: 'Third-Party Administrator handling cashless or reimbursed hospital claims.' },
  { term: 'RRCP Sync', def: 'One-click bridge from Hospital Billing into the Super Admin RRCP Finance Suite (eliminates manual Excel uploads).' },
];

export default function HisTutorial() {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(1);
  const current = HIS_STEPS.find((s) => s.id === activeStep) || HIS_STEPS[0];
  const Icon = current.icon;

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 text-white p-7 md:p-10 shadow-xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-teal-500/25 blur-3xl" />
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300 text-xs font-semibold mb-4">
            <BookOpen className="h-3.5 w-3.5" />
            CareFlow HIS User Guide
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
            Hospital Operations Guide for <span className="text-teal-400">CareFlow HIS</span>
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed max-w-2xl">
            Step-by-step instructions for front-desk, nursing, diagnostics, pharmacy, and billing teams. (Referral commission &amp; payout docs live separately inside the Super Admin RRCP Tutorial.)
          </p>
        </div>
      </section>

      {/* Step-by-Step Clinical Workflow */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2">
          {HIS_STEPS.map((s) => {
            const StepIcon = s.icon;
            const active = s.id === activeStep;
            return (
              <button
                key={s.id}
                onClick={() => setActiveStep(s.id)}
                className={`w-full text-left rounded-2xl p-4 border transition flex items-center gap-3.5 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-lg'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                }`}
              >
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center text-xs font-bold ${
                  active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                }`}>{s.id}</div>
                <span className="text-sm font-semibold flex-1 truncate">{s.title}</span>
                <StepIcon className={`h-4 w-4 ${active ? 'text-teal-300' : 'text-slate-400'}`} />
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 brand-card p-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-600">
                    HIS Step {current.id} of {HIS_STEPS.length}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{current.title}</h2>
                </div>
              </div>
              <button onClick={() => navigate(current.path)} className="brand-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5">
                Open Module <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">{current.summary}</p>
            <div className="space-y-2.5">
              {current.points.map((pt, i) => (
                <div key={i} className="flex items-start gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-sm text-slate-700">
                  <span className="h-5 w-5 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="h-3 w-3" />
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between">
            <button disabled={activeStep === 1} onClick={() => setActiveStep((v) => v - 1)} className="brand-btn-secondary px-4 py-2 text-xs disabled:opacity-40">
              ← Previous
            </button>
            <button disabled={activeStep === HIS_STEPS.length} onClick={() => setActiveStep((v) => v + 1)} className="brand-btn-primary px-4 py-2 text-xs disabled:opacity-40">
              Next →
            </button>
          </div>
        </div>
      </section>

      {/* Module Directory */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">HIS Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { name: 'HIS Dashboard', path: '/', icon: Activity, desc: 'Real-time beds, queue, revenue & alerts.' },
            { name: 'Patient Registry', path: '/patients', icon: Users, desc: 'EMR profiles, UHID, vitals & allergies.' },
            { name: 'OPD Queue', path: '/opd', icon: Stethoscope, desc: 'Tokens, walk-ins & consultation flow.' },
            { name: 'IPD Bed Board', path: '/ipd', icon: BedDouble, desc: 'Visual wards, admit, discharge & ready.' },
            { name: 'Lab & Radiology', path: '/lab-radiology', icon: FlaskConical, desc: 'Diagnostic orders & clinical reports.' },
            { name: 'Pharmacy', path: '/pharmacy', icon: Pill, desc: 'Inventory, batches & low-stock alerts.' },
            { name: 'Doctors & Staff', path: '/doctors', icon: UserCog, desc: 'Departments, cabins, timings & fees.' },
            { name: 'HIS Audit Logs', path: '/logs', icon: ScrollText, desc: 'Track every hospital action & user.' },
          ].map((m) => {
            const MIcon = m.icon;
            return (
              <button
                key={m.name}
                onClick={() => navigate(m.path)}
                className="brand-card brand-card-hover p-5 text-left"
              >
                <MIcon className="h-5 w-5 text-teal-600 mb-3" />
                <div className="text-sm font-bold text-slate-900">{m.name}</div>
                <div className="text-xs text-slate-500 mt-1">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* How HIS & RRCP Work Together (Live Auto-Sync) */}
      <section className="brand-card p-6 md:p-7 space-y-5 border-indigo-200/80 bg-white">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Live Auto-Sync Architecture
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            How CareFlow HIS &amp; RRCP Work Together
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Both suites run on the <strong>same shared database</strong> with an automatic sync bridge (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">hisRrcpSync.js</code>). Zero Excel exports are needed for internal hospital bills.
          </p>
        </div>

        {/* Visual Flow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              src: 'his_staff',
              dst: 'DoctorMaster',
              label: 'Doctors Auto-Sync',
              desc: 'Adding a consultant in HIS Doctors & Staff automatically creates their RRCP DoctorMaster profile (default Group A, Cycle 7 days).',
            },
            {
              src: 'his_lab_orders + items',
              dst: 'specialDiscountMaster',
              label: 'Services & Prices Auto-Sync',
              desc: 'New lab/radiology orders and invoice items automatically populate RRCP discount master with Unit Price & group caps.',
            },
            {
              src: 'his_invoices',
              dst: 'uploads',
              label: 'Bills → Payout Queue',
              desc: 'Every invoice saved in HIS Billing pushes straight into RRCP uploads immediately — ready for matching, approvals & payouts.',
            },
          ].map((b) => (
            <div key={b.label} className="rounded-xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold flex-wrap">
                <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">{b.src}</span>
                <ArrowRight className="h-3 w-3 text-slate-400" />
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">{b.dst}</span>
              </div>
              <div className="text-sm font-bold text-slate-900">{b.label}</div>
              <p className="text-xs text-slate-500 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>

        {/* End-to-End Role Flow */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5 text-left">Department / Login Role</th>
                <th className="px-4 py-2.5 text-left">Section They See</th>
                <th className="px-4 py-2.5 text-left">What Updates Live for Others</th>
                <th className="px-4 py-2.5 text-center">RRCP Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { role: 'Receptionist / Front Desk', sees: 'Patients, OPD Queue', updates: 'New UHIDs & tokens appear instantly in Doctor, Lab & Billing screens.', access: 'Blocked (403)' },
                { role: 'Doctor / Nursing', sees: 'OPD, IPD Bed Board, Charts', updates: 'Consultation completion, admissions, discharges & clinical notes update live.', access: 'Blocked (403)' },
                { role: 'Lab / Radiology Tech', sees: 'Lab & Radiology (LIS/RIS)', updates: 'Sample collection & final reports appear in Patient records & Billing.', access: 'Blocked (403)' },
                { role: 'Pharmacist', sees: 'Pharmacy & Inventory', updates: 'Dispensing/restocking immediately updates stock levels & low-stock alerts.', access: 'Blocked (403)' },
                { role: 'Admin (Hospital Ops)', sees: 'Full CareFlow HIS + HIS Logs/Settings', updates: 'Manages staff, hospital invoices & operational audits.', access: 'Blocked (403)' },
                { role: 'Super Admin (Owner / Finance)', sees: 'CareFlow HIS + RRCP Finance Suite', updates: 'Full access via [HIS | RRCP] toggle, approvals, bank payouts & RRCP logs.', access: 'Full Access' },
              ].map((r) => (
                <tr key={r.role} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">{r.role}</td>
                  <td className="px-4 py-2.5 text-slate-700">{r.sees}</td>
                  <td className="px-4 py-2.5 text-slate-600">{r.updates}</td>
                  <td className="px-4 py-2.5 text-center whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r.access === 'Full Access'
                        ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}>{r.access}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* HIS Terminology */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">HIS Terminology</h2>
        <div className="brand-card overflow-hidden divide-y divide-slate-100">
          {HIS_GLOSSARY.map((g) => (
            <div key={g.term} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-5">
              <span className="sm:w-44 font-bold text-sm text-teal-800 flex-shrink-0">{g.term}</span>
              <span className="text-sm text-slate-600">{g.def}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Security Notice */}
      <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-5 flex items-start gap-3 text-xs text-indigo-900">
        <ShieldCheck className="h-5 w-5 text-indigo-600 flex-shrink-0 mt-0.5" />
        <div>
          <strong>Note for Super Admins:</strong> The <strong>RRCP Referral Finance Suite</strong> has its own separate tutorial, calculation simulator, and audit logs. Use the <strong>HIS | RRCP</strong> toggle in the top bar to switch suites.
        </div>
      </div>
    </div>
  );
}
