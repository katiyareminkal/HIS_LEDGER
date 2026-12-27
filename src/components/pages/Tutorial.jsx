import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Search,
  ArrowRight,
  Database,
  FileText,
  Settings,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
  ListCheck,
  Bookmark,
  BarChart2,
  Users,
  Home,
  MessageCircle,
  Calculator,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Layers,
  HelpCircle,
  Clock,
  AlertCircle,
  Check,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    id: 1,
    title: 'Set Up Reference Tables',
    subtitle: 'Master data foundation',
    path: '/reference-tables',
    buttonLabel: 'Open Reference Tables',
    icon: FileText,
    color: 'indigo',
    summary:
      'Before processing visits, ensure your Special Discount Master, Doctor Master, PRO list, and RMP list are up to date. Every edit made here is staged for admin approval.',
    actions: [
      'Upload or edit Special Discount Master (test names, Unit Price, and Group A–G / NEL maximum discount rates).',
      'Upload or edit Doctor Master (Doctor Name, Hospital, Present PRO, Incentive Group, and Incentive Cycle days).',
      'Maintain PRO and RMP directories so dropdowns across RRCP and Payment Management stay accurate.',
      'Approve staged master changes (*_new fields) inside the Approve page before running calculations.',
    ],
    tip: 'Only rows where require_approval is false or unset are used by the RRCP Engine.',
  },
  {
    id: 2,
    title: 'Upload Billing Data',
    subtitle: 'Data Input & auto-splitting',
    path: '/data-input',
    buttonLabel: 'Open Data Input',
    icon: Database,
    color: 'sky',
    summary:
      'Upload your Excel billing export (.xlsx, .xls, or .csv). RefCalc automatically detects multi-item visits and splits them into separate billable records.',
    actions: [
      'Single-item visits are saved directly in the uploads collection using their Visit ID.',
      'Multi-item visits (comma-separated Billable Items) save the original row to rawUploads and create split rows with suffixes _A, _B, _C...',
      'Repeated Visit IDs are preserved with a Rep_ prefix so duplicate billing lines are never silently lost.',
      'Prices and discounts on split rows are allocated proportionally based on Special Discount Master unit prices.',
    ],
    tip: 'Make sure Billable Items in Excel match the Name column in Special Discount Master for accurate splitting.',
  },
  {
    id: 3,
    title: 'Run the RRCP Engine',
    subtitle: 'Doctor & discount matching',
    path: '/rrcp-engine',
    buttonLabel: 'Open RRCP Engine',
    icon: Settings,
    color: 'violet',
    summary:
      'Click Process Data to automatically match each visit to a doctor, assign their PRO and Incentive Group, and compute the exact Special Discount Payable (sDisPayable).',
    actions: [
      'Step A (Doctor Matching): Cleans titles/brackets from Referring Doctor and looks up DoctorMaster.',
      'Step B (Categorization): Routes rows into Matched, Unmatched PRO, Unmatched Doctor, SELF, RMP, Empty Referring Doctor, or Flagged (zero financials).',
      'Step C (Discount Matching): Matches each Billable Item against Special Discount Master using the doctor’s Incentive Group.',
      'Resolve any Unmatched Items or Unmatched Doctors directly inline using the mapping dropdowns or Add New modals.',
    ],
    tip: 'Add optional manual adjustments (userSDis) with remarks directly on Matched rows—they go to Admin Approval.',
  },
  {
    id: 4,
    title: 'Allocate Payouts',
    subtitle: 'Payment Management',
    path: '/payment-management',
    buttonLabel: 'Open Payment Management',
    icon: IndianRupee,
    color: 'emerald',
    summary:
      'View all matched visits with their calculated payable amounts and remaining balances. Allocate payments either row-by-row or in bulk for a selected PRO / Doctor.',
    actions: [
      'Filter by Date Range, PRO, Doctor, or Patient Name to isolate the payout batch.',
      'Use Exclude checkboxes to temporarily skip specific visits from a bulk allocation.',
      'Enter an Allocate Amount and click Apply PRO & Allocate to distribute funds sequentially up to each row’s balance.',
      'Click Save (single row) or Save Changes (batch). Allocated amounts move to paidAmount with paid approved: false.',
    ],
    tip: 'The available balance always subtracts BOTH approvedPaymentAmount and pending paidAmount so you never overpay.',
  },
  {
    id: 5,
    title: 'Approve Adjustments & Payments',
    subtitle: 'Admin governance',
    path: '/approve',
    buttonLabel: 'Open Approve Page',
    icon: ShieldCheck,
    color: 'amber',
    summary:
      'Admins review and approve (or reject with remarks) all pending manual adjustments, allocated payments, master table edits, and referring doctor updates.',
    actions: [
      'Approving an Adjustment sets approved: true so userSDis is included in Total Payable calculations.',
      'Approving a Payment moves paidAmount into approvedPaymentAmount, resets paidAmount to 0, sets paid approved: true, and updates PROPayment.',
      'Rejecting a Payment clears pending paidAmount back to 0 while safely keeping previously approvedPaymentAmount intact.',
      'Use Approve Selected or Approve All for fast batch sign-off with full user/timestamp audit trail.',
    ],
    tip: 'Re-approved payments reset paymentConfirmed to false so they appear in Payment Confirmation again.',
  },
  {
    id: 6,
    title: 'Confirm & Final Check',
    subtitle: 'Closing & reconciliation',
    path: '/payment-confirmation',
    buttonLabel: 'Open Payment Confirmation',
    icon: CheckCircle2,
    color: 'rose',
    summary:
      'Once approved, payments are grouped by doctor in Payment Confirmation. Confirming generates an advisory PDF and hands records to Final Check and Remarked Doctors.',
    actions: [
      'In Payment Confirmation, check the Confirm box to mark paymentConfirmed: true and CONFIRMATION: "yes".',
      'Optionally download the formatted Referral Invoice PDF right from the confirmation popup.',
      'In Final Check, expand each doctor to verify final receipt (doctorConfirmed) and add closing remarks.',
      'Any visit left unconfirmed with remarks automatically surfaces in Remarked Doctors for follow-up.',
    ],
    tip: 'Saving a remark on an already-confirmed row in Final Check preserves its doctorConfirmed status.',
  },
];

