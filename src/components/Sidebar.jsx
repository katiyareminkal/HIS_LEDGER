import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from '../Firebase/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Home,
  Users,
  FileText,
  Database,
  Settings,
  IndianRupee,
  BarChart2,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  CheckCircle2,
  ListCheck,
  Bookmark,
  Activity,
  BookOpen,
  Building2,
  Stethoscope,
  BedDouble,
  ReceiptIndianRupee,
  FlaskConical,
  Pill,
  UserCog,
  ScrollText,
  Lock,
  FilePlus2,
  Siren,
  ShieldPlus,
} from 'lucide-react';
import { isRrcpAdminRole } from './auth/ProtectedRoute';
import { canAccessHisPath } from '../localDb/roles';
import { logActivity } from '../localDb/auditLog';

const HIS_MENU = [
  { label: 'HIS Dashboard', path: '/', icon: Home, group: 'Hospital' },
  { label: 'Patient Registry', path: '/patients', icon: Users, group: 'Clinical' },
  { label: 'OPD & Appointments', path: '/opd', icon: Stethoscope, group: 'Clinical' },
  { label: 'E-Prescriptions', path: '/prescriptions', icon: FilePlus2, group: 'Clinical' },
  { label: 'Emergency (ER)', path: '/emergency', icon: Siren, group: 'Clinical' },
  { label: 'IPD & Bed Board', path: '/ipd', icon: BedDouble, group: 'Clinical' },
  { label: 'Lab & Radiology', path: '/lab-radiology', icon: FlaskConical, group: 'Diagnostics' },
  { label: 'Pharmacy', path: '/pharmacy', icon: Pill, group: 'Diagnostics' },
  { label: 'Hospital Billing', path: '/billing', icon: ReceiptIndianRupee, group: 'Operations' },
  { label: 'Insurance / TPA', path: '/insurance', icon: ShieldPlus, group: 'Operations' },
  { label: 'Doctors & Staff', path: '/doctors', icon: UserCog, group: 'Operations' },
  { label: 'HIS Permissions', path: '/his-users', icon: ShieldCheck, group: 'Support' },
  { label: 'HIS Activity Logs', path: '/logs', icon: ScrollText, group: 'Support' },
  { label: 'HIS Settings', path: '/settings', icon: Settings, group: 'Support' },
  { label: 'HIS Guide', path: '/tutorial', icon: BookOpen, group: 'Support' },
  { label: 'Contact Us', path: '/contact-us', icon: MessageCircle, group: 'Support' },
];

const RRCP_MENU = [
  { label: 'MedLedger Dashboard', path: '/rrcp/dashboard', icon: Home, group: 'Overview' },
  { label: 'Data Input', path: '/data-input', icon: Database, group: 'Operations' },
  { label: 'Reference Tables', path: '/reference-tables', icon: FileText, group: 'Operations' },
  { label: 'Matching Engine', path: '/rrcp-engine', icon: Settings, group: 'Operations' },
  { label: 'Payment Management', path: '/payment-management', icon: IndianRupee, group: 'Finance' },
  { label: 'Approve', path: '/approve', icon: ShieldCheck, group: 'Finance' },
  { label: 'Payment Confirmation', path: '/payment-confirmation', icon: CheckCircle2, group: 'Finance' },
  { label: 'Payout Hub', path: '/payout-hub', icon: Building2, group: 'Finance' },
  { label: 'Final Check', path: '/final-check', icon: ListCheck, group: 'Finance' },
  { label: 'Remarked Doctors', path: '/remarked-doctors', icon: Bookmark, group: 'Finance' },
  { label: 'Reports', path: '/reports', icon: BarChart2, group: 'Insights' },
  { label: 'MedLedger Audit Logs', path: '/rrcp/logs', icon: ScrollText, group: 'Admin' },
  { label: 'MedLedger Settings', path: '/rrcp/settings', icon: Settings, group: 'Admin' },
  { label: 'MedLedger Guide', path: '/rrcp/tutorial', icon: BookOpen, group: 'Admin' },
  { label: 'User Maintenance', path: '/user-maintenance', icon: Users, group: 'Admin' },
];

