import React, { useEffect, useState } from 'react';
import { collection, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import {  auth,db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const DoctorConfirmationPage = () => {
  const [doctorData, setDoctorData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUserInfo, setCurrentUserInfo] = useState({
    uid: '',
    name: '',
  });
  
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setCurrentUserInfo({
              uid: user.uid,
              name: data.name || 'User',
            });
          }
        } catch (error) {
          console.error('Error fetching user:', error);
        }
      }
    });
  
    return () => unsubscribe();
  }, []);

 

  useEffect(() => {
  const fetchData = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'uploads'));
      const data = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(item =>
          item.processedStatus === 'matched' &&
          item.doctorConfirmed === false &&
          !!item.doctorRemarks // ensure remarks is not empty/null/undefined
        );

      setDoctorData(data);
    } catch (error) {
      console.error('Error fetching doctor data:', error);
    } finally {
      setLoading(false);
    }
  };

  fetchData();
}, []);


  const handleDoctorConfirm = async (id) => {
  const confirmedAt = new Date();
  const confirmedByName = currentUserInfo?.name || 'Unknown';
  const confirmedByUid = currentUserInfo?.uid || 'Unknown';

  try {
    const docRef = doc(db, 'uploads', id);
    await updateDoc(docRef, {
      doctorConfirmed: true,
      doctorConfirmedAt: confirmedAt,
      doctorConfirmedByUsername: confirmedByName,
      doctorConfirmedByUid: confirmedByUid,
    });

    setDoctorData(prev =>
      prev.map(item =>
        item.id === id
          ? {
              ...item,
              doctorConfirmed: true,
              doctorConfirmedAt: confirmedAt,
              doctorConfirmedByUsername: confirmedByName,
              doctorConfirmedByUid: confirmedByUid,
            }
          : item
      )
    );
  } catch (error) {
    console.error('Error confirming doctor:', error);
  }
};


  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Loading remarked doctors...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Remarked Doctors</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Review pending doctor confirmations that carry follow-up remarks.
        </p>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Visit ID</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Referring Doctor</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">PRO</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Paid Amount</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Remarks Added By</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Remarks Added At</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">Confirmed</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Remark</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-slate-700">
              {doctorData.map((row) => (
                <tr key={row.id} className="hover:bg-indigo-50/40 transition-colors">
                  <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">{row['Visit ID'] || '—'}</td>
                  <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">{row['Referring Doctor'] || '—'}</td>
                  <td className="px-4 py-3.5">{row['PRO'] || '—'}</td>
                  <td className="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900">
                    ₹{Number(row.approvedPaymentAmount || row.paidAmount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{row.doctorRemarksAddedByName || '—'}</td>
                  <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                    {row.doctorRemarksAddedAt
                      ? (typeof row.doctorRemarksAddedAt?.toDate === 'function'
                          ? row.doctorRemarksAddedAt.toDate()
                          : new Date(row.doctorRemarksAddedAt)
                        ).toLocaleString()
                      : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={row.doctorConfirmed === true}
                      disabled={row.doctorConfirmed === true}
                      onChange={() => handleDoctorConfirm(row.id)}
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200/80 text-xs font-medium">
                      {row.doctorRemarks || '—'}
                    </span>
                  </td>
                </tr>
              ))}
              {doctorData.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-sm text-slate-500">
                    No pending confirmations found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );


};

export default DoctorConfirmationPage;
