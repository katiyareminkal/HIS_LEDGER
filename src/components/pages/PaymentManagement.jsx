import React, { useState, useEffect, useMemo } from 'react';
import { auth, db } from '../../Firebase/firebase';
import { collection, getDocs, writeBatch, doc as docRef, updateDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import InvoiceDownloader from './invoiceDownloader'; // adjust path as needed

const PaymentManagement = () => {
  const [data, setData] = useState([]);
  const [editing, setEditing] = useState({});
  const [rowPros, setRowPros] = useState({});
  const [filters, setFilters] = useState({});
  const [filterOptions, setFilterOptions] = useState({});
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPro, setSelectedPro] = useState('');
  const [allocateAmount, setAllocateAmount] = useState('');
  const [proNames, setProNames] = useState([]);
  const [changesPending, setChangesPending] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [downloadReady, setDownloadReady] = useState(false);
  const [savedDocs, setSavedDocs] = useState([]);
  const [visibleRows, setVisibleRows] = useState(10);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [excludedRows, setExcludedRows] = useState({});
  const [remarks, setRemarks] = useState({});
  const [loading, setLoading] = useState(true);


  const [currentUserInfo, setCurrentUserInfo] = useState({
    uid: '',
    name: '',
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userRef = docRef(db, 'users', user.uid);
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

  const handleLoadMore = () => {
    setVisibleRows((prev) => prev + 10);
  };

    useEffect(() => {
    const fetchData = async () => {
      try {
      setLoading(true);
      const snap = await getDocs(collection(db, 'uploads'));
      const rows = snap.docs
        .map(d => ({ 
          id: d.id, 
          ...d.data(),
        }))
        .filter(d => d.processedStatus === 'matched');
  
      const result = rows.filter(doc => (doc.discountDetails || []).length > 0);
  
      setData(result);
  
      // Initial filter options for 'Doctor' column
      const updateFilterOptions = () => {
        const columns = ['Doctor'];
        const options = {};
        columns.forEach(col => {
          const values = [...new Set(result.map(doc => doc[col] || ''))]
            .filter(val => val !== '' && val !== null && val !== undefined)
            .sort();
          options[col] = values.map(val => ({ value: val, selected: true }));
        });
        setFilterOptions(options);
      };
      updateFilterOptions();
  
      // Fetch PRO names
      const proSnap = await getDocs(collection(db, 'PRO'));
      const names = proSnap.docs
        .map(doc => doc.data().name)
        .filter(Boolean);
      setProNames(names);
      } catch (err) {
        console.error('Error fetching payment management data:', err);
      } finally {
        setLoading(false);
      }
    };
  
    fetchData();
  }, []);

  useEffect(() => {
    const updateFilterOptions = () => {
      const filteredData = filterData();
      const columns = ['Doctor', 'Patient Name'];
      const options = {};
      columns.forEach(col => {
        const values = [...new Set(filteredData.map(doc => doc[col] || ''))]
          .filter(val => val !== '' && val !== null && val !== undefined)
          .sort();
        options[col] = values.map(val => ({
          value: val,
          selected: filters[col]?.includes(val) ?? true,
        }));
      });
      setFilterOptions(options);
    };
    updateFilterOptions();
  }, [data,  selectedPro, startDate, endDate]);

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

  const handleInputChange = (id, field, value) => {
    if (field === 'amountPaid') {
      setEditing(prev => ({
        ...prev,
        [`amountPaid_${id}`]: value,
      }));
    } else if (field === 'pro') {
      setRowPros(prev => ({
        ...prev,
        [id]: value,
      }));
    }
    setChangesPending(true);
  };

  const handleApplyProAndAllocate = () => {
    if (!selectedPro || !allocateAmount) {
      alert('Please select a PRO and enter an allocation amount');
      return;
    }

    const amount = parseFloat(allocateAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid positive amount');
      return;
    }

    const filteredDoctors = filters['Doctor'] || [];
    const isDoctorFiltered = filteredDoctors.length > 0;

    let positiveDifferenceRows;

    if (isDoctorFiltered) {
      // Doctor-filtered logic: Allocate to one doctor sequentially
      if (filteredDoctors.length > 1) {
        alert('Please filter by only one Doctor');
        return;
      }

      positiveDifferenceRows = filtered
        .filter(doc => filteredDoctors.includes(doc['Doctor']))
        .filter(doc => doc['paid approved'] !== true)
        .filter(doc => {
          const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
          return difference > 0 && !excludedRows[doc.id];
        });
    } else {
      // PRO-only allocation: Allocate to all rows matching PRO
      positiveDifferenceRows = filtered
        .filter(doc => doc.PRO === selectedPro || (rowPros[doc.id] && rowPros[doc.id] === selectedPro))
        .filter(doc => doc['paid approved'] !== true)
        .filter(doc => {
          const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
          return difference > 0 && !excludedRows[doc.id];
        });
    }

    if (positiveDifferenceRows.length === 0) {
      alert('No rows with positive difference available for allocation.');
      return;
    }

    const totalBalance = positiveDifferenceRows.reduce((sum, doc) => {
      const totalPayable = doc.approved
        ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0))
        : Number(doc.sDisPayable || 0);
      const alreadyPaid = Number(doc.approvedPaymentAmount || 0) + Number(doc.paidAmount || 0);
      const balance = Math.floor(totalPayable - alreadyPaid); // Match UI rounding
      return balance > 0 ? sum + balance : sum;
    }, 0);

    if (!isDoctorFiltered) {
      // PRO-only allocation: Require exact match with total balance
      if (Math.abs(amount - totalBalance) > 0.01) {
        alert(`Allocated amount (${amount.toFixed(2)}) must exactly match the total available balance for the selected PRO (${totalBalance.toFixed(2)}).`);
        return;
      }
    } else if (amount > totalBalance + 0.01) {
      // Doctor-filtered allocation: Allow partial, but not exceeding total balance
      alert(`Allocated amount (${amount}) cannot be more than total available balance (${totalBalance.toFixed(2)}).`);
      return;
    }

    const newEditing = { ...editing };
    const newRowPros = { ...rowPros };

    let remaining = amount;

    for (const doc of positiveDifferenceRows) {
      if (remaining <= 0 && isDoctorFiltered) break;

      const totalPayable = doc.approved
        ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0))
        : Number(doc.sDisPayable || 0);
      const alreadyPaid = Number(doc.approvedPaymentAmount || 0) + Number(doc.paidAmount || 0);
      const balance = Math.floor(totalPayable - alreadyPaid); // Match UI rounding

      if (balance <= 0) continue;

      const toAllocate = isDoctorFiltered ? Math.min(balance, remaining) : balance;

      newEditing[`amountPaid_${doc.id}`] = toAllocate;
      newRowPros[doc.id] = selectedPro;

      remaining -= toAllocate;
    }

    if (!isDoctorFiltered && remaining > 0) {
      // This should not happen due to exact match check
      alert(`Allocation failed: Amount (${amount.toFixed(2)}) does not match total balance (${totalBalance.toFixed(2)}).`);
      return;
    }

    setEditing(newEditing);
    setRowPros(newRowPros);
    setChangesPending(true);

    alert(`PRO and ₹${amount} allocated to ${positiveDifferenceRows.length} records. Remaining unallocated: ₹${remaining.toFixed(2)}`);
  };

  const getInvoiceEligibleDocs = () => {
    return filterData().filter(doc => 
      doc['paid approved'] === true || doc['paid approved'] === false
    );
  };

  const handleSaveChanges = async () => {
    if (!changesPending) {
      alert('No changes to save');
      return;
    }

    const batch = writeBatch(db);
    const updatedDocIds = [];
    let hasInvalidAllocation = false;

    const changedRows = data.filter(doc => {
      const newAmount = parseFloat(editing[`amountPaid_${doc.id}`]);
      const originalAmount = doc.paidAmount || 0;
      return doc.processedStatus === 'matched' && !isNaN(newAmount) && newAmount !== originalAmount;
    });

    if (changedRows.length === 0) {
      alert('No valid changes to save');
      setChangesPending(false);
      return;
    }

    const totalSDisPayable = changedRows.reduce((sum, doc) => {
      const sDis = doc.approved ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0)) : Number(doc.sDisPayable || 0);
      const existingApproved = Number(doc.approvedPaymentAmount || 0);
      const balance = sDis - existingApproved;
      return sum + Math.max(balance, 0);
    }, 0);

    const totalEnteredPaidAmount = changedRows.reduce((sum, doc) => {
      const entered = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
      return sum + entered;
    }, 0);

    if (totalEnteredPaidAmount > totalSDisPayable) {
      alert(`Total entered Paid Amount (${totalEnteredPaidAmount}) cannot exceed total balance payable (${totalSDisPayable}). Please reduce allocations.`);
      return;
    }

    changedRows.forEach(doc => {
      const amountPaid = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
      const existingApproved = Number(doc.approvedPaymentAmount || 0);
      const sDis = doc.approved ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0)) : Number(doc.sDisPayable || 0);
      const balance = sDis - existingApproved;

      if (amountPaid < 0 || (balance < 0 && amountPaid !== 0)) {
        hasInvalidAllocation = true;
        return;
      }

      if (amountPaid > balance) {
        hasInvalidAllocation = true;
        return;
      }

      const paymentRemark = remarks[doc.id] ?? doc.paymentRemarks ?? '';

      batch.update(docRef(db, 'uploads', doc.id), {
        PRO: rowPros[doc.id] || doc.PRO || null,
        paidAmount: amountPaid,
        paymentRemarks: paymentRemark,
        'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
        'paid approved': amountPaid > 0 ? false : null,
        rejected: amountPaid > 0 ? false : doc.rejected,
        allocatedByUserName: currentUserInfo.name,
        allocatedByUserUid: currentUserInfo.uid,
      });

      updatedDocIds.push(doc.id);
    });

    if (hasInvalidAllocation) {
      alert('Some allocations are invalid (negative or exceed difference). Please adjust before saving.');
      return;
    }

    if (updatedDocIds.length === 0) {
      alert('No valid changes to save');
      setChangesPending(false);
      return;
    }

    console.log(`Total documents to be saved: ${updatedDocIds.length}`);
    console.log('Document IDs:', updatedDocIds);

    await batch.commit();

    const newData = data.map(doc => {
      if (updatedDocIds.includes(doc.id)) {
        const amountPaid = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
        const paymentRemark = remarks[doc.id] ?? doc.paymentRemarks ?? '';
        return {
          ...doc,
          PRO: rowPros[doc.id] || doc.PRO || null,
          paidAmount: amountPaid,
          paymentRemarks: paymentRemark,
          'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
          'paid approved': amountPaid > 0 ? false : null,
          rejected: amountPaid > 0 ? false : doc.rejected,
        };
      }
      return doc;
    });

    setData(newData);
    setChangesPending(false);
    setDownloadReady(true);

    const merged = [
      ...getInvoiceEligibleDocs(),
      ...newData.filter(doc => updatedDocIds.includes(doc.id))
    ];
    setSavedDocs(merged);

    alert('Changes saved, pending admin approval');
  };

  const handleSaveSingleRow = async (doc) => {
    const enteredAmount = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
    // ✅ FIX: Don't add to existing paidAmount - just use the new entered amount
    // After approval, paidAmount is reset to 0 and moved to approvedPaymentAmount
    const amountPaid = enteredAmount;
    const difference = doc.approved
      ? (doc.userSDis || 0) + (doc.sDisPayable || 0)
      : doc.sDisPayable || 0;
  
    const proName = rowPros[doc.id] || doc.PRO;
    const paymentRemark = remarks[doc.id] ?? doc.paymentRemarks ?? '';
    
    // If this was a rejected payment and now has a new amount, remove rejected status
    const wasRejected = doc.rejected === true;
  
    // ✅ Balance should subtract BOTH approved and pending payments
    const approvedAmount = Number(doc.approvedPaymentAmount || 0);
    const balanceAmount = Math.floor(difference - approvedAmount - Number(doc.paidAmount || 0));
  
    if (balanceAmount <= 0) {
      alert('Cannot save: Balance Amount must be greater than 0');
      return;
    }
  
    if (!proName) {
      alert('Please select a PRO for this row');
      return;
    }
  
    if (enteredAmount > balanceAmount) {
      alert(`Entered Amount (${enteredAmount}) cannot exceed Balance Amount (${balanceAmount})`);
      return;
    }
    if(amountPaid>difference){
      alert(`Total Paid Amount (${amountPaid}) cannot exceed Total Payable Amount (${difference})`);
      return;
    }
  
    try {
      await updateDoc(docRef(db, 'uploads', doc.id), {
        PRO: proName,
        paidAmount: amountPaid,
        paymentRemarks: paymentRemark,
        'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
        'paid approved': amountPaid > 0 ? false : null,
        rejected: wasRejected && amountPaid > 0 ? false : (amountPaid > 0 ? false : doc.rejected), // Combined rejected status logic
        allocatedByUserName: currentUserInfo.name,
        allocatedByUserUid: currentUserInfo.uid,
      });
  
      setData(prev =>
        prev.map(d =>
          d.id === doc.id
            ? {
                ...d,
                PRO: proName,
                paidAmount: amountPaid,
                paymentRemarks: paymentRemark, // ✅ added
                'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
                'paid approved': amountPaid > 0 ? false : null,
              }
            : d
        )
      );
  
      // Clear the entered amount but keep the PRO selection
      setEditing(prev => {
        const newEditing = { ...prev };
        delete newEditing[`amountPaid_${doc.id}`];
        return newEditing;
      });
      
      // Don't clear rowPros - keep the PRO selection
      // setRowPros(prev => { ... }) - REMOVED
  
      setChangesPending(true);
      setDownloadReady(true);
  
      const previousEligible = getInvoiceEligibleDocs();
  
      const updatedRow = {
        ...doc,
        PRO: proName,
        paidAmount: amountPaid,
        paymentRemarks: paymentRemark, // ✅ added
        'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
        'paid approved': amountPaid > 0 ? false : null,
      };
  
      setSavedDocs([...previousEligible, updatedRow]);
  
      console.log(`Saved document ID: ${doc.id}`);
      alert('Row saved, pending admin approval');
    } catch (err) {
      console.error('Error saving row:', err);
      alert('Error saving row');
    }
  };


  const filterData = () => {
    return data
      .filter(doc => {
        const serial = doc['Visit Date Time'];
        if ((startDate || endDate) && serial) {
          const excelDateToJSDate = (serial) => {
            const utc_days = Math.floor(serial - 25569);
            const utc_value = utc_days * 86400;
            const date_info = new Date(utc_value * 1000);
            const fractional_day = serial - Math.floor(serial);
            const total_seconds = Math.round(fractional_day * 86400);
            date_info.setSeconds(date_info.getSeconds() + total_seconds);
            return date_info;
          };

          const visitDate = excelDateToJSDate(serial);
          const visitDateStr = visitDate.toISOString().split('T')[0];

          const start = startDate ? new Date(startDate).toISOString().split('T')[0] : null;
          const end = endDate ? new Date(endDate).toISOString().split('T')[0] : null;

          if (start && visitDateStr < start) return false;
          if (end && visitDateStr > end) return false;
        } else if ((startDate || endDate) && !serial) {
          return false;
        }

        return true;
      })
      .filter(doc => {
        if (selectedPro) {
          return doc.PRO === selectedPro || (rowPros[doc.id] && rowPros[doc.id] === selectedPro);
        }
        return true;
      })
      .filter(doc => {
        if (Object.keys(filters).length === 0) return true;

        return Object.keys(filters).every(col => {
          const filterValues = filters[col];
          if (!filterValues || filterValues.length === 0) return true;
          const value = doc[col] || '';
          return filterValues.includes(value);
        });
      })
      .sort((a, b) => {
        const serialA = parseInt(a['#'], 10) || 0;
        const serialB = parseInt(b['#'], 10) || 0;
        return serialA - serialB;
      });
  };

  const handleFilterClick = (column) => {
    setSelectedColumn(column);
    setShowFilterPopup(true);
    setSearchTerm('');
  };

  const handleFilterChange = (value, checked) => {
    setFilterOptions(prev => ({
      ...prev,
      [selectedColumn]: prev[selectedColumn].map(opt =>
        opt.value === value ? { ...opt, selected: checked } : opt
      )
    }));
  };

  const handleSelectAll = (checked) => {
    setFilterOptions(prev => ({
      ...prev,
      [selectedColumn]: prev[selectedColumn].map(opt => ({ ...opt, selected: checked }))
    }));
  };

  const handleApplyFilter = () => {
    setFilters(prev => {
      const newFilters = { ...prev };
      newFilters[selectedColumn] = filterOptions[selectedColumn]
        .filter(opt => opt.selected)
        .map(opt => opt.value);
      if (newFilters[selectedColumn].length === filterOptions[selectedColumn].length) {
        delete newFilters[selectedColumn];
      } else if (newFilters[selectedColumn].length === 0) {
        newFilters[selectedColumn] = [];
      }
      setShowFilterPopup(false);
      return newFilters;
    });
  };

  const renderFilterPopup = () => {
    if (!showFilterPopup || !selectedColumn) return null;
    const options = filterOptions[selectedColumn] || [];
    const allSelected = options.every(opt => opt.selected);

    const filteredOptions = options.filter(opt =>
      opt.value.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowFilterPopup(false)}>
        <div className="brand-card p-5 shadow-2xl w-full max-w-sm max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900">Filter by {selectedColumn}</h3>
            <button onClick={() => setShowFilterPopup(false)} className="text-slate-400 hover:text-slate-700">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="mb-3">
            <input
              type="text"
              placeholder="Search values..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="brand-input w-full py-2 text-xs"
            />
          </div>
          <div className="mb-2.5">
            <label className="flex items-center text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="mr-2 h-4 w-4 accent-indigo-600"
              />
              <span>{allSelected ? 'Deselect All' : 'Select All'}</span>
            </label>
          </div>
          <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg p-2.5 space-y-1.5">
            {filteredOptions.length === 0 ? (
              <p className="text-xs text-slate-400 py-2 text-center">No options available</p>
            ) : (
              filteredOptions.map(opt => (
                <label key={opt.value} className="flex items-center text-xs text-slate-700 cursor-pointer py-0.5">
                  <input
                    type="checkbox"
                    checked={opt.selected}
                    onChange={(e) => handleFilterChange(opt.value, e.target.checked)}
                    className="mr-2 h-4 w-4 accent-indigo-600"
                  />
                  <span className="truncate">{opt.value}</span>
                </label>
              ))
            )}
          </div>
          <button onClick={handleApplyFilter} className="brand-btn-primary mt-4 w-full py-2 text-xs">
            Apply Filter
          </button>
        </div>
      </div>
    );
  };

  const filtered = useMemo(() => filterData(), [data, selectedPro, startDate, endDate, filters]);

