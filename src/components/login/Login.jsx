import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth } from '../../Firebase/firebase';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import {
  Activity,
  ShieldCheck,
  Stethoscope,
  BedDouble,
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  X,
  Check,
  Plus,
} from 'lucide-react';
import { logActivity } from '../../localDb/auditLog';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', sub: 'HIS + MedLedger', email: 'superadmin@local.dev', cls: 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-600 hover:text-white hover:border-indigo-600' },
  { label: 'Admin', sub: 'Full HIS', email: 'admin@local.dev', cls: 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-600 hover:text-white hover:border-teal-600' },
  { label: 'Front Desk', sub: 'EMR & OPD', email: 'desk@local.dev', cls: 'border-slate-200 bg-white text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900' },
  { label: 'Doctor', sub: 'OPD & IPD', email: 'doctor@local.dev', cls: 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-600 hover:text-white hover:border-sky-600' },
  { label: 'Lab Tech', sub: 'LIS / RIS', email: 'lab@local.dev', cls: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-600 hover:text-white hover:border-amber-600' },
  { label: 'Pharmacy', sub: 'Inventory', email: 'pharmacy@local.dev', cls: 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-600 hover:text-white hover:border-rose-600' },
];

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(() => {});
    return () => unsubscribe();
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      if (userCredential.user) {
        logActivity({
          module: 'AUTH',
          action: 'Sign In',
          target: userCredential.user.email,
          details: 'User logged into CareFlow workspace',
        });
        navigate('/');
      }
    } catch (err) {
      console.error('Login failed:', err.message);
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      alert('Password reset link sent! Check browser console in Local DB mode.');
      setShowResetModal(false);
      setResetEmail('');
    } catch (err) {
      alert(err.message || 'Error sending reset email. Please try again.');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50">
      {/* Left: Flat Swiss-Medical Editorial Panel (Zero Gradients, Instant Paint) */}
      <div className="lg:w-[54%] bg-[#0b1220] text-white p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        {/* Top Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-500 text-slate-950 flex items-center justify-center">
              <Plus className="h-6 w-6 stroke-[3]" />
            </div>
            <div className="leading-tight">
              <div className="text-lg font-bold tracking-tight text-white">CareFlow HIS</div>
              <div className="text-[11px] font-medium text-slate-400">Hospital Operating System</div>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-semibold text-teal-400">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
            Online
          </span>
        </div>

        {/* Center Editorial Statement + Flat Pulse Line */}
        <div className="my-12 lg:my-0 max-w-xl space-y-7">
          {/* Minimalist EKG Vector Accent */}
          <svg
            viewBox="0 0 360 44"
            className="w-56 h-8 text-teal-400"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M0 24 H88 L104 24 L118 8 L134 38 L148 4 L162 30 L174 24 H360"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-teal-400 mb-3">
              Unified Hospital &amp; Referral Platform
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.1] text-white">
              Every department.
              <br />
              One <span className="text-teal-400 border-b-4 border-teal-500 pb-0.5">live record.</span>
            </h1>
            <p className="mt-5 text-sm sm:text-base text-slate-400 leading-relaxed max-w-md">
              Built for fast clinical desks and strict financial control. Connect EMR, OPD, IPD, Lab, Pharmacy, and Billing directly to your Super Admin–only <strong>MedLedger</strong> suite.
            </p>
          </div>

          {/* Flat Bento Module Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <Stethoscope className="h-5 w-5 text-teal-400 mb-2" />
              <div className="text-sm font-bold text-white">OPD &amp; EMR</div>
              <div className="text-[11px] text-slate-400 mt-0.5">UHID, vitals &amp; queues</div>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <BedDouble className="h-5 w-5 text-sky-400 mb-2" />
              <div className="text-sm font-bold text-white">IPD &amp; LIS</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Beds, lab &amp; pharmacy</div>
            </div>
            <div className="rounded-2xl bg-[#161936] border border-indigo-500/40 p-4">
              <ShieldCheck className="h-5 w-5 text-indigo-400 mb-2" />
              <div className="text-sm font-bold text-white">MedLedger</div>
              <div className="text-[11px] text-indigo-300 mt-0.5">Super Admin only</div>
            </div>
          </div>

          {/* Flat Checkpoints */}
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-teal-400" />
              Department RBAC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-teal-400" />
              Full Audit Logging
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-teal-400" />
              Auto HIS ↔ MedLedger Sync
            </span>
          </div>
        </div>

        {/* Bottom Credit */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-800 pt-5">
          <span>&copy; {new Date().getFullYear()} CareFlow HIS</span>
          <span className="font-semibold text-slate-300">askmesolutions.com</span>
        </div>
      </div>

      {/* Right: Crisp Flat Sign-In Surface */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div className="w-full max-w-[420px]">
          <div className="bg-white rounded-2xl border border-slate-200 p-7 sm:p-8 shadow-sm">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold uppercase tracking-wider mb-3">
                <Lock className="h-3 w-3" />
                Department Sign In
              </span>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Access your desk
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Enter your email and password to continue.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="name@careflowhis.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="brand-input w-full pl-10 py-2.5"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Forgot?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="brand-input w-full pl-10 pr-10 py-2.5"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-teal-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            {/* Quick Role Selector (Local dev only — hidden in production builds) */}
            {import.meta.env.DEV && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Demo Logins (Dev Only)
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    pw: password123
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword('password123');
                        setError('');
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${acc.cls}`}
                    >
                      <div className="text-[11px] font-bold leading-tight truncate">
                        {acc.label}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">
                        {acc.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-center text-xs mt-6 text-slate-500">
              Public sign-up is disabled. Accounts are provisioned by your{' '}
              <span className="font-semibold text-slate-700">Super Admin</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Flat Solid Password Reset Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 relative shadow-xl">
            <button
              onClick={() => setShowResetModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-bold text-slate-900">Reset Password</h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Enter your registered email to receive a password reset link.
            </p>
            <input
              type="email"
              placeholder="you@careflowhis.local"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className="brand-input w-full py-2.5 mb-5"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowResetModal(false)}
                className="brand-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handlePasswordReset}
                className="brand-btn-primary px-4 py-2 text-xs"
              >
                Send Reset Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
