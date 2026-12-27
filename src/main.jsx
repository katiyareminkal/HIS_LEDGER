import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Layout from './Layout';
import ProtectedRoute from './components/auth/ProtectedRoute';

// CareFlow HIS (Main Hospital App)
import HisDashboard from './components/pages/his/HisDashboard';
import PatientsPage from './components/pages/his/PatientsPage';
import OpdPage from './components/pages/his/OpdPage';
import IpdPage from './components/pages/his/IpdPage';
import BillingPage from './components/pages/his/BillingPage';
import LabPage from './components/pages/his/LabPage';
import PharmacyPage from './components/pages/his/PharmacyPage';
import PrescriptionsPage from './components/pages/his/PrescriptionsPage';
import EmergencyPage from './components/pages/his/EmergencyPage';
import InsurancePage from './components/pages/his/InsurancePage';
import StaffDirectory from './components/pages/his/StaffDirectory';
import HisTutorial from './components/pages/his/HisTutorial';
import HisUsersPage from './components/pages/his/HisUsersPage';
import AuditLogsPage from './components/pages/AuditLogsPage';
import SettingsPage from './components/pages/SettingsPage';

// RRCP Referral Finance Suite (Super Admin ONLY)
import Dashboard from './components/pages/Dashboard';
import UserMaintainance from './components/pages/UserMaintainance';
import DataInput from './components/pages/DataInput';
import ReferenceTables from './components/pages/ReferenceTables';
import DoctorMatcher from './components/pages/RRCP';
import PaymentManagement from './components/pages/PaymentManagement';
import PendingApprovalPage from './components/pages/PendingApprovalPage';
import PaymentConfirmation from './components/pages/PaymentConfirmation';
import PayoutHub from './components/pages/PayoutHub';
import FinalCheck from './components/pages/FinalCheck';
import RemarkedDoctors from './components/pages/RemarkedDoctors';
import Reports from './components/pages/Reports';
import Tutorial from './components/pages/Tutorial';
import ContactUs from './components/pages/ContactUs';

// Auth
import SignupPage from './components/login/SignUp';
import { LoginPage } from './components/login/Login';
import ProductLandingPage from './components/pages/ProductLandingPage';

const superAdminOnly = (element) => (
  <ProtectedRoute allowedRoles={['super admin', 'superadmin']}>
    {element}
  </ProtectedRoute>
);

const hisRole = (path, element) => (
  <ProtectedRoute hisPath={path}>{element}</ProtectedRoute>
);

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { path: 'Login', element: <LoginPage /> },
      { path: 'SignUp', element: <SignupPage /> },
      { path: 'product', element: <ProductLandingPage /> },

      // CareFlow HIS (Primary Hospital App — Department Role-Gated)
      { path: '', element: <HisDashboard /> },
      { path: 'patients', element: hisRole('/patients', <PatientsPage />) },
      { path: 'opd', element: hisRole('/opd', <OpdPage />) },
      { path: 'ipd', element: hisRole('/ipd', <IpdPage />) },
      { path: 'prescriptions', element: hisRole('/prescriptions', <PrescriptionsPage />) },
      { path: 'emergency', element: hisRole('/emergency', <EmergencyPage />) },
      { path: 'insurance', element: hisRole('/insurance', <InsurancePage />) },
      { path: 'billing', element: hisRole('/billing', <BillingPage />) },
      { path: 'lab-radiology', element: hisRole('/lab-radiology', <LabPage />) },
      { path: 'pharmacy', element: hisRole('/pharmacy', <PharmacyPage />) },
      { path: 'doctors', element: hisRole('/doctors', <StaffDirectory />) },
      { path: 'his-users', element: hisRole('/his-users', <HisUsersPage />) },
      { path: 'logs', element: hisRole('/logs', <AuditLogsPage defaultModule="HIS" />) },
      { path: 'settings', element: hisRole('/settings', <SettingsPage mode="HIS" />) },
      { path: 'tutorial', element: <HisTutorial /> },
      { path: 'contact-us', element: <ContactUs /> },

      // RRCP Referral Finance Suite (STRICTLY Super Admin ONLY)
      { path: 'rrcp/dashboard', element: superAdminOnly(<Dashboard />) },
      { path: 'user-maintenance', element: superAdminOnly(<UserMaintainance />) },
      { path: 'data-input', element: superAdminOnly(<DataInput />) },
      { path: 'reference-tables', element: superAdminOnly(<ReferenceTables />) },
      { path: 'rrcp-engine', element: superAdminOnly(<DoctorMatcher />) },
      { path: 'payment-management', element: superAdminOnly(<PaymentManagement />) },
      { path: 'approve', element: superAdminOnly(<PendingApprovalPage />) },
      { path: 'payment-confirmation', element: superAdminOnly(<PaymentConfirmation />) },
      { path: 'payout-hub', element: superAdminOnly(<PayoutHub />) },
      { path: 'final-check', element: superAdminOnly(<FinalCheck />) },
      { path: 'remarked-doctors', element: superAdminOnly(<RemarkedDoctors />) },
      { path: 'reports', element: superAdminOnly(<Reports />) },
      { path: 'rrcp/logs', element: superAdminOnly(<AuditLogsPage defaultModule="RRCP" />) },
      { path: 'rrcp/settings', element: superAdminOnly(<SettingsPage mode="RRCP" />) },
      { path: 'rrcp/tutorial', element: superAdminOnly(<Tutorial />) },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
