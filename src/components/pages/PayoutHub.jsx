import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../Firebase/firebase';
import * as XLSX from 'xlsx';
import {
  Building2,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Printer,
  FileText,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Save,
  X,
  Search,
  IndianRupee,
} from 'lucide-react';
import { generateReferralInvoicePDF } from './invoiceDownloader';
import { exportCleanCsv, exportStyledExcel } from '../../utils/exportHelpers';

const cleanDocName = (name) =>
  String(name || '')
    .replace(/DR\.?\s*/i, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const formatExcelDate = (serial) => {
  if (typeof serial === 'number' && !Number.isNaN(serial)) {
    const dt = new Date((serial - 25569) * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return '—';
};

const normalizePhoneForWhatsApp = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

export default function PayoutHub() {
  const [activeTab, setActiveTab] = useState('bank');
  const [loading, setLoading] = useState(true);
  const [uploads, setUploads] = useState([]);
  const [doctorsMaster, setDoctorsMaster] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedDoctors, setSelectedDoctors] = useState(new Set());
  const [selectedStatementDoctor, setSelectedStatementDoctor] = useState('');
  const [editingBankDoc, setEditingBankDoc] = useState(null);
  const [bankForm, setBankForm] = useState({
    beneficiaryName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    contactNo: '',
  });
  const [savingBank, setSavingBank] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [uploadsSnap, doctorsSnap] = await Promise.all([
        getDocs(collection(db, 'uploads')),
        getDocs(collection(db, 'DoctorMaster')),
      ]);

      setUploads(
        uploadsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => r.processedStatus === 'matched')
      );
      setDoctorsMaster(doctorsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Error loading Payout Hub data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Build doctor lookup map from DoctorMaster
  const doctorMasterMap = useMemo(() => {
    const map = new Map();
    doctorsMaster.forEach((dm) => {
      const name = dm['DR.NAME'] || dm['DR.NAME  '] || '';
      if (name) map.set(cleanDocName(name), dm);
    });
    return map;
  }, [doctorsMaster]);

  // Aggregate doctor-level payouts & statements
  const doctorSummaries = useMemo(() => {
    const map = new Map();

    uploads.forEach((row) => {
      const doctorName = row['Doctor'] || row['Referring Doctor'] || 'Unknown Doctor';
      const key = cleanDocName(doctorName) || doctorName;

      if (!map.has(key)) {
        const master = doctorMasterMap.get(key) || null;
        map.set(key, {
          key,
          doctorName,
          masterId: master?.id || null,
          hospital: row['Hospital'] || master?.['HOSPITAL NAME'] || '',
          pro: row['PRO'] || master?.['PRESENT PRO'] || '',
          contactNo: master?.['CONTACT NO'] || '',
          beneficiaryName: master?.beneficiaryName || doctorName,
          bankName: master?.bankName || '',
          accountNumber: master?.accountNumber || '',
          ifscCode: master?.ifscCode || '',
          upiId: master?.upiId || '',
          records: [],
          totalBasePayable: 0,
          totalAdjustment: 0,
          totalPayable: 0,
          totalApprovedPaid: 0,
          totalPendingPaid: 0,
          balance: 0,
        });
      }

      const g = map.get(key);
      const basePayable = Number(row['sDisPayable'] || 0);
      const approvedAdj = row.approved === true ? Number(row['userSDis'] || 0) : 0;
      const totalPayable = basePayable + approvedAdj;
      const approvedPaid = Number(row['approvedPaymentAmount'] || 0);
      const pendingPaid = Number(row['paidAmount'] || 0);

      g.records.push(row);
      g.totalBasePayable += basePayable;
      g.totalAdjustment += approvedAdj;
      g.totalPayable += totalPayable;
      g.totalApprovedPaid += approvedPaid;
      g.totalPendingPaid += pendingPaid;
      g.balance += totalPayable - approvedPaid - pendingPaid;
    });

    return Array.from(map.values())
      .map((d) => ({
        ...d,
        balance: Math.floor(d.balance),
        bankReady: Boolean(d.accountNumber?.trim() && d.ifscCode?.trim()),
      }))
      .sort((a, b) => b.totalApprovedPaid - a.totalApprovedPaid || b.totalPayable - a.totalPayable);
  }, [uploads, doctorMasterMap]);

  useEffect(() => {
    if (!selectedStatementDoctor && doctorSummaries.length > 0) {
      setSelectedStatementDoctor(doctorSummaries[0].key);
    }
  }, [doctorSummaries, selectedStatementDoctor]);

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctorSummaries;
    return doctorSummaries.filter(
      (d) =>
        d.doctorName.toLowerCase().includes(q) ||
        d.hospital.toLowerCase().includes(q) ||
        d.pro.toLowerCase().includes(q) ||
        d.bankName.toLowerCase().includes(q)
    );
  }, [doctorSummaries, search]);

  const stats = useMemo(() => {
    const totalApproved = doctorSummaries.reduce((s, d) => s + d.totalApprovedPaid, 0);
    const totalBalance = doctorSummaries.reduce((s, d) => s + Math.max(0, d.balance), 0);
    const readyCount = doctorSummaries.filter((d) => d.bankReady).length;
    const missingCount = doctorSummaries.length - readyCount;
    return { totalApproved, totalBalance, readyCount, missingCount };
  }, [doctorSummaries]);

  const toggleSelect = (key) => {
    setSelectedDoctors((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedDoctors.size === filteredDoctors.length && filteredDoctors.length > 0) {
      setSelectedDoctors(new Set());
    } else {
      setSelectedDoctors(new Set(filteredDoctors.map((d) => d.key)));
    }
  };

  const openBankEditor = (summary) => {
    setEditingBankDoc(summary);
    setBankForm({
      beneficiaryName: summary.beneficiaryName || summary.doctorName || '',
      bankName: summary.bankName || '',
      accountNumber: summary.accountNumber || '',
      ifscCode: summary.ifscCode || '',
      upiId: summary.upiId || '',
      contactNo: summary.contactNo || '',
    });
  };

  const handleSaveBankDetails = async (e) => {
    e.preventDefault();
    if (!editingBankDoc) return;
    if (!editingBankDoc.masterId) {
      alert('This doctor is not linked to a DoctorMaster record yet. Add them in Reference Tables first.');
      return;
    }

    setSavingBank(true);
    try {
      const payload = {
        beneficiaryName: bankForm.beneficiaryName.trim(),
        bankName: bankForm.bankName.trim(),
        accountNumber: bankForm.accountNumber.trim(),
        ifscCode: bankForm.ifscCode.trim().toUpperCase(),
        upiId: bankForm.upiId.trim(),
        'CONTACT NO': bankForm.contactNo.trim(),
      };
      await updateDoc(doc(db, 'DoctorMaster', editingBankDoc.masterId), payload);
      setDoctorsMaster((prev) =>
        prev.map((d) => (d.id === editingBankDoc.masterId ? { ...d, ...payload } : d))
      );
      setEditingBankDoc(null);
      alert('Bank details saved.');
    } catch (err) {
      console.error('Failed to save bank details:', err);
      alert('Failed to save bank details.');
    } finally {
      setSavingBank(false);
    }
  };

  const buildBankRows = (amountField = 'totalApprovedPaid') => {
    const targets =
      selectedDoctors.size > 0
        ? doctorSummaries.filter((d) => selectedDoctors.has(d.key))
        : doctorSummaries;

    const missing = targets.filter((d) => !d.bankReady);
    if (missing.length > 0) {
      const proceed = window.confirm(
        `${missing.length} doctor(s) are missing Account Number or IFSC Code:\n${missing
          .map((m) => `• ${m.doctorName}`)
          .join('\n')}\n\nContinue exporting anyway?`
      );
      if (!proceed) return null;
    }

    const todayLabel = new Date().toLocaleDateString('en-GB');
    return targets
      .filter((d) => Number(d[amountField] || 0) > 0)
      .map((d, i) => ({
        'Sr. No': i + 1,
        'Beneficiary Name': d.beneficiaryName || d.doctorName,
        'Account Number': d.accountNumber || '',
        'IFSC Code': d.ifscCode || '',
        'Bank Name': d.bankName || '',
        'UPI ID': d.upiId || '',
        Amount: Math.round(Number(d[amountField] || 0)),
        Narration: `MedLedger Payout ${todayLabel} (${d.records.length} visits)`,
        'Doctor Name': d.doctorName,
        'Hospital': d.hospital,
        'PRO': d.pro,
        'Phone': d.contactNo,
        'Total Visits': d.records.length,
        'Status': d.bankReady ? 'Ready' : 'Missing Bank Info',
      }));
  };

  const handleExportBankCSV = (amountField) => {
    const rows = buildBankRows(amountField);
    if (!rows) return;
    if (!rows.length) {
      alert('No positive payout rows available to export.');
      return;
    }
    exportCleanCsv(rows, `MedLedger_Bank_Payout_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const handleExportBankExcel = (amountField) => {
    const rows = buildBankRows(amountField);
    if (!rows) return;
    if (!rows.length) {
      alert('No positive payout rows available to export.');
      return;
    }
    exportStyledExcel(
      [{ name: 'Bank Payout Sheet', rows }],
      `MedLedger_Bank_Payout_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const activeStatement = useMemo(
    () => doctorSummaries.find((d) => d.key === selectedStatementDoctor) || null,
    [doctorSummaries, selectedStatementDoctor]
  );

  const handleWhatsAppShare = (summary) => {
    const phone = normalizePhoneForWhatsApp(summary.contactNo);
    const msgLines = [
      `Hello Dr. ${summary.doctorName.replace(/^dr\.?\s*/i, '')},`,
      ``,
      `Here is your MedLedger Partner Payout Statement:`,
      `• Total Matched Visits: ${summary.records.length}`,
      `• Base S. Dis Payable: ₹${Math.round(summary.totalBasePayable).toLocaleString('en-IN')}`,
      `• Approved Adjustments: ₹${Math.round(summary.totalAdjustment).toLocaleString('en-IN')}`,
      `• Total Payable: ₹${Math.round(summary.totalPayable).toLocaleString('en-IN')}`,
      `• Approved & Paid: ₹${Math.round(summary.totalApprovedPaid).toLocaleString('en-IN')}`,
      `• Remaining Balance: ₹${Math.round(summary.balance).toLocaleString('en-IN')}`,
      ``,
      `Please reply to confirm receipt. Thank you!`,
    ];
    const encoded = encodeURIComponent(msgLines.join('\n'));
    const url = phone
      ? `https://wa.me/${phone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Loading Payout Hub...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Executive Header */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 text-white p-6 md:p-7 shadow-lg">
        <div
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-indigo-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 mb-3">
              Payout Automation
            </span>
            <h1 className="text-2xl md:text-[28px] font-bold tracking-tight">
              Bank Payouts &amp; Doctor Statements
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Generate NEFT/RTGS bank-ready payout files and share itemized doctor statements via WhatsApp or PDF.
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="inline-flex gap-1 p-1 rounded-xl bg-white/10 border border-white/10 self-start">
            <button
              onClick={() => setActiveTab('bank')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                activeTab === 'bank'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Bank Payout Sheets
            </button>
            <button
              onClick={() => setActiveTab('statement')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                activeTab === 'statement'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Doctor Statements &amp; WhatsApp
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Approved Paid
          </div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600 mt-1">
            ₹{Math.round(stats.totalApproved).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Pending Doctor Balance
          </div>
          <div className="text-2xl font-bold tabular-nums text-indigo-600 mt-1">
            ₹{Math.round(stats.totalBalance).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Bank Details Ready
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 mt-1">
            {stats.readyCount} <span className="text-sm font-medium text-slate-400">doctors</span>
          </div>
        </div>
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Missing Bank Info
          </div>
          <div className="text-2xl font-bold tabular-nums text-amber-600 mt-1">
            {stats.missingCount} <span className="text-sm font-medium text-slate-400">doctors</span>
          </div>
        </div>
      </div>

      {/* TAB 1: BANK PAYOUT SHEETS */}
      {activeTab === 'bank' && (
        <div className="space-y-4">
          <div className="brand-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor, hospital, PRO, bank..."
                className="brand-input w-full pl-9 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">
                {selectedDoctors.size > 0
                  ? `${selectedDoctors.size} selected`
                  : 'All doctors'}
              </span>
              <button
                onClick={() => handleExportBankCSV('totalApprovedPaid')}
                className="brand-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Export Approved CSV
              </button>
              <button
                onClick={() => handleExportBankExcel('totalApprovedPaid')}
                className="brand-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Approved Excel
              </button>
              <button
                onClick={() => handleExportBankExcel('balance')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
              >
                <IndianRupee className="h-3.5 w-3.5" />
                Export Pending Balance
              </button>
            </div>
          </div>

          <div className="brand-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left w-10">
                      <input
                        type="checkbox"
                        className="accent-indigo-500"
                        checked={
                          filteredDoctors.length > 0 &&
                          selectedDoctors.size === filteredDoctors.length
                        }
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th className="px-4 py-3 text-left">Doctor</th>
                    <th className="px-4 py-3 text-left">PRO</th>
                    <th className="px-4 py-3 text-left">Bank / Account / IFSC</th>
                    <th className="px-4 py-3 text-center">Bank Status</th>
                    <th className="px-4 py-3 text-right">Total Payable</th>
                    <th className="px-4 py-3 text-right">Approved Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDoctors.map((d) => (
                    <tr key={d.key} className="hover:bg-indigo-50/30 transition">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          className="accent-indigo-600"
                          checked={selectedDoctors.has(d.key)}
                          onChange={() => toggleSelect(d.key)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{d.doctorName}</div>
                        <div className="text-[11px] text-slate-400">
                          {d.hospital || '—'} • {d.records.length} visit{d.records.length === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.pro || '—'}</td>
                      <td className="px-4 py-3">
                        {d.bankReady ? (
                          <div className="font-mono text-[11px] text-slate-700">
                            <div className="font-semibold font-sans text-slate-800">{d.bankName || 'Bank'}</div>
                            {d.accountNumber} • {d.ifscCode}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Not configured</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {d.bankReady ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertCircle className="h-3 w-3" />
                            Missing
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
                        ₹{Math.round(d.totalPayable).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                        ₹{Math.round(d.totalApprovedPaid).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-indigo-700">
                        ₹{Math.round(d.balance).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openBankEditor(d)}
                            className="brand-btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                            title="Edit bank details"
                          >
                            <Pencil className="h-3 w-3" />
                            Bank
                          </button>
                          <button
                            onClick={() => {
                              setSelectedStatementDoctor(d.key);
                              setActiveTab('statement');
                            }}
                            className="brand-btn-primary px-2.5 py-1 text-[11px]"
                          >
                            Statement
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredDoctors.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-sm text-slate-500">
                        No matched doctors found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DOCTOR STATEMENTS & WHATSAPP SHARE */}
      {activeTab === 'statement' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Doctor Selector Sidebar */}
          <div className="lg:col-span-4 brand-card p-4 space-y-3 max-h-[680px] flex flex-col">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find doctor..."
                className="brand-input w-full pl-9 py-2 text-xs"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredDoctors.map((d) => {
                const isSelected = d.key === selectedStatementDoctor;
                return (
                  <button
                    key={d.key}
                    onClick={() => setSelectedStatementDoctor(d.key)}
                    className={`w-full text-left rounded-xl p-3.5 border transition ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-indigo-300 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">{d.doctorName}</span>
                      <span className={`text-xs font-bold tabular-nums ${isSelected ? 'text-emerald-400' : 'text-emerald-700'}`}>
                        ₹{Math.round(d.totalApprovedPaid).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-1 flex justify-between ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      <span>{d.records.length} visits • {d.pro || 'No PRO'}</span>
                      <span>Bal: ₹{Math.round(d.balance).toLocaleString('en-IN')}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Printable Statement View */}
          <div className="lg:col-span-8">
            {activeStatement ? (
              <div className="brand-card p-6 md:p-7 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      Referral Payout Statement
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                      {activeStatement.doctorName}
                    </h2>
                    <div className="text-xs text-slate-500 mt-1 space-x-2">
                      <span>{activeStatement.hospital || 'Hospital N/A'}</span>
                      <span>•</span>
                      <span>PRO: {activeStatement.pro || 'N/A'}</span>
                      <span>•</span>
                      <span>Phone: {activeStatement.contactNo || 'Not added'}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 print:hidden">
                    <button
                      onClick={() => handleWhatsAppShare(activeStatement)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send on WhatsApp
                    </button>
                    <button
                      onClick={() => generateReferralInvoicePDF(activeStatement.records, { PRO: activeStatement.pro })}
                      className="brand-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="brand-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print
                    </button>
                  </div>
                </div>

                {/* Statement Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Base Payable', value: activeStatement.totalBasePayable, cls: 'text-slate-900' },
                    { label: 'Approved Adj.', value: activeStatement.totalAdjustment, cls: 'text-indigo-600' },
                    { label: 'Approved & Paid', value: activeStatement.totalApprovedPaid, cls: 'text-emerald-600' },
                    { label: 'Balance Due', value: activeStatement.balance, cls: activeStatement.balance > 0 ? 'text-rose-600' : 'text-emerald-600' },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        {s.label}
                      </div>
                      <div className={`text-lg font-bold tabular-nums mt-1 ${s.cls}`}>
                        ₹{Math.round(s.value).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Itemized Ledger */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left">Visit ID</th>
                        <th className="px-3.5 py-2.5 text-left">Date</th>
                        <th className="px-3.5 py-2.5 text-left">Patient</th>
                        <th className="px-3.5 py-2.5 text-left">Item</th>
                        <th className="px-3.5 py-2.5 text-right">Base</th>
                        <th className="px-3.5 py-2.5 text-right">Adj.</th>
                        <th className="px-3.5 py-2.5 text-right">Paid</th>
                        <th className="px-3.5 py-2.5 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeStatement.records.map((r) => {
                        const base = Number(r['sDisPayable'] || 0);
                        const adj = r.approved === true ? Number(r['userSDis'] || 0) : 0;
                        const paid = Number(r['approvedPaymentAmount'] || 0);
                        const pend = Number(r['paidAmount'] || 0);
                        const bal = Math.floor(base + adj - paid - pend);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-3.5 py-2.5 font-semibold text-slate-900 whitespace-nowrap">{r['Visit ID']}</td>
                            <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">{formatExcelDate(r['Visit Date Time'])}</td>
                            <td className="px-3.5 py-2.5 text-slate-700">{r['Patient Name']}</td>
                            <td className="px-3.5 py-2.5 text-slate-600">{r['Billable Items']}</td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums">₹{Math.round(base).toLocaleString('en-IN')}</td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums text-indigo-600">₹{Math.round(adj).toLocaleString('en-IN')}</td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-emerald-700">₹{Math.round(paid).toLocaleString('en-IN')}</td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums font-bold text-slate-900">₹{bal.toLocaleString('en-IN')}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!activeStatement.contactNo && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 flex items-center justify-between gap-3">
                    <span>Add this doctor’s phone number to pre-fill their WhatsApp chat directly.</span>
                    <button
                      onClick={() => openBankEditor(activeStatement)}
                      className="font-semibold underline flex-shrink-0"
                    >
                      Add Phone
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="brand-card p-10 text-center text-sm text-slate-500">
                Select a doctor to view their payout statement.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bank Details Modal */}
      {editingBankDoc && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card p-6 shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Bank &amp; Contact Details</h3>
                <p className="text-xs text-slate-500 mt-0.5">{editingBankDoc.doctorName}</p>
              </div>
              <button
                onClick={() => setEditingBankDoc(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBankDetails} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Beneficiary Name</label>
                  <input
                    type="text"
                    required
                    value={bankForm.beneficiaryName}
                    onChange={(e) => setBankForm((p) => ({ ...p, beneficiaryName: e.target.value }))}
                    className="brand-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    placeholder="HDFC Bank"
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))}
                    className="brand-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact / WhatsApp No.</label>
                  <input
                    type="text"
                    placeholder="9876543210"
                    value={bankForm.contactNo}
                    onChange={(e) => setBankForm((p) => ({ ...p, contactNo: e.target.value }))}
                    className="brand-input w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Number</label>
                  <input
                    type="text"
                    placeholder="50100XXXXXXXX"
                    value={bankForm.accountNumber}
                    onChange={(e) => setBankForm((p) => ({ ...p, accountNumber: e.target.value }))}
                    className="brand-input w-full text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">IFSC Code</label>
                  <input
                    type="text"
                    placeholder="HDFC0001234"
                    value={bankForm.ifscCode}
                    onChange={(e) => setBankForm((p) => ({ ...p, ifscCode: e.target.value }))}
                    className="brand-input w-full text-xs font-mono uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">UPI ID (optional)</label>
                  <input
                    type="text"
                    placeholder="doctor@upi"
                    value={bankForm.upiId}
                    onChange={(e) => setBankForm((p) => ({ ...p, upiId: e.target.value }))}
                    className="brand-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingBankDoc(null)}
                  className="brand-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBank}
                  className="brand-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingBank ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