export const RRCP_PATHS = new Set(RRCP_MENU.map((i) => i.path));

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [hisPermissions, setHisPermissions] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUserRole(null);
        setLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data() || {};
          setUserRole(data.role || '');
          setHisPermissions(Array.isArray(data.hisPermissions) ? data.hisPermissions : null);
        }
      } catch (err) {
        console.error('Error fetching user info:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const canAccessRrcp = isRrcpAdminRole(userRole);
  const isRrcpMode = canAccessRrcp && RRCP_PATHS.has(location.pathname);
  const activeMenu = isRrcpMode
    ? RRCP_MENU
    : HIS_MENU.filter((item) => canAccessHisPath(userRole, item.path, hisPermissions));

  const groupedItems = useMemo(() => {
    const groups = [];
    const seen = new Set();
    activeMenu.forEach((item) => {
      if (!seen.has(item.group)) {
        seen.add(item.group);
        groups.push({ name: item.group, items: [] });
      }
      groups.find((g) => g.name === item.group).items.push(item);
    });
    return groups;
  }, [activeMenu]);

  const switchSuite = (target) => {
    if (target === 'RRCP' && !canAccessRrcp) return;
    logActivity({
      module: target,
      action: 'Switched Suite',
      target,
      details: `Switched workspace to ${target === 'RRCP' ? 'RefCalc RRCP Finance Suite' : 'CareFlow HIS'}`,
    });
    navigate(target === 'RRCP' ? '/rrcp/dashboard' : '/');
  };

  return (
    <aside
      className={`h-screen flex-shrink-0 flex flex-col bg-slate-900 text-slate-300 border-r border-slate-800 transition-all duration-300 select-none ${
        collapsed ? 'w-[74px]' : 'w-[262px]'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 flex-shrink-0">
        <button
          onClick={() => navigate(isRrcpMode ? '/rrcp/dashboard' : '/')}
          className="flex items-center gap-3 overflow-hidden text-left group"
        >
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg transition ${
              isRrcpMode
                ? 'bg-indigo-600 shadow-indigo-900/40'
                : 'bg-teal-600 shadow-teal-900/40'
            }`}
          >
            <Activity className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight truncate">
              <span className="text-[15px] font-bold tracking-tight text-white">
                {isRrcpMode ? 'MedLedger' : 'CareFlow HIS'}
              </span>
              <span className="text-[11px] font-medium text-slate-400 truncate">
                {isRrcpMode ? 'Partner Settlements' : 'Hospital System'}
              </span>
            </div>
          )}
        </button>
      </div>

      {/* Adjacent HIS | RRCP Toggle inside Sidebar (Super Admin sees active toggle) */}
      {!collapsed && canAccessRrcp && (
        <div className="px-3 pt-3 pb-1">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => switchSuite('HIS')}
              className={`py-1.5 rounded-lg text-xs font-bold tracking-wide transition ${
                !isRrcpMode
                  ? 'bg-teal-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              HIS
            </button>
            <button
              type="button"
              onClick={() => switchSuite('RRCP')}
              className={`py-1.5 rounded-lg text-xs font-bold tracking-wide transition inline-flex items-center justify-center gap-1 ${
                isRrcpMode
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              MedLedger
              <Lock className="h-3 w-3 opacity-80" />
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide px-3 py-3 space-y-5">
        {loading ? (
          <div className="space-y-2 px-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-9 rounded-lg bg-slate-800/70 animate-pulse" />
            ))}
          </div>
        ) : (
          groupedItems.map((group) => (
            <div key={group.name}>
              {!collapsed && (
                <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.name}
                </div>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <button
                      key={item.label}
                      onClick={() => navigate(item.path)}
                      title={collapsed ? item.label : undefined}
                      className={`group relative w-full flex items-center rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                        collapsed ? 'justify-center h-10 px-0' : 'gap-3 h-10 px-3'
                      } ${
                        isActive
                          ? isRrcpMode
                            ? 'bg-indigo-600/20 text-white ring-1 ring-inset ring-indigo-500/30'
                            : 'bg-teal-500/15 text-white ring-1 ring-inset ring-teal-400/30'
                          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                      }`}
                    >
                      {isActive && (
                        <span
                          className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full ${
                            isRrcpMode ? 'bg-indigo-400' : 'bg-teal-400'
                          }`}
                        />
                      )}
                      <Icon
                        size={18}
                        className={`flex-shrink-0 transition-colors ${
                          isActive
                            ? isRrcpMode
                              ? 'text-indigo-400'
                              : 'text-teal-400'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </nav>

      {/* Collapse Toggle Footer */}
      <div className="p-3 border-t border-slate-800/80 flex-shrink-0">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`w-full flex items-center rounded-xl h-9 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 transition ${
            collapsed ? 'justify-center' : 'gap-2.5 px-3'
          }`}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </aside>
  );
}
