import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Layout from './Layout';
import UserMaintainance from './components/pages/UserMaintainance';
import DataInput from './components/pages/DataInput';
import ReferenceTables from './components/pages/ReferenceTables';
import DoctorMatcher from './components/pages/RRCP';
import PaymentManagement from './components/pages/PaymentManagement';
import Dashboard from './components/pages/Dashboard';
import Reports from './components/pages/Reports';
import ContactUs from './components/pages/ContactUs';
import SignupPage from './components/login/SignUp';
import { LoginPage } from './components/login/Login';
import PendingApprovalPage from './components/pages/PendingApprovalPage';
import PaymentConfirmation from './components/pages/PaymentConfirmation';
import FinalCheck from './components/pages/FinalCheck';
import RemarkedDoctors from "./components/pages/RemarkedDoctors"

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { path: 'Login', element: <LoginPage /> },
      { path: 'SignUp', element: <SignupPage /> },
      { path: '', element: <Dashboard /> },
      { path: 'user-maintenance', element: <UserMaintainance /> },
      { path: 'data-input', element: <DataInput /> },
      { path: 'reference-tables', element: <ReferenceTables /> },
      { path: 'approve', element: <PendingApprovalPage /> },
      { path: 'rrcp-engine', element: <DoctorMatcher /> },
      { path: 'payment-management', element: <PaymentManagement /> },
      { path: 'payment-confirmation', element: <PaymentConfirmation/> },
      { path: 'final-check', element: <FinalCheck/> },
       { path: 'remarked-doctors', element: <RemarkedDoctors/> },
      { path: 'reports', element: <Reports /> },
      { path: 'contact-us', element: <ContactUs /> },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
