import React, { useEffect, useState, useMemo } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
  getDoc,
  
} from 'firebase/firestore';
import {  auth,db} from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { generateReferralInvoicePDF } from "./invoiceDownloader"

const PaymentConfirmation = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [startDate, setStartDate] = useState('');
const [endDate, setEndDate] = useState('');
const [showDownloadPopup, setShowDownloadPopup] = useState(false);
const [selectedDocForDownload, setSelectedDocForDownload] = useState(null);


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
      .filter(doc => {
        // Only show records that:
        // 1. Have not been confirmed yet
        // 2. Have an approved payment amount > 0
        return doc.paymentConfirmed !== true && 
               Number(doc.approvedPaymentAmount || 0) > 0;
      });

    console.log('Fetched approved payments:', rows.length, rows);
    setData(rows);
  } catch (error) {
    console.error('Error fetching matched payments:', error);
  } finally {
    setLoading(false);
  }
};




const handleGroupConfirm = async (group) => {
  setUpdatingId(group.doctor);
  try {
    const updates = group.documents.map(async (docData) => {
      const docRef = doc(db, 'uploads', docData.id);
      await updateDoc(docRef, {
        paymentConfirmed: true,
        paymentConfirmedByUsername: currentUserInfo.name,
        paymentConfirmedByUserUid: currentUserInfo.uid,
        paymentConfirmedAt: new Date(),
      });
    });

    await Promise.all(updates);

    setSelectedDocForDownload(group.documents);
    setShowDownloadPopup(true);

    setData(prev => prev.filter(d => !group.documents.find(gd => gd.id === d.id)));
  } catch (error) {
    console.error('Error confirming payments:', error);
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
  if (!startDate || !endDate) return data;

  const start = new Date(startDate);
  const end = new Date(endDate);

  return data.filter(doc => {
    const serial = doc['Visit Date Time'];
    if (!serial) return false;

    const visitDate = excelDateToJSDate(serial);
    return visitDate >= start && visitDate <= end;
  });
}, [data, startDate, endDate]);

const groupedData = useMemo(() => {
  const map = new Map();

  for (const row of filteredData) {
    const doctor = row['Referring Doctor'] || 'Unknown';

    if (!map.has(doctor)) {
      map.set(doctor, {
        doctor,
        documents: [],
        totalPrice: 0,
        totalDiscount: 0,
        netPrice: 0,
        payable: 0,
        adjustment: 0,
        actualPayment: 0,
        paidAmount: 0,
        PRO: row['PRO'] || '',
        approvedBy: row['paidapprovedbyname'] || '',
        approvedAt: row['paid approved at'] || null,
      });
    }

    const group = map.get(doctor);
    group.documents.push(row);
    group.totalPrice += row['Total Price'] || 0;
    group.totalDiscount += row['Total Discount Amount'] || 0;
    group.netPrice += row['Total Net Price'] || 0;
    group.payable += row['sDisPayable'] || 0;
    group.adjustment += row['userSDis'] || 0;
    group.actualPayment += (row['userSDis'] ?? 0) + (row['sDisPayable'] ?? 0);
    // 🔴 Use approvedPaymentAmount instead of paidAmount for confirmed payments
    group.paidAmount += row['approvedPaymentAmount'] || 0;
  }

  return Array.from(map.values());
}, [filteredData]);



  useEffect(() => {
    fetchMatchedPayments();
  }, []);

  if (loading) return <div className="p-4">Loading matched data...</div>;

 return (
  <div className="p-4">
  <div className="flex items-center justify-between mb-6">
  <h2 className="text-2xl font-semibold text-gray-800">Payment Confirmation</h2>

  <div className="flex items-center gap-2">
    <input
      type="date"
      value={startDate}
      onChange={(e) => setStartDate(e.target.value)}
      className="border border-gray-300 rounded px-3 py-2 text-sm"
      placeholder="Start Date"
    />
    <span className="text-gray-500">to</span>
    <input
      type="date"
      value={endDate}
      onChange={(e) => setEndDate(e.target.value)}
      className="border border-gray-300 rounded px-3 py-2 text-sm"
      placeholder="End Date"
    />
  </div>
</div>

  <div className="overflow-auto rounded-lg shadow-md">
    <table className="min-w-full text-sm text-left text-gray-700 border border-gray-200">
      <thead className="bg-gray-300 sticky top-0 z-10 drop-shadow-md">
        <tr>
          {[
            '#', 'Referring Doctor',
             'Total Price', 'Discount', 'Net Price', 'Payable Amount',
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
        {groupedData.map((group, idx) => {
  const approvedAt = group.approvedAt?.toDate?.().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <tr key={group.doctor} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50 hover:bg-gray-100'}>
      <td className="border px-3 py-2 text-center">{idx + 1}</td>
      <td className="border px-3 py-2">{group.doctor}</td>
      <td className="border px-3 py-2 text-right">{group.totalPrice}</td>
      <td className="border px-3 py-2 text-right">{group.totalDiscount}</td>
      <td className="border px-3 py-2 text-right">{group.netPrice}</td>
      <td className="border px-3 py-2 text-right">{group.payable}</td>
      <td className="border px-3 py-2 text-right">{group.adjustment}</td>
      <td className="border px-3 py-2 text-right font-medium text-green-600">
        {group.actualPayment}
      </td>
      <td className="border px-3 py-2">{group.PRO}</td>
      <td className="border px-3 py-2 text-right">{group.paidAmount}</td>
      <td className="border px-3 py-2">{group.approvedBy}</td>
      <td className="border px-3 py-2">{approvedAt}</td>
      <td className="border px-3 py-2 text-center">
        <input
          type="checkbox"
          disabled={group.documents.every(d => d.paymentConfirmed) || updatingId === group.doctor}
          onChange={() => handleGroupConfirm(group)}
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
  {showDownloadPopup && (
  <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
    <div className="bg-white p-6 rounded-lg shadow-lg w-[300px]">
      <h3 className="text-lg font-semibold mb-4 text-gray-800">Download Payment Advisory?</h3>
      <div className="flex justify-end space-x-4">
        <button
          onClick={() => {
            setShowDownloadPopup(false);
            setSelectedDocForDownload(null);
          }}
          className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
        >
          Cancel
        </button>
       <button
  onClick={() => {
    if (selectedDocForDownload && selectedDocForDownload.length) {
      generateReferralInvoicePDF(selectedDocForDownload);
    }
    setShowDownloadPopup(false);
    setSelectedDocForDownload(null);
  }}
  className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
>
  {console.log("selected doc for download", selectedDocForDownload)}
  Download
</button>

      </div>
    </div>
  </div>
)}

</div>


);


};

export default PaymentConfirmation;
