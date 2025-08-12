import React, { useState, useEffect } from 'react';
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
const [savedDocs, setSavedDocs] = useState([]); // Stores rows that were just saved
const [visibleRows, setVisibleRows] = useState(10);
const [startDate, setStartDate] = useState('');
const [endDate, setEndDate] = useState('');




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
      .map(d => ({ id: d.id, ...d.data() }))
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
      .filter(name => name && name.toUpperCase() !== 'SELF');
    setProNames(names);
  };

  fetchData();
}, []);


  useEffect(() => {
    // Removed setFilters({}) to prevent clearing filters
    const updateFilterOptions = () => {
      const columns = ['Doctor','Patient Name'];
      const options = {};
      columns.forEach(col => {
        const values = [...new Set(data.map(doc => doc[col] || ''))]
          .filter(val => val !== '' && val !== null && val !== undefined)
          .sort();
        options[col] = values.map(val => ({ value: val, selected: true }));
      });
      setFilterOptions(options);
    };
    updateFilterOptions();
  }, [data]);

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
  if (filteredDoctors.length === 0) {
    alert('Please filter by at least one Doctor');
    return;
  }

  // Only 1 doctor should be selected
  if (filteredDoctors.length > 1) {
    alert('Please filter by only one Doctor');
    return;
  }

  const filteredData = filtered.filter(doc => filteredDoctors.includes(doc['Doctor']));
  const positiveDifferenceRows = filteredData.filter(doc => {
    const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
    return difference > 0;
  });

  if (positiveDifferenceRows.length === 0) {
    alert('No rows with positive difference available for allocation.');
    return;
  }

 const totalBalance = positiveDifferenceRows.reduce((sum, doc) => {
  const totalPayable = doc.approved
    ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0))
    : Number(doc.sDisPayable || 0);

  const alreadyPaid = Number(doc.paidAmount || 0);
  const balance = totalPayable - alreadyPaid;

  return balance > 0 ? sum + balance : sum;
}, 0);

if (amount > totalBalance + 0.01) {
  alert(`Allocated amount (${amount}) cannot be more than total available balance (${totalBalance.toFixed(2)}).`);
  return;
}


  // Allocate amount sequentially
  const newEditing = { ...editing };
  const newRowPros = { ...rowPros };

  let remaining = amount;

  for (const doc of positiveDifferenceRows) {
  if (remaining <= 0) break;

  const totalPayable = doc.approved
    ? (Number(doc.userSDis || 0) + Number(doc.sDisPayable || 0))
    : Number(doc.sDisPayable || 0);

  const alreadyPaid = Number(doc.paidAmount || 0);
  const balance = totalPayable - alreadyPaid;

  if (balance <= 0) continue; // Skip if nothing is left to allocate

  const toAllocate = Math.min(balance, remaining);

  newEditing[`amountPaid_${doc.id}`] = toAllocate;
  newRowPros[doc.id] = selectedPro;

  remaining -= toAllocate;
}


  setEditing(newEditing);
  setRowPros(newRowPros);
  setChangesPending(true);

  alert(`PRO and ₹${amount} allocated to records. Remaining unallocated: ₹${remaining.toFixed(2)}`);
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

   const batch = writeBatch(db); // 🔒 Commented: Firebase batch write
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

