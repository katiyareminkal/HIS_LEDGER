// Central Role-Based Access Control (RBAC) matrix for CareFlow HIS + RefCalc RRCP.
// Single source of truth used by Sidebar, ProtectedRoute, and Login.

export function normalizeRole(role) {
  return String(role || '').trim().toLowerCase();
}

export function isSuperAdminRole(role) {
  const r = normalizeRole(role);
  return r === 'super admin' || r === 'superadmin';
}

export const HIS_ROLE_PATHS = {
  'super admin': ['*'],
  superadmin: ['*'],
  admin: ['*'],
  receptionist: ['/', '/patients', '/opd', '/emergency', '/billing', '/insurance', '/tutorial', '/contact-us'],
  doctor: ['/', '/patients', '/opd', '/prescriptions', '/emergency', '/ipd', '/lab-radiology', '/tutorial', '/contact-us'],
  'lab tech': ['/', '/lab-radiology', '/patients', '/tutorial', '/contact-us'],
  pharmacist: ['/', '/pharmacy', '/billing', '/tutorial', '/contact-us'],
  accountant: ['/', '/billing', '/insurance', '/logs', '/tutorial', '/contact-us'],
};

export function canAccessHisPath(role, path, customPermissions = null) {
  const r = normalizeRole(role);
  // Super Admin & Admin always have full HIS access
  if (r === 'super admin' || r === 'superadmin' || r === 'admin') return true;

  // Custom per-user HIS permissions override role defaults when configured
  if (Array.isArray(customPermissions) && customPermissions.length > 0) {
    return customPermissions.includes(path);
  }

  const allowed = HIS_ROLE_PATHS[r];
  if (!allowed) return path === '/' || path === '/tutorial' || path === '/contact-us';
  if (allowed.includes('*')) return true;
  return allowed.includes(path);
}

export const ALL_ROLE_LABELS = [
  'Super Admin',
  'Admin',
  'Receptionist',
  'Doctor',
  'Lab Tech',
  'Pharmacist',
  'Accountant',
];