const FEATURES = [
  { name: 'Dashboard', path: '/', icon: Home, role: 'All Users', desc: 'Executive KPIs (Collections, Paid to Doctors, Monthly Outstanding, Payable), 7-day trend charts, aging modals, Top PRO Paid, and full Excel export.' },
  { name: 'Data Input', path: '/data-input', icon: Database, role: 'Data Team', desc: 'Excel upload pipeline with automatic multi-item splitting, repeat-visit detection, and op-count-safe batching.' },
  { name: 'Reference Tables', path: '/reference-tables', icon: FileText, role: 'Admin / Mapper', desc: 'Centralized editor for Special Discount Master, Doctor Master, PRO, and RMP collections with approval staging.' },
  { name: 'RRCP Engine', path: '/rrcp-engine', icon: Settings, role: 'Data Team', desc: 'Automated doctor/discount processor with 10 exception tabs, inline mapping, column sorting/filtering, and styled Excel export.' },
  { name: 'Payment Management', path: '/payment-management', icon: IndianRupee, role: 'Accounts', desc: 'Bulk PRO/Doctor payout allocation, exclusion toggles, real-time balance checks, rejection remarks, and invoice downloads.' },
  { name: 'Approve', path: '/approve', icon: ShieldCheck, role: 'Admin', desc: 'Centralized approval queue for adjustments, payments, master table edits, and referring doctor updates with batch actions.' },
  { name: 'Payment Confirmation', path: '/payment-confirmation', icon: CheckCircle2, role: 'Accounts', desc: 'Doctor-grouped confirmation queue for approved payouts with one-click Referral Invoice PDF generation.' },
  { name: 'Final Check', path: '/final-check', icon: ListCheck, role: 'Accounts / Admin', desc: 'Expandable doctor ledger for final receipt confirmation and closing remarks.' },
  { name: 'Remarked Doctors', path: '/remarked-doctors', icon: Bookmark, role: 'Follow-up', desc: 'Focused queue listing unconfirmed doctor payouts that carry follow-up remarks.' },
  { name: 'Reports', path: '/reports', icon: BarChart2, role: 'All Users', desc: 'Dedicated center for individual and bundled multi-doctor report exports.' },
  { name: 'User Maintenance', path: '/user-maintenance', icon: Users, role: 'Admin', desc: 'Manage user accounts, toggle Active/Disabled status, and assign granular sidebar tab permissions.' },
  { name: 'Contact Us', path: '/contact-us', icon: MessageCircle, role: 'All Users', desc: 'Built-in support contact form and askmesolutions.com contact details.' },
];

