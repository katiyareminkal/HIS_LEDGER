import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from '../Firebase/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Home, Users, FileText, Database,
  Settings, IndianRupee , BarChart2,
  MessageCircle, Menu, ShieldCheck, Check, ListCheck, Bookmark
} from 'lucide-react';


const menuItems = [
  { label: 'Dashboard', path: '/', icon: <Home size={18} /> },
  { label: 'User Maintenance', path: '/user-maintenance', icon: <Users size={18} /> },
  { label: 'Data Input', path: '/data-input', icon: <Database size={18} /> },
  { label: 'Reference Tables', path: '/reference-tables', icon: <FileText size={18} /> },
  { label: 'RRCP Engine', path: '/rrcp-engine', icon: <Settings size={18} /> },
  { label: 'Payment Management', path: '/payment-management', icon: <IndianRupee size={18} /> },
  
  { label: 'Approve', path: '/approve', icon: <ShieldCheck size={18} /> },
  { label: 'Payment Confirmation', path: '/payment-confirmation', icon: <Check size={18} /> },
  { label: 'Final Check', path: '/final-check', icon: <ListCheck size={18} /> },
  { label: 'Remarked Doctors', path: '/remarked-doctors', icon: <Bookmark size={18}/>},
  { label: 'Reports', path: '/reports', icon: <BarChart2 size={18} /> },
  { label: 'Contact Us', path: '/contact-us', icon: <MessageCircle size={18} /> },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUserRole(null);
        setUserPermissions([]);
        setLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserRole(data.role || '');
          setUserPermissions(data.permission || []);
        }
      } catch (err) {
        console.error('Error fetching user info:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const visibleItems = useMemo(() => {
    if (!userRole) return [];
    if (userRole.toLowerCase() === 'admin') return menuItems;

    return menuItems.filter(item => userPermissions.includes(item.label));
  }, [userRole, userPermissions]);

  if (loading) {
    return (
      <div className="w-60 bg-gray-100 text-gray-500 p-4">
        Loading Sidebar...
      </div>
    );
  }

  return (
    <div
      className={`relative bg-gray-100 text-white flex flex-col justify-between 
        ${collapsed ? 'w-16' : 'w-60'} 
        transition-all duration-300 overflow-y-auto scrollbar-hide`}
    >
      {/* Top Section */}
      <div className="p-2">
        <button
          className="mb-4 px-2 py-1 text-gray-700 hover:text-black"
          onClick={() => setCollapsed(!collapsed)}
        >
          <Menu size={20} />
        </button>

        <div className="flex flex-col gap-y-2">
          {visibleItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.label}
                onClick={() => navigate(item.path)}
                className={`flex items-center h-12 px-3 rounded font-medium transition-colors duration-150 mb-3
                  ${collapsed ? 'justify-center' : 'gap-2'}
                  ${isActive ? 'bg-black text-white' : 'bg-gray-500 text-white hover:bg-black'}`}
              >
                <span className="flex-shrink-0">{item.icon}</span>
                {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Logout Section */}
      {/* <div className="p-2">
        <button
          onClick={async () => {
            await auth.signOut();
            localStorage.clear();
            navigate('/Login');
          }}
          className={`flex items-center h-12 px-3 rounded font-medium text-black transition duration-150 hover:bg-black hover:text-white 
            ${collapsed ? 'justify-center' : 'gap-2'}`}
        >
          <span className="flex-shrink-0"><LogOut size={20} /></span>
          {!collapsed && <span>Log out</span>}
        </button>
      </div> */}
    </div>
  );
}
