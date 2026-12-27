import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, updateDoc, doc, getDoc, query, where } from 'firebase/firestore';
import { auth, db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const MatchedPaymentsTable = () => {
  const [matchedData, setMatchedData] = useState([]);
  const [remarksMap, setRemarksMap] = useState({});
  const [checkboxMap, setCheckboxMap] = useState({});
  const [selectedDate, setSelectedDate] = useState('');
  const [filteredData, setFilteredData] = useState([]);
  const [expandedDoctors, setExpandedDoctors] = useState({});
  const [loading, setLoading] = useState(true);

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
      const q = query(
        collection(db, 'uploads'),
        where('processedStatus', '==', 'matched')
      );
      const snapshot = await getDocs(q);

      

      const filtered = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(
          item =>
            item.paymentConfirmed === true &&
            String(item["CONFIRMATION"])?.toLowerCase() === 'yes'
        );

      

      setMatchedData(filtered);
    } catch (error) {
      console.error('Error fetching matched data:', error);
    } finally {
      setLoading(false);
    }
  };

  fetchMatchedData();
}, []);


useEffect(() => {
  if (!selectedDate) {
    setFilteredData(matchedData);
    return;
  }

  const filtered = matchedData.filter(item => {
    const serial = item['Visit Date Time'];
    if (typeof serial !== 'number' || isNaN(serial)) return false;

    // Excel serial number to JS Date
    const visitDate = new Date((serial - 25569) * 86400 * 1000);
    if (isNaN(visitDate.getTime())) return false;
    const formattedVisitDate = visitDate.toISOString().split('T')[0];

    return formattedVisitDate === selectedDate;
  });

  setFilteredData(filtered);
}, [selectedDate, matchedData]);

  const groupedData = useMemo(() => {
    const doctorMap = filteredData.reduce((acc, item) => {
      const doctorName = item['Referring Doctor'] || 'Unknown Doctor';
      if (!acc[doctorName]) {
        acc[doctorName] = {
          doctor: doctorName,
          records: [],
          totalAmount: 0,
          pros: new Set(),
          confirmedCount: 0,
          latestConfirmedAt: null,
        };
      }

      const amount = Number(item['approvedPaymentAmount']) || 0;
      const paymentConfirmedAt = item['paymentConfirmedAt']?.toDate
        ? item['paymentConfirmedAt'].toDate()
        : null;

      acc[doctorName].records.push(item);
      acc[doctorName].totalAmount += amount;
      if (item['PRO']) {
        acc[doctorName].pros.add(item['PRO']);
      }
      if (item.doctorConfirmed === true) {
        acc[doctorName].confirmedCount += 1;
      }
      if (paymentConfirmedAt) {
        if (!acc[doctorName].latestConfirmedAt || paymentConfirmedAt > acc[doctorName].latestConfirmedAt) {
          acc[doctorName].latestConfirmedAt = paymentConfirmedAt;
        }
      }

      return acc;
    }, {});

    return Object.values(doctorMap).map((group) => ({
      ...group,
      pros: Array.from(group.pros),
    }));
  }, [filteredData]);



  const handleSave = async (id) => {
  const remark = remarksMap[id]?.trim() || '';
  const existingItem = matchedData.find((item) => item.id === id);
  const checked = checkboxMap[id] ?? (existingItem?.doctorConfirmed === true);

  if (!currentUser?.uid) return;

  try {
    const docRef = doc(db, 'uploads', id);

    const updateData = {
      doctorConfirmed: checked,
      require_approval: false, // ✅ explicitly mark approval complete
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
              require_approval: false,
            }
          : item
      )
    );
    alert('Saved successfully!');
  } catch (err) {
    console.error('Error saving row:', err);
  }
};


  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
        Loading confirmed payments...
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Confirmed Payments</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Verify final doctor receipt confirmations and record closing remarks.
          </p>
        </div>
        <div className="brand-card p-2.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="brand-input py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="brand-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Referring Doctor</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Records</th>
                <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Total Paid</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">PRO(s)</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Doctor Confirmed</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Last Confirmed</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {groupedData.map((group) => {
                const isExpanded = expandedDoctors[group.doctor] ?? false;
                const prosLabel = group.pros.length > 0 ? group.pros.join(', ') : 'N/A';
                const lastConfirmed = group.latestConfirmedAt
                  ? group.latestConfirmedAt.toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })
                  : '—';

                return (
                  <React.Fragment key={group.doctor}>
                    <tr className="hover:bg-indigo-50/40 transition-colors">
                      <td className="px-4 py-3.5 text-slate-900 font-semibold">{group.doctor}</td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{group.records.length}</td>
                      <td className="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900">
                        {group.totalAmount.toLocaleString('en-IN', {
                          style: 'currency',
                          currency: 'INR',
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{prosLabel}</td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          {group.confirmedCount}/{group.records.length}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">{lastConfirmed}</td>
                      <td className="px-4 py-3.5 text-center">
                        <button
                          onClick={() =>
                            setExpandedDoctors((prev) => ({
                              ...prev,
                              [group.doctor]: !isExpanded,
                            }))
                          }
                          className={isExpanded ? 'brand-btn-secondary px-3 py-1 text-xs' : 'brand-btn-primary px-3 py-1 text-xs'}
                        >
                          {isExpanded ? 'Hide' : 'Expand'}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={7} className="bg-slate-50/80 px-4 py-4">
                          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                            <table className="min-w-full text-xs">
                              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                <tr>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Visit ID</th>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Visit Date</th>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">PRO</th>
                                  <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Paid</th>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Confirmed By</th>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Confirmed At</th>
                                  <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Doctor Confirmed</th>
                                  <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Remarks</th>
                                  <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {group.records.map((row) => (
                                  <tr key={row.id} className="hover:bg-slate-50">
                                    <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">{row['Visit ID']}</td>
                                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                                      {typeof row['Visit Date Time'] === 'number'
                                        ? new Date((row['Visit Date Time'] - 25569) * 86400 * 1000).toLocaleDateString('en-GB')
                                        : 'N/A'}
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600">{row['PRO'] || 'N/A'}</td>
                                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                                      ₹{Number(row['approvedPaymentAmount'] || 0).toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600">{row['paymentConfirmedByUsername'] || '—'}</td>
                                    <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                                      {row['paymentConfirmedAt']?.toDate
                                        ? row['paymentConfirmedAt'].toDate().toLocaleString('en-IN', {
                                            day: '2-digit',
                                            month: 'short',
                                            year: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            hour12: true,
                                          })
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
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
                                        className="h-4 w-4 accent-indigo-600"
                                      />
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <input
                                        type="text"
                                        placeholder="Enter remarks"
                                        className="brand-input w-[200px] py-1 text-xs"
                                        value={remarksMap[row.id] ?? row.doctorRemarks ?? ''}
                                        onChange={(e) =>
                                          setRemarksMap((prev) => ({
                                            ...prev,
                                            [row.id]: e.target.value,
                                          }))
                                        }
                                      />
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                      <button
                                        onClick={() => handleSave(row.id)}
                                        className="brand-btn-primary px-3 py-1 text-xs"
                                      >
                                        Save
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {groupedData.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-sm text-slate-500">
                    No confirmed payment records found.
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

export default MatchedPaymentsTable;