const GLOSSARY = [
  { term: 'RRCP', category: 'Core', def: 'Referral Revenue Calculation Platform — the engine that matches visits to doctors, applies master group discounts, and computes referral payouts.' },
  { term: 'PRO', category: 'Role', def: 'Public Relations Officer — field representative linked to referring doctors. Payouts and leaderboards are tracked by PRO.' },
  { term: 'RMP', category: 'Role', def: 'Registered Medical Practitioner — referral source tracked separately from standard doctors and stored in the RMP master.' },
  { term: 'Unit Price', category: 'Billing', def: 'Standard list price of a billable investigation/procedure from Special Discount Master.' },
  { term: 'Total Discount Amount', category: 'Billing', def: 'Discount already passed directly to the patient on the billing invoice.' },
  { term: 'Total Net Price / Net', category: 'Billing', def: 'Final bill amount after subtracting Total Discount Amount from Total Price.' },
  { term: 'Incentive Group', category: 'Master', def: 'Doctor pricing tier (Group A, B, C, D, E, F, G, or NEL) that determines which column in Special Discount Master sets the maximum referral discount.' },
  { term: 'Incentive Cycle', category: 'Master', def: 'Number of days after Visit Date Time when a doctor’s referral payout falls due. Used to calculate Due & Overdue aging buckets on the Dashboard.' },
  { term: 'S. Dis Master (discountPrice)', category: 'Calculation', def: 'Maximum allowed special discount amount looked up from Special Discount Master for the visit’s Billable Items and Incentive Group.' },
  { term: 'S. Dis Payable (sDisPayable)', category: 'Calculation', def: 'Calculated base referral payout: max(0, round(discountPrice - Total Discount Amount)). If the patient already received more discount than allowed, base payable is ₹0.' },
  { term: 'Adjustment (userSDis)', category: 'Calculation', def: 'Optional manual addition or deduction entered on a visit. It only counts toward Total Payable after Admin sets approved = true.' },
  { term: 'paidAmount', category: 'Payment', def: 'Pending payment amount allocated in Payment Management that has NOT yet been approved by Admin. Reset to ₹0 when approved or rejected.' },
  { term: 'approvedPaymentAmount', category: 'Payment', def: 'Cumulative total of all Admin-approved payments for a visit. Never erased by subsequent rejections.' },
  { term: 'Split Visit (_A, _B, _C)', category: 'Data', def: 'When an uploaded row contains multiple comma-separated Billable Items, RefCalc splits it into separate docs suffixed _A, _B, etc. The original row is preserved in rawUploads.' },
  { term: 'Repeat Visit (Rep_)', category: 'Data', def: 'Prefix added when the same Visit ID appears more than once in an upload file, preventing accidental overwrites.' },
  { term: 'paymentConfirmed', category: 'Status', def: 'Set to true in Payment Confirmation once an approved payout is confirmed. Also sets CONFIRMATION = "yes" so it moves to Final Check.' },
  { term: 'doctorConfirmed', category: 'Status', def: 'Final sign-off checkbox in Final Check confirming the doctor has received and acknowledged the payout.' },
  { term: 'require_approval', category: 'Status', def: 'Flag used on master tables (DoctorMaster, specialDiscountMaster, PRO, RMP) to stage *_new field edits until an Admin approves them.' },
];

