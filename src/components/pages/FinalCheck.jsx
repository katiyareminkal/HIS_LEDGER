import React, { useEffect, useState } from 'react';
import { collection, getDocs, updateDoc, doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const MatchedPaymentsTable = () => {
  const [matchedData, setMatchedData] = useState([]);
  const [remarksMap, setRemarksMap] = useState({});
  const [checkboxMap, setCheckboxMap] = useState({});
  const [currentUser, setCurrentUserInfo] = useState({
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
    const fetchMatchedData = async () => {
      try {
        const snapshot = await getDocs(collection(db, 'matched'));
        const filtered = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(
            item =>
              item.paymentConfirmed === true &&
              String(item.CONFIRMATION)?.toLowerCase() === 'yes'
          );
        setMatchedData(filtered);
      } catch (error) {
        console.error('Error fetching matched data:', error);
      }
    };

    fetchMatchedData();
  }, []);

  const handleSave = async (id) => {
    const remark = remarksMap[id]?.trim() || '';
    const checked = checkboxMap[id] === true;

    if (!currentUser?.uid) return;

    try {
      const docRef = doc(db, 'matched', id);

      const updateData = {
        doctorConfirmed: checked,
      };

      if (checked) {
        updateData.doctorConfirmedByName = currentUser.name;
        updateData.doctorConfirmedByUid = currentUser.uid;
        updateData.doctorConfirmedAt = new Date();
      }

      if (remark) {
        updateData.doctorRemarks = remark;
        updateData.doctorRemarksAddedByName = currentUser.name;
        updateData.doctorRemarksAddedByUid = currentUser.uid;
        updateData.doctorRemarksAddedAt = new Date();
      }

      await updateDoc(docRef, updateData);

      setMatchedData((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                doctorConfirmed: checked,
                doctorConfirmedByName: checked ? currentUser.name : item.doctorConfirmedByName,
                doctorConfirmedByUid: checked ? currentUser.uid : item.doctorConfirmedByUid,
                doctorConfirmedAt: checked ? new Date() : item.doctorConfirmedAt,
                doctorRemarks: remark || item.doctorRemarks,
              }
            : item
        )
      );
      alert('Saved successfully!');
    } catch (err) {
      console.error('Error saving row:', err);
    }
  };

  return (
  <div className="p-4">
    <h2 className="text-2xl font-semibold mb-6 text-gray-800">Confirmed Payments</h2>
    <div className="overflow-x-auto rounded-lg shadow border border-gray-200">
      <table className="min-w-full border-collapse border border-gray-200 text-sm">
        <thead className="bg-gray-300 text-gray-700 font-medium shadow">
          <tr>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">Visit ID</th>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">Referring Doctor</th>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">PRO</th>
            <th className="border border-gray-200 px-4 py-2 text-right whitespace-nowrap">Paid Amount</th>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">Confirmed By</th>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">Confirmed At</th>
            <th className="border border-gray-200 px-4 py-2 text-center whitespace-nowrap">Doctor Confirmed</th>
            <th className="border border-gray-200 px-4 py-2 text-left whitespace-nowrap">Remarks</th>
            <th className="border border-gray-200 px-4 py-2 text-center">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {matchedData.map((row, idx) => {
            const isConfirmed = row.doctorConfirmed === true;
            return (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="border border-gray-200 px-4 py-2 text-gray-800">{row['Visit ID']}</td>
                <td className="border border-gray-200 px-4 py-2 text-gray-800">{row['Referring Doctor']}</td>
                <td className="border border-gray-200 px-4 py-2 text-gray-800">{row['PRO']}</td>
                <td className="border border-gray-200 px-4 py-2 text-right text-gray-800">{row['paidAmount'] || 0}</td>
                <td className="border border-gray-200 px-4 py-2 text-gray-800">{row['paymentConfirmedByUsername']}</td>
                <td className="border border-gray-200 px-4 py-2 text-gray-800">
                  {row['paymentConfirmedAt']?.toDate
                    ? row['paymentConfirmedAt'].toDate().toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })
                    : ''}
                </td>
                <td className="border border-gray-200 px-4 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={checkboxMap[row.id] ?? row.doctorConfirmed === true}
                    disabled={row.doctorConfirmed === true}
                    onChange={(e) =>
                      setCheckboxMap((prev) => ({
                        ...prev,
                        [row.id]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 text-blue-600"
                  />
                </td>
                <td className="border border-gray-200 px-4 py-2">
                  <input
  type="text"
  placeholder="Enter remarks"
  className="w-[200px] px-2 py-1 border border-gray-300 rounded text-sm"
  value={remarksMap[row.id] ?? row.doctorRemarks ?? ''}
  onChange={(e) =>
    setRemarksMap((prev) => ({
      ...prev,
      [row.id]: e.target.value,
    }))
  }
/>

                </td>
                <td className="border border-gray-200 px-4 py-2 text-center">
                  <button
                    onClick={() => handleSave(row.id)}
                    className="bg-black text-white px-3 py-1 rounded hover:bg-blue-700 text-sm"
                  >
                    Save
                  </button>
                </td>
              </tr>
            );
          })}
          {matchedData.length === 0 && (
            <tr>
              <td colSpan={9} className="text-center py-6 text-gray-500 border border-gray-200">
                No confirmed payment records found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);


};

export default MatchedPaymentsTable;
