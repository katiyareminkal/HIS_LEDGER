import React, { useState, useEffect } from 'react';
import {  auth,db } from '../../Firebase/firebase';
import {
  collection,
  query,
  getDocs,
  writeBatch,
  doc,
  limit,
  updateDoc,
  doc as docRef,
  getDoc
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { Download, Filter, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';


const DoctorMatcher = () => {
  const [loading, setLoading] = useState(false);

  // Matched data (both fully matched and partial/unmatched discount)
  const [matchedData, setMatchedData] = useState([]);
  const [matchedCount, setMatchedCount] = useState(0); // All matched records with or without discount nulls

  // Partial / Unmatched (discountDetails missing OR item-level nulls)
  const [partialCount, setPartialCount] = useState(0);

  // For unmatched doctors (doctor not found)
  const [unmatchedDoctorData, setDoctorUnmatchedData] = useState([]);
  const [unmatchedDoctorCount, setUnmatchedDoctorCount] = useState(0);

  // For SELF referring doctors
  const [selfData, setSelfData] = useState([]);
  const [selfCount, setSelfCount] = useState(0);

  // For Empty Referring Doctor
  const [emptyData, setEmptyData] = useState([]);
  const [emptyCount, setEmptyCount] = useState(0);

  // Active Tab
  const [activeTab, setActiveTab] = useState('matched');

  const [editing, setEditing] = useState({});
  const [proNames, setProNames] = useState([]);
  const [selectedPRO, setSelectedPRO] = useState({});
  const [filters, setFilters] = useState({});
  const [filterOptions, setFilterOptions] = useState({});
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState(null);
  const [searchTerm, setSearchTerm] = useState(''); // New state for search
  const [delayByCashierData, setDelayByCashierData] = useState([]);
const [delayByProToDoctorData, setDelayByProToDoctorData] = useState([]);
 const [doctorConfirmationPendingData, setDoctorConfirmationPendingData] = useState([]);
 const [editedRefDoctors, setEditedRefDoctors] = useState({});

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

  const cleanName = (name) => {
    if (!name) return '';

    let result = name.trim();
    const isDoctor = /^dr\.?\s*/i.test(result);
    const wordCount = result.split(/\s+/).length;

    // Remove brackets only if likely to be a doctor's name (with or without "Dr.")
    if (isDoctor || wordCount <= 3) {
      result = result.replace(/DR\.?\s*/i, '');   // Remove DR.
      result = result.replace(/\(.*?\)/g, '');    // Remove brackets
    }

    result = result
      .replace(/[^a-zA-Z\s]/g, '')   // Remove special characters (Y/50 etc)
      .replace(/\s+/g, ' ')          // Normalize spaces
      .trim()
      .toLowerCase();

    return result;
  };

  const getField = (data, targetKey) => {
    const foundKey = Object.keys(data).find(
      (k) => k.trim().toLowerCase() === targetKey.trim().toLowerCase()
    );
    return foundKey ? data[foundKey] : undefined;
  };

  const extractRmpAndProFromNotes = (notes) => {
    if (!notes) return { RMP: null, PRO: null };

    const rmpMatch = notes.match(/RMP\s+(.*?)\s+PRO/i);
    const proMatch = notes.match(/PRO\s+(.*)$/i);

    return {
      RMP: rmpMatch ? rmpMatch[1].trim() : null,
      PRO: proMatch ? proMatch[1].trim() : null,
    };
  };

  const extractProFromNotes = (notes) => {
    if (!notes) return null;

    const proMatch = notes.match(/PRO\s+(.*)$/i);
    return proMatch ? proMatch[1].trim() : null;
  };


  const handleFetchDoctorMappings = async () => {
    try {
      setLoading(true);

      const uploadSnapshot = await getDocs(
        query(collection(db, 'uploads'), limit(1800))
      );

      const doctorSnapshot = await getDocs(collection(db, 'DoctorMaster'));
      const doctorList = doctorSnapshot.docs.map((doc) => doc.data());

      const doctorMap = new Map();
      doctorList.forEach((docData) => {
        const drName = getField(docData, 'DR.NAME');
        if (drName) {
          doctorMap.set(cleanName(drName), docData);
        }
      });

      let matchedRecords = [];
      let unmatchedRecords = [];
      let emptyRecords = [];
      let selfRecords = [];

      let matchedCount = 0;
      let notMatchedCount = 0;
      let emptyCount = 0;
      let selfCount = 0;

      console.log('--- Processing uploads (excluding already matched) ---');

      const now = new Date().toISOString();

      for (const uploadDoc of uploadSnapshot.docs) {
        const uploadData = uploadDoc.data();

        if (uploadData.matched === true) continue;

        const referringDoctor = uploadData['Referring Doctor'];
        const notes = uploadData['Notes'];

        if (!referringDoctor || referringDoctor.trim() === '') {
          emptyRecords.push({
            id: uploadDoc.id,
            data: {
              ...uploadData,
              reason: 'Empty Referring Doctor',
              emptyAddedAt: now,
            },
          });
          emptyCount++;
          continue;
        }

        const cleanRefDoctor = cleanName(referringDoctor);

        if (cleanRefDoctor === 'self') {
          const { RMP, PRO } = extractRmpAndProFromNotes(notes);

          selfRecords.push({
            id: uploadDoc.id,
            data: {
              ...uploadData,
              reason: 'SELF',
              selfAddedAt: now,
              RMP: RMP,
              PRO: PRO,
            },
          });
          selfCount++;
          continue;
        }

        const doctorInfo = doctorMap.get(cleanRefDoctor);

        if (doctorInfo) {
          const proFromNotes = extractProFromNotes(notes);

          matchedRecords.push({
            id: uploadDoc.id,
            uploadsUpdate: { matched: true },
            matchedData: {
              ...uploadData,
              Doctor: referringDoctor, // Use referring doctor directly getField(doctorInfo, 'DR.NAME')
              PRO: proFromNotes,
              INCENTIVE_GROUP: getField(doctorInfo, 'INCENTIVE GROUP') || null,
              PRESENT_PRO: getField(doctorInfo, 'PRESENT PRO') || null,
              OLD_PRO: getField(doctorInfo, 'OLD PRO') || null,
              CONFIRMATION: getField(doctorInfo, 'CONFIRMATION') || null,
              UniqueId: getField(doctorInfo, 'UniqueId') || null,
              matchedAt: now,
            },
          });
          matchedCount++;
        } else {
          unmatchedRecords.push({
            id: uploadDoc.id,
            data: {
              ...uploadData,
              reason: 'No Match Found',
              unmatchedAt: now,
            },
          });
          notMatchedCount++;
        }
      }

      // Write in batch after processing
      const batch = writeBatch(db);

      matchedRecords.forEach((record) => {
        batch.update(doc(db, 'uploads', record.id), record.uploadsUpdate);
        batch.set(doc(db, 'matched', record.id), record.matchedData);
      });

      unmatchedRecords.forEach((record) => {
        batch.set(doc(db, 'unmatched', record.id), record.data);
      });

      emptyRecords.forEach((record) => {
        batch.set(doc(db, 'empty', record.id), record.data);
      });

      selfRecords.forEach((record) => {
        batch.set(doc(db, 'self', record.id), record.data);
      });

      await batch.commit();

      console.log('============================');
      console.log(`✅ Matched: ${matchedCount}`);
      console.log(`❌ Not Matched: ${notMatchedCount}`);
      console.log(`🚫 Empty: ${emptyCount}`);
      console.log(`🤝 SELF: ${selfCount}`);
      console.log('============================');
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const INCLUDE_ALREADY_MATCHED_FOR_DISCOUNT = false;

  const getGroupPrice = (discountData, group) => {
    if (!discountData) return { price: null, keyUsed: null };

    if (['D', 'E', 'F', 'G', 'NEL'].includes(group)) {
      const groupKey = Object.keys(discountData).find(k =>
        k.trim().toUpperCase().startsWith(`GROUP ${group}`)
      );
      const price = groupKey ? discountData[groupKey] || null : null;
      return { price, keyUsed: groupKey || null };
    } else {
      const maxDiscountKey = Object.keys(discountData).find(k =>
        k.trim().toUpperCase() === 'MAXIMUM S. DISCOUNT PRICE'
      );
      const price = maxDiscountKey ? discountData[maxDiscountKey] || null : null;
      return { price, keyUsed: maxDiscountKey || null };
    }
  };

  const handleAddDiscountPrices = async () => {
    try {
      setLoading(true);

      const matchedSnapshot = await getDocs(collection(db, 'matched'));
      const discountSnapshot = await getDocs(collection(db, 'specialDiscountMaster'));

      const discountList = discountSnapshot.docs.map(doc => doc.data());

      let totalProcessed = 0;
      let fullyMatchedAndUpdated = 0;
      let fullyMatchedDiscountNull = 0;
      let partialMatches = [];
      let fullyUnmatched = [];
      const alreadyMatchedIds = [];
      let skippedDueToEmptyBillable = 0;
      let skippedEmptyIds = [];


      const batch = writeBatch(db);

      for (const matchedDoc of matchedSnapshot.docs) {
        const matchedData = matchedDoc.data();
        totalProcessed++;

        const already = matchedData.discountPrice != null;

        // Allow rerun if discountPrice === null (try fetching again)
        if (!INCLUDE_ALREADY_MATCHED_FOR_DISCOUNT && already && matchedData.discountPrice !== 0) {
          alreadyMatchedIds.push(matchedDoc.id);
          continue; // Skip already processed fully matched cases
        }
        const group = matchedData.INCENTIVE_GROUP || '';
        const billableItemsRaw = matchedData['Billable Items'];
        const billableItemsArray = billableItemsRaw
          ? billableItemsRaw.split(',').map(item => item.trim()).filter(item => item.length > 0)
          : [];

        if (billableItemsArray.length === 0) {
          skippedDueToEmptyBillable++;
          skippedEmptyIds.push(matchedDoc.id);
          console.log(`⏩ Skipping DocID: ${matchedDoc.id} because Billable Items is empty`);
          continue;
        }

        let totalDiscountPrice = 0;
        let totalUnitPrice = 0;
        let missingItems = [];
        let foundItems = [];

        let perItemDetails = [];

        for (const item of billableItemsArray) {
          const discountData = discountList.find(d =>
            d['Name'] && d['Name'].trim().toLowerCase() === item.trim().toLowerCase()
          );

          if (discountData) {
            foundItems.push(item);

            const unitPrice = parseFloat(discountData['Unit Price']) || 0;
            totalUnitPrice += unitPrice;

            const { price, keyUsed } = getGroupPrice(discountData, group);

            if (price !== null) {
              totalDiscountPrice += parseFloat(price);
            }

            perItemDetails.push({
              item: item,
              unitPrice: unitPrice,
              discountPrice: price,
              groupKeyUsed: keyUsed
            });

          } else {
            missingItems.push(item);
          }
        }

        if (foundItems.length === billableItemsArray.length) {
          // Fully matched

          const totalDiscountAmountInMatched = parseFloat(matchedData['Total Discount Amount']) || 0;
          const sDisPayable = totalDiscountPrice - totalDiscountAmountInMatched;

          if (totalDiscountPrice === 0) {
            fullyMatchedDiscountNull++;
            console.log(`⚠️ Discount NULL but all items matched. DocID: ${matchedDoc.id}`);
          } else {
            fullyMatchedAndUpdated++;
          }

          batch.update(doc(db, 'matched', matchedDoc.id), {
            unitPrice: totalUnitPrice,
            discountPrice: totalDiscountPrice > 0 ? totalDiscountPrice : null,
            sDisPayable: sDisPayable,
            discountGroupUsed: group,
            discountDetails: perItemDetails,
            discountPriceMatchedAt: new Date().toISOString(),
          });

        } else if (foundItems.length === 0) {
          // Fully unmatched
          fullyUnmatched.push({
            id: matchedDoc.id,
            missingItems: billableItemsArray // All items are missing in fully unmatched
          });

        } else {
          // Partial match
          partialMatches.push({
            id: matchedDoc.id,
            foundItems,
            missingItems
          });
        }
      }

      await batch.commit();

      // Logs
      console.log('============================');
      console.log(`✅ Total Processed: ${totalProcessed}`);
      console.log(`🟢 Fully Matched & Updated (Discount Found): ${fullyMatchedAndUpdated}`);
      console.log(`⚠️ Fully Matched but Discount NULL: ${fullyMatchedDiscountNull}`);
      console.log(`🔴 Partial Matches: ${partialMatches.length}`);
      console.log(`❌ Fully Unmatched: ${fullyUnmatched.length}`);
      console.log(`⏩ Skipped due to Empty Billable Items: ${skippedDueToEmptyBillable}`);
      console.log(`🔄 Already Matched & Skipped (Discount exists): ${alreadyMatchedIds.length}`);

      if (partialMatches.length > 0) {
        console.log('--- Partial Matches ---');
        partialMatches.forEach(item => {
          console.log(`ID: ${item.id}, Missing Items: ${item.missingItems.join(', ')}`);
        });
      }

      if (fullyUnmatched.length > 0) {
        console.log('--- Fully Unmatched Doc IDs ---');
        fullyUnmatched.forEach(item => {
          console.log(`ID: ${item.id}, Missing Items: ${item.missingItems.join(', ')}`);
        });
      }

      console.log('============================');

    } catch (error) {
      console.error('Error in handleAddDiscountPrices:', error);
    } finally {
      setLoading(false);
    }
  };

  const runDoctorAndDiscountUpdate = async () => {
    try {
      setLoading(true);
      await handleFetchDoctorMappings();
      await handleAddDiscountPrices();
    } catch (err) {
      console.error('Error in doctor + discount processing:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (id, value) => {
    setEditing(prev => ({
      ...prev,
      [id]: value,
    }));
  };

  const downloadUnmatchedSummary = () => {
    const workbook = XLSX.utils.book_new();

    // 1️⃣ Unmatched Doctors Sheet
    const uniqueDoctors = [...new Set(unmatchedDoctorData.map(doc => doc['Referring Doctor']))].filter(Boolean);
    const doctorsSheet = XLSX.utils.json_to_sheet(uniqueDoctors.map(name => ({ Doctor: name })));
    XLSX.utils.book_append_sheet(workbook, doctorsSheet, 'Unmatched Doctors');

    // 2️⃣ Unmatched Billable Items Sheet
    const uniqueItems = [...new Set(matchedData
      .filter(doc => doc.status === 'unmatched')
      .map(doc => doc['Billable Items']))
    ].filter(Boolean);

    const itemsSheet = XLSX.utils.json_to_sheet(uniqueItems.map(item => ({ "Billable Item": item })));
    XLSX.utils.book_append_sheet(workbook, itemsSheet, 'Unmatched Billable Items');

    // 3️⃣ Download the combined workbook
    XLSX.writeFile(workbook, 'Unmatched_Doctors_and_Billable_Items.xlsx');
  };


  useEffect(() => {
    const fetchPROs = async () => {
      const snapshot = await getDocs(collection(db, 'PRO'));
      const names = snapshot.docs
        .map(doc => doc.data().name)
        .filter(name => name && name.toUpperCase() !== 'SELF'); // Exclude SELF
      setProNames(names);
    };

    fetchPROs();
  }, []);

  useEffect(() => {
  const fetchAllCollections = async () => {
    try {
      setLoading(true);

      const matchedSnapshot = await getDocs(collection(db, 'matched'));
      const matchedDataRaw = matchedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      let fullyMatchedWithDiscount = 0;
      let fullyMatchedDiscountNull = 0;
      let unmatchedInMatched = 0;
      const matchedResult = [];

      // Delay tab data
      const matchedDelayCashier = [];
      const matchedDelayProToDoctor = [];
      const now = new Date();

      matchedDataRaw.forEach(doc => {
        const items = doc.discountDetails || [];

        // --- Existing logic for matched/unmatched
        if (items.length === 0) {
          unmatchedInMatched++;
          matchedResult.push({ ...doc, status: 'unmatched' });
          return;
        }

        if (doc.discountPrice === null) {
          fullyMatchedDiscountNull++;
        } else {
          fullyMatchedWithDiscount++;
        }

        matchedResult.push({ ...doc, status: 'matched' });

        // --- Delay by Cashier logic
        const paidAmountAddedAt = doc['paid amount added at'];
        if (
          doc['paid approved'] === false &&
          paidAmountAddedAt &&
          now - new Date(paidAmountAddedAt) > 24 * 60 * 60 * 1000
        ) {
          matchedDelayCashier.push(doc);
        }

        // --- Delay by PRO to Doctor logic
        const paidApprovedAtRaw = doc['paid approved at'];
let paidApprovedAt;

if (paidApprovedAtRaw instanceof Date) {
  paidApprovedAt = paidApprovedAtRaw;
} else if (typeof paidApprovedAtRaw?.toDate === 'function') {
  // Firestore Timestamp object
  paidApprovedAt = paidApprovedAtRaw.toDate();
} else if (typeof paidApprovedAtRaw === 'string') {
  // Fix format like: "18 July 2025 at 21:43:50 UTC+5:30"
  const cleanedDateStr = paidApprovedAtRaw.replace(' at', '');
  paidApprovedAt = new Date(cleanedDateStr);
}

if (
  doc['paid approved'] === true &&
  !doc['paymentConfirm'] &&
  paidApprovedAt instanceof Date &&
  !isNaN(paidApprovedAt.getTime()) &&
  Date.now() - paidApprovedAt.getTime() > 24 * 60 * 60 * 1000
) {
  matchedDelayProToDoctor.push(doc);
}


      });

      console.log('========== BREAKUP (RRCP) ==========');
      console.log(`🗂️ Total Records in matched: ${matchedDataRaw.length}`);
      console.log(`✅ Fully Matched (Discount Found): ${fullyMatchedWithDiscount}`);
      console.log(`⚠️ Fully Matched (Discount NULL at Doc Level): ${fullyMatchedDiscountNull}`);
      console.log(`❌ Unmatched (No discountDetails): ${unmatchedInMatched}`);
      console.log("Cashier Delay JSON:", JSON.stringify(matchedDelayCashier, null, 2));
console.log("PRO to Doctor Delay JSON:", JSON.stringify(matchedDelayProToDoctor, null, 2));

      console.log('=====================================');

      const unmatchedSnapshot = await getDocs(collection(db, 'unmatched'));
      const doctorUnmatched = unmatchedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const selfSnapshot = await getDocs(collection(db, 'self'));
      const selfRecords = selfSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const emptySnapshot = await getDocs(collection(db, 'empty'));
      const emptyRecords = emptySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      setMatchedData(matchedResult);
      setMatchedCount(fullyMatchedWithDiscount + fullyMatchedDiscountNull);
      setPartialCount(unmatchedInMatched);
      setDoctorUnmatchedData(doctorUnmatched);
      setUnmatchedDoctorCount(doctorUnmatched.length);
      setSelfData(selfRecords);
      setSelfCount(selfRecords.length);
      setEmptyData(emptyRecords);
      setEmptyCount(emptyRecords.length);

      // NEW STATE SETTERS for Delay tabs
      setDelayByCashierData(matchedDelayCashier);
      setDelayByProToDoctorData(matchedDelayProToDoctor);

      // Initial filter options based on default tab
      const updateFilterOptions = () => {
        const columns = [
          '#', 'Patient ID', 'Patient Name', 'Referring Doctor', 'Doctor', 'PRO', 'Notes', 'RMP',
          'Items', 'Billable Items', 'Visit Description', 'Total Price', 'Total Discount Amount',
          'Total Net Price', 'INCENTIVE_GROUP', 'discountPrice', 'sDisPayable', 'userSDis', 'Visit Date Time'
        ];
        const options = {};
        let dataSource;
        switch (activeTab) {
          case 'matched':
            dataSource = matchedResult.filter(doc => doc.status === 'matched');
            break;
          case 'unmatched':
            dataSource = matchedResult.filter(doc => doc.status === 'unmatched');
            break;
          case 'unmatchedDoctor':
            dataSource = doctorUnmatched;
            break;
          case 'self':
            dataSource = selfRecords;
            break;
          case 'empty':
            dataSource = emptyRecords;
            break;
          case 'delayCashier':
            dataSource = matchedDelayCashier;
            break;
          case 'delayProToDoctor':
            dataSource = matchedDelayProToDoctor;
            break;
          default:
            dataSource = [];
        }

        columns.forEach(col => {
          const values = [...new Set(dataSource.map(doc => doc[col] || ''))]
            .filter(val => val !== '' && val !== null && val !== undefined)
            .sort();
          options[col] = values.map(val => ({ value: val, selected: true }));
        });

        setFilterOptions(options);
      };

      updateFilterOptions();
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  fetchAllCollections();
}, []);
// Empty dependency array for one-time fetch

  // Handle tab change to update filter options and clear filters
  useEffect(() => {
  setFilters({}); // Clear all filters on tab change
  const updateFilterOptions = () => {
    let columns = [
      '#', 'Patient ID', 'Patient Name', 'Referring Doctor', 'Doctor', 'PRO', 'Notes', 'RMP', 'Items',
      'Billable Items', 'Visit Description', 'Total Price', 'Total Discount Amount',
      'Total Net Price', 'INCENTIVE_GROUP', 'discountPrice', 'sDisPayable', 'userSDis', 'Visit Date Time'
    ];

    let dataSource;
    switch (activeTab) {
      case 'matched':
        dataSource = matchedData.filter(doc => doc.status === 'matched');
        break;
      case 'unmatched':
        dataSource = matchedData.filter(doc => doc.status === 'unmatched');
        break;
      case 'unmatchedDoctor':
        dataSource = unmatchedDoctorData;
        break;
      case 'self':
        dataSource = selfData;
        break;
      case 'empty':
        dataSource = emptyData;
        break;
      case 'delayCashier':
  dataSource = delayByCashierData;
  break;
case 'delayProToDoctor':
  dataSource = delayByProToDoctorData;
  break;

      default:
        dataSource = [];
    }

    const options = {};
    columns.forEach(col => {
      const values = [...new Set(dataSource.map(doc => doc[col] || ''))]
        .filter(val => val !== '' && val !== null && val !== undefined)
        .sort();
      options[col] = values.map(val => ({ value: val, selected: true }));
    });
    setFilterOptions(options);
  };

  updateFilterOptions();
}, [
  activeTab,
  matchedData,
  unmatchedDoctorData,
  selfData,
  emptyData,
  doctorConfirmationPendingData // Add this for reactivity
]);
// Dependencies are local state

  const filterData = () => {
  let data;
  if (activeTab === 'matched') {
    data = matchedData.filter(doc => doc.status === 'matched');
  } else if (activeTab === 'unmatched') {
    data = matchedData.filter(doc => doc.status === 'unmatched');
  } else if (activeTab === 'unmatchedDoctor') {
    data = unmatchedDoctorData;
  } else if (activeTab === 'self') {
    data = selfData;
  } else if (activeTab === 'empty') {
    data = emptyData;
  } else if (activeTab === 'delayCashier') {
  data = delayByCashierData;
} else if (activeTab === 'delayProToDoctor') {
  data = delayByProToDoctorData;
} else {
  data = [];
}

  return data
    .filter(doc => {
      if (Object.keys(filters).length === 0) return true;
      return Object.keys(filters).every(col => {
        const filterValues = filters[col];
        if (!filterValues || filterValues.length === 0) return false;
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

const handleRefDoctorChange = (id, value) => {
  setEditedRefDoctors(prev => ({ ...prev, [id]: value }));
};

  const handleFilterClick = (column) => {
    setSelectedColumn(column);
    setShowFilterPopup(true);
    setSearchTerm(''); // Reset search term when opening popup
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

    // Filter options based on search term
    const filteredOptions = options.filter(opt =>
      opt.value.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFilterPopup(false)}>
        <div className="bg-white p-4 rounded-lg shadow-lg w-1/3 min-w-[300px] max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Filter by {selectedColumn}</h3>
            <button onClick={() => setShowFilterPopup(false)} className="text-gray-500 hover:text-gray-700">
              <X className="w-6 h-6" />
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
          <button onClick={handleApplyFilter} className="mt-4 px-4 py-2 bg-black text-white rounded">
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

  const renderTabs = () => (
  <div className="w-full overflow-x-auto scrollbar-hide mb-8">
    <div className="flex whitespace-nowrap gap-2 mb-4 min-w-max">
      <button onClick={() => setActiveTab('matched')} className={getTabClass('matched')}>
        Matched ({matchedCount})
      </button>
      <button onClick={() => setActiveTab('unmatched')} className={getTabClass('unmatched')}>
        Unmatched Items ({partialCount})
      </button>
      <button onClick={() => setActiveTab('unmatchedDoctor')} className={getTabClass('unmatchedDoctor')}>
        Unmatched Doctor ({unmatchedDoctorCount})
      </button>
      <button onClick={() => setActiveTab('self')} className={getTabClass('self')}>
        SELF ({selfCount})
      </button>
      <button onClick={() => setActiveTab('empty')} className={getTabClass('empty')}>
        Empty Referring Doctor ({emptyCount})
      </button>
      <button onClick={() => setActiveTab('delayCashier')} className={getTabClass('delayCashier')}>
        Delay: Cashier Handover
      </button>
      <button onClick={() => setActiveTab('delayProToDoctor')} className={getTabClass('delayProToDoctor')}>
        Delay: PRO to Doctor
      </button>

      {(activeTab === 'unmatched' || activeTab === 'unmatchedDoctor') && (
        <button
          onClick={downloadUnmatchedSummary}
          className="flex items-center px-4 py-2 rounded bg-black text-white hover:bg-black ml-2"
        >
          <Download className="w-4 h-4 mr-2" />
          Download Unmatched Doctors & Billable Items
        </button>
      )}
    </div>
  </div>
);



  const getTabClass = (tab) =>
    `px-4 py-2 rounded ${activeTab === tab ? 'bg-gray-700 text-white' : 'bg-gray-300'}`;

  const handlePROChange = (docId, proName) => {
    setSelectedPRO(prev => ({ ...prev, [docId]: proName }));
  };

  const handleApplyPROToFiltered = async (proName) => {
    if (!proName) {
      alert('Please select a PRO');
      return;
    }
    const referringDoctors = filters['Referring Doctor'] || [];
    if (activeTab === 'matched' && referringDoctors.length > 0) {
      const batch = writeBatch(db);
      let updatedCount = 0;
      referringDoctors.forEach(filteredDoctor => {
        const filteredDocs = filterData().filter(doc => doc['Referring Doctor'] === filteredDoctor);
        filteredDocs.forEach(doc => {
          batch.update(docRef(db, 'matched', doc.id), {
            PRO: proName,
            approved: false,
            sDisAddedAt: new Date().toISOString(),
          });
          setSelectedPRO(prev => ({ ...prev, [doc.id]: proName }));
          updatedCount++;
        });
      });
      await batch.commit();
      alert(`PRO ${proName} applied to ${updatedCount} records across ${referringDoctors.length} doctors`);
    } else {
      alert('Please filter by at least one Referring Doctor in the matched tab');
    }
  };

  const handleSaveSDis = async (doc) => {
    const userSDis = parseFloat(editing[doc.id]);
    if (isNaN(userSDis)) {
      alert('Enter valid S. Dis');
      return;
    }
    const proName = selectedPRO[doc.id];
    if (!proName) {
      await updateDoc(docRef(db, 'matched', doc.id), {
        userSDis,
        sDisAdded: true,
        approved: false,
        sDisAddedAt: new Date().toISOString(),
        sDisAddedByName: currentUserInfo.name,
        sDisAddedByUid: currentUserInfo.uid,
      });
      alert('S. Dis saved, pending admin approval');
    } else {
      await updateDoc(docRef(db, 'matched', doc.id), {
        userSDis,
        sDisAdded: true,
        approved: false,
        sDisAddedAt: new Date().toISOString(),
        PRO: proName,
      });
      alert('S. Dis and PRO saved, pending admin approval');
    }
  };

  const handleSaveRefDoctor = async (doc) => {
    console.log("doc", doc)
  const newName = editedRefDoctors[doc.id];
  if (!newName || newName === doc['Referring Doctor']) return;

  try {
    const ref = docRef(db, 'empty', doc.id); // Fix naming conflict
    await updateDoc(ref, {
      'Referring Doctor_new': newName,
      require_approval: true,
       referringDoctorNameAddedByName: currentUserInfo.name,
        referringDoctorNameAddedByUid: currentUserInfo.uid,
    });
    // Optionally show a success message or toast
    alert("referring doctor added")
  } catch (error) {
    console.error('Error updating referring doctor:', error);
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
    const day = String(datePart.getDate()).padStart(2, '0');
    const month = String(datePart.getMonth() + 1).padStart(2, '0');
    const year = datePart.getFullYear();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    const time = `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
    return `${day}/${month}/${year}, ${time}`;
  };

  const renderTable = () => {
    const filtered = filterData();
    const columns = [
      { key: '#', label: 'Sr.No' },
      // { key: 'Patient ID', label: 'Patient ID' },
      { key: 'Patient Name', label: 'Patient Name' },
      { key: 'Referring Doctor', label: 'Referring Doctor' },
      { key: 'Doctor', label: 'Doctor' },
      { key: 'PRO', label: 'PRO Name' },
      { key: 'Notes', label: 'Notes' },
      { key: 'RMP', label: 'RMP' },
      { key: 'Items', label: 'Items' },
      { key: 'Billable Items', label: 'Billable Items' },
      { key: 'Visit Description', label: 'Procedure' },
      { key: 'Total Price', label: 'Price' },
      { key: 'Total Discount Amount', label: 'Dis' },
      { key: 'Total Net Price', label: 'Net' },
      { key: 'INCENTIVE_GROUP', label: 'Doctor Group' },
      { key: 'discountPrice', label: 'S. Dis Master' },
      { key: 'sDisPayable', label: 'S. Dis Payable' },
      { key: 'userSDis', label: 'Adjustment' },
      { key: 'difference', label: 'New Payable' },
      { key: 'status', label: 'Status' },
      { key: 'Visit Date Time', label: 'Date' },
      { key: 'action', label: 'Action' },
    ];

    return (
      <div className="overflow-auto max-h-[600px] border rounded text-xs relative">
        <table className="min-w-full border">
          <thead className="bg-gray-300 sticky top-0 text-sm ">
  <tr>
    {columns.map(col => (
      <th key={col.key} className="border px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="truncate font-medium">{col.label}</span>
          {col.key !== 'action' && (
            <Filter
              className="w-3 h-3 cursor-pointer text-gray-500 hover:text-gray-700 ml-2"
              onClick={() => handleFilterClick(col.key)}
            />
          )}
        </div>
      </th>
    ))}
  </tr>
</thead>

          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="21" className="text-center py-4 text-gray-500">
                  No data in this category.
                </td>
              </tr>
            ) : (
              filtered.map((doc) => {
                const serialNo = doc['#'] || '-';
                const items = doc.discountDetails || [];
                const userSDis = editing[doc.id] ?? doc.userSDis ?? '';
                const sDisPayable = doc.sDisPayable ?? 0;
                const approved = doc.approved ?? false;
                const difference = approved ? (doc.userSDis || 0) + sDisPayable : sDisPayable;
                const date = doc['Visit Date Time'] ? excelDateToString(doc['Visit Date Time']) : '';
                const status = doc.status || '-';

                return (
                  <tr key={doc.id}>
                    <td className="border px-2 py-1">{serialNo}</td>
                    {/* <td className="border px-2 py-1">{doc['Patient ID']}</td> */}
                    <td className="border px-2 py-1">{doc['Patient Name']}</td>
                    <td className="border px-2 py-1">
  {activeTab === 'empty' ? (
    <input
      type="text"
      value={editedRefDoctors[doc.id] ?? doc['Referring Doctor'] ?? ''}
      onChange={(e) => handleRefDoctorChange(doc.id, e.target.value)}
      className="w-40 border rounded px-2 py-1 text-xs"
    />
  ) : (
    doc['Referring Doctor'] || '-'
  )}
</td>

                    <td className="border px-2 py-1">{doc['Doctor']}</td>
                    <td className="border px-2 py-1">
                      {activeTab === 'matched'  ? (
                        doc.approved ? (
                          doc['PRO'] || '-'
                        ) : (
                          <select
                            value={selectedPRO[doc.id] || doc['PRO'] || ''}
                            onChange={(e) => handlePROChange(doc.id, e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-2 py-1 text-xs mt-1 focus:outline-none focus:ring-1 focus:ring-black bg-white"
                          >
                            <option value="">Select PRO</option>
                            {proNames.map((pro, idx) => (
                              <option key={idx} value={pro}>{pro}</option>
                            ))}
                          </select>
                        )
                      ) : (
                        doc['PRO'] || '-'
                      )}
                    </td>
                    <td className="border px-2 py-1">{doc['Notes'] || '-'}</td>
                    <td className="border px-2 py-1">{doc['RMP'] || '-'}</td>
                    <td className="border px-2 py-1">{items.length}</td>
                    <td className="border px-2 py-1">{doc['Billable Items']}</td>
                    <td className="border px-2 py-1">{doc['Visit Description']}</td>
                    <td className="border px-2 py-1">{doc['Total Price']}</td>
                    <td className="border px-2 py-1">{doc['Total Discount Amount']}</td>
                    <td className="border px-2 py-1">{doc['Total Net Price']}</td>
                    <td className="border px-2 py-1">{doc['INCENTIVE_GROUP']}</td>
                    <td className="border px-2 py-1">{doc.discountPrice === null ? '0' : doc.discountPrice}</td>
                    <td className="border px-2 py-1">{doc.sDisPayable === null ? 'N/A' : doc.sDisPayable}</td>
                    {activeTab === 'matched' ||activeTab === 'delayCashier' || activeTab ==='delayProToDoctor' ? (
                       <>
    <td className="border px-2 py-1">
      <input
        type="number"
        value={userSDis}
        onChange={(e) => handleInputChange(doc.id, e.target.value)}
        className="w-20 border rounded px-1 py-0.5"
      />
    </td>
    <td className="border px-2 py-1">{difference}</td>
    <td className="border px-2 py-1">{''}</td>
    <td className="border px-2 py-1">{date}</td>
    <td className="border px-2 py-1">
      {activeTab === 'matched' ? (
        <button
          onClick={() => handleSaveSDis(doc)}
          className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-black"
        >
          Save
        </button>
      ) : (
        '-' // or leave empty string '' if you prefer
      )}
    </td>
  </>
                    ) : (
                      <>
                        <td className="border px-2 py-1">-</td>
                        <td className="border px-2 py-1">-</td>
                        <td className="border px-2 py-1">{status}</td>
                        <td className="border px-2 py-1">{date}</td>
                        <td className="border px-2 py-1">{activeTab === 'empty' ? (
    <button
      onClick={() => handleSaveRefDoctor(doc)}
      className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-blue-700"
    >
      Save
    </button>
  ) : (
    '-' // or leave empty string '' if you prefer
  )}</td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="p-4">
  <div className="flex items-center justify-between mb-10">
    <h2 className="text-lg font-bold">Doctor Matching & Discount Processor</h2>
    <button
      onClick={runDoctorAndDiscountUpdate}
      disabled={loading}
      className={`px-4 py-2 rounded ${loading ? 'bg-gray-400' : 'bg-black hover:bg-black'} text-white`}
    >
      {loading ? 'Processing...' : 'Process Data'}
    </button>
  </div>

  {/* Optional dropdown (if you plan to use it again later) */}
  {/* {activeTab === 'matched' && (
    <select
      onChange={(e) => handleApplyPROToFiltered(e.target.value)}
      className="border rounded px-2 py-1 text-xs mb-4"
    >
      <option value="">Apply PRO to Filtered Doctors</option>
      {proNames.map((pro, idx) => (
        <option key={idx} value={pro}>{pro}</option>
      ))}
    </select>
  )} */}

  {renderTabs()}
  {loading ? <p>Loading...</p> : renderTable()}
  {renderFilterPopup()}
</div>

  );
};

export default DoctorMatcher;