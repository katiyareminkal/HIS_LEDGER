import React, { useEffect, useState } from 'react';
import { auth, db } from '../Firebase/firebase'; // adjust path if needed
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  LogOut
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function NavTop() {
   const navigate = useNavigate();
  const [userName, setUserName] = useState('');

  useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserName(data.name || 'User');
        }
      } catch (error) {
        console.error('Error fetching user:', error);
      }
    }
  });

  return () => unsubscribe();
}, []);


  return (
    <div className="relative">
  <div className="flex items-center justify-between bg-black text-white font-bold text-xl px-10 py-4 rounded-full relative w-[78%] ml-60 mr-2">
    
    {/* Centered Heading */}
    <span className="absolute left-1/2 transform -translate-x-1/2 whitespace-nowrap">
      Referral Revenue Calculation Platform
    </span>

    {/* Right Side: Welcome + Logout */}
    <div className="flex items-center gap-3 ml-auto italic text-sm text-gray-400">
      <p>Welcome back, {userName || '...'}</p>
      <button
        onClick={async () => {
          await auth.signOut();
          localStorage.clear();
          navigate('/Login');
        }}
        className="text-gray-400 hover:text-red-400 transition duration-150"
      >
        <LogOut size={16} />
      </button>
    </div>
  </div>
</div>



  );
}

