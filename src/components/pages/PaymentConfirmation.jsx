import React, { useEffect, useState, useMemo } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
  getDoc
} from 'firebase/firestore';
import {  auth,db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const PaymentConfirmation = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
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

 const fetchMatchedPayments = async () => {
  try {
    const q = query(
      collection(db, 'uploads'),
      where('processedStatus', '==', 'matched'),
      where('paid approved', '==', true)
    );

    const snapshot = await getDocs(q);

    const rows = snapshot.docs
      .map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      }))
      .filter(doc => doc.paymentConfirmed !== true); // only false or undefined

    setData(rows);
  } catch (error) {
    console.error('Error fetching matched payments:', error);
  } finally {
    setLoading(false);
  }
};




 const handleConfirm = async (docId) => {
  setUpdatingId(docId);
  try {
    const docRef = doc(db, 'uploads', docId); // updated collection name
    await updateDoc(docRef, {
      paymentConfirmed: true,
      paymentConfirmedByUsername: currentUserInfo.name,
      paymentConfirmedByUserUid: currentUserInfo.uid,
      paymentConfirmedAt: new Date(),
    });

    // Remove the confirmed row from state
    setData(prev => prev.filter(item => item.id !== docId));
  } catch (error) {
    console.error('Error confirming payment:', error);
  } finally {
    setUpdatingId(null);
  }
};



 const excelDateToString = (serial) => {
    const days = Math.floor(serial);
    const secondsInDay = 86400;
    const excelEpoch = new Date(1899, 11, 30);
    const datePart = new Date(excelEpoch.getTime() + days * 24 * 60 * 60 * 1000);
    const fractionalDay = serial - days;
    const totalSeconds = Math.round(fractionalDay * secondsInDay);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const day = String(datePart.getDate()).padStart(2, '0');
    const month = String(datePart.getMonth() + 1).padStart(2, '0');
    const year = datePart.getFullYear();
    return `${day}/${month}/${year}, ${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
  };

  const excelDateToJSDate = (serial) => {
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;
  const date_info = new Date(utc_value * 1000);

  const fractional_day = serial - Math.floor(serial);
  const total_seconds = Math.round(fractional_day * 86400);
  date_info.setSeconds(date_info.getSeconds() + total_seconds);

  return date_info;
};

const filteredData = useMemo(() => {
  if (!selectedDate) return data;

  return data.filter(doc => {
    const serial = doc['Visit Date Time'];
    if (!serial) return false;

    const visitDate = excelDateToJSDate(serial);
    const visitDateStr = visitDate.toISOString().split('T')[0];
    const selectedDateStr = new Date(selectedDate).toISOString().split('T')[0];

    return visitDateStr === selectedDateStr;
  });
}, [data, selectedDate]);


  useEffect(() => {
    fetchMatchedPayments();
  }, []);

  if (loading) return <div className="p-4">Loading matched data...</div>;

 return (
  <div className="p-4">
  <div className="flex items-center justify-between mb-6">
    <h2 className="text-2xl font-semibold text-gray-800">Payment Confirmation</h2>
    <input
      type="date"
      value={selectedDate}
      onChange={(e) => setSelectedDate(e.target.value)}
      className="border border-gray-300 rounded px-3 py-2 text-sm"
    />
  </div>
  <div className="overflow-auto rounded-lg shadow-md">
    <table className="min-w-full text-sm text-left text-gray-700 border border-gray-200">
      <thead className="bg-gray-300 sticky top-0 z-10 drop-shadow-md">
        <tr>
          {[
            '#', 'Visit Date', 'Visit ID', 'Patient', 'Sex', 'Item(s)', 'Referring Doctor',
            'Incentive Group', 'Total Price', 'Discount', 'Net Price', 'Payable Amount',
            'Adjustment', 'Actual Payment Amount', 'PRO', 'Paid Amount',
            'Payment Approved By', 'Payment Approved At', 'Confirm'
          ].map((title, i) => (
            <th
              key={i}
              className="px-3 py-2 border border-gray-200 font-medium text-gray-700 text-nowrap bg-gray-300"
            >
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filteredData.map((row, idx) => {
          const date = row['Visit Date Time']
            ? excelDateToString(row['Visit Date Time'])
            : '';
          const items = (row.discountDetails || []).map(d => d.item).join(', ');
          const approvedAt = row['paid approved at']?.toDate().toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          });

          const actualPayment = (row['userSDis'] ?? 0) + (row['sDisPayable'] ?? 0);

          return (
            <tr
              key={row.id}
              className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50 hover:bg-gray-100'}
            >
              <td className="border border-gray-200 px-3 py-2 text-center">{idx + 1}</td>
              <td className="border border-gray-200 px-3 py-2">{date}</td>
              <td className="border border-gray-200 px-3 py-2">{row['Visit ID']}</td>
              <td className="border border-gray-200 px-3 py-2">{row['Patient Name']}</td>
              <td className="border border-gray-200 px-3 py-2">{row['Sex']}</td>
              <td className="border border-gray-200 px-3 py-2">{items}</td>
              <td className="border border-gray-200 px-3 py-2">{row['Referring Doctor']}</td>
              <td className="border border-gray-200 px-3 py-2">{row['INCENTIVE_GROUP']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['Total Price']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['Total Discount Amount']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['Total Net Price']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['sDisPayable']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['userSDis']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right font-medium text-green-600">
                {actualPayment}
              </td>
              <td className="border border-gray-200 px-3 py-2">{row['PRO']}</td>
              <td className="border border-gray-200 px-3 py-2 text-right">{row['paidAmount']}</td>
              <td className="border border-gray-200 px-3 py-2">{row['paidapprovedbyname']}</td>
              <td className="border border-gray-200 px-3 py-2">{approvedAt}</td>
              <td className="border border-gray-200 px-3 py-2 text-center">
                <input
                  type="checkbox"
                  checked={!!row.paymentConfirmed}
                  disabled={row.paymentConfirmed || updatingId === row.id}
                  onChange={() => handleConfirm(row.id)}
                  className="w-4 h-4 accent-blue-500"
                />
              </td>
            </tr>
          );
        })}
        {data.length === 0 && (
          <tr>
            <td colSpan="19" className="text-center py-6 text-gray-500">
              No matched approved payments found.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
</div>

);

};

export default PaymentConfirmation;
