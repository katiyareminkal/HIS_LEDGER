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
        CONFIRMATION: 'yes', // ✅ Set CONFIRMATION field for FinalCheck page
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
  if (!startDate && !endDate) return data;

  const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
  const end = endDate ? new Date(`${endDate}T23:59:59.999`) : null;

  return data.filter(doc => {
    const serial = doc['Visit Date Time'];
    if (typeof serial !== 'number' || isNaN(serial)) return false;

    const visitDate = excelDateToJSDate(serial);
    if (start && visitDate < start) return false;
    if (end && visitDate > end) return false;
    return true;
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
    const sDisPayable = Number(row['sDisPayable'] || 0);
    const approvedUserSDis = row.approved === true ? Number(row['userSDis'] || 0) : 0;
    group.documents.push(row);
    group.totalPrice += Number(row['Total Price'] || 0);
    group.totalDiscount += Number(row['Total Discount Amount'] || 0);
    group.netPrice += Number(row['Total Net Price'] || 0);
    group.payable += sDisPayable;
    group.adjustment += Number(row['userSDis'] || 0);
    group.actualPayment += approvedUserSDis + sDisPayable;
    group.paidAmount += Number(row['approvedPaymentAmount'] || 0);
  }

  return Array.from(map.values());
}, [filteredData]);



  useEffect(() => {
    fetchMatchedPayments();
  }, []);

  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Loading approved payments...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Confirmation</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Confirm approved doctor payouts and download referral payment advisories.
          </p>
        </div>

        <div className="brand-card p-2.5 flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="brand-input py-1.5 text-xs"
            placeholder="Start Date"
          />
          <span className="text-slate-400 text-xs font-medium">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="brand-input py-1.5 text-xs"
            placeholder="End Date"
          />
        </div>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-auto">
          <table className="min-w-full text-sm text-left text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                {[
                  '#', 'Referring Doctor',
                  'Total Price', 'Discount', 'Net Price', 'Payable Amount',
                  'Adjustment', 'Actual Payment', 'PRO', 'Paid Amount',
                  'Approved By', 'Approved At', 'Confirm'
                ].map((title, i) => (
                  <th
                    key={i}
                    className="px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                  >
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                  <tr key={group.doctor} className="hover:bg-indigo-50/40 transition-colors">
                    <td className="px-3.5 py-3 text-center text-slate-500">{idx + 1}</td>
                    <td className="px-3.5 py-3 font-semibold text-slate-900 whitespace-nowrap">{group.doctor}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums">₹{group.totalPrice.toLocaleString('en-IN')}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums text-slate-500">₹{group.totalDiscount.toLocaleString('en-IN')}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums">₹{group.netPrice.toLocaleString('en-IN')}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums">₹{group.payable.toLocaleString('en-IN')}</td>
                    <td className="px-3.5 py-3 text-right tabular-nums">₹{group.adjustment.toLocaleString('en-IN')}</td>
                    <td className="px-3.5 py-3 text-right font-bold tabular-nums text-emerald-700">
                      ₹{group.actualPayment.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">{group.PRO}</td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-slate-900">
                      ₹{group.paidAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-3 text-slate-600">{group.approvedBy}</td>
                    <td className="px-3.5 py-3 text-slate-500 whitespace-nowrap text-xs">{approvedAt}</td>
                    <td className="px-3.5 py-3 text-center">
                      <input
                        type="checkbox"
                        disabled={group.documents.every(d => d.paymentConfirmed) || updatingId === group.doctor}
                        onChange={() => handleGroupConfirm(group)}
                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                      />
                    </td>
                  </tr>
                );
              })}

              {groupedData.length === 0 && (
                <tr>
                  <td colSpan="13" className="text-center py-10 text-sm text-slate-500">
                    No matched approved payments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showDownloadPopup && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm z-50 p-4">
          <div className="brand-card p-6 shadow-2xl w-full max-w-sm">
            <h3 className="text-base font-bold text-slate-900 mb-1">Download Payment Advisory?</h3>
            <p className="text-xs text-slate-500 mb-5">
              Payment has been confirmed. Would you like to export the referral invoice PDF?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => {
                  setShowDownloadPopup(false);
                  setSelectedDocForDownload(null);
                }}
                className="brand-btn-secondary px-4 py-2 text-sm"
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
                className="brand-btn-primary px-4 py-2 text-sm"
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );


};

export default PaymentConfirmation;
