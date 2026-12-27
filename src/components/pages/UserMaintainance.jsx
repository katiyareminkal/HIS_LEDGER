import React, { useState, useEffect } from 'react';
import { Users, Search, ChevronDown, AlertCircle, Key, Trash2 } from 'lucide-react';
import { collection, getDocs, updateDoc, doc , getDoc} from 'firebase/firestore';
import { db } from '../../Firebase/firebase'; // adjust the path



const UserMaintenance = () => {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('All');
  const [searchEmail, setSearchEmail] = useState('');
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [showPermissionsDialog, setShowPermissionsDialog] = useState(false);
  const [permissionsMap, setPermissionsMap] = useState({});

  const sidebarTabs = [
    'Dashboard',
    'User Maintenance',
    'Data Input',
    'Reference Tables',
    'RRCP Engine',
    'Payment Management',
    'Approve',
    'Payment Confirmation',
    'Payout Hub',
    'Final Check',
    'Remarked Doctors',
    'Reports',
    'Tutorial & Guide',
    'Contact Us',
  ];

  useEffect(() => {
  const fetchUsers = async () => {
    try {
      const q = collection(db, 'users');
      const snapshot = await getDocs(q);
      const userList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      setUsers(userList);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  fetchUsers();
}, []);


  const filteredUsers = users.filter(user => {
  const isNotAdmin = user.role?.toLowerCase() !== 'admin';
  const matchesRole = roleFilter === 'All' || user.role === roleFilter;
  const matchesEmail = user.email?.toLowerCase().includes(searchEmail.toLowerCase());

  return isNotAdmin && matchesRole && matchesEmail;
});


  const handleStatusToggle = async (userId, currentStatus) => {
  const newStatus = currentStatus === 'Active' ? 'Disabled' : 'Active';

  try {
    // Update Firestore
    await updateDoc(doc(db, 'users', userId), {
      status: newStatus,
    });

    // Update local state
    setUsers(prevUsers =>
      prevUsers.map(user =>
        user.id === userId ? { ...user, status: newStatus } : user
      )
    );

    console.log(`User ${userId} status updated to ${newStatus}`);
  } catch (error) {
    console.error('Error updating status:', error.message);
  }
};

  const handleDeleteUser = async (id) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      setUsers(prev => prev.filter(u => u.id !== id));
    }
  };

  const openPermissionDialog = async (userId) => {
  setSelectedUserId(userId);
  setShowPermissionsDialog(true);

  try {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    let existingPermissions = [];

    if (userSnap.exists()) {
      const userData = userSnap.data();
      existingPermissions = userData.permission || [];
    }

    // Create permission map from sidebarTabs
    const mapped = {};
    sidebarTabs.forEach((option) => {
      mapped[option] = existingPermissions.includes(option);
    });

    setPermissionsMap(mapped);
  } catch (err) {
    console.error('Error loading permissions:', err);
  }
};

  const savePermissions = async () => {
  if (!selectedUserId) return;

  const userRef = doc(db, 'users', selectedUserId);

  // Convert { Dashboard: true, Reports: false } → ['Dashboard']
  const selectedTabs = Object.entries(permissionsMap)
    .filter(([_, isSelected]) => isSelected)
    .map(([tabName]) => tabName);

  try {
    await updateDoc(userRef, {
      permission: selectedTabs, // Store as array
    });

    setShowPermissionsDialog(false);
    setPermissionsMap({});
  } catch (err) {
    console.error('Error saving permissions:', err);
  }
};

  return (
    <div className="space-y-6 pb-8">
      {/* Branded Header */}
      <div className="rounded-2xl bg-slate-900 text-white px-7 py-6 shadow-md">
        <div className="flex items-center gap-3 mb-1.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Manage Users</h1>
        </div>
        <p className="text-sm text-slate-400">
          View, enable/disable, and assign page-level permissions for team accounts.
        </p>
      </div>

      {/* Content */}
      <div className="space-y-5">
        {/* Search and Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by email..."
              className="brand-input w-full pl-10 py-2.5"
              value={searchEmail}
              onChange={e => setSearchEmail(e.target.value)}
            />
          </div>
          <div className="relative">
            <select
              className="brand-input appearance-none pr-9 py-2.5"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="All">All Roles</option>
              <option value="Receptionist">Receptionist</option>
              <option value="Doctor">Doctor</option>
              <option value="Lab Tech">Lab Tech</option>
              <option value="Pharmacist">Pharmacist</option>
              <option value="Accountant">Accountant</option>
              <option value="Data Mapper">Data Mapper</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
          </div>
        </div>

        {/* Table */}
        <div className="brand-card overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-5 py-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <div className="col-span-4">Email</div>
            <div className="col-span-2">Role</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-4 text-right">Actions</div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No matching users found.
            </div>
          ) : (
            filteredUsers.map(user => (
              <div key={user.id} className="grid grid-cols-12 gap-2 px-5 py-4 border-b border-slate-100 last:border-b-0 items-center hover:bg-slate-50/70 transition">
                <div className="col-span-4 text-sm font-medium text-slate-900 truncate">{user.email}</div>
                <div className="col-span-2 text-sm text-slate-600">{user.role}</div>
                <div className="col-span-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      user.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {user.status}
                  </span>
                </div>
                <div className="col-span-4 flex gap-2 justify-end flex-wrap">
                  <button
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition"
                    onClick={() => handleStatusToggle(user.id, user.status)}
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    {user.status === 'Active' ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition"
                    onClick={() => openPermissionDialog(user.id)}
                  >
                    <Key className="w-3.5 h-3.5" />
                    Access
                  </button>
                  <button
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition"
                    onClick={() => handleDeleteUser(user.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Permissions Dialog */}
      {showPermissionsDialog && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card p-6 shadow-2xl w-full max-w-2xl">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Assign Tab Visibility</h3>
            <p className="text-xs text-slate-500 mb-5">Choose which pages this user can access in the sidebar.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sidebarTabs.map(option => (
                <label
                  key={option}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={permissionsMap[option] || false}
                    onChange={e => setPermissionsMap(prev => ({ ...prev, [option]: e.target.checked }))}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  {option}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2.5 mt-6">
              <button
                onClick={() => setShowPermissionsDialog(false)}
                className="brand-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={savePermissions}
                className="brand-btn-primary px-4 py-2 text-sm"
              >
                Save Permissions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserMaintenance;