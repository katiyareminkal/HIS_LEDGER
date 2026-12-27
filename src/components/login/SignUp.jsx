import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowLeft, MessageCircle } from 'lucide-react';
import { DEMO_BRAND, getWhatsAppUrl } from '../../config/demoConfig';

export default function SignupPage() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-slate-900 text-white px-7 py-6 border-b-4 border-teal-600 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-teal-600 flex items-center justify-center flex-shrink-0">
            <Lock className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Public Sign-Up Disabled</h1>
            <p className="text-xs text-slate-300">{DEMO_BRAND.productName}</p>
          </div>
        </div>

        <div className="p-7 space-y-5 text-center">
          <p className="text-sm text-slate-600 leading-relaxed">
            For hospital data security, public self-registration is turned off. Only a{' '}
            <strong className="text-slate-900">Super Admin</strong> (or authorized Hospital Admin for staff) can create new accounts.
          </p>

          <div className="flex flex-col gap-2.5">
            <Link
              to="/Login"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </Link>
            <a
              href={getWhatsAppUrl(`Hi ${DEMO_BRAND.company}, I would like to request a hospital account for ${DEMO_BRAND.productName}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
            >
              <MessageCircle className="h-4 w-4" /> Request Account on WhatsApp
            </a>
          </div>

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            Secured by {DEMO_BRAND.company} &bull; {DEMO_BRAND.websiteLabel}
          </p>
        </div>
      </div>
    </div>
  );
}