// Prevent overpayment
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

  batch.update(docRef(db, 'uploads', doc.id), {
    PRO: rowPros[doc.id] || doc.PRO || null,
    paidAmount: existingPaid + amountPaid, // 👈 Add to existing paidAmount
    'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
    'paid approved': amountPaid > 0 ? false : null,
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

  // 🔒 Commented: batch commit
   await batch.commit();

  // Update local state only
  const newData = data.map(doc => {
    if (updatedDocIds.includes(doc.id)) {
      const amountPaid = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
      return {
        ...doc,
        PRO: rowPros[doc.id] || doc.PRO || null,
        paidAmount: (doc.paidAmount || 0) + amountPaid,
        'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
        'paid approved': amountPaid > 0 ? false : null,
      };
    }
    return doc;
  });

  setData(newData);
  setChangesPending(false);
  setDownloadReady(true);
  
  const merged = [
    ...getInvoiceEligibleDocs(), // previous saved
    ...newData.filter(doc => updatedDocIds.includes(doc.id)) // latest saved
  ];
  setSavedDocs(merged);


  alert('Changes saved , pending admin approval');
};


  

const handleSaveSingleRow = async (doc) => {
 const enteredAmount = parseFloat(editing[`amountPaid_${doc.id}`]) || 0;
  const existingPaid = Number(doc.paidAmount || 0);
  const amountPaid = existingPaid + enteredAmount;
  const difference = doc.approved
    ? (doc.userSDis || 0) + (doc.sDisPayable || 0)
    : doc.sDisPayable || 0;

  const proName = rowPros[doc.id];

  const balanceAmount = Math.floor(
    difference - (doc['paid approved'] === true ? Number(doc.paidAmount || 0) : 0)
  );

  if (balanceAmount <= 0) {
    alert('Cannot save: Balance Amount must be greater than 0');
    return;
  }

  if (!proName) {
    alert('Please select a PRO for this row');
    return;
  }

  if (amountPaid > balanceAmount) {
  alert(`Paid Amount (${amountPaid}) cannot exceed Balance Amount (${balanceAmount})`);
  return;
}


  try {
    await updateDoc(docRef(db, 'uploads', doc.id), {
      PRO: proName,
      paidAmount: amountPaid,
      'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
      'paid approved': amountPaid > 0 ? false : null,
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
              'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
              'paid approved': amountPaid > 0 ? false : null,
            }
          : d
      )
    );

    setChangesPending(true);
    setDownloadReady(true);

    const previousEligible = getInvoiceEligibleDocs();

    const updatedRow = {
      ...doc,
      PRO: proName,
      paidAmount: amountPaid,
      'paid amount added at': amountPaid > 0 ? new Date().toISOString() : null,
      'paid approved': amountPaid > 0 ? false : null,
    };

    setSavedDocs([...previousEligible, updatedRow]);

    console.log(`Saved document ID: ${doc.id}`);
    alert('Row saved , pending admin approval');

  } catch (err) {
    console.error('Error saving row:', err);
    alert('Error saving row');
  }
};





 const filterData = () => {
  return data
    .filter(doc => {
      // 🔽 Apply date range filter if either start or end date is selected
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
        return false; // if no visit date, and a range is selected, exclude the row
      }

      return true;
    })
    .filter(doc => {
      // 🔽 Column filters (dropdowns, checkboxes)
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

   const filtered = filterData();
   const totalPayable = filtered
  .map(doc => {
    const sDisPayable = Number(doc.sDisPayable || 0);
    const userSDis = Number(doc.userSDis || 0);
    const paidAmount = Number(doc.paidAmount || 0);

    let difference = doc.approved ? userSDis + sDisPayable : sDisPayable;

    if (doc['paid approved'] === true) {
      difference -= paidAmount;
    }

    return difference;
  })
  .filter(amount => amount >= 0)
  .reduce((acc, curr) => acc + curr, 0);



    console.log("filtered", filtered)

  const renderTable = () => {
   

    return (
      <div className="overflow-auto max-h-[600px] border rounded text-xs mt-4">
        <table className="min-w-full border">
          <thead className="bg-gray-300 sticky top-0 text-sm ">
            <tr>
              <th className="border px-2 py-3">
                <div className="flex items-center justify-between">
                  <span>Sr.No</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>visit ID</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>Patient Name</span>
                  <svg
                    onClick={() => handleFilterClick('Patient Name')}
                    className="w-4 h-4 cursor-pointer text-gray-600 hover:text-gray-800 ml-2"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Doctor</span>
                  <svg
                    onClick={() => handleFilterClick('Doctor')}
                    className="w-4 h-4 cursor-pointer text-gray-600 hover:text-gray-800 ml-1"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Billable Items</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Procedure</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Price</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Dis</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Net</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>Doctor Group</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>S. Dis Master</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>S. Dis Payable</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Adjustment</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>Payable Amount</span>
                </div>
              </th>
              <th className="border px-2 py-1 whitespace-nowrap">
                <div className="flex items-center justify-between">
                  <span>Balance Amount</span>
                </div>
              </th>
              <th className="border px-2 py-1">
                <div className="flex items-center justify-between">
                  <span>Date</span>
                </div>
              </th>
              <th className="border px-2 py-1">PRO</th>
              <th className="border px-2 py-1">Amount Paid</th>
              <th className="border px-2 py-1">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="18" className="text-center py-4 text-gray-500">
                  No data found.
                </td>
              </tr>
            ) : (
              filtered.slice(0, visibleRows).map((doc) => {

                const difference = doc.approved ? (doc.userSDis || 0) + (doc.sDisPayable || 0) : doc.sDisPayable || 0;
                const amountPaid = editing[`amountPaid_${doc.id}`] ?? doc.paidAmount ?? '';
                const date = doc['Visit Date Time']
                  ? excelDateToString(doc['Visit Date Time'])
                  : '';
                const paymentStatusColor = doc['paid approved'] === true ? 'bg-green-200' : doc['paid amount added at'] ? 'bg-yellow-200' : '';

                return (
                  <tr key={doc.id} className={paymentStatusColor}>
                    <td className="border px-2 py-1">{doc['#']}</td>
                    <td className="border px-2 py-1">{doc['Visit ID']}</td>
                    <td className="border px-2 py-1">{doc['Patient Name']}</td>
                    <td className="border px-2 py-1">{doc['Doctor']}</td>
                    <td className="border px-2 py-1">{doc['Billable Items']}</td>
                    <td className="border px-2 py-1">{doc['Visit Description']}</td>
                    <td className="border px-2 py-1">{Math.round(doc['Total Price'])}</td>
<td className="border px-2 py-1">{Math.round(doc['Total Discount Amount'])}</td>
<td className="border px-2 py-1">{Math.round(doc['Total Net Price'])}</td>

                    <td className="border px-2 py-1">{doc['INCENTIVE_GROUP']}</td>
                    <td className="border px-2 py-1">{doc.discountPrice === null ? '0' : doc.discountPrice}</td>
                    <td className="border px-2 py-1">
  {doc.sDisPayable === null ? 'N/A' : Math.round(doc.sDisPayable)}
</td>
                    <td className="border px-2 py-1">{doc.userSDis || 'N/A'}</td>
                    <td className="border px-2 py-1">{Math.round(difference)}</td>
                    <td className="border px-2 py-1">
  {Math.floor(difference - (doc['paid approved'] === true ? Number(doc.paidAmount || 0) : 0))}
</td>

                    <td className="border px-2 py-1">{date}</td>
                    <td className="border px-2 py-1 align-top">
  <div className="flex flex-col text-xs gap-1 p-1 rounded">
    <div>
      <span className="text-gray-700 font-semibold block">Current:</span>
      <span className="text-black">{(rowPros[doc.id] && rowPros[doc.id] !== '') ? rowPros[doc.id] : (doc.PRO || '-')}</span>
    </div>
    <div>
      <span className="text-gray-500 font-medium block">Saved:</span>
      <span className="text-gray-600">{doc.PRO || '-'}</span>
    </div>
    <select
      value={(rowPros[doc.id] && rowPros[doc.id] !== '') ? rowPros[doc.id] : (doc.PRO ?? '')}
      onChange={(e) => handleInputChange(doc.id, 'pro', e.target.value)}
      className="w-full border border-gray-300 rounded-md px-2 py-1 text-xs mt-1 focus:outline-none focus:ring-1 focus:ring-black bg-white"
    >
      <option value="">Select PRO</option>
      {proNames.map((pro, idx) => (
        <option key={idx} value={pro}>{pro}</option>
      ))}
    </select>
  </div>
</td>

<td className="border px-2 py-1 align-center">
  <input
    type="number"
     value={amountPaid}
    onChange={(e) => handleInputChange(doc.id, 'amountPaid', e.target.value)}
    className="w-24 border border-gray-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
  />
</td>

                    <td className="border px-2 py-1">
                      <button
                        onClick={() => handleSaveSingleRow(doc)}
                        className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-black"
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
    <td colSpan="18" className="text-center py-4">
      <button
        onClick={handleLoadMore}
        className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-gray-900 text-sm"
      >
        Load More
      </button>
    </td>
  </tr>
)}


          </tbody>
        </table>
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
    onChange={(e) => setSelectedPro(e.target.value)}
    className="border rounded px-2 py-1 text-sm"
  >
    <option value="">Select PRO</option>
    {proNames.map((pro, idx) => (
      <option key={idx} value={pro}>{pro}</option>
    ))}
  </select>

  {/* Show filtered Doctor */}
  {filtered.length >= 1 && filtered.length !== data.length && (
  <div
    className="ml-2 text-sm text-gray-700 font-medium max-w-[200px] truncate"
    title={filtered[0].Doctor}
  >
    Doctor: {filtered[0].Doctor}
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
  </div>

  {/* Right: Total Payable + Save Button */}
  <div className="flex items-center gap-4">
    <div className="text-gray-700 text-sm font-medium">
      Total Payable: ₹{Number(totalPayable || 0).toLocaleString()}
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
  <InvoiceDownloader savedDocs={savedDocs} downloadReady={downloadReady} />
</div>



      {renderTable()}
      {renderFilterPopup()}
    </div>
  );
};

export default PaymentManagement;