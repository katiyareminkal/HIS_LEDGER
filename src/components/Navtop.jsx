import React, { useEffect, useState } from 'react';
import { auth, db } from '../Firebase/firebase'; // adjust path if needed
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

export default function NavTop() {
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
    <div className="bg-black text-white p-4 relative">
      <div className="text-center text-xl font-bold">
        Referral Revenue Calculation Platform
      </div>
      <p className="italic text-gray-400 absolute right-4 top-1/2 -translate-y-1/2">
        Welcome back, {userName || '...'}
      </p>
    </div>
  );
}

