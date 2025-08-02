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
    'Final Check',
    'Remarked Doctors',
    'Reports',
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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-black text-white px-8 py-8">
        <div className="flex items-center gap-3 mb-2">
          <Users className="w-6 h-6" />
          <h1 className="text-2xl font-semibold">Manage Users</h1>
        </div>
        <p className="text-gray-300">View and manage all users created by your account</p>
      </div>

      {/* Content */}
      <div className="px-8 py-8">
        {/* Search and Filter */}
        <div className="flex items-center gap-4 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search By Email"
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              value={searchEmail}
              onChange={e => setSearchEmail(e.target.value)}
            />
          </div>
          <div className="relative">
            <select
              className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="All">All</option>
              <option value="Accountant">Accountant</option>
              <option value="Data Mapper">Data Mapper</option>
              <option value="Receptionist">Receptionist</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-4 py-4 bg-gray-50 border-b border-gray-200">
            <div className="col-span-3 font-medium text-gray-900">Email</div>
            <div className="col-span-2 font-medium text-gray-900">Role</div>
            <div className="col-span-2 font-medium text-gray-900">Status</div>
            <div className="col-span-5 font-medium text-gray-900 text-center">Actions</div>
          </div>
          
          {filteredUsers.map(user => (
            <div key={user.id} className="grid grid-cols-12 gap-2 px-4 py-6 border-b border-gray-100 hover:bg-gray-50 ">
              <div className="col-span-3 text-gray-900">{user.email}</div>
              <div className="col-span-2 text-gray-900">{user.role}</div>
              <div className="col-span-2 text-green-600 font-medium ">{user.status}</div>
              <div className="col-span-5 flex  gap-3  justify-center">
                <button
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-orange-600 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  onClick={() => handleStatusToggle(user.id, user.status)}
                >
                  <AlertCircle className="w-4 h-4" />
                  {user.status === 'Active' ? 'Disable' : 'Enable'}
                </button>
                <button
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onClick={() => openPermissionDialog(user.id)}
                >
                  <Key className="w-4 h-4" />
                  Access
                </button>
                <button
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-500"
                  onClick={() => handleDeleteUser(user.id)}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Permissions Dialog */}
      {showPermissionsDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-2xl">
            <h3 className="text-lg font-bold mb-4">Assign Tab Visibility</h3>
            <div className="grid grid-cols-2 gap-3">
              {sidebarTabs.map(option => (
                <label key={option} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={permissionsMap[option] || false}
                    onChange={e => setPermissionsMap(prev => ({ ...prev, [option]: e.target.checked }))}
                    className="rounded border-gray-300 text-black focus:ring-black"
                  />
                  {option}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setShowPermissionsDialog(false)} 
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                Cancel
              </button>
              <button 
                onClick={savePermissions} 
                className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserMaintenance;