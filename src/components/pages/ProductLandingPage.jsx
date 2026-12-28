import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  FileText,
  ReceiptIndianRupee,
  Lock,
  Users,
  Stethoscope,
  X,
  ArrowRight,
  Building2,
  FlaskConical,
  Pill,
  FileDown,
  BedDouble,
  Siren,
  ArrowRightLeft,
} from 'lucide-react';
import { DEMO_BRAND, getWhatsAppUrl, saveDemoLead } from '../../config/demoConfig';

const HIS_FEATURES = [
  {
    icon: Stethoscope,
    title: 'Connected Clinical Flow',
    desc: 'Patient Registry (UHID), OPD, E-Prescriptions, Emergency (ER) Triage, and IPD Bed Board working as one system.',
  },
  {
    icon: ReceiptIndianRupee,
    title: 'Zero Re-Typing Billing',
    desc: 'Prescriptions auto-queue Lab orders & Pharmacy dispensing; unbilled lab orders auto-fetch straight into invoices.',
  },
  {
    icon: FileText,
    title: 'Branded Clinical PDFs',
    desc: 'Instant print-ready Patient Invoices, Diagnostic Lab Reports, and E-Prescriptions with your hospital letterhead.',
  },
  {
    icon: Users,
    title: 'Department Role Security',
    desc: 'Separate logins for Receptionist, Doctor, Lab Tech, Pharmacist, Accountant, Admin & Super Admin with audit logs.',
  },
];

const SHOWCASE_TABS = [
  { id: 'his', label: 'HIS Command Center', badge: 'CareFlow HIS' },
  { id: 'rx', label: 'E-Rx → Lab & Pharmacy', badge: 'Auto-Fetch' },
  { id: 'billing', label: 'Billing & PDFs', badge: 'Print-Ready' },
  { id: 'medledger', label: 'MedLedger Settlements', badge: 'Super Admin' },
];

const PRICING_TIERS = [
  {
    name: 'Clinic / Diagnostic',
    badge: 'Starter',
    tagline: 'For growing clinics & diagnostic labs',
    cta: 'Get Pricing',
    highlight: false,
    features: [
      'Patient Registry (UHID) & OPD',
      'Lab & Radiology Orders + Report PDFs',
      'Hospital Billing & Invoice PDFs',
      'Staff Logins & Activity Logs',
    ],
  },
  {
    name: 'Full Hospital',
    badge: 'Most Popular',
    tagline: 'Complete CareFlow HIS operations',
    cta: 'Buy Now / Get Quote',
    highlight: true,
    features: [
      'Everything in Clinic / Diagnostic',
      'IPD Bed Board & Emergency (ER) Triage',
      'E-Prescription Pad → Lab & Pharmacy Queue',
      'Insurance / TPA Claims Tracker & Granular RBAC',
    ],
  },
  {
    name: 'Enterprise + MedLedger',
    badge: 'Super Admin Suite',
    tagline: 'Full HIS + Partner Settlements Engine',
    cta: 'Book Private Demo',
    highlight: false,
    features: [
      'Everything in Full Hospital',
      'MedLedger Auto-Sync (Doctor / PRO / RMP)',
      'Multi-Stage Approvals & TDS/PAN Tracking',
      'Bank CSV/Excel Sheets, Statement PDF & WhatsApp',
    ],
  },
];

function BrowserFrame({ url, badge, badgeColor = 'teal', children }) {
  return (
    <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden shadow-lg">
      {/* Window bar */}
      <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span className="ml-3 text-[11px] font-mono text-slate-400 hidden sm:inline">
            {url}
          </span>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            badgeColor === 'indigo'
              ? 'bg-indigo-600 text-white'
              : 'bg-teal-600 text-white'
          }`}
        >
          {badge}
        </span>
      </div>
      {/* App content */}
      <div className="bg-slate-50 p-4 sm:p-5">{children}</div>
    </div>
  );
}

function HisDashboardPreview() {
  return (
    <BrowserFrame url="app.askmesolutions.com / CareFlow HIS" badge="Live Preview">
      <div className="grid grid-cols-12 gap-4">
        {/* Mini sidebar */}
        <div className="hidden sm:flex sm:col-span-3 flex-col gap-1.5 rounded-xl bg-slate-900 p-3 text-[11px] text-slate-300">
          <div className="flex items-center gap-2 pb-2 mb-1 border-b border-slate-800 text-white font-bold">
            <span className="h-5 w-5 rounded bg-teal-600 flex items-center justify-center text-[10px]">CF</span>
            CareFlow HIS
          </div>
          {['HIS Dashboard', 'Patient Registry', 'E-Prescriptions', 'Emergency (ER)', 'IPD Bed Board', 'Lab & Radiology', 'Pharmacy', 'Hospital Billing'].map((item, i) => (
            <div
              key={item}
              className={`px-2.5 py-1.5 rounded-lg truncate ${
                i === 0 ? 'bg-teal-600 text-white font-semibold' : 'text-slate-400'
              }`}
            >
              {item}
            </div>
          ))}
        </div>

        {/* Main dashboard content */}
        <div className="col-span-12 sm:col-span-9 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-slate-900">CareFlow Hospital Command Center</div>
              <div className="text-[11px] text-slate-500">Real-time OPD, IPD, ER &amp; revenue snapshot</div>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] font-bold">
              <span className="px-2 py-1 rounded bg-teal-600 text-white">HIS</span>
              <span className="px-2 py-1 text-slate-500 inline-flex items-center gap-1">
                MedLedger <Lock className="h-2.5 w-2.5" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              { label: 'Today OPD', value: '48', sub: '12 waiting', color: 'text-teal-700' },
              { label: 'IPD Occupied', value: '32 / 40', sub: '80% beds', color: 'text-slate-900' },
              { label: 'ER Triage', value: '3 Active', sub: '1 Critical', color: 'text-rose-700' },
              { label: 'Revenue', value: '₹1,84,500', sub: 'Today billed', color: 'text-emerald-700' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white border border-slate-200 p-3">
                <div className="text-[10px] font-semibold uppercase text-slate-400">{k.label}</div>
                <div className={`text-base font-bold tabular-nums mt-0.5 ${k.color}`}>{k.value}</div>
                <div className="text-[10px] text-slate-500">{k.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <BedDouble className="h-3.5 w-3.5 text-teal-600" /> Ward Occupancy
              </div>
              {[
                { name: 'ICU', pct: 88, color: 'bg-rose-600' },
                { name: 'Private Rooms', pct: 75, color: 'bg-teal-600' },
                { name: 'General Ward', pct: 68, color: 'bg-indigo-600' },
              ].map((w) => (
                <div key={w.name} className="space-y-1">
                  <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                    <span>{w.name}</span>
                    <span>{w.pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${w.color}`} style={{ width: `${w.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Siren className="h-3.5 w-3.5 text-rose-600" /> Live Department Feed
              </div>
              {[
                'E-Rx created → 2 Lab orders auto-queued',
                'INV-9042 paid → Auto-synced to MedLedger',
                'ER Red Triage transferred to ICU Bed-04',
              ].map((ev) => (
                <div key={ev} className="text-[11px] text-slate-600 flex items-center gap-2 border-b border-slate-100 last:border-0 pb-1.5 last:pb-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 flex-shrink-0" />
                  <span className="truncate">{ev}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

function RxAutoFetchPreview() {
  return (
    <BrowserFrame url="app.askmesolutions.com / prescriptions" badge="Auto-Queued Workflow">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-start justify-between pb-2 border-b border-slate-100">
            <div>
              <div className="text-[10px] font-mono font-bold text-teal-700">RX-2041 • TODAY</div>
              <div className="text-sm font-bold text-slate-900">Aarav Patel (UHID-1001)</div>
              <div className="text-[11px] text-slate-500">Dr. Anil Kumar — Cardiology</div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold">
              <FileDown className="h-3 w-3" /> Rx PDF
            </span>
          </div>
          <div className="text-[11px] text-slate-700 space-y-1">
            <div><strong>Complaints:</strong> Chest discomfort &amp; dizziness</div>
            <div><strong>Diagnosis:</strong> Hypertensive evaluation</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-semibold">
              <Pill className="h-3 w-3" /> Telmisartan 40mg (1-0-0)
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
              <FlaskConical className="h-3 w-3" /> MRI BRAIN
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
              <FlaskConical className="h-3 w-3" /> Lipid Profile
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl bg-white border-l-4 border-l-teal-600 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase text-teal-700">Pharmacy Queue (Auto-Fetched)</div>
              <div className="text-xs font-bold text-slate-900 mt-0.5">Telmisartan 40mg — Stock deducted</div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[10px] font-bold">Dispense</span>
          </div>
          <div className="rounded-xl bg-white border-l-4 border-l-amber-500 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase text-amber-700">Lab / Radiology Queue (Auto-Created)</div>
              <div className="text-xs font-bold text-slate-900 mt-0.5">MRI BRAIN • Lipid Profile</div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold">Ordered</span>
          </div>
          <div className="rounded-xl bg-white border-l-4 border-l-indigo-600 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase text-indigo-700">Billing Ready</div>
              <div className="text-xs font-bold text-slate-900 mt-0.5">2 unbilled tests ready for 1-click invoice</div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold">Fetch</span>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

function BillingPreview() {
  return (
    <BrowserFrame url="app.askmesolutions.com / billing" badge="Branded PDF Invoices">
      <div className="space-y-3">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="text-amber-900 font-medium flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-amber-600" />
            <strong>2 unbilled</strong> Lab/Radiology order(s) found for Aarav Patel.
          </span>
          <span className="px-3 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold">Auto-Fetch Orders</span>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead className="bg-slate-900 text-slate-200 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2 text-left">Invoice</th>
                  <th className="px-3 py-2 text-left">Patient</th>
                  <th className="px-3 py-2 text-left">Ref. Doctor</th>
                  <th className="px-3 py-2 text-right">Net Total</th>
                  <th className="px-3 py-2 text-center">Status</th>
                  <th className="px-3 py-2 text-center">PDF</th>
                  <th className="px-3 py-2 text-center">MedLedger Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  { id: 'INV-9042', pat: 'Aarav Patel', dr: 'Dr. Anil Kumar', amt: '₹6,800', st: 'Paid' },
                  { id: 'INV-9041', pat: 'Meera Nair', dr: 'Dr. Sunita Verma', amt: '₹4,500', st: 'Paid' },
                  { id: 'INV-9040', pat: 'Rohan Desai', dr: 'SELF', amt: '₹2,200', st: 'Partial' },
                ].map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">{r.id}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{r.pat}</td>
                    <td className="px-3 py-2.5 text-slate-600">{r.dr}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">{r.amt}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.st === 'Paid' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>{r.st}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-semibold">
                        <FileDown className="h-3 w-3" /> PDF
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center text-emerald-700 font-semibold">
                      Synced
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

function MedLedgerPreview() {
  return (
    <BrowserFrame url="app.askmesolutions.com / MedLedger (Super Admin Only)" badge="Exclusive Suite" badgeColor="indigo">
      <div className="space-y-3">
        <div className="rounded-xl bg-white border-l-4 border-l-teal-600 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <ArrowRightLeft className="h-3.5 w-3.5 text-teal-600" /> Live CareFlow HIS Auto-Fetch
            </div>
            <div className="text-[11px] text-slate-500">All invoices, referring doctors &amp; rate items synced automatically.</div>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">128 Synced</span>
            <span className="px-2.5 py-1 rounded bg-indigo-600 text-white">Sync Now</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          {['Matched (116)', 'Unmatched Doctor (4)', 'Unmatched PRO (2)', 'RMP (5)', 'SELF (1)'].map((t, i) => (
            <span key={t} className={`px-2.5 py-1 rounded-lg border ${i === 0 ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}>
              {t}
            </span>
          ))}
        </div>

        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead className="bg-slate-900 text-slate-200 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2 text-left">Referring Doctor</th>
                  <th className="px-3 py-2 text-left">PRO</th>
                  <th className="px-3 py-2 text-center">Group</th>
                  <th className="px-3 py-2 text-right">Payable</th>
                  <th className="px-3 py-2 text-right">Approved Paid</th>
                  <th className="px-3 py-2 text-center">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2.5 font-bold text-slate-900">DR. ANIL KUMAR</td>
                  <td className="px-3 py-2.5 text-slate-600">Rahul Sharma</td>
                  <td className="px-3 py-2.5 text-center"><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">A</span></td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">₹14,200</td>
                  <td className="px-3 py-2.5 text-right font-bold text-emerald-700 tabular-nums">₹12,000</td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold text-[10px]">Bank CSV + WhatsApp</span>
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold text-slate-900">DR. SUNITA VERMA</td>
                  <td className="px-3 py-2.5 text-slate-600">Priya Mehta</td>
                  <td className="px-3 py-2.5 text-center"><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">B</span></td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">₹9,450</td>
                  <td className="px-3 py-2.5 text-right font-bold text-emerald-700 tabular-nums">₹9,450</td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-semibold text-[10px]">Statement PDF</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

