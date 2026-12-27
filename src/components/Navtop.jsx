import React, { useEffect, useState } from 'react';
import { auth, db } from '../Firebase/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { LogOut, Database, BookOpen, Lock } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { isRrcpAdminRole } from './auth/ProtectedRoute';
import { RRCP_PATHS } from './Sidebar';
import { logActivity } from '../localDb/auditLog';
import { isSupabaseConfigured, SUPABASE_SCHEMA } from '../lib/supabaseClient';

const PAGE_TITLES = {
  '/': 'CareFlow HIS Command Center',
  '/patients': 'Patient Registry (EMR)',
  '/opd': 'OPD & Appointments',
  '/prescriptions': 'E-Prescriptions & Consultation Pad',
  '/emergency': 'Emergency (ER) Triage Board',
  '/ipd': 'IPD & Bed Board',
  '/billing': 'Hospital Billing & Invoices',
  '/insurance': 'Insurance & TPA Claims',
  '/lab-radiology': 'Lab & Radiology (LIS/RIS)',
  '/pharmacy': 'Pharmacy & Inventory',
  '/doctors': 'Doctors & Staff Directory',
  '/his-users': 'HIS Users & Permissions',
  '/logs': 'HIS Activity Logs',
  '/settings': 'CareFlow HIS Settings',
  '/tutorial': 'CareFlow HIS Guide',
  '/rrcp/dashboard': 'MedLedger Dashboard',
  '/rrcp/logs': 'MedLedger Audit Logs',
  '/rrcp/settings': 'MedLedger Settings',
  '/rrcp/tutorial': 'MedLedger Guide',
  '/data-input': 'Data Input',
  '/reference-tables': 'Reference Tables',
  '/rrcp-engine': 'MedLedger Matching Engine',
  '/payment-management': 'Payment Management',
  '/approve': 'Pending Approvals',
  '/payment-confirmation': 'Payment Confirmation',
  '/payout-hub': 'Payout Hub',
  '/final-check': 'Final Check',
  '/remarked-doctors': 'Remarked Doctors',
  '/reports': 'Reports Center',
  '/user-maintenance': 'User Maintenance',
  '/contact-us': 'Contact Support',
};

export default function NavTop() {
  const navigate = useNavigate();
  const location = useLocation();
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setUserName(data.name || 'User');
            setUserRole(data.role || '');
          }
        } catch (error) {
          console.error('Error fetching user:', error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const canAccessRrcp = isRrcpAdminRole(userRole);
  const isRrcpMode = canAccessRrcp && RRCP_PATHS.has(location.pathname);
  const currentTitle = PAGE_TITLES[location.pathname] || 'CareFlow HIS';
  const initials = (userName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleToggleSuite = (target) => {
    if (target === 'RRCP' && !canAccessRrcp) return;
    logActivity({
      module: target,
      action: 'Switched Suite',
      target,
      details: `Header toggle switched to ${target}`,
    });
    navigate(target === 'RRCP' ? '/rrcp/dashboard' : '/');
  };

  return (
    <header className="h-16 flex-shrink-0 bg-white border-b border-slate-200/90 px-5 md:px-8 flex items-center justify-between gap-4 z-20">
      {/* Left: Page Title + Adjacent HIS | RRCP Toggle */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex flex-col leading-tight min-w-0">
          <h2 className="text-[16px] font-semibold text-slate-900 tracking-tight truncate">
            {currentTitle}
          </h2>
          <span className="text-[11px] font-medium text-slate-400 truncate hidden sm:block">
            {isRrcpMode ? 'MedLedger • Partner Settlements (Super Admin)' : 'CareFlow Hospital Information System'}
          </span>
        </div>

        {/* Adjacent HIS | RRCP Toggle */}
        {canAccessRrcp && (
          <div className="hidden lg:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => handleToggleSuite('HIS')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                !isRrcpMode
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              HIS
            </button>
            <button
              type="button"
              onClick={() => handleToggleSuite('RRCP')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition inline-flex items-center gap-1 ${
                isRrcpMode
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              MedLedger
              <Lock className="h-3 w-3 opacity-80" />
            </button>
          </div>
        )}
      </div>

      {/* Right: Contextual Guide button + Local DB badge + Profile + Logout */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <button
          onClick={() => navigate(isRrcpMode ? '/rrcp/tutorial' : '/tutorial')}
          className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            isRrcpMode
              ? 'text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white border-indigo-200/80'
              : 'text-teal-700 bg-teal-50 hover:bg-teal-600 hover:text-white border-teal-200/80'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {isRrcpMode ? 'MedLedger Guide' : 'HIS Guide'}
        </button>

        <span
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
            isSupabaseConfigured
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200/80'
          }`}
        >
          <Database className="h-3 w-3" />
          {isSupabaseConfigured ? `Supabase • ${SUPABASE_SCHEMA}` : 'Local DB'}
        </span>

        <div className="h-6 w-px bg-slate-200 hidden sm:block" />

        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center shadow-sm">
            {initials}
          </div>
          <div className="hidden sm:flex flex-col leading-tight">
            <span className="text-[13px] font-semibold text-slate-800">
              {userName || '...'}
            </span>
            {userRole && (
              <span className="text-[11px] text-slate-400">{userRole}</span>
            )}
          </div>
        </div>

        <button
          onClick={async () => {
            logActivity({
              module: 'AUTH',
              action: 'Sign Out',
              target: userName,
              details: 'User logged out of session',
            });
            await auth.signOut();
            navigate('/Login');
          }}
          title="Sign out"
          className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200/80 transition"
        >
          <LogOut size={15} />
          <span className="hidden md:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}
