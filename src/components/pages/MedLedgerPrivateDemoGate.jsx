import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, MessageCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { DEMO_BRAND, getWhatsAppUrl, saveDemoLead } from '../../config/demoConfig';

export default function MedLedgerPrivateDemoGate() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', hospital: '', contact: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    saveDemoLead({ ...form, source: 'MedLedger Lock Gate' });
    setSubmitted(true);
  };

  const whatsappText = `Hi ${DEMO_BRAND.company}, I explored CareFlow HIS in the demo and would like to book a 15-min private walkthrough of MedLedger.${
    form.name ? ` Name: ${form.name}, Hospital: ${form.hospital}, Contact: ${form.contact}.` : ''
  }`;

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {/* Flat dark header */}
        <div className="bg-slate-900 text-white px-7 py-6 border-b-4 border-indigo-600 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-wider">
              <Lock className="h-3 w-3" /> Private Walkthrough Only
            </span>
            <h1 className="text-2xl font-bold tracking-tight pt-1">
              Book a 15-Min Private Demo to Unlock MedLedger
            </h1>
            <p className="text-sm text-slate-300">
              MedLedger handles confidential doctor payouts, incentive slabs, and bank sheets — so we demonstrate it live with your team.
            </p>
          </div>
          <div className="hidden sm:flex h-12 w-12 rounded-xl bg-slate-800 border border-slate-700 items-center justify-center flex-shrink-0">
            <ShieldCheck className="h-6 w-6 text-indigo-400" />
          </div>
        </div>

        <div className="p-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              'Auto-sync from CareFlow HIS billing',
              'Doctor, PRO & RMP payout matching engine',
              'Bank CSV, Statement PDF & WhatsApp share',
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-slate-700 font-medium"
              >
                <CheckCircle2 className="h-4 w-4 text-teal-600 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {submitted ? (
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-5 text-center space-y-3">
              <CheckCircle2 className="h-8 w-8 text-teal-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                Request received! Our team will reach out shortly.
              </div>
              <a
                href={getWhatsAppUrl(whatsappText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                <MessageCircle className="h-4 w-4" /> Continue on WhatsApp Now
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your Name"
                  className="brand-input w-full text-xs"
                />
                <input
                  required
                  value={form.hospital}
                  onChange={(e) => setForm({ ...form, hospital: e.target.value })}
                  placeholder="Hospital / Clinic Name"
                  className="brand-input w-full text-xs"
                />
                <input
                  required
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="WhatsApp / Email"
                  className="brand-input w-full text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  Request Private MedLedger Demo
                </button>
                <a
                  href={getWhatsAppUrl(whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                >
                  <MessageCircle className="h-4 w-4" /> Book on WhatsApp
                </a>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" /> Back to CareFlow HIS
            </button>
            <span className="text-slate-400">
              {DEMO_BRAND.productName} • {DEMO_BRAND.websiteLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