export default function ProductLandingPage() {
  const [activeShowcase, setActiveShowcase] = useState('his');
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [form, setForm] = useState({ name: '', hospital: '', contact: '' });
  const [leadSaved, setLeadSaved] = useState(false);

  const handleLeadSubmit = (e) => {
    e.preventDefault();
    saveDemoLead({ ...form, source: 'Product Landing — Request Demo Access' });
    setLeadSaved(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar (No open Sign In button on public marketing page) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-600 flex items-center justify-center flex-shrink-0">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-900">CareFlow HIS + MedLedger</div>
              <div className="text-[11px] font-medium text-slate-500">by {DEMO_BRAND.company}</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <a href="#screenshots" className="hover:text-slate-900">Screenshots</a>
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#medledger" className="hover:text-slate-900">MedLedger</a>
            <a href="#pricing" className="hover:text-slate-900">Plans</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href={getWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                setLeadSaved(false);
                setShowDemoModal(true);
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
            >
              Request Live Demo
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section — Balanced 2-Column with Compact Screenshot Preview */}
      <section className="bg-slate-900 text-white border-b-4 border-teal-600">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-teal-400 text-[11px] font-bold uppercase tracking-wider">
              <Building2 className="h-3.5 w-3.5" /> {DEMO_BRAND.company} &bull; {DEMO_BRAND.websiteLabel}
            </span>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.15]">
              One Fast Platform for Hospital Ops &amp; Partner Payouts.
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
              <strong className="text-white">CareFlow HIS</strong> connects OPD, IPD, ER, E-Rx, Lab, Pharmacy, Billing &amp; Insurance.{' '}
              <strong className="text-indigo-300">MedLedger</strong> automates referral payouts, PRO/RMP tracking &amp; bank sheets — strictly for Super Admins.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setLeadSaved(false);
                  setShowDemoModal(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold transition"
              >
                Request Live Demo <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs sm:text-sm font-bold transition"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" /> Book 15-Min Call
              </a>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2 text-[11px] text-slate-400">
              {['Zero manual Excel work', 'Role-gated logins', 'Print-ready PDFs'].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-400" /> {t}
                </span>
              ))}
            </div>
          </div>

          {/* Right Compact Interactive Screenshot Column */}
          <div id="screenshots" className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap gap-1.5 justify-start lg:justify-end">
              {SHOWCASE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveShowcase(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition border ${
                    activeShowcase === t.id
                      ? t.id === 'medledger'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="max-w-full overflow-hidden">
              {activeShowcase === 'his' && <HisDashboardPreview />}
              {activeShowcase === 'rx' && <RxAutoFetchPreview />}
              {activeShowcase === 'billing' && <BillingPreview />}
              {activeShowcase === 'medledger' && <MedLedgerPreview />}
            </div>
          </div>
        </div>
      </section>

      {/* Compact Trust & Metric Bar */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { val: '12+', label: 'Connected HIS Modules' },
            { val: 'Auto-Sync', label: 'CareFlow → MedLedger' },
            { val: '3-Step', label: 'Payout Approval Control' },
            { val: 'Global-Ready', label: '₹ • $ • AED • £ • GST/VAT' },
          ].map((m) => (
            <div key={m.label}>
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">{m.val}</div>
              <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 pt-14 pb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { step: '01', title: 'Brand & Configure', desc: 'We load your hospital logo, rate card, Doctor/PRO/RMP masters, and department staff logins.' },
            { step: '02', title: 'Run Connected Care', desc: 'Doctors write E-Rx → Lab & Pharmacy auto-queue → Billing auto-fetches orders → Print branded PDFs.' },
            { step: '03', title: 'Settle Partners Safely', desc: 'Super Admins review auto-matched payouts in MedLedger, approve in 3 steps, and export bank sheets.' },
          ].map((s) => (
            <div key={s.step} className="bg-white rounded-2xl border border-slate-200 p-5 flex gap-4 items-start">
              <span className="h-9 w-9 rounded-xl bg-slate-900 text-teal-400 text-xs font-extrabold flex items-center justify-center flex-shrink-0">
                {s.step}
              </span>
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900">{s.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" className="max-w-7xl mx-auto px-5 md:px-8 py-16 space-y-10">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Everything a Modern Hospital Needs — Connected
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Every department logs in with its own permissions and sees live updates automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {HIS_FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MedLedger Spotlight */}
      <section id="medledger" className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
              <Lock className="h-3.5 w-3.5" /> Exclusive Add-On Suite
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              MedLedger — Super Admin Partner Settlements
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Stop spending hours reconciling doctor referral Excel sheets. MedLedger automatically pulls bills from CareFlow HIS, cleans doctor names, matches incentive slabs (Group A–G), tracks PRO &amp; RMP directories, enforces 3-step Super Admin approvals, and exports ready-to-upload bank payout sheets.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1 text-xs font-semibold text-slate-700">
              {['Auto-Sync from HIS', 'Doctor / PRO / RMP Masters', 'TDS & PAN Ready', 'Landscape Statement PDF', 'WhatsApp Share'].map((tag) => (
                <span key={tag} className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-900 text-white p-7 space-y-4 border-l-4 border-indigo-600">
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" /> Protected Private Demo
              </div>
              <h3 className="text-lg font-bold">Want to see MedLedger live?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Because MedLedger holds your hospital's settlement formulas and payout rules, we demonstrate it on a private 15-minute screen-share with verified hospital owners.
              </p>
              <a
                href={getWhatsAppUrl('Hi AskMeSolutions, please schedule a 15-min private demo of MedLedger.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
              >
                <MessageCircle className="h-4 w-4" /> Book Private MedLedger Demo
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Tiers */}
      <section id="pricing" className="max-w-7xl mx-auto px-5 md:px-8 py-16 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Simple, Flexible Deployment Plans
          </h2>
          <p className="text-sm text-slate-600">
            Start with CareFlow HIS and unlock MedLedger whenever you are ready. Custom hospital branding, currency (₹ / $ / AED / £), and tax rules (GST / VAT) included.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl p-7 flex flex-col justify-between border ${
                tier.highlight
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">{tier.name}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      tier.highlight ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>
                <p className={`text-xs ${tier.highlight ? 'text-slate-300' : 'text-slate-500'}`}>
                  {tier.tagline}
                </p>
                <ul className="space-y-2.5 pt-2 text-xs">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 flex-shrink-0 mt-0.5 ${
                          tier.highlight ? 'text-teal-400' : 'text-teal-600'
                        }`}
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                href={getWhatsAppUrl(`Hi AskMeSolutions, I am interested in the "${tier.name}" plan for CareFlow HIS + MedLedger.`)}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-7 w-full text-center py-2.5 rounded-xl text-xs font-bold transition ${
                  tier.highlight
                    ? 'bg-teal-600 hover:bg-teal-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {tier.cta}
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA Strip */}
      <section className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h2 className="text-2xl font-bold tracking-tight">
              Ready to eliminate manual hospital spreadsheets?
            </h2>
            <p className="text-sm text-slate-300">
              Get a personalized setup with your hospital logo, rate card, and department logins.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLeadSaved(false);
                setShowDemoModal(true);
              }}
              className="px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition"
            >
              Request Live Demo
            </button>
            <a
              href={getWhatsAppUrl('Hi AskMeSolutions, I want to buy CareFlow HIS + MedLedger. Please share pricing details.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
            >
              <MessageCircle className="h-4 w-4" /> Buy Now / Talk on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-5 md:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} CareFlow HIS + MedLedger &bull; Built by <strong>{DEMO_BRAND.company}</strong></span>
          <div className="flex flex-wrap items-center gap-4">
            <a href={`mailto:${DEMO_BRAND.email}`} className="font-semibold text-slate-700 hover:text-teal-700 hover:underline">
              {DEMO_BRAND.email}
            </a>
            <a href={DEMO_BRAND.website} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 hover:underline">
              {DEMO_BRAND.websiteLabel}
            </a>
          </div>
        </div>
      </footer>

      {/* Lead-Gated Demo Request Modal (No open login exposure) */}
      {showDemoModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Request Private Demo Access</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  We share temporary demo credentials personally to protect hospital workflows.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {leadSaved ? (
              <div className="space-y-4 text-center py-2">
                <CheckCircle2 className="h-10 w-10 text-teal-600 mx-auto" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900">Request Received, {form.name}!</div>
                  <p className="text-xs text-slate-600">
                    Thank you! We&apos;ll send your temporary demo login for <strong>{form.hospital}</strong> on WhatsApp/Email within minutes.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <a
                    href={getWhatsAppUrl(`Hi AskMeSolutions, I requested a CareFlow HIS + MedLedger demo. Name: ${form.name}, Hospital: ${form.hospital}, Contact: ${form.contact}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                  >
                    <MessageCircle className="h-4 w-4" /> Get Demo Faster on WhatsApp
                  </a>
                  <a
                    href={`mailto:${DEMO_BRAND.email}?subject=${encodeURIComponent(`Demo Request — ${form.hospital}`)}&body=${encodeURIComponent(`Name: ${form.name}\nHospital/Clinic: ${form.hospital}\nContact: ${form.contact}`)}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                  >
                    Email {DEMO_BRAND.email}
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowDemoModal(false)}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Dr. Rajesh Sharma"
                    className="brand-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital / Clinic Name</label>
                  <input
                    required
                    value={form.hospital}
                    onChange={(e) => setForm({ ...form, hospital: e.target.value })}
                    placeholder="City Care Hospital"
                    className="brand-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number or Email</label>
                  <input
                    required
                    value={form.contact}
                    onChange={(e) => setForm({ ...form, contact: e.target.value })}
                    placeholder="+91 98XXXXXX10 / email@clinic.com"
                    className="brand-input w-full text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition mt-1"
                >
                  Submit Demo Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