const FAQS = [
  {
    q: 'Why did my uploaded visit land in "Unmatched Doctor" or "Unmatched Items"?',
    a: 'The RRCP Engine matches doctors by cleaning titles (like "Dr.") and brackets, then checking DoctorMaster. Billable Items are matched case-insensitively against Name in specialDiscountMaster. If a name is spelled differently or still pending approval (require_approval: true), it appears in the corresponding Unmatched tab where you can map it or add a new master entry.',
  },
  {
    q: 'Why does paidAmount become 0 after an Admin approves a payment?',
    a: 'This prevents double counting. On approval, paidAmount is added to approvedPaymentAmount and then reset to 0 so the row can accept future partial payments cleanly. The Dashboard, Payment Confirmation, and Final Check all read approvedPaymentAmount.',
  },
  {
    q: 'Why isn’t my manual Adjustment (userSDis) reflected in Payable Amount?',
    a: 'Adjustments only count toward Total Payable and Balance once an Admin approves them (approved === true) on the Approve page. Rejected or pending adjustments are intentionally excluded from financial totals.',
  },
  {
    q: 'How are multi-item bills split during upload?',
    a: 'Each item’s unit price is looked up in Special Discount Master. Any unmatched items split the remaining Total Price equally. Then Total Discount Amount is allocated proportionally using priceRatio = itemPrice / finalTotalPrice (guarded against division by zero).',
  },
  {
    q: 'Where is my data stored right now, and how do I reset it?',
    a: 'In Local DB mode, all records and login accounts are persisted in your browser’s localStorage under keys starting with rrcp_local_db_v1:. To reset back to the seeded demo dataset, clear localStorage in browser DevTools and refresh the page.',
  },
];

const FORMULA_CARDS = [
  {
    title: 'Multi-Item Price Ratio',
    formula: 'priceRatio = finalTotalPrice > 0 ? itemPrice / finalTotalPrice : 0',
    details: 'splitDiscount = round2(totalDiscount × priceRatio)  |  splitNet = round2(itemPrice - splitDiscount)',
    note: 'Used in Data Input when a row has more than one comma-separated Billable Item.',
  },
  {
    title: 'Base Special Discount Payable',
    formula: 'sDisPayable = max(0, round(masterGroupDiscount - totalDiscountAmount))',
    details: 'Looks up Group A–G / NEL (or MAXIMUM S. DISCOUNT PRICE as fallback) in Special Discount Master.',
    note: 'Prevents negative base payouts when patient discount exceeds the allowed master discount.',
  },
  {
    title: 'Total Payable Amount',
    formula: 'totalPayable = sDisPayable + (approved === true ? userSDis : 0)',
    details: 'Only Admin-approved manual adjustments (userSDis) are added to the base payable.',
    note: 'Applied consistently across Dashboard, Payment Management, Payment Confirmation, Excel export, and PDF invoices.',
  },
  {
    title: 'Available Balance to Pay',
    formula: 'balance = floor(totalPayable - approvedPaymentAmount - paidAmount)',
    details: 'Payment Management prevents allocating more than balance. Dashboard subtracts approvedPaymentAmount.',
    note: 'Protects against overpaying while partial payments are pending approval.',
  },
  {
    title: 'Due Date & Aging Buckets',
    formula: 'dueDate = visitDate + INCENTIVE_CYCLE (days)',
    details: 'diff = floor((dueDate - today) / 1 day)  →  <0: Overdue (<7d, 7–14d, ≥15d)  |  ≥0: Due Today, 1–6d, 7+d',
    note: 'Powers the Gross Payable Report and Overdue Report inside the Dashboard Payable modal.',
  },
];

