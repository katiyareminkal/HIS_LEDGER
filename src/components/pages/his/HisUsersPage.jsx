import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../../../Firebase/firebase';
import { HIS_ROLE_PATHS } from '../../../localDb/roles';
import { logActivity } from '../../../localDb/auditLog';
import { Shield, UserPlus, Key, X, CheckCircle2, Ban } from 'lucide-react';

const HIS_SECTIONS = [
  { path: '/', label: 'HIS Dashboard' },
  { path: '/patients', label: 'Patient Registry (EMR)' },
  { path: '/opd', label: 'OPD & Appointments' },
  { path: '/prescriptions', label: 'E-Prescriptions' },
  { path: '/emergency', label: 'Emergency (ER)' },
  { path: '/ipd', label: 'IPD & Bed Board' },
  { path: '/lab-radiology', label: 'Lab & Radiology' },
  { path: '/pharmacy', label: 'Pharmacy' },
  { path: '/billing', label: 'Hospital Billing' },
  { path: '/insurance', label: 'Insurance / TPA' },
  { path: '/doctors', label: 'Doctors & Staff' },
  { path: '/logs', label: 'HIS Activity Logs' },
  { path: '/settings', label: 'HIS Settings' },
  { path: '/tutorial', label: 'HIS Guide' },
  { path: '/contact-us', label: 'Contact Us' },
];

const MANAGED_ROLES = ['Receptionist', 'Doctor', 'Lab Tech', 'Pharmacist', 'Accountant'];

export default function HisUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permUser, setPermUser] = useState(null);
  const [selectedPaths, setSelectedPaths] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: 'password123', contact: '', role: 'Receptionist' });

  const load = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'users'));
      // Admins manage HIS staff ONLY — never Super Admin or Admin accounts
      setUsers(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((u) => {
            const r = String(u.role || '').toLowerCase();
            return r !== 'super admin' && r !== 'superadmin' && r !== 'admin';
          })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openPermEditor = (u) => {
    setPermUser(u);
    if (Array.isArray(u.hisPermissions) && u.hisPermissions.length > 0) {
      setSelectedPaths(u.hisPermissions);
    } else {
      const defaults = HIS_ROLE_PATHS[String(u.role || '').toLowerCase()] || ['/'];
      setSelectedPaths(defaults.includes('*') ? HIS_SECTIONS.map((s) => s.path) : [...defaults]);
    }
  };

  const togglePath = (path) => {
    setSelectedPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const savePermissions = async () => {
    if (!permUser) return;
    await updateDoc(doc(db, 'users', permUser.id), { hisPermissions: selectedPaths });
    setUsers((prev) =>
      prev.map((u) => (u.id === permUser.id ? { ...u, hisPermissions: selectedPaths } : u))
    );
    logActivity({
      module: 'HIS',
      action: 'Updated HIS Permissions',
      target: permUser.email,
      details: `${selectedPaths.length} HIS sections granted`,
    });
    setPermUser(null);
  };

  const toggleStatus = async (u) => {
    const next = u.status === 'Disabled' ? 'Active' : 'Disabled';
    await updateDoc(doc(db, 'users', u.id), { status: next });
    setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, status: next } : x)));
    logActivity({
      module: 'HIS',
      action: next === 'Disabled' ? 'Disabled User' : 'Enabled User',
      target: u.email,
      details: `Account status changed to ${next}`,
    });
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const cred = await createUserWithEmailAndPassword(auth, form.email, form.password);
      const uid = cred.user.uid;
      const defaults = HIS_ROLE_PATHS[form.role.toLowerCase()] || ['/'];
      const newProfile = {
        email: form.email.trim().toLowerCase(),
        name: form.name.trim(),
        contact: form.contact.trim(),
        role: form.role,
        status: 'Active',
        hisPermissions: defaults.includes('*') ? HIS_SECTIONS.map((s) => s.path) : defaults,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', uid), newProfile);
      logActivity({
        module: 'HIS',
        action: 'Created Staff Login',
        target: newProfile.email,
        details: `Created ${newProfile.role} account`,
      });
      setUsers((prev) => [{ id: uid, ...newProfile }, ...prev]);
      setShowCreate(false);
      setForm({ name: '', email: '', password: 'password123', contact: '', role: 'Receptionist' });
    } catch (err) {
      alert(err.message || 'Failed to create user.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-teal-600" />
            HIS Users &amp; Permissions
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create department logins and control which CareFlow HIS sections each staff member can access. (RRCP remains Super Admin only.)
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="brand-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5">
          <UserPlus className="h-4 w-4" /> Create Staff Login
        </button>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900 text-slate-200 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Staff Member</th>
                <th className="px-4 py-3 text-left">Role</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-left">HIS Access</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="text-center py-8 text-slate-500">Loading staff accounts...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-slate-500">No HIS staff accounts found.</td></tr>
              ) : (
                users.map((u) => {
                  const activeCount = Array.isArray(u.hisPermissions)
                    ? u.hisPermissions.length
                    : (HIS_ROLE_PATHS[String(u.role || '').toLowerCase()] || []).length;
                  return (
                    <tr key={u.id} className="hover:bg-teal-50/30 transition">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.name || 'Unnamed'}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{u.role}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          u.status === 'Disabled'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {u.status === 'Disabled' ? <Ban className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                          {u.status || 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                          {activeCount} section{activeCount === 1 ? '' : 's'}
                        </span>
                        <span className="ml-2 text-[10px] text-slate-400">No RRCP</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button onClick={() => openPermEditor(u)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition">
                            <Key className="h-3 w-3" /> Permissions
                          </button>
                          <button onClick={() => toggleStatus(u)} className="brand-btn-secondary px-2.5 py-1.5 text-[11px]">
                            {u.status === 'Disabled' ? 'Enable' : 'Disable'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permissions Modal */}
      {permUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">HIS Permissions — {permUser.name}</h2>
                <p className="text-xs text-slate-500">{permUser.email} • {permUser.role}</p>
              </div>
              <button onClick={() => setPermUser(null)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto">
              {HIS_SECTIONS.map((s) => (
                <label key={s.path} className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedPaths.includes(s.path)}
                    onChange={() => togglePath(s.path)}
                    className="h-4 w-4 accent-teal-600"
                  />
                  {s.label}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-slate-100">
              <button onClick={() => setPermUser(null)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
              <button onClick={savePermissions} className="brand-btn-primary px-4 py-2 text-xs">Save Permissions</button>
            </div>
          </div>
        </div>
      )}

      {/* Create Staff Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Create HIS Staff Login</h2>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="brand-input w-full text-xs" />
              <input required type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="brand-input w-full text-xs" />
              <input required type="password" placeholder="Temporary Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="brand-input w-full text-xs" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Phone" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="brand-input text-xs" />
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="brand-input text-xs">
                  {MANAGED_ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowCreate(false)} className="brand-btn-secondary px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="brand-btn-primary px-4 py-2 text-xs">Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
