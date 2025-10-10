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
      const snap = await getDocs(collection(db, 'uploads'));
      const rows = snap.docs
        .map(d => ({ 
          id: d.id, 
          ...d.data(),
          // Keep paidAmount as is - don't reset when rejected
          // approvedPaymentAmount field now tracks approved payments separately
        }))
        .filter(d => d.processedStatus === 'matched');
  
      let totalRecords = rows.length;
      let fullyMatchedWithDiscount = 0;
      let fullyMatchedDiscountNull = 0;
      let unmatched = 0;
  
      const result = [];
  
      rows.forEach(doc => {
        const items = doc.discountDetails || [];
  
        if (items.length === 0) {
          unmatched++;
          return;
        }
  
        if (doc.discountPrice === null) {
          fullyMatchedDiscountNull++;
        } else {
          fullyMatchedWithDiscount++;
        }
  
        result.push(doc);
      });
  
      console.log('========== BREAKUP ==========');
      console.log(`🗂️ Total Records in uploads (matched): ${totalRecords}`);
      console.log(`✅ Fully Matched (Discount Found): ${fullyMatchedWithDiscount}`);
      console.log(`⚠️ Fully Matched (Discount NULL): ${fullyMatchedDiscountNull}`);
      console.log(`❌ Unmatched (No discountDetails): ${unmatched}`);
      console.log('=============================');
  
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
        //.filter(name => name && name.toUpperCase() !== 'SELF');
      setProNames(names);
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
        .filter(doc => {
          const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
          return difference > 0 && !excludedRows[doc.id];
        });
    } else {
      // PRO-only allocation: Allocate to all rows matching PRO
      positiveDifferenceRows = filtered
        .filter(doc => doc.PRO === selectedPro || (rowPros[doc.id] && rowPros[doc.id] === selectedPro))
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
      const alreadyPaid = Number(doc.paidAmount || 0);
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
      const alreadyPaid = Number(doc.paidAmount || 0);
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
      const sDis = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
      const existingPaid = Number(doc.paidAmount || 0);
      const balance = sDis - existingPaid;
      return sum + balance;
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
      const existingPaid = Number(doc.paidAmount || 0);
      const sDis = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
      const balance = sDis - existingPaid;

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
        paidAmount: existingPaid + amountPaid,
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

    if (batch._mutations.length === 0) {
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
          paidAmount: (doc.paidAmount || 0) + amountPaid,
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
    const existingPaid = Number(doc.paidAmount || 0);
    const amountPaid = existingPaid + enteredAmount;
    const difference = doc.approved
      ? (doc.userSDis || 0) + (doc.sDisPayable || 0)
      : doc.sDisPayable || 0;
  
    const proName = rowPros[doc.id];
    const paymentRemark = remarks[doc.id] ?? doc.paymentRemarks ?? '';
    
    // If this was a rejected payment and now has a new amount, remove rejected status
    const wasRejected = doc.rejected === true;
  
    // 🔴 FIX: Balance should subtract BOTH approved and pending payments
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
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFilterPopup(false)}>
        <div className="bg-white p-4 rounded-lg shadow-lg w-1/3 min-w-[300px] max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Filter by {selectedColumn}</h3>
            <button onClick={() => setShowFilterPopup(false)} className="text-gray-500 hover:text-gray-700">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="mb-4">
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full p-2 border rounded text-sm"
            />
          </div>
          <button onClick={handleApplyFilter} className="mt-4 px-4 py-2 bg-black text-white rounded hover:bg-black">
            Apply
          </button>
          <div className="mb-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="mr-2 h-4 w-4"
              />
              <span>{allSelected ? 'Deselect All' : 'Select All'}</span>
            </label>
          </div>
          {filteredOptions.length === 0 ? (
            <p className="text-gray-500">No options available</p>
          ) : (
            filteredOptions.map(opt => (
              <div key={opt.value} className="flex items-center py-1">
                <input
                  type="checkbox"
                  checked={opt.selected}
                  onChange={(e) => handleFilterChange(opt.value, e.target.checked)}
                  className="mr-2 h-4 w-4"
                />
                <span className="truncate">{opt.value}</span>
              </div>
            ))
          )}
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
      <div className="mt-6 bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
        <div className="overflow-auto max-h-[700px]">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100 sticky top-0 z-10">
              <tr>
                {selectedPro && (
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200">
                    <div className="flex items-center justify-center">
                      <span>Exclude</span>
                    </div>
                  </th>
                )}
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200">
                  <div className="flex items-center justify-between">
                    <span>Sr.No</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[100px]">
                  <div className="flex items-center justify-between">
                    <span>Date</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[100px]">
                  <div className="flex items-center justify-between">
                    <span>Visit ID</span>
                  </div>
                </th>
                <th className={`px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[140px] transition-all duration-200 ${
                  hasActiveFilter('Patient Name') 
                    ? 'bg-blue-50 text-blue-700' 
                    : 'text-gray-700'
                }`}>
                  <div className="flex items-center justify-between">
                    <span>Patient Name</span>
                    <svg
                      onClick={() => handleFilterClick('Patient Name')}
                      className={`w-4 h-4 cursor-pointer ml-2 transition-all duration-200 ${
                        hasActiveFilter('Patient Name')
                          ? 'text-blue-600 hover:text-blue-800 scale-110'
                          : 'text-gray-500 hover:text-gray-700'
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
                <th className={`px-4 py-4 text-left text-xs font-semibold uppercase tracking-wider border-r border-gray-200 min-w-[120px] transition-all duration-200 ${
                  hasActiveFilter('Doctor') 
                    ? 'bg-blue-50 text-blue-700' 
                    : 'text-gray-700'
                }`}>
                  <div className="flex items-center justify-between">
                    <span>Doctor</span>
                    <svg
                      onClick={() => handleFilterClick('Doctor')}
                      className={`w-4 h-4 cursor-pointer ml-2 transition-all duration-200 ${
                        hasActiveFilter('Doctor')
                          ? 'text-blue-600 hover:text-blue-800 scale-110'
                          : 'text-gray-500 hover:text-gray-700'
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
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[110px]">
                  <div className="flex items-center justify-between">
                    <span>Billable Items</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[100px]">
                  <div className="flex items-center justify-between">
                    <span>Procedure</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[80px]">
                  <div className="flex items-center justify-end">
                    <span>Price</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[70px]">
                  <div className="flex items-center justify-end">
                    <span>Discount</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[80px]">
                  <div className="flex items-center justify-end">
                    <span>Net</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[110px]">
                  <div className="flex items-center justify-between">
                    <span>Doctor Group</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[100px]">
                  <div className="flex items-center justify-end">
                    <span>S. Dis Master</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[100px]">
                  <div className="flex items-center justify-end">
                    <span>S. Dis Payable</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[90px]">
                  <div className="flex items-center justify-end">
                    <span>Adjustment</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[110px]">
                  <div className="flex items-center justify-end">
                    <span>Payable Amount</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 whitespace-nowrap min-w-[110px]">
                  <div className="flex items-center justify-end">
                    <span>Balance Amount</span>
                  </div>
                </th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[140px]">
                  PRO
                </th>
                <th className="px-4 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[120px]">
                  Amount Paid
                </th>
                <th className="px-4 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider border-r border-gray-200 min-w-[140px]">
                Payment Remarks
                 </th>

                <th className="px-4 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider min-w-[80px]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={selectedPro ? 20 : 19} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center">
                      <svg className="w-12 h-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-lg font-medium text-gray-500">No data found</p>
                      <p className="text-sm text-gray-400 mt-1">Try adjusting your filters or search criteria</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.slice(0, visibleRows).map((doc, index) => {
                  const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
                  const amountPaid = editing[`amountPaid_${doc.id}`] ?? doc.paidAmount ?? '';
                  const date = doc['Visit Date Time']
                    ? excelDateToString(doc['Visit Date Time'])
                    : '';
                  
                  let rowBgColor = '';
                  if(doc['rejected']==true){
                    rowBgColor = 'bg-red-50 hover:bg-red-100';
                  }
                  else{
                  if (doc['paid approved'] === true) {
                    rowBgColor = 'bg-green-50 hover:bg-green-100';
                  } else if (doc['paid approved'] === false) {
                    rowBgColor = 'bg-yellow-50 hover:bg-yellow-100';
                  } else {
                    rowBgColor = index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/50 hover:bg-gray-100';
                  }
                }
  
                  return (
                    <tr key={doc.id} className={`transition-colors duration-150 ${rowBgColor}`}>
                      {selectedPro && (
                        <td className="px-4 py-3 border-r border-gray-200 text-center">
                          <input
                            type="checkbox"
                            checked={excludedRows[doc.id] || false}
                            onChange={(e) => setExcludedRows(prev => ({
                              ...prev,
                              [doc.id]: e.target.checked,
                            }))}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200">{doc['#']}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200">
                        <span className="text-xs bg-gray-100 px-2 py-1 rounded-md">{date}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 font-medium">{doc['Visit ID']}</td>
                      <td className={`px-4 py-3 text-sm border-r border-gray-200 font-medium transition-all duration-200 ${
                        hasActiveFilter('Patient Name') ? 'bg-blue-50 text-blue-900' : 'text-gray-900'
                      }`}>
                        {doc['Patient Name']}
                      </td>
                      <td className={`px-4 py-3 text-sm border-r border-gray-200 transition-all duration-200 ${
                        hasActiveFilter('Doctor') ? 'bg-blue-50 text-blue-900' : 'text-gray-900'
                      }`}>
                        {doc['Doctor']}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200">{doc['Billable Items']}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200">{doc['Visit Description']}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right font-medium">
                        ₹{Math.round(doc['Total Price']).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right">
                        ₹{Math.round(doc['Total Discount Amount']).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right font-medium">
                        ₹{Math.round(doc['Total Net Price']).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200">{doc['INCENTIVE_GROUP']}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right">
                        {doc.discountPrice === null ? '₹0' : `₹${doc.discountPrice.toLocaleString()}`}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right">
                        {doc.sDisPayable === null ? 'N/A' : `₹${Math.round(doc.sDisPayable).toLocaleString()}`}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right">
                        {doc.userSDis ? `₹${doc.userSDis.toLocaleString()}` : 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right font-medium">
                        ₹{Math.round(difference).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200 text-right font-medium">
                        ₹{Math.floor(difference - Number(doc.approvedPaymentAmount || 0) - Number(doc.paidAmount || 0)).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 border-r border-gray-200">
                        <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-600">Current:</span>
                            <span className="text-xs font-semibold text-gray-900">
                              {(rowPros[doc.id] && rowPros[doc.id] !== '') ? rowPros[doc.id] : (doc.PRO || '-')}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-500">Saved:</span>
                            <span className="text-xs text-gray-600">{doc.PRO || '-'}</span>
                          </div>
                          <select
                            value={(rowPros[doc.id] && rowPros[doc.id] !== '') ? rowPros[doc.id] : (doc.PRO ?? '')}
                            onChange={(e) => handleInputChange(doc.id, 'pro', e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
                          >
                            <option value="">Select PRO</option>
                            {proNames.map((pro, idx) => (
                              <option key={idx} value={pro}>{pro}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-4 py-3 border-r border-gray-200 text-center">
                        <input
                          type="number"
                          value={amountPaid}
                          onChange={(e) => handleInputChange(doc.id, 'amountPaid', e.target.value)}
                          className="w-full max-w-[100px] border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                          placeholder="0"
                        />
                      </td>
                      <td className="px-4 py-3 border-r border-gray-200 text-center">
  <input
    type="text"
    value={remarks[doc.id] ?? doc.paymentRemarks ?? ''}
    onChange={(e) =>
      setRemarks((prev) => ({
        ...prev,
        [doc.id]: e.target.value,
      }))
    }
    className="w-full max-w-[140px] border border-gray-300 rounded-md px-3 py-2 text-sm
               focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
    placeholder="Remarks"
  />
</td>


                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center gap-2 justify-center">
                          <button
                            onClick={() => handleSaveSingleRow(doc)}
                            className="inline-flex items-center px-3 py-2 border border-transparent text-xs font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow-sm transition-colors duration-200"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
              {visibleRows < filtered.length && (
                <tr>
                  <td colSpan={selectedPro ? 20 : 19} className="px-6 py-6 text-center border-t border-gray-200 bg-gray-50">
                    <button
                      onClick={handleLoadMore}
                      className="inline-flex items-center px-6 py-3 border border-transparent text-sm font-medium rounded-md text-white bg-gray-700 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 shadow-sm transition-colors duration-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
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
    <div className="p-6 min-h-screen bg-gray-100">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Payment Management</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Update Payment Online */}
        {/* <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-center">
          <button
            onClick={() => console.log('Update Payment Online')}
            className="w-full border-black border-2 text-black py-2 rounded-md hover:bg-black hover:text-white transition"
          >
            Update Payment Online
          </button>
        </div> */}

        {/* Download Payments */}
        <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-center">
          <button
            onClick={() => console.log('Download Payments')}
            className="w-full bg-gray-500 text-white py-2 rounded-md hover:bg-black transition"
          >
            Download Payments
          </button>
        </div>

        {/* Select Date */}
        <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-between gap-4 w-[400px]">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            placeholder="Start Date"
          />
          <span className="text-gray-500 text-sm">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            placeholder="End Date"
          />
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg p-4 flex justify-between items-center mb-8">
        {/* Left: Select PRO */}
        <div className="flex items-center gap-2">
          <select
            value={selectedPro}
            onChange={(e) => {
              setSelectedPro(e.target.value);
              setExcludedRows({});
            }}
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="">Select PRO</option>
            {proNames.map((pro, idx) => (
              <option key={idx} value={pro}>{pro}</option>
            ))}
          </select>

          {/* Show filtered Doctor */}
          {filters['Doctor']?.length === 1 && (
            <div
              className="ml-2 text-sm text-gray-700 font-medium max-w-[200px] truncate"
              title={filters['Doctor'][0]}
            >
              Doctor: {filters['Doctor'][0]}
            </div>
          )}
        </div>

        {/* Center: Allocate Amount + Apply Button */}
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={allocateAmount}
            onChange={(e) => setAllocateAmount(e.target.value)}
            placeholder="Allocate Amount"
            className="border rounded px-2 py-1 text-sm"
          />
          <button
            onClick={handleApplyProAndAllocate}
            className="bg-black text-white px-2 py-1 rounded hover:bg-black"
          >
            Apply PRO & Allocate
          </button>
          <button
                     
                      className="inline-flex items-center px-6 py-3 border border-transparent text-sm font-medium rounded-md text-white bg-gray-700 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 shadow-sm transition-colors duration-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
                      Filtered Rows: ({filtered.length})
                    </button>
        </div>

        {/* Right: Total Payable + Save Button */}
        <div className="flex flex-col items-end gap-2">
          <div className="text-gray-700 text-sm font-medium">
            Total Payable: ₹{Number(totalPayable || 0).toLocaleString()}
          </div>
          <div className="text-gray-700 text-sm font-medium">
            PRO Total Payable: ₹{Number(proTotalPayable || 0).toLocaleString()}
          </div>
          <div className="text-gray-700 text-sm font-medium">
            Doctor Payable: ₹{Number(doctorPayableSum || 0).toLocaleString()}
          </div>
          <button
            onClick={handleSaveChanges}
            className="bg-gray-500 text-white px-2 py-1 rounded hover:bg-gray-700"
            disabled={!changesPending}
          >
            Save
          </button>
        </div>
      </div>

      <div className="flex justify-between items-center mb-2">
        <h2 className="text-xl font-semibold text-gray-700">Updated Payments</h2>
        {visibleRows < filtered.length && (
                <tr>
                  <td colSpan={selectedPro ? 20 : 19} className="px-6 py-6 text-center border-t border-gray-200 bg-gray-50">
                    {/*<button
                     
                      className="inline-flex items-center px-6 py-3 border border-transparent text-sm font-medium rounded-md text-white bg-gray-700 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 shadow-sm transition-colors duration-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
                      Filtered Rows: ({filtered.length})
                    </button>*/}
                  </td>
                </tr>
              )}
        <InvoiceDownloader savedDocs={savedDocs} downloadReady={downloadReady} />
      </div>

      {renderTable()}
      {renderFilterPopup()}
    </div>
  );
};

export default PaymentManagement;