const SECTION_TABS = [
  { id: 'overview', label: 'Quick Start' },
  { id: 'workflow', label: 'Step-by-Step Workflow' },
  { id: 'calculations', label: 'Calculations & Playground' },
  { id: 'features', label: 'All Features' },
  { id: 'glossary', label: 'Terminology' },
  { id: 'faq', label: 'FAQ' },
];

export default function Tutorial() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [activeStep, setActiveStep] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);

  // Interactive Calculator State
  const [calc, setCalc] = useState({
    unitPrice: 6000,
    masterDiscount: 1500,
    patientDiscount: 300,
    adjustment: 200,
    adjustmentApproved: true,
    approvedPaid: 1000,
    pendingPaid: 0,
    incentiveCycle: 7,
  });

  const calcResult = useMemo(() => {
    const netPrice = Math.max(0, Number(calc.unitPrice) - Number(calc.patientDiscount));
    const sDisPayable = Math.max(0, Math.round(Number(calc.masterDiscount) - Number(calc.patientDiscount)));
    const effectiveAdjustment = calc.adjustmentApproved ? Number(calc.adjustment) : 0;
    const totalPayable = sDisPayable + effectiveAdjustment;
    const balance = Math.floor(totalPayable - Number(calc.approvedPaid) - Number(calc.pendingPaid));
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (parseInt(calc.incentiveCycle, 10) || 0));
    return {
      netPrice,
      sDisPayable,
      effectiveAdjustment,
      totalPayable,
      balance,
      dueDateLabel: dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
  }, [calc]);

  const q = search.trim().toLowerCase();

  const filteredGlossary = useMemo(() => {
    if (!q) return GLOSSARY;
    return GLOSSARY.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.def.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
    );
  }, [q]);

  const filteredFeatures = useMemo(() => {
    if (!q) return FEATURES;
    return FEATURES.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.desc.toLowerCase().includes(q) ||
        f.role.toLowerCase().includes(q)
    );
  }, [q]);

  const filteredFormulas = useMemo(() => {
    if (!q) return FORMULA_CARDS;
    return FORMULA_CARDS.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.formula.toLowerCase().includes(q) ||
        f.details.toLowerCase().includes(q) ||
        f.note.toLowerCase().includes(q)
    );
  }, [q]);

  const scrollToSection = (id) => {
    const el = document.getElementById(`tut-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const currentStep = WORKFLOW_STEPS.find((s) => s.id === activeStep) || WORKFLOW_STEPS[0];
  const StepIcon = currentStep.icon;

  return (
    <div className="space-y-8 pb-14">
      {/* Hero Banner */}
      <section
        id="tut-overview"
        className="relative overflow-hidden rounded-3xl bg-slate-950 text-white p-7 md:p-10 shadow-xl"
      >
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-600/30 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold mb-4">
            <BookOpen className="h-3.5 w-3.5" />
            RefCalc Handbook &amp; Interactive Guide
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
            Master every workflow, formula, and feature in{' '}
            <span className="text-indigo-400">RefCalc</span>.
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed max-w-2xl">
            A complete step-by-step guide covering how billing uploads become matched doctor payouts, every calculation rule, and a live interactive calculator you can test right here.
          </p>

          {/* Search bar */}
          <div className="mt-6 relative max-w-xl">
            <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search formulas, features, or terms (e.g. sDisPayable, PRO, split)..."
              className="w-full rounded-xl bg-white/10 border border-white/15 pl-11 pr-4 py-3 text-sm text-white placeholder-slate-400 backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white/15 transition"
            />
          </div>
        </div>

        {/* Quick Jump Pills */}
        <div className="relative z-10 mt-7 flex flex-wrap gap-2">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => scrollToSection(tab.id)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-indigo-500 text-slate-200 hover:text-white border border-white/10 transition"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* At-a-Glance Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Core Pipeline', value: '6 Stages', sub: 'Upload → Match → Pay → Confirm', icon: Layers },
          { label: 'Platform Modules', value: '12 Pages', sub: 'Role-based sidebar access', icon: Sparkles },
          { label: 'Calculation Rules', value: '5 Formulas', sub: 'Zero hidden spreadsheet math', icon: Calculator },
          { label: 'Local Demo Login', value: 'admin@local.dev', sub: 'Password: password123', icon: ShieldCheck },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="brand-card p-5 flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {card.label}
                </div>
                <div className="text-base font-bold text-slate-900 mt-0.5 truncate">
                  {card.value}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{card.sub}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Step-by-Step Workflow */}
      <section id="tut-workflow" className="scroll-mt-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Step-by-Step Workflow
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Select any stage below to see exactly what to do and what happens to the data.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full w-fit">
            Stage {activeStep} of {WORKFLOW_STEPS.length}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Step Selector List */}
          <div className="lg:col-span-4 space-y-2">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(step.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-all flex items-center gap-3.5 ${
                    isActive
                      ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/15'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                      isActive
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {step.id}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-semibold truncate ${isActive ? 'text-white' : 'text-slate-900'}`}>
                      {step.title}
                    </div>
                    <div className={`text-xs truncate ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                      {step.subtitle}
                    </div>
                  </div>
                  <Icon className={`h-4 w-4 flex-shrink-0 ${isActive ? 'text-indigo-300' : 'text-slate-400'}`} />
                </button>
              );
            })}
          </div>

          {/* Step Detail Panel */}
          <div className="lg:col-span-8 brand-card p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <StepIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      Step {currentStep.id} • {currentStep.subtitle}
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                      {currentStep.title}
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => navigate(currentStep.path)}
                  className="brand-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  {currentStep.buttonLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                {currentStep.summary}
              </p>

              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  What happens in this step
                </div>
                {currentStep.actions.map((action, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-sm text-slate-700"
                  >
                    <span className="h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="h-3 w-3" />
                    </span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200/90 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Pro Tip: </span>
                  {currentStep.tip}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                disabled={activeStep === 1}
                className="brand-btn-secondary px-4 py-2 text-xs disabled:opacity-40"
              >
                ← Previous Step
              </button>
              <button
                onClick={() => setActiveStep((s) => Math.min(WORKFLOW_STEPS.length, s + 1))}
                disabled={activeStep === WORKFLOW_STEPS.length}
                className="brand-btn-primary px-4 py-2 text-xs disabled:opacity-40"
              >
                Next Step →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Calculations & Live Interactive Playground */}
      <section id="tut-calculations" className="scroll-mt-6 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Calculations &amp; Live Playground
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Exact formulas used by RefCalc. Adjust the inputs below to verify any payout scenario in real time.
          </p>
        </div>

        {/* Interactive Calculator */}
        <div className="brand-card p-6 md:p-7 bg-white">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Interactive Payout Simulator</h3>
              <p className="text-xs text-slate-500">Test how discounts, adjustments, and partial payments affect final balance.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Price (₹)</label>
                <input
                  type="number"
                  value={calc.unitPrice}
                  onChange={(e) => setCalc((p) => ({ ...p, unitPrice: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Master Group Discount (₹)</label>
                <input
                  type="number"
                  value={calc.masterDiscount}
                  onChange={(e) => setCalc((p) => ({ ...p, masterDiscount: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient Discount Given (₹)</label>
                <input
                  type="number"
                  value={calc.patientDiscount}
                  onChange={(e) => setCalc((p) => ({ ...p, patientDiscount: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Manual Adjustment / userSDis (₹)</label>
                <input
                  type="number"
                  value={calc.adjustment}
                  onChange={(e) => setCalc((p) => ({ ...p, adjustment: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Approved Paid Amount (₹)</label>
                <input
                  type="number"
                  value={calc.approvedPaid}
                  onChange={(e) => setCalc((p) => ({ ...p, approvedPaid: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pending Paid Amount (₹)</label>
                <input
                  type="number"
                  value={calc.pendingPaid}
                  onChange={(e) => setCalc((p) => ({ ...p, pendingPaid: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Incentive Cycle (days)</label>
                <input
                  type="number"
                  value={calc.incentiveCycle}
                  onChange={(e) => setCalc((p) => ({ ...p, incentiveCycle: e.target.value }))}
                  className="brand-input w-full"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white cursor-pointer text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={calc.adjustmentApproved}
                    onChange={(e) => setCalc((p) => ({ ...p, adjustmentApproved: e.target.checked }))}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Adjustment Approved by Admin
                </label>
              </div>
            </div>

            {/* Live Output Card */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 text-white p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Patient Net Price</span>
                  <span className="font-semibold tabular-nums text-white">₹{calcResult.netPrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Base S. Dis Payable</span>
                  <span className="font-semibold tabular-nums text-indigo-300">₹{calcResult.sDisPayable.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Counted Adjustment</span>
                  <span className="font-semibold tabular-nums text-white">
                    ₹{calcResult.effectiveAdjustment.toLocaleString('en-IN')}
                    {!calc.adjustmentApproved && (
                      <span className="ml-1.5 text-[10px] text-amber-400">(Pending)</span>
                    )}
                  </span>
                </div>
                <div className="pt-3 border-t border-slate-700 flex justify-between items-center">
                  <span className="font-semibold text-slate-200">Total Payable</span>
                  <span className="text-xl font-bold tabular-nums text-emerald-400">
                    ₹{calcResult.totalPayable.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-slate-200">Remaining Balance</span>
                  <span className={`text-xl font-bold tabular-nums ${calcResult.balance < 0 ? 'text-rose-400' : 'text-white'}`}>
                    {calcResult.balance < 0 ? '-' : ''}₹{Math.abs(calcResult.balance).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-indigo-300" />
                  Due Date (from today)
                </span>
                <span className="font-semibold text-white">{calcResult.dueDateLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Formula Reference Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFormulas.map((item) => (
            <div key={item.title} className="brand-card p-5 space-y-2.5">
              <div className="text-sm font-bold text-slate-900">{item.title}</div>
              <pre className="rounded-xl bg-slate-950 text-indigo-300 px-3.5 py-2.5 text-xs font-mono overflow-x-auto">
                {item.formula}
              </pre>
              <p className="text-xs text-slate-700 font-medium">{item.details}</p>
              <p className="text-xs text-slate-500">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* All Features Grid */}
      <section id="tut-features" className="scroll-mt-6 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            All Platform Features
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Every module in RefCalc and the role that typically uses it.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.name} className="brand-card brand-card-hover p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                      {feat.role}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{feat.name}</h3>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{feat.desc}</p>
                </div>
                <button
                  onClick={() => navigate(feat.path)}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition w-fit"
                >
                  Open {feat.name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Terminology / Glossary */}
      <section id="tut-glossary" className="scroll-mt-6 space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Terminology &amp; Field Glossary
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Plain-English definitions of every key term and database field across the app.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {filteredGlossary.length} term{filteredGlossary.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="brand-card overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredGlossary.map((g) => (
              <div
                key={g.term}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-5 hover:bg-slate-50/70 transition"
              >
                <div className="sm:w-64 flex-shrink-0 flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-slate-900">{g.term}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {g.category}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed flex-1">{g.def}</p>
              </div>
            ))}
            {filteredGlossary.length === 0 && (
              <div className="px-6 py-8 text-center text-sm text-slate-500">
                No glossary terms match “{search}”.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="tut-faq" className="scroll-mt-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-5 w-5 text-indigo-600" />
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="brand-card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                >
                  <span className="text-sm font-semibold text-slate-900">{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-indigo-600 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 flex-shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
