import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { canAccessHisPath, isSuperAdminRole } from '../../localDb/roles';
import { isMedLedgerLocked } from '../../config/demoConfig';
import MedLedgerPrivateDemoGate from '../pages/MedLedgerPrivateDemoGate';

export function isRrcpAdminRole(role) {
  return isSuperAdminRole(role);
}

export default function ProtectedRoute({
  children,
  allowedRoles = null,
  hisPath = null,
}) {
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking'); // 'checking' | 'allowed' | 'denied'
  const [userRole, setUserRole] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        navigate('/Login', { replace: true });
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        const userData = snap.exists() ? snap.data() || {} : {};
        const role = userData.role || '';
        setUserRole(role);

        if (hisPath) {
          setStatus(canAccessHisPath(role, hisPath, userData.hisPermissions) ? 'allowed' : 'denied');
        } else if (allowedRoles) {
          if (isMedLedgerLocked()) {
            setStatus('demo_locked');
            return;
          }
          const normRole = role.trim().toLowerCase();
          const isAllowed = allowedRoles.some((r) => r.trim().toLowerCase() === normRole);
          setStatus(isAllowed ? 'allowed' : 'denied');
        } else {
          setStatus('allowed');
        }
      } catch (err) {
        console.error('Role check failed:', err);
        setStatus('denied');
      }
    });

    return () => unsubscribe();
  }, [allowedRoles, hisPath, navigate]);

  if (status === 'checking') {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Verifying security clearance...
      </div>
    );
  }

  if (status === 'demo_locked') {
    return <MedLedgerPrivateDemoGate />;
  }

  if (status === 'denied') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="brand-card max-w-md w-full p-8 text-center shadow-lg">
          <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            {hisPath ? (
              <>
                Your department role does not have permission to open <strong>{hisPath}</strong>.
              </>
            ) : (
              <>
                The <strong>MedLedger Partner Settlements Suite</strong> is strictly restricted to{' '}
                <strong>Super Admin</strong> accounts only.
              </>
            )}
          </p>
          <div className="mt-4 inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
            Your current role: {userRole || 'Standard User'}
          </div>
          <div className="mt-6">
            <button
              onClick={() => navigate('/')}
              className="brand-btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
