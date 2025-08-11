import React, { useState, useEffect } from 'react';
import { auth, db } from '../../Firebase/firebase';
import {
  collection,
  query,
  getDocs,
  writeBatch,
  doc,
  limit,
  updateDoc,
  doc as docRef,
  getDoc,
  where,
  setDoc,
  orderBy,
  documentId
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { Download, Filter, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import Select from 'react-select';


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
  const [selectedMapping, setSelectedMapping] = useState({});
const [specialDiscountItems, setSpecialDiscountItems] = useState([]);
const [newEntryModalDoc, setNewEntryModalDoc] = useState(null); // for modal
const [modalities, setModalities] = useState([]);
  const [selectedModality, setSelectedModality] = useState("");
  const [uniqueId, setUniqueId] = useState("");
  const [doctorMasterList, setDoctorMasterList] = useState([]);
const [selectedDoctorMapping, setSelectedDoctorMapping] = useState({});
const [addDoctorModalOpen, setAddDoctorModalOpen] = useState(false);
const [newDoctorData, setNewDoctorData] = useState({});
const [startDate, setStartDate] = useState('');
const [endDate, setEndDate] = useState('');

const [flaggedCount, setFlaggedCount] = useState(0);
const [flaggedData, setFlaggedData] = useState([]);

const [editedRMP, setEditedRMP] = useState({});
const [editedPRO, setEditedPRO] = useState({});



const [visibleCount, setVisibleCount] = useState(20);
useEffect(() => {
  setVisibleCount(20);
}, [activeTab, filters, startDate, endDate]);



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
  const fetchDoctorMaster = async () => {
    const q = query(
      collection(db, 'DoctorMaster'),
      where('require_approval', '==', false)
    );

    const snapshot = await getDocs(q);

    // Include docs where require_approval doesn't exist
    const allDocs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Fetch other docs (those with no require_approval field)
    const fullSnapshot = await getDocs(collection(db, 'DoctorMaster'));
    const missingApprovalDocs = fullSnapshot.docs
      .filter(doc => doc.data().require_approval === undefined)
      .map(doc => ({ id: doc.id, ...doc.data() }));

    // Combine both lists
    setDoctorMasterList([...allDocs, ...missingApprovalDocs]);
  };

  fetchDoctorMaster();
}, []);

 const fetchAllData = async () => {
      try {
        setLoading(true);

        const uploadsSnapshot = await getDocs(collection(db, 'uploads'));
        const allData = uploadsSnapshot.docs.map(doc => {
  const data = doc.data();
  return {
    id: doc.id,
    ...data,
    'Visit Date Time': data['Visit Date Time'] ? excelDateToString(data['Visit Date Time']) : ''
  };
});


        // Separate data based on processedStatus
        const matchedRecords = allData.filter(doc => doc.processedStatus === 'matched');
        const unmatchedDoctorRecords = allData.filter(doc => doc.processedStatus === 'unmatchedDoctor');
        const selfRecords = allData.filter(doc => doc.processedStatus === 'self');
        const emptyRecords = allData.filter(doc => doc.processedStatus === 'empty');
        const flaggedRecords = allData.filter(doc => doc.processedStatus === 'flagged');


        let fullyMatchedWithDiscount = 0;
        let fullyMatchedDiscountNull = 0;
        let unmatchedInMatched = 0;
        const matchedResult = [];

        // Delay tab data
        const matchedDelayCashier = [];
        const matchedDelayProToDoctor = [];
        const now = new Date();

        matchedRecords.forEach(doc => {
          const items = doc.discountDetails || [];

          // --- Existing logic for matched/unmatched discount
          if (doc.discountStatus === 'unmatched' || items.length === 0) {
            unmatchedInMatched++;
            matchedResult.push({ ...doc, status: 'unmatched' });
          } else {
            if (doc.discountPrice === null) {
              fullyMatchedDiscountNull++;
            } else {
              fullyMatchedWithDiscount++;
            }
            matchedResult.push({ ...doc, status: 'matched' });
          }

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
        console.log(`🗂️ Total Records in uploads: ${allData.length}`);
        console.log(`✅ Fully Matched (Discount Found): ${fullyMatchedWithDiscount}`);
        console.log(`⚠️ Fully Matched (Discount NULL at Doc Level): ${fullyMatchedDiscountNull}`);
        console.log(`❌ Unmatched (No discountDetails): ${unmatchedInMatched}`);
        console.log("Cashier Delay JSON:", JSON.stringify(matchedDelayCashier, null, 2));
        console.log("PRO to Doctor Delay JSON:", JSON.stringify(matchedDelayProToDoctor, null, 2));
        console.log('=====================================');

        setMatchedData(matchedResult);
        setMatchedCount(fullyMatchedWithDiscount + fullyMatchedDiscountNull);
        setPartialCount(unmatchedInMatched);
        setDoctorUnmatchedData(unmatchedDoctorRecords);
        setUnmatchedDoctorCount(unmatchedDoctorRecords.length);
        setSelfData(selfRecords);
        setSelfCount(selfRecords.length);
        setEmptyData(emptyRecords);
        setEmptyCount(emptyRecords.length);

        // NEW STATE SETTERS for Delay tabs
        setDelayByCashierData(matchedDelayCashier);
        setDelayByProToDoctorData(matchedDelayProToDoctor);

        setFlaggedData(flaggedRecords);
setFlaggedCount(flaggedRecords.length);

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
              dataSource = unmatchedDoctorRecords;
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
              case 'flagged':
  dataSource = flaggedRecords;
  break;
            default:
              dataSource = [];
          }

          columns.forEach(col => {
  const values = [...new Set(dataSource.map(doc => doc[col] || ''))]
    .filter(val => val !== '' && val !== null && val !== undefined)
    .sort();

  options[col] = values.map(val => ({
    value: col === 'Visit Date Time' ? excelDateToString(val) : val,
    selected: true
  }));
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

// console.log("doctor master list", doctorMasterList)
const handleDoctorMappingChange = (docId, selectedValue) => {
  setSelectedDoctorMapping(prev => ({ ...prev, [docId]: selectedValue }));
};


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

  // Updated function to work with single collection
  const handleFetchDoctorMappings = async () => {
    try {
      setLoading(true);

      const uploadSnapshot = await getDocs(
        query(collection(db, 'uploads'))
      );

      const doctorSnapshot = await getDocs(collection(db, 'DoctorMaster'));

const doctorList = doctorSnapshot.docs
  .map((doc) => doc.data())
  .filter((doc) => doc.require_approval !== true);

      const doctorMap = new Map();
      doctorList.forEach((docData) => {
        const drName = getField(docData, 'DR.NAME');
        if (drName) {
          doctorMap.set(cleanName(drName), docData);
        }
      });

      let matchedCount = 0;
      let notMatchedCount = 0;
      let emptyCount = 0;
      let selfCount = 0;
      let flaggedCount = 0;

      console.log('--- Processing uploads (excluding already processed) ---');

      const now = new Date().toISOString();
      const batch = writeBatch(db);

      for (const uploadDoc of uploadSnapshot.docs) {
        const uploadData = uploadDoc.data();

        // Skip if already processed
        if (uploadData.matched == true) continue;

         const {
    'Total Price': totalPrice,
    'Total Net Price': netPrice,
    'Total Discount Amount': discount,
    'Total Payment Received': payment,
  } = uploadData;

  const allZero = [totalPrice, netPrice, discount, payment].every(val => Number(val) === 0);

  if (allZero) {
    // Flagged record
    batch.update(doc(db, 'uploads', uploadDoc.id), {
      processedStatus: 'flagged',
      flaggedAt: now,
      matched: false,
      reason: 'All financials zero',
    });
    flaggedCount++;
    continue;
  }

        const referringDoctor = uploadData['Referring Doctor'];
        const notes = uploadData['Notes'];

        if (!referringDoctor || referringDoctor.trim() === '') {
          // Empty Referring Doctor
          batch.update(doc(db, 'uploads', uploadDoc.id), {
            processedStatus: 'empty',
            matched: false,
            reason: 'Empty Referring Doctor',
            emptyAddedAt: now,
          });
          emptyCount++;
          continue;
        }

        const cleanRefDoctor = cleanName(referringDoctor);

        if (cleanRefDoctor === 'self') {
          // SELF referring doctor
          const { RMP, PRO } = extractRmpAndProFromNotes(notes);

          batch.update(doc(db, 'uploads', uploadDoc.id), {
            processedStatus: 'self',
            matched: true,
            reason: 'SELF',
            selfAddedAt: now,
            //RMPName: '',
            //PRO: '',
          });
          selfCount++;
          continue;
        }

        const doctorInfo = doctorMap.get(cleanRefDoctor);

        if (doctorInfo) {
          // Doctor matched
          const proFromNotes = extractProFromNotes(notes);

          batch.update(doc(db, 'uploads', uploadDoc.id), {
            
            processedStatus: 'matched',
            matched: true,
            Doctor: referringDoctor,
            PRO: getField(doctorInfo, 'PRESENT PRO') || 'NA',
            INCENTIVE_GROUP: getField(doctorInfo, 'INCENTIVE GROUP') || null,
            INCENTIVE_CYCLE: getField(doctorInfo, 'INCENTIVE CYCLE') || null,
            PRESENT_PRO: getField(doctorInfo, 'PRESENT PRO') || null,
            OLD_PRO: getField(doctorInfo, 'OLD PRO') || null,
            CONFIRMATION: getField(doctorInfo, 'CONFIRMATION') || null,
            UniqueId: getField(doctorInfo, 'UniqueId') || null,
            matchedAt: now,
          });
          matchedCount++;
        } else {
          // Doctor not found
          batch.update(doc(db, 'uploads', uploadDoc.id), {
            processedStatus: 'unmatchedDoctor',
            matched: false,
            reason: 'No Match Found',
            unmatchedAt: now,
          });
          notMatchedCount++;
        }
      }

      await batch.commit();

      console.log('============================');
      console.log(`✅ Matched: ${matchedCount}`);
      console.log(`❌ Not Matched: ${notMatchedCount}`);
      console.log(`🚫 Empty: ${emptyCount}`);
      console.log(`🤝 SELF: ${selfCount}`);
      console.log(`🚩 Flagged (zero values): ${flaggedCount}`);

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

  // Updated function to work with single collection
  const handleAddDiscountPrices = async () => {
    try {
      setLoading(true);

      // Only get matched records from uploads
      const uploadsSnapshot = await getDocs(
        query(collection(db, 'uploads'), where('processedStatus', '==', 'matched'))
      );
      const discountSnapshot = await getDocs(collection(db, 'specialDiscountMaster'));

const discountList = discountSnapshot.docs
  .map(doc => ({ id: doc.id, ...doc.data() }))
  .filter(item => item.require_approval !== true);


      let totalProcessed = 0;
      let fullyMatchedAndUpdated = 0;
      let fullyMatchedDiscountNull = 0;
      let partialMatches = [];
      let fullyUnmatched = [];
      const alreadyMatchedIds = [];
      let skippedDueToEmptyBillable = 0;
      let skippedEmptyIds = [];

      const batch = writeBatch(db);

      for (const uploadDoc of uploadsSnapshot.docs) {
        const uploadData = uploadDoc.data();
        totalProcessed++;

        const already = uploadData.discountPrice != null;

        // Allow rerun if discountPrice === null (try fetching again)
        if (!INCLUDE_ALREADY_MATCHED_FOR_DISCOUNT && already && uploadData.discountPrice !== 0) {
          alreadyMatchedIds.push(uploadDoc.id);
          continue; // Skip already processed fully matched cases
        }

        const group = uploadData.INCENTIVE_GROUP || '';
        const billableItemsRaw = uploadData['Billable Items'];
        const billableItemsArray = billableItemsRaw
          ? billableItemsRaw.split(',').map(item => item.trim()).filter(item => item.length > 0)
          : [];

        if (billableItemsArray.length === 0) {
          skippedDueToEmptyBillable++;
          skippedEmptyIds.push(uploadDoc.id);
          console.log(`⏩ Skipping DocID: ${uploadDoc.id} because Billable Items is empty`);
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
          const totalDiscountAmountInMatched = parseFloat(uploadData['Total Discount Amount']) || 0;
          const sDisPayable = totalDiscountPrice - totalDiscountAmountInMatched;

          if (totalDiscountPrice === 0) {
            fullyMatchedDiscountNull++;
            console.log(`⚠️ Discount NULL but all items matched. DocID: ${uploadDoc.id}`);

            // Mark as unmatched discount
            batch.update(doc(db, 'uploads', uploadDoc.id), {
              discountStatus: 'matched',
              unitPrice: totalUnitPrice,
              discountPrice: null,
              sDisPayable: sDisPayable,
              discountGroupUsed: group,
              discountDetails: perItemDetails,
              discountPriceMatchedAt: new Date().toISOString(),
            });
          } else {
            fullyMatchedAndUpdated++;

            // Mark as matched discount
            batch.update(doc(db, 'uploads', uploadDoc.id), {
              discountStatus: 'matched',
              unitPrice: totalUnitPrice,
              discountPrice: totalDiscountPrice,
              sDisPayable: sDisPayable,
              discountGroupUsed: group,
              discountDetails: perItemDetails,
              discountPriceMatchedAt: new Date().toISOString(),
            });
          }

        } else if (foundItems.length === 0) {
          // Fully unmatched
          fullyUnmatched.push({
            id: uploadDoc.id,
            missingItems: billableItemsArray // All items are missing in fully unmatched
          });

          batch.update(doc(db, 'uploads', uploadDoc.id), {
            discountStatus: 'unmatched',
            missingItems: billableItemsArray,
            discountPriceMatchedAt: new Date().toISOString(),
          });

        } else {
          // Partial match
          partialMatches.push({
            id: uploadDoc.id,
            foundItems,
            missingItems
          });

          batch.update(doc(db, 'uploads', uploadDoc.id), {
            discountStatus: 'unmatched',
            foundItems: foundItems,
            missingItems: missingItems,
            discountPriceMatchedAt: new Date().toISOString(),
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
      fetchAllData()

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
      .filter(doc => doc.discountStatus === 'unmatched')
      .map(doc => doc['Billable Items']))
    ].filter(Boolean);

    const itemsSheet = XLSX.utils.json_to_sheet(uniqueItems.map(item => ({ "Billable Item": item })));
    XLSX.utils.book_append_sheet(workbook, itemsSheet, 'Unmatched Billable Items');

    // 3️⃣ Download the combined workbook
    XLSX.writeFile(workbook, 'Unmatched_Doctors_and_Billable_Items.xlsx');
  };
//comment this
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

 

  // Updated to fetch all data from uploads collection only
  useEffect(() => {
    

    fetchAllData();
  }, []);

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



const filterData = () => {
  let data;

  // Choose dataset based on activeTab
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
  } else if (activeTab === 'flagged') {
    data = flaggedData;
  } else {
    data = [];
  }

  // Utility: Parse "DD/MM/YYYY" to "YYYY-MM-DD"
  const formatDDMMYYYYtoYYYYMMDD = (str) => {
    const [day, month, year] = str.split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  };

  // Filter by date range
  if (startDate || endDate) {
    data = data.filter(doc => {
      const rawDate = doc['Visit Date Time']; // e.g. "02/08/2025"
      if (!rawDate) return false;

      const formattedVisitDate = formatDDMMYYYYtoYYYYMMDD(rawDate);

      if (startDate && formattedVisitDate < startDate) return false;
      if (endDate && formattedVisitDate > endDate) return false;

      return true;
    });
  }

  // Filter by column filters
  const filteredData = data.filter(doc => {
    if (Object.keys(filters).length === 0) return true;
    return Object.keys(filters).every(col => {
      const filterValues = filters[col];
      if (!filterValues || filterValues.length === 0) return false;
      const value = doc[col] || '';
      return filterValues.includes(value);
    });
  });

  // Improved sorting - handle undefined/null # values better
   // Sort by Visit Date Time (latest to oldest)
  return filteredData.sort((a, b) => {
    const parseDate = (str) => {
      if (!str) return 0;
      const [day, month, year] = str.split('/');
      return new Date(`${year}-${month}-${day}`).getTime();
    };

    const dateA = parseDate(a['Visit Date Time']);
    const dateB = parseDate(b['Visit Date Time']);

    return dateB - dateA; // Descending (latest first)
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

  useEffect(() => {
  if (activeTab === 'unmatched') {
    const fetchSpecialDiscountItems = async () => {
      const snapshot = await getDocs(collection(db, 'specialDiscountMaster'));

      const items = snapshot.docs
        .map(doc => doc.data())
        .filter(item =>
          item.require_approval === false || item.require_approval === undefined
        );

      setSpecialDiscountItems(items);
    };

    fetchSpecialDiscountItems();
  }
}, [activeTab]);



const handleUnmatchedMappingChange = (docId, value) => {
  setSelectedMapping((prev) => ({
    ...prev,
    [docId]: value,
  }));
};

const openAddNewModal = (doc) => {
  setNewEntryModalDoc(doc);
};

const handleAddNewBillableItem = async (e, doc) => {
  e.preventDefault();

  const form = e.target;
  const formData = new FormData(form);

  const newId = formData.get('UniqueId')?.trim();
  const name = formData.get('Name')?.trim();

  if (!newId || !name) {
    alert('Please fill out all required fields.');
    return;
  }

  const ref = docRef(db, 'specialDiscountMaster', newId);
  const snapshot = await getDoc(ref);

  if (snapshot.exists()) {
    alert('A document with this ID already exists.');
    return;
  }

  // Build the new document data from all input fields
  const data = {
    require_approval: true,
  };

  for (const [key, value] of formData.entries()) {
    if (key !== 'submit') {
      data[key] = value.trim();
    }
  }

  // Save to Firestore
  await setDoc(ref, data);

  alert('✅ New item added for approval');
  setNewEntryModalDoc(null);
};



const handleApplyMapping = async (unmatchedDoc) => {
  const mappedName = selectedMapping[unmatchedDoc.id]; // e.g., "Cut Biopsy"
  if (!mappedName) {
    alert("Please select a mapping item.");
    return;
  }

  // Step 1: Fetch matching template doc from specialDiscountMaster
  const templateQuery = query(
    collection(db, "specialDiscountMaster"),
    where("UniqueId", "==", mappedName)
  );
  const templateSnap = await getDocs(templateQuery);

  if (templateSnap.empty) {
    alert(`Template "${mappedName}" not found in specialDiscountMaster.`);
    return;
  }

  const templateDoc = templateSnap.docs[0].data();
  const prefix = templateDoc.UniqueId?.split("_")[0]; // e.g., "cut"

  if (!prefix) {
    alert("Invalid UniqueId prefix in template.");
    return;
  }

  // Step 2: Fetch all docs to determine new ID
  const allDocsSnap = await getDocs(collection(db, "specialDiscountMaster"));
  const matchingIds = allDocsSnap.docs
    .map((d) => d.id)
    .filter((id) => id.startsWith(prefix + "_"))
    .map((id) => Number(id.split("_")[1]))
    .filter((num) => !isNaN(num));

  const nextNumber = matchingIds.length > 0 ? Math.max(...matchingIds) + 1 : 1;
  const newId = `${prefix}_${nextNumber}`;

  // Step 3: Clone and override required fields
  const newDocData = {
    ...templateDoc,
    Name: unmatchedDoc["Billable Items"],
    UniqueId: newId,
    require_approval: true,
  };

  // Step 4: Save new document
  const newDocRef = doc(db, "specialDiscountMaster", newId);
  await setDoc(newDocRef, newDocData);

  alert(`✅ New mapping "${unmatchedDoc["Billable Items"]}" created as "${newId}"`);
};

useEffect(() => {
    const fetchModalities = async () => {
      const snap = await getDocs(collection(db, "specialDiscountMaster"));
      const uniqueModalities = new Set();
      snap.forEach(doc => {
        const item = doc.data();
        if (item["Modalties"]) uniqueModalities.add(item["Modalties"].toLowerCase());
      });
      setModalities([...uniqueModalities]);
    };

    fetchModalities();
  }, []);

 const handleModalityChange = async (e) => {
  const modality = e.target.value;
  setSelectedModality(modality);

  const prefix = modality.toUpperCase(); // ensure consistency in casing
  const allDocsSnap = await getDocs(collection(db, "specialDiscountMaster"));

  const matchingIds = allDocsSnap.docs
    .map((d) => d.id)
    .filter((id) => id.toUpperCase().startsWith(prefix + "_"))
    .map((id) => Number(id.split("_")[1]))
    .filter((num) => !isNaN(num));

  const nextNumber = matchingIds.length > 0 ? Math.max(...matchingIds) + 1 : 1;
  const newId = `${prefix}_${nextNumber}`;

  setUniqueId(newId);
};

const handleApplyDoctorMapping = async (doc) => {
  console.log("doc",doc)
  const selectedDoctorId = selectedDoctorMapping[doc.id];
  if (!selectedDoctorId) {
    alert("Please select a doctor.");
    return;
  }

  const selectedDoctor = doctorMasterList.find(
    (d) => d.UniqueId === selectedDoctorId
  );

  if (!selectedDoctor) {
    alert("Selected doctor not found.");
    return;
  }

  try {
    // Fetch all documents to determine next dr_X ID
    const allDocsSnapshot = await getDocs(collection(db, "DoctorMaster"));
    let maxNumber = 0;

    allDocsSnapshot.forEach((doc) => {
      const parts = doc.id.split("_");
      if (parts.length === 2 && !isNaN(parts[1])) {
        maxNumber = Math.max(maxNumber, parseInt(parts[1]));
      }
    });

    const newId = `dr_${maxNumber + 1}`;

    const newDocData = {
      ...selectedDoctor,
      UniqueId: newId,
      id: newId,
      ["DR.NAME  "]: doc["Referring Doctor"], // doctor name from the unmatched row
      require_approval: true,
    };

    await setDoc(docRef(db, "DoctorMaster", newId), newDocData);

    alert("Doctor mapped and added successfully.");
  } catch (error) {
    console.error("Error mapping doctor:", error);
    alert("Error while mapping doctor.");
  }
};

const openAddNewDoctorModal = async (row) => {
  try {
    const allDocsSnapshot = await getDocs(collection(db, "DoctorMaster"));
    let maxNumber = 0;

    allDocsSnapshot.forEach((doc) => {
      const parts = doc.id.split("_");
      if (parts.length === 2 && !isNaN(parts[1])) {
        maxNumber = Math.max(maxNumber, parseInt(parts[1]));
      }
    });

    const newId = `dr_${maxNumber + 1}`;

    setNewDoctorData({
      LOCATION: "",
      UniqueId: newId,
      "DR.NAME  ": row["Referring Doctor"], // from unmatched row
      "DR. NAME CODE": "",
      "HOSPITAL NAME": "",
      "DEGREE": "",
      "CONTACT NO": "",
      "OLD PRO": "",
      "PRESENT PRO": "",
      "INCENTIVE GROUP": "",
      "CONVERSION INCENTIVE GROUP": "",
      "INCENTIVE CYCLE": "",
      "CONFIRMATION": "",
      "VERIFIED": "",
      "TARGET INVESTIGATION": "",
      require_approval: true,
    });

    setAddDoctorModalOpen(true);
  } catch (error) {
    console.error("Error opening Add Doctor modal:", error);
    alert("Could not open modal.");
  }
};

const handleSubmitNewDoctor = async () => {
  try {
    const docRef = doc(db, "DoctorMaster", newDoctorData.UniqueId);
    await setDoc(docRef, newDoctorData);
    alert("Doctor added successfully for approval.");
    setAddDoctorModalOpen(false);
    setNewDoctorData({});
  } catch (err) {
    console.error("Error saving doctor:", err);
    alert("Failed to add doctor.");
  }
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
        <button onClick={() => setActiveTab('flagged')} className={getTabClass('flagged')}>
  Flagged Items ({flaggedCount})
</button>

       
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
        const filteredDocs = filterData().filter(
          doc =>
            doc['Referring Doctor'] === filteredDoctor &&
            doc.processedStatus === 'matched'
        );

        filteredDocs.forEach(doc => {
          const docRefPath = docRef(db, 'uploads', doc.id); // Correct collection
          batch.update(docRefPath, {
            PRO: proName,
            approved: false,
            sDisAddedAt: new Date().toISOString(),
          });
          setSelectedPRO(prev => ({ ...prev, [doc.id]: proName }));
          updatedCount++;
        });
      });

      try {
        await batch.commit();
        alert(`PRO ${proName} applied to ${updatedCount} records across ${referringDoctors.length} doctors`);
      } catch (err) {
        console.error('Batch update error:', err);
        alert('Failed to apply PRO. See console for details.');
      }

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

    // Debug check for safety
    if (doc.processedStatus !== 'matched') {
      console.warn(`⚠️ Document ${doc.id} has processedStatus "${doc.processedStatus}", expected "matched"`);
    }

    const proName = selectedPRO[doc.id];
    const updatePayload = {
      userSDis,
      sDisAdded: true,
      approved: false,
      sDisAddedAt: new Date().toISOString(),
      sDisAddedByName: currentUserInfo.name,
      sDisAddedByUid: currentUserInfo.uid,
    };

    if (proName) {
      updatePayload.PRO = proName;
    }

    try {
      await updateDoc(docRef(db, 'uploads', doc.id), updatePayload);
      alert(proName
        ? 'S. Dis and PRO saved, pending admin approval'
        : 'S. Dis saved, pending admin approval');
    } catch (error) {
      console.error('❌ Error saving S. Dis:', error);
      alert('Failed to save S. Dis.');
    }
  };


  const handleSaveRefDoctor = async (doc) => {
  console.log("doc", doc);

  const newRefDoctor = editedRefDoctors[doc.id];
  const newRMP = editedRMP[doc.id];

  const refDoctorChanged = newRefDoctor && newRefDoctor !== doc['Referring Doctor'];
  const rmpChanged = newRMP && newRMP !== doc['RMP'];

  if (!refDoctorChanged && !rmpChanged) return;

  if (doc.processedStatus !== 'empty') {
    console.warn(`⚠️ Document ${doc.id} has processedStatus "${doc.processedStatus}", expected "empty"`);
  }

  try {
    const ref = docRef(db, 'uploads', doc.id);
    const updateData = {
      require_approval: true,
      referringDoctorNameAddedByName: currentUserInfo.name,
      referringDoctorNameAddedByUid: currentUserInfo.uid,
    };

    if (refDoctorChanged) {
      updateData['Referring Doctor_new'] = newRefDoctor;
    }

    if (rmpChanged) {
      updateData['RMP'] = newRMP; // ✅ Direct update instead of RMP_new
    }

    await updateDoc(ref, updateData);
    alert("Referring doctor and/or RMP updated");
  } catch (error) {
    console.error('Error updating referring doctor or RMP:', error);
    alert("Failed to update referring doctor or RMP.");
  }
};


  const handleSaveRMP = async (docData) => {
  const newRMP = editedRMP[docData.id];
  const newPRO = editedPRO[docData.id];

  // Skip if neither field is updated
  if (!newRMP && !newPRO) return;

  const updatePayload = {};
  if (newRMP) updatePayload.RMP = newRMP;
  if (newPRO) updatePayload.PRO_new = newPRO;


  try {
    await updateDoc(doc(db, 'uploads', docData.id), updatePayload);

    console.log(`RMP/PRO updated for ${docData.id}`);
  

  } catch (error) {
    console.error('Failed to update RMP/PRO:', error);
  }

};



const excelDateToJSDate = (serial) => {
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400; 
  const date_info = new Date(utc_value * 1000);

  // Handle fractional day
  const fractional_day = serial - Math.floor(serial);
  const total_seconds = Math.round(fractional_day * 86400);
  date_info.setSeconds(date_info.getSeconds() + total_seconds);
  
  return date_info;
};


  const excelDateToString = (serial) => {
  if (typeof serial !== 'number') return ''; // prevent NaN

  const excelEpoch = new Date(1899, 11, 30);
  const date = new Date(excelEpoch.getTime() + serial * 24 * 60 * 60 * 1000);

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
};


  const getFilteredDataForTab = (tabName) => {
  let data;
  if (tabName === 'matched') {
    data = matchedData.filter(doc => doc.status === 'matched');
  } else if (tabName === 'unmatched') {
    data = matchedData.filter(doc => doc.status === 'unmatched');
  } else if (tabName === 'unmatchedDoctor') {
    data = unmatchedDoctorData;
  } else if (tabName === 'self') {
    data = selfData;
  } else if (tabName === 'empty') {
    data = emptyData;
  } else if (tabName === 'delayCashier') {
    data = delayByCashierData;
  } else if (tabName === 'delayProToDoctor') {
    data = delayByProToDoctorData;
  } else if (tabName === 'flagged') {
    data = flaggedData;
  } else {
    data = [];
  }

  // Apply date range filter
  if (startDate || endDate) {
    data = data.filter(doc => {
      const serial = doc['Visit Date Time'];
      if (!serial) return false;
      const visitDate = excelDateToJSDate(serial);
      const visitDateStr = visitDate.toISOString().split('T')[0];

      const startStr = startDate ? new Date(startDate).toISOString().split('T')[0] : null;
      const endStr = endDate ? new Date(endDate).toISOString().split('T')[0] : null;

      if (startStr && visitDateStr < startStr) return false;
      if (endStr && visitDateStr > endStr) return false;
      return true;
    });
  }

  // Apply column filters
  return data.filter(doc => {
    if (Object.keys(filters).length === 0) return true;
    return Object.keys(filters).every(col => {
      const filterValues = filters[col];
      if (!filterValues || filterValues.length === 0) return false;
      const value = doc[col] || '';
      return filterValues.includes(value);
    });
  }).sort((a, b) => {
    const serialA = parseInt(a['#'], 10) || 0;
    const serialB = parseInt(b['#'], 10) || 0;
    return serialA - serialB;
  });
};


 const dateFields = [
  'Last Payment Date Time',
  'Visit Date Time',
  'Earliest Payment Date Time',
  'Last Receipt Date Time',
];

const handleDownloadExcel = () => {
  const workbook = XLSX.utils.book_new();

  const tabNames = [
    'matched',
    'unmatched',
    'unmatchedDoctor',
    'delayCashier',
    'delayProToDoctor',
    'flagged',
    'empty',
    'self',
  ];

  tabNames.forEach((tabName) => {
    const filteredData = getFilteredDataForTab(tabName);
    if (!Array.isArray(filteredData) || filteredData.length === 0) return;

    // Clean and convert data
    const cleanData = filteredData.map(row => {
      const cleaned = {};
      for (const key in row) {
        let value = row[key];

        // Convert Excel date serials to JS Date objects for known fields
        if (dateFields.includes(key) && typeof value === 'number') {
          value = excelDateToJSDate(value); // convert to JS Date
        } else if (typeof value === 'object' && value !== null) {
          value = JSON.stringify(value);
        } else {
          value = value ?? '';
        }

        cleaned[key] = value;
      }
      return cleaned;
    });

    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(cleanData);

    // Apply date format to date columns
    const columnHeaders = Object.keys(cleanData[0] || {});
    columnHeaders.forEach((key, colIndex) => {
      if (dateFields.includes(key)) {
        const colLetter = XLSX.utils.encode_col(colIndex);
        for (let row = 1; row <= cleanData.length; row++) {
          const cellRef = `${colLetter}${row + 1}`;
          const cell = worksheet[cellRef];
          if (cell && cell.v instanceof Date) {
            cell.t = 'd'; // type: date
            cell.z = 'dd/mm/yyyy hh:mm'; // Excel format
          }
        }
      }
    });

    XLSX.utils.book_append_sheet(workbook, worksheet, tabName);
  });

  XLSX.writeFile(workbook, 'All_Doctor_Data.xlsx');
};



  const renderTable = () => {
  const filtered = filterData();
  const baseColumns  = [
    { key: '#', label: 'Sr.No' },
    { key: 'Patient ID', label: 'Patient ID' },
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

  const columns = [...baseColumns];

  if (activeTab === 'unmatched') {
    columns.push({ key: 'mapBillableItems', label: 'Map Billable Items' });
  }
   if (activeTab === 'unmatchedDoctor') {
    columns.push({ key: 'mapDoctors', label: 'Map Doctors' });
  }

  return (
    <div className="overflow-auto max-h-[600px] rounded text-xs relative">
      <div>
        {(activeTab === 'unmatched' || activeTab === 'unmatchedDoctor') && (
          <button
            onClick={downloadUnmatchedSummary}
            className="flex items-center px-4 py-2 rounded bg-black text-white mb-5 hover:bg-black ml-2"
          >
            <Download className="w-4 h-4 mr-2" />
            Download Unmatched Doctors & Billable Items
          </button>
        )}
      </div>
      <table className="min-w-full border">
        <thead className="bg-gray-300 sticky top-0 text-sm">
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
            filtered.slice(0, visibleCount).map((doc) => {
              const serialNo = doc['#'] || '-';
              const items = doc.discountDetails || [];
              const userSDis = editing[doc.id] ?? doc.userSDis ?? '';
              const sDisPayable = doc.sDisPayable ?? 0;
              const approved = doc.approved ?? false;
              const difference = approved ? (doc.userSDis || 0) + sDisPayable : sDisPayable;
              const date = doc['Visit Date Time'] ?? '';

              const status = doc.status || '-';
              

              return (
                <tr key={doc.id}>
                  <td className="border px-2 py-1">{serialNo}</td>
                  <td className="border px-2 py-1">{doc['Patient ID']}</td>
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
  {activeTab === 'self' ? (
    <input
      type="text"
      value={editedPRO[doc.id] ?? doc['PRO_new'] ?? doc['PRO'] ?? ''}
      onChange={(e) =>
        setEditedPRO((prev) => ({
          ...prev,
          [doc.id]: e.target.value,
        }))
      }
      className="w-28 border rounded px-2 py-1 text-xs"
      placeholder="Enter PRO"
    />
  ) : (
    doc['PRO_new'] || doc['PRO'] || 'NA'
  )}
</td>


                  <td className="border px-2 py-1 whitespace-pre-wrap break-words">{doc['Notes'] || '-'}</td>
                  <td className="border px-2 py-1">
  {(activeTab === 'self' || activeTab === 'empty') ? (
    <input
      type="text"
      value={editedRMP[doc.id] ?? doc['RMP'] ?? ''}
      onChange={(e) =>
        setEditedRMP((prev) => ({
          ...prev,
          [doc.id]: e.target.value,
        }))
      }
      className="w-28 border rounded px-2 py-1 text-xs"
    />
  ) : (
    doc['RMP'] || '-'
  )}
</td>

                  <td className="border px-2 py-1">{doc['# billable items']}</td>
                  <td className="border px-2 py-1">{doc['Billable Items']}</td>
                  <td className="border px-2 py-1">{doc['Visit Description']}</td>
                  <td className="border px-2 py-1">{doc['Total Price']}</td>
                  <td className="border px-2 py-1">{Math.floor(doc['Total Discount Amount'] || 0)}</td>
                  <td className="border px-2 py-1">{Math.floor(doc['Total Net Price'] || 0)}</td>
                  <td className="border px-2 py-1">{doc['INCENTIVE_GROUP']}</td>
                  <td className="border px-2 py-1">{doc.discountPrice === null ? '0' : doc.discountPrice}</td>
                  <td className="border px-2 py-1">{Math.floor(doc.sDisPayable === null ? 'N/A' : doc.sDisPayable)}</td>

                  {activeTab === 'matched' || activeTab === 'delayCashier' || activeTab === 'delayProToDoctor' ? (
                    <>
                      <td className="border px-2 py-1">
                        <input
                          type="number"
                          value={userSDis}
                          onChange={(e) => handleInputChange(doc.id, e.target.value)}
                          className="w-20 border rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="border px-2 py-1">{Math.floor(difference)}</td>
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
                          '-'
                        )}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="border px-2 py-1">-</td>
                      <td className="border px-2 py-1">-</td>
                      <td className="border px-2 py-1">{status}</td>
                      <td className="border px-2 py-1">{date}</td>
                      <td className="border px-2 py-1">
  {(activeTab === 'empty' || activeTab === 'self') ? (
    <button
      onClick={() => {
        if (activeTab === 'empty') {
          handleSaveRefDoctor(doc);
        } else if (activeTab === 'self') {
          handleSaveRMP(doc);
        }
      }}
      className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-blue-700"
    >
      Save
    </button>
  ) : (
    '-'
  )}
</td>

                      {activeTab === 'unmatched' && (
  <td className="border px-2 py-1 relative z-50"> {/* relative to position portal properly */}
    <div className="z-50">
      <Select
        className="text-xs z-50"
        classNamePrefix="react-select"
        styles={{
          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
          menu: (base) => ({ ...base, zIndex: 9999 }),
        }}
        menuPortalTarget={document.body}
        options={specialDiscountItems.map(item => ({
          label: `${item.Name} (${item.Modalties})`,
          value: item.UniqueId,
        }))}
        value={
          specialDiscountItems.find(
            item => item.UniqueId === selectedMapping[doc.id]
          )
            ? {
                label: `${specialDiscountItems.find(
                  item => item.UniqueId === selectedMapping[doc.id]
                ).Name} (${specialDiscountItems.find(
                  item => item.UniqueId === selectedMapping[doc.id]
                ).Modalities})`,
                value: selectedMapping[doc.id],
              }
            : null
        }
        onChange={(selectedOption) =>
          handleUnmatchedMappingChange(doc.id, selectedOption?.value || '')
        }
        placeholder="Select Match"
        isClearable
        menuPosition="fixed" // optional: avoids scroll clipping
      />

      <button
  className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
  onClick={() => openAddNewModal(doc)}
>
  + Add as New
</button>


      {selectedMapping[doc.id] && (
        <button
          className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
          onClick={() => handleApplyMapping(doc)}
        >
          Apply
        </button>
      )}
    </div>
  </td>
)}
{activeTab === 'unmatchedDoctor' && (
  <td className="border px-2 py-1 relative z-50">
   <Select
  className="text-xs w-64" // Wider dropdown
  classNamePrefix="react-select"
  styles={{
    control: (base) => ({
      ...base,
      minHeight: '36px',
      fontSize: '14px',
    }),
    option: (base) => ({
      ...base,
      fontSize: '14px',
      padding: '10px',
    }),
    menu: base => ({ ...base, zIndex: 9999 }),
    menuPortal: base => ({ ...base, zIndex: 9999 }),
  }}
  menuPortalTarget={document.body}
  options={doctorMasterList.map(doctor => ({
    label: doctor["DR.NAME  "],
    value: doctor.UniqueId,
  }))}
  value={
    selectedDoctorMapping[doc.id]
      ? {
          label:
            doctorMasterList.find(d => d.UniqueId === selectedDoctorMapping[doc.id])?.["DR.NAME  "] || '',
          value: selectedDoctorMapping[doc.id],
        }
      : null
  }
  onChange={option => handleDoctorMappingChange(doc.id, option?.value || '')}
  placeholder="Select Doctor"
  isClearable
  menuPosition="fixed"
/>



    <button
      className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
      onClick={() => openAddNewDoctorModal(doc)}
    >
      + Add New Doctor
    </button>

    {selectedDoctorMapping[doc.id] && (
      <button
        className="mt-1 ml-2 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
        onClick={() => handleApplyDoctorMapping(doc)}
      >
        Apply
      </button>
    )}
  </td>
)}



                    </>
                  )}
                </tr>
              );
            })
            
          )}
          {visibleCount < filtered.length && (
  <tr>
    <td colSpan={columns.length} className="text-center py-4">
      <button
        onClick={() => setVisibleCount(prev => prev + 20)}
        className="bg-black text-white px-4 py-2 rounded hover:bg-gray-800"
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
    <div className="p-4">
      <div className="flex items-center justify-between mb-10">
  <h2 className="text-lg font-bold">Doctor Matching & Discount Processor</h2>
  <div className="flex items-center gap-4">
  <input
    type="date"
    value={startDate}
    onChange={(e) => setStartDate(e.target.value)}
    className="border border-gray-300 rounded px-3 py-2 text-sm"
    placeholder="Start Date"
  />
  <span className="text-gray-500 text-sm">to</span>
  <input
    type="date"
    value={endDate}
    onChange={(e) => setEndDate(e.target.value)}
    className="border border-gray-300 rounded px-3 py-2 text-sm"
    placeholder="End Date"
  />
  <button
    onClick={runDoctorAndDiscountUpdate}
    disabled={loading}
    className={`px-4 py-2 rounded ${loading ? 'bg-gray-400' : 'bg-black hover:bg-black'} text-white`}
  >
    {loading ? 'Processing...' : 'Process Data'}
  </button>
  <button
  onClick={handleDownloadExcel}
  className="px-4 py-2 rounded bg-gray-500 hover:bg-green-700 text-white"
>
  Download Data
</button>

</div>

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
      {newEntryModalDoc && (
  <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
    <div className="bg-white p-6 rounded shadow-lg w-[90vw] max-w-[95vw] max-h-[90vh] overflow-auto">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Add New Billable Item</h2>
        <button
          onClick={() => setNewEntryModalDoc(null)}
          className="text-xl text-gray-600 hover:text-red-600"
        >
          &times;
        </button>
      </div>

      <div className="overflow-x-auto">
        <form onSubmit={(e) => handleAddNewBillableItem(e, newEntryModalDoc)}>
          <table className="table-auto border w-full text-sm whitespace-nowrap">
            <thead>
              <tr className="bg-gray-100">
                <th className="border px-2 py-1 w-[100px]">Sr. No</th>
                <th className="border px-2 py-1 w-[150px]">UniqueId</th>
                <th className="border px-2 py-1 w-[150px]">Modalities</th>
                <th className="border px-2 py-1 w-[150px]">Name</th>
                <th className="border px-2 py-1">Unit Price</th>
                <th className="border px-2 py-1">MAXIMUM S. DISCOUNT PRICE</th>
                <th className="border px-2 py-1">Group A</th>
                <th className="border px-2 py-1">Group B</th>
                <th className="border px-2 py-1">Group C</th>
                <th className="border px-2 py-1">Group D</th>
                <th className="border px-2 py-1">Group E</th>
                <th className="border px-2 py-1">Group G</th>
                <th className="border px-2 py-1">Group F</th>
                <th className="border px-2 py-1">Group NEL</th>
                <th className="border px-2 py-1">Exception</th>
              </tr>
            </thead>
           <tbody>
      <tr>
        <td className="border px-2 py-1 text-center">1</td>

        {/* Unique ID field (auto-filled) */}
        <td className="border px-2 py-1">
          <input
            type="text"
            name="UniqueId"
            className="w-full px-1 py-0.5 border bg-gray-100"
            value={uniqueId}
            readOnly
            required
          />
        </td>

        {/* Dropdown for Modalities */}
        <td className="border px-2 py-1">
          <select
            name="Modalities"
            className="w-full px-1 py-0.5 border"
            value={selectedModality}
            onChange={handleModalityChange}
            required
          >
            <option value="">Select</option>
            {modalities.map((mod) => (
              <option key={mod} value={mod}>
                {mod.toUpperCase()}
              </option>
            ))}
          </select>
        </td>

        <td className="border px-2 py-1">
          <input
            type="text"
            name="Name"
            className="w-full px-1 py-0.5 border"
            defaultValue={newEntryModalDoc["Billable Items"]}
          />
        </td>

        {[
          "Unit Price",
          "MAXIMUM S. DISCOUNT PRICE",
          "Group A",
          "Group B",
          "Group C",
          "Group D",
          "Group E",
          "Group G",
          "Group F",
          "Group NEL",
        ].map((field) => (
          <td key={field} className="border px-2 py-1">
            <input type="number" step="0.01" name={field} className="w-full px-1 py-0.5 border" />
          </td>
        ))}

        <td className="border px-2 py-1">
          <input type="text" name="Exception" className="w-full px-1 py-0.5 border" />
        </td>
      </tr>
    </tbody>
          </table>

          <button
            type="submit"
            className="mt-4 bg-black text-white px-4 py-1 rounded hover:bg-gray-800 float-right"
          >
            Submit
          </button>
        </form>
      </div>
    </div>
  </div>
)}

{addDoctorModalOpen && (
  <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center">
    <div className="bg-white p-6 rounded-xl shadow-xl max-h-[90vh] overflow-auto w-[95%] max-w-[1200px] relative">
      <h2 className="text-xl font-semibold mb-4">Add New Doctor</h2>

      <table className="w-full border border-gray-300 text-sm">
        <thead>
          <tr className="bg-gray-100">
            {[
              "LOCATION",
              "UniqueId",
              "DR.NAME  ",
              "DR. NAME CODE",
              "HOSPITAL NAME",
              "DEGREE",
              "CONTACT NO",
              "OLD PRO",
              "PRESENT PRO",
              "INCENTIVE GROUP",
              "CONVERSION INCENTIVE GROUP",
              "INCENTIVE CYCLE",
              "CONFIRMATION",
              "VERIFIED",
              "TARGET INVESTIGATION",
            ].map((col) => (
              <th key={col} className="border px-2 py-1 whitespace-nowrap">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {Object.keys(newDoctorData).map((key) => {
              if (key === "require_approval") return null;

              return (
                <td key={key} className="border px-2 py-1">
                  {key === "UniqueId" || key === "DR.NAME  " ? (
                    <span>{newDoctorData[key]}</span>
                  ) : (
                    <input
                      type="text"
                      value={newDoctorData[key]}
                      className="w-full border p-1 rounded"
                      onChange={(e) =>
                        setNewDoctorData((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                    />
                  )}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>

      <div className="mt-4 flex justify-end gap-4">
        <button
          onClick={() => setAddDoctorModalOpen(false)}
          className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmitNewDoctor}
          className="px-4 py-2 rounded bg-black text-white hover:bg-blue-700"
        >
          Submit
        </button>
      </div>
    </div>
  </div>
)}


    </div>

  );
};

export default DoctorMatcher;