// 1️⃣ Date-filtered data
const dateFilteredData = useMemo(() => {
  return data.filter(doc => {
    const serial = doc['Visit Date Time'];
    if ((startDate || endDate) && serial) {
      const excelDateToJSDate = (serial) => {
        const utc_days = Math.floor(serial - 25569);
        const utc_value = utc_days * 86400;
        const date_info = new Date(utc_value * 1000);
        const fractional_day = serial - Math.floor(serial);
        const total_seconds = Math.round(fractional_day * 86400);
        date_info.setSeconds(date_info.getSeconds() + total_seconds);
        return date_info;
      };

      const visitDate = excelDateToJSDate(serial);
      const visitDateStr = visitDate.toISOString().split('T')[0];

      const start = startDate ? new Date(startDate).toISOString().split('T')[0] : null;
      const end = endDate ? new Date(endDate).toISOString().split('T')[0] : null;

      if (start && visitDateStr < start) return false;
      if (end && visitDateStr > end) return false;
    } else if ((startDate || endDate) && !serial) {
      return false;
    }

    return true;
  });
}, [data, startDate, endDate]);

// 2️⃣ PRO-filtered data based on dateFilteredData
const proFilteredData = useMemo(() => {
  if (!selectedPro) return [];
  return dateFilteredData.filter(doc => 
    doc.PRO === selectedPro || (rowPros[doc.id] && rowPros[doc.id] === selectedPro)
  );
}, [dateFilteredData, selectedPro, rowPros]);

