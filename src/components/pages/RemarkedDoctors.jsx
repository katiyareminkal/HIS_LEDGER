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
          item.processStatus === 'matched' &&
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


  if (loading) return <div className="p-4">Loading...</div>;

  console.log("doctor data ", doctorData)

  return (
  <div className="p-6">
    <h1 className="text-3xl font-semibold mb-6 text-gray-800">Doctor Confirmation</h1>

    <div className="overflow-x-auto rounded-xl shadow border border-gray-200">
      <table className="min-w-full table-auto border-collapse">
        <thead className="bg-gray-200 text-gray-700 text-sm sticky top-0 z-10">
          <tr>
            <th className="border border-gray-300 px-4 py-3 text-left">Visit ID</th>
            <th className="border border-gray-300 px-4 py-3 text-left">Referring Doctor</th>
            <th className="border border-gray-300 px-4 py-3 text-left">PRO</th>
            <th className="border border-gray-300 px-4 py-3 text-left">Paid Amount</th>
            <th className="border border-gray-300 px-4 py-3 text-left">Remarks Added By</th>
            <th className="border border-gray-300 px-4 py-3 text-left">Remarks Added At</th>
            <th className="border border-gray-300 px-4 py-3 text-center">Doctor Confirmation</th>
            <th className="border border-gray-300 px-4 py-3 text-left">Remark</th>
          </tr>
        </thead>

        <tbody className="text-sm text-gray-800">
          {doctorData.map((row) => (
            <tr key={row.id} className="hover:bg-gray-50">
              <td className="border border-gray-200 px-4 py-3">{row['Visit ID'] || '—'}</td>
              <td className="border border-gray-200 px-4 py-3">{row['Referring Doctor'] || '—'}</td>
              <td className="border border-gray-200 px-4 py-3">{row['PRO']|| '—'}</td>
              <td className="border border-gray-200 px-4 py-3">{row.paidAmount || 0}</td>
              <td className="border border-gray-200 px-4 py-3">{row.doctorRemarksAddedByName|| '—'}</td>
              <td className="border border-gray-200 px-4 py-3">
                {row.doctorRemarksAddedAt
                  ? new Date(row.doctorRemarksAddedAt).toLocaleString()
                  : '—'}
              </td>
              <td className="border border-gray-200 px-4 py-3 text-center">
                <input
                  type="checkbox"
                  checked={row.doctorConfirmed === true}
                  disabled={row.doctorConfirmed === true}
                  onChange={() => handleDoctorConfirm(row.id)}
                  className="w-4 h-4 text-blue-600"
                />
              </td>
              
                <td className="border border-gray-200 px-4 py-3">{row.doctorRemarks || '—'}</td>
              
            </tr>
          ))}
          {doctorData.length === 0 && (
            <tr>
              <td colSpan={8} className="text-center p-6 text-gray-500">
                No pending confirmations
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);


};

export default DoctorConfirmationPage;