// 3️⃣ Doctor-filtered data based on dateFilteredData
const doctorFilteredData = useMemo(() => {
  if (!filters['Doctor']?.length) return [];
  return dateFilteredData.filter(doc => filters['Doctor'].includes(doc['Doctor']));
}, [dateFilteredData, filters]);

  

  const totalPayable = useMemo(() => {
    return dateFilteredData
      .filter(doc => !excludedRows[doc.id])
      .reduce((acc, doc) => {
        let diff = doc.approved ? Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0)
                                : Number(doc.sDisPayable || 0);
        // 🔴 FIX: Subtract both approved and pending payments
        diff -= Number(doc.approvedPaymentAmount || 0);
        diff -= Number(doc.paidAmount || 0);
        return acc + Math.floor(Math.max(diff, 0));
      }, 0);
  }, [dateFilteredData, excludedRows]);
  
  const proTotalPayable = useMemo(() => {
    return proFilteredData
      .filter(doc => !excludedRows[doc.id])
      .reduce((acc, doc) => {
        let diff = doc.approved ? Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0)
                                : Number(doc.sDisPayable || 0);
        // 🔴 FIX: Subtract both approved and pending payments
        diff -= Number(doc.approvedPaymentAmount || 0);
        diff -= Number(doc.paidAmount || 0);
        return acc + Math.floor(Math.max(diff, 0));
      }, 0);
  }, [proFilteredData, excludedRows]);
  
  const doctorPayableSum = useMemo(() => {
    if (!doctorFilteredData.length) return proTotalPayable; // fallback
    return doctorFilteredData
      .filter(doc => !excludedRows[doc.id])
      .reduce((acc, doc) => {
        let diff = doc.approved ? Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0)
                                : Number(doc.sDisPayable || 0);
        // 🔴 FIX: Subtract both approved and pending payments
        diff -= Number(doc.approvedPaymentAmount || 0);
        diff -= Number(doc.paidAmount || 0);
        return acc + Math.floor(Math.max(diff, 0));
      }, 0);
  }, [doctorFilteredData, proTotalPayable, excludedRows]);
  



  const renderTable = () => {
    // Helper function to check if a column has active filters
    const hasActiveFilter = (columnName) => {
      return filters[columnName] && filters[columnName].length > 0;
    };
  
    return (
      <div className="brand-card overflow-hidden">
        {/* Compact Status & Row Count Bar */}
        <div className="bg-slate-50/80 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-500">
            Showing <span className="font-bold text-slate-800">{Math.min(visibleRows, filtered.length)}</span> of{' '}
            <span className="font-bold text-slate-800">{filtered.length}</span> payable records
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Pending Approval
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              Rejected
            </span>
          </div>
        </div>

        <div className="overflow-auto max-h-[640px]">
          <table className="min-w-full border-separate border-spacing-0 text-xs">
            <thead className="bg-slate-900 sticky top-0 z-20">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                {selectedPro && (
                  <th className="px-3 py-3 text-center border-r border-slate-800 whitespace-nowrap">
                    Exclude
                  </th>
                )}
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap">
                  Sr.No
                </th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[140px]">
                  Date
                </th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap">
                  Visit ID
                </th>
                <th className={`px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[140px] transition-colors ${
                  hasActiveFilter('Patient Name') ? 'bg-indigo-600 text-white' : ''
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span>Patient Name</span>
                    <svg
                      onClick={() => handleFilterClick('Patient Name')}
                      className={`w-3.5 h-3.5 cursor-pointer transition ${
                        hasActiveFilter('Patient Name') ? 'text-white' : 'text-slate-400 hover:text-white'
                      }`}
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                  </div>
                </th>
                <th className={`px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[140px] transition-colors ${
                  hasActiveFilter('Doctor') ? 'bg-indigo-600 text-white' : ''
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span>Doctor</span>
                    <svg
                      onClick={() => handleFilterClick('Doctor')}
                      className={`w-3.5 h-3.5 cursor-pointer transition ${
                        hasActiveFilter('Doctor') ? 'text-white' : 'text-slate-400 hover:text-white'
                      }`}
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                  </div>
                </th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap">Billable Items</th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap">Procedure</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Price</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Discount</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Net</th>
                <th className="px-3 py-3 text-center border-r border-slate-800 whitespace-nowrap">Group</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">S. Dis Master</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">S. Dis Payable</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Adjustment</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Payable Amt</th>
                <th className="px-3 py-3 text-right border-r border-slate-800 whitespace-nowrap">Balance Amt</th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[160px]">PRO</th>
                <th className="px-3 py-3 text-center border-r border-slate-800 whitespace-nowrap min-w-[110px]">Amount Paid</th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[150px]">Payment Remarks</th>
                <th className="px-3 py-3 text-left border-r border-slate-800 whitespace-nowrap min-w-[140px]">Rejection Remark</th>
                <th className="sticky right-0 bg-slate-900 px-3 py-3 text-center border-l border-slate-800 whitespace-nowrap z-30">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={selectedPro ? 22 : 21} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center">
                      <p className="text-sm font-semibold text-slate-600">No payable records found</p>
                      <p className="text-xs text-slate-400 mt-1">Try adjusting your date range, PRO, or column filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.slice(0, visibleRows).map((doc, index) => {
                  const difference = doc.approved ? (Number(doc.userSDis || 0)) + (Number(doc.sDisPayable || 0)) : Number(doc.sDisPayable || 0);
                  const balance = Math.floor(difference - Number(doc.approvedPaymentAmount || 0) - Number(doc.paidAmount || 0));
                  const amountPaid = editing[`amountPaid_${doc.id}`] ?? doc.paidAmount ?? '';
                  const date = doc['Visit Date Time']
                    ? excelDateToString(doc['Visit Date Time'])
                    : '';
                  const currentPro = (rowPros[doc.id] && rowPros[doc.id] !== '') ? rowPros[doc.id] : (doc.PRO ?? '');
                  const proChanged = currentPro && doc.PRO && currentPro !== doc.PRO;

                  let rowBgColor = '';
                  let stickyBg = '';
                  if (doc['rejected'] === true) {
                    rowBgColor = 'bg-rose-50/70 hover:bg-rose-50';
                    stickyBg = 'bg-rose-50';
                  } else if (doc['paid approved'] === true) {
                    rowBgColor = 'bg-emerald-50/60 hover:bg-emerald-50';
                    stickyBg = 'bg-emerald-50';
                  } else if (doc['paid approved'] === false) {
                    rowBgColor = 'bg-amber-50/70 hover:bg-amber-50';
                    stickyBg = 'bg-amber-50';
                  } else {
                    rowBgColor = index % 2 === 0 ? 'bg-white hover:bg-indigo-50/30' : 'bg-slate-50/50 hover:bg-indigo-50/30';
                    stickyBg = index % 2 === 0 ? 'bg-white' : 'bg-slate-50';
                  }

                  return (
                    <tr key={doc.id} className={`transition-colors ${rowBgColor}`}>
                      {selectedPro && (
                        <td className="px-3 py-2.5 border-b border-r border-slate-100 text-center">
                          <input
                            type="checkbox"
                            checked={excludedRows[doc.id] || false}
                            onChange={(e) => setExcludedRows(prev => ({
                              ...prev,
                              [doc.id]: e.target.checked,
                            }))}
                            className="h-4 w-4 accent-indigo-600"
                          />
                        </td>
                      )}
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-slate-600 whitespace-nowrap">{doc['#']}</td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 whitespace-nowrap">
                        <span className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">{date || '—'}</span>
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 font-semibold text-slate-900 whitespace-nowrap">{doc['Visit ID']}</td>
                      <td className={`px-3 py-2.5 border-b border-r border-slate-100 font-medium whitespace-nowrap ${
                        hasActiveFilter('Patient Name') ? 'bg-indigo-50/70 text-indigo-900' : 'text-slate-800'
                      }`}>
                        {doc['Patient Name']}
                      </td>
                      <td className={`px-3 py-2.5 border-b border-r border-slate-100 whitespace-nowrap ${
                        hasActiveFilter('Doctor') ? 'bg-indigo-50/70 text-indigo-900 font-semibold' : 'text-slate-700'
                      }`}>
                        {doc['Doctor']}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-slate-700 whitespace-nowrap">{doc['Billable Items']}</td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-slate-600 whitespace-nowrap">{doc['Visit Description']}</td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums font-medium text-slate-800 whitespace-nowrap">
                        ₹{Math.round(Number(doc['Total Price'] || 0)).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums text-rose-600 whitespace-nowrap">
                        ₹{Math.round(Number(doc['Total Discount Amount'] || 0)).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        ₹{Math.round(Number(doc['Total Net Price'] || 0)).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {doc['INCENTIVE_GROUP'] || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        ₹{Number(doc.discountPrice || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums text-slate-800 whitespace-nowrap">
                        {doc.sDisPayable == null ? 'N/A' : `₹${Math.round(Number(doc.sDisPayable)).toLocaleString('en-IN')}`}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        {doc.userSDis ? `₹${Number(doc.userSDis).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        ₹{Math.round(difference).toLocaleString('en-IN')}
                      </td>
                      <td className={`px-3 py-2.5 border-b border-r border-slate-100 text-right tabular-nums font-bold whitespace-nowrap ${
                        balance < 0 ? 'text-rose-700' : balance === 0 ? 'text-emerald-700' : 'text-indigo-700'
                      }`}>
                        {balance < 0 ? '-' : ''}₹{Math.abs(balance).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100">
                        <div className="space-y-1 min-w-[145px]">
                          <select
                            value={currentPro}
                            onChange={(e) => handleInputChange(doc.id, 'pro', e.target.value)}
                            className="brand-input w-full py-1.5 text-xs"
                          >
                            <option value="">Select PRO</option>
                            {proNames.map((pro, idx) => (
                              <option key={idx} value={pro}>{pro}</option>
                            ))}
                          </select>
                          {proChanged && (
                            <div className="text-[10px] text-amber-700 font-medium truncate">
                              Saved: {doc.PRO}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100 text-center">
                        <input
                          type="number"
                          value={amountPaid}
                          onChange={(e) => handleInputChange(doc.id, 'amountPaid', e.target.value)}
                          className="brand-input w-24 py-1.5 text-xs text-right"
                          placeholder="0"
                        />
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100">
                        <input
                          type="text"
                          value={remarks[doc.id] ?? doc.paymentRemarks ?? ''}
                          onChange={(e) =>
                            setRemarks((prev) => ({
                              ...prev,
                              [doc.id]: e.target.value,
                            }))
                          }
                          className="brand-input w-full min-w-[130px] py-1.5 text-xs"
                          placeholder="Remarks"
                        />
                      </td>
                      <td className="px-3 py-2.5 border-b border-r border-slate-100">
                        {doc.rejectionRemarks ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200/80">
                            {doc.rejectionRemarks}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className={`sticky right-0 ${stickyBg} px-3 py-2.5 border-b border-l border-slate-200 text-center z-10`}>
                        <button
                          onClick={() => handleSaveSingleRow(doc)}
                          className="brand-btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
              {visibleRows < filtered.length && (
                <tr>
                  <td colSpan={selectedPro ? 22 : 21} className="px-6 py-5 text-center bg-slate-50/70">
                    <button
                      onClick={handleLoadMore}
                      className="brand-btn-secondary px-5 py-2 text-xs"
                    >
                      Load More ({filtered.length - visibleRows} remaining)
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Allocate doctor &amp; PRO payouts, track remaining balances, and export invoices.
          </p>
        </div>

        <div className="brand-card p-2.5 flex flex-wrap items-center gap-2.5">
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
          <button
            onClick={() => console.log('Download Payments')}
            className="brand-btn-secondary px-3.5 py-2 text-xs"
          >
            Download Payments
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Payable
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 mt-1">
            ₹{Number(totalPayable || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            PRO Total Payable
          </div>
          <div className="text-2xl font-bold tabular-nums text-indigo-600 mt-1">
            ₹{Number(proTotalPayable || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="brand-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Doctor Payable
          </div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600 mt-1">
            ₹{Number(doctorPayableSum || 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Allocation Bar */}
      <div className="brand-card p-4 flex flex-wrap justify-between items-center gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPro}
            onChange={(e) => {
              setSelectedPro(e.target.value);
              setExcludedRows({});
            }}
            className="brand-input py-2 text-xs min-w-[160px]"
          >
            <option value="">Select PRO</option>
            {proNames.map((pro, idx) => (
              <option key={idx} value={pro}>{pro}</option>
            ))}
          </select>

          {filters['Doctor']?.length === 1 && (
            <span
              className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 max-w-[220px] truncate"
              title={filters['Doctor'][0]}
            >
              Doctor: {filters['Doctor'][0]}
            </span>
          )}

          <input
            type="number"
            value={allocateAmount}
            onChange={(e) => setAllocateAmount(e.target.value)}
            placeholder="Allocate Amount"
            className="brand-input py-2 text-xs w-40"
          />
          <button
            onClick={handleApplyProAndAllocate}
            className="brand-btn-primary px-4 py-2 text-xs"
          >
            Apply PRO &amp; Allocate
          </button>
          <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
            Filtered: {filtered.length}
          </span>
        </div>

        <button
          onClick={handleSaveChanges}
          className={`px-5 py-2 rounded-xl text-xs font-semibold transition ${
            changesPending
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
          disabled={!changesPending}
        >
          Save Changes
        </button>
      </div>

      <div className="flex justify-between items-center">
        <h2 className="text-base font-bold text-slate-900">Updated Payments</h2>
        <InvoiceDownloader savedDocs={savedDocs} downloadReady={downloadReady} />
      </div>

      {loading ? (
        <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
          Loading payment data...
        </div>
      ) : (
        renderTable()
      )}
      {renderFilterPopup()}
    </div>
  );
};

export default PaymentManagement;