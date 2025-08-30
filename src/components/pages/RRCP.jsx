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
import ExcelJS from 'exceljs';
import PendingApprovalPage from './PendingApprovalPage';

const DoctorMatcher = () => {
  const [loading, setLoading] = useState(false);
  const [lastDate, setLastDate] = useState('');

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
  const [rmpData, setRmpData] = useState([]);
  const [rmpCount, setRmpCount] = useState(0);

  // For Empty Referring Doctor
  const [emptyData, setEmptyData] = useState([]);
  const [emptyCount, setEmptyCount] = useState(0);

  // Active Tab
  const [activeTab, setActiveTab] = useState('matched');

  const [editing, setEditing] = useState({});
  const [remarksEditing, setRemarksEditing] = useState({}); // for Adjustment Remarks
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
const [unmatchedProData, setUnmatchedProData] = useState([]);
const [unmatchedProCount, setUnmatchedProCount] = useState(0);

const [editedSDisPayable, setEditedSDisPayable] = useState({});
const [editedAdjustment, setEditedAdjustment] = useState({});
const [editedAdjRemarks, setEditedAdjRemarks] = useState({});





const [visibleCount, setVisibleCount] = useState(20);
useEffect(() => {
  setVisibleCount(20);
}, [activeTab, filters, startDate, endDate]);


// current userr info can be get via below "ujucVMyuGmNotHSUhXv1g8cnufz1"
  const [currentUserInfo, setCurrentUserInfo] = useState({
    uid: '',
    name: '',
  });

  const [assigningDoctors, setAssigningDoctors] = useState([]);
  const [selectedAssigningDoctorMapping, setSelectedAssigningDoctorMapping] = useState({});
  const [customDoctorMapping, setCustomDoctorMapping] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [rmpNames, setRmpNames] = useState([]);
  const [doctorProductivity, setDoctorProductivity] = useState({});

  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [customDoctor, setCustomDoctor] = useState("");

  const options = [
    ...assigningDoctors.map((doctor) => ({
      label: doctor.name,
      value: doctor.assignId,
    })),
    { label: "Other (enter manually)", value: "other" },
  ];

  {/*const handleSave = () => {
    if (selectedDoctor === "other" && customDoctor.trim()) {
      onSave({ label: customDoctor, value: customDoctor }); 
    } else {
      const chosen = options.find((o) => o.value === selectedDoctor);
      onSave(chosen);
    }
  };*/} //no use


useEffect(() => {
  const fetchRMPs = async () => {
    try {
      const rmpSnapshot = await getDocs(collection(db, 'RMP'));
      const rmpList = [];

      rmpSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data?.name) {
          rmpList.push(data.name.trim());
        }
      });

      // Sort alphabetically
      rmpList.sort((a, b) => a.localeCompare(b));
      setRmpNames(rmpList);

    } catch (error) {
      console.error('Error fetching RMPs:', error);
    }
  };

  fetchRMPs();
}, []);

/* useEffect(() => {
  const updateRMPCollection = async () => {
    try {
      // Get existing RMP docs
      const rmpSnapshot = await getDocs(collection(db, 'RMP'));
      const existingCount = rmpSnapshot.size;

      // Fetch data from uploads collection
      const uploadsSnapshot = await getDocs(collection(db, 'uploads'));

      let counter = existingCount; // start from how many already exist

      const updatePromises = uploadsSnapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        const rmpName = data.RMP?.trim();

        // Skip invalid values
        if (!rmpName || rmpName === 'SELF') return;

        // Check if RMP already exists
        const alreadyExists = rmpSnapshot.docs.some(
          (r) => r.data().name?.trim() === rmpName
        );
        if (alreadyExists) return;

        // Generate new sequential ID (RMP001, RMP002, etc.)
        counter++;
        const formattedId = `RMP${String(counter).padStart(3, '0')}`;

        const rmpData = {
          name: rmpName,
          id: formattedId,
          savedAt: data.savedAt || new Date().toISOString(),
          Location: '',
          PRO: '',
        };

        // Save in RMP collection with fixed ID
        await setDoc(doc(db, 'RMP', formattedId), rmpData);
      });

      await Promise.all(updatePromises);

      console.log('RMP collection updated successfully');
    } catch (error) {
      console.error('Error updating RMP collection:', error);
    }
  };

  updateRMPCollection();
}, []); */




  async function seedAssigningDoctors() {
    const doctors = [
      "DR Vishal Jindal",
      "DR YOGITA",
      "DR KANV",
      "DR BALRAJ",
      "NA"
    ];
  
    for (let i = 0; i < doctors.length; i++) {
      const id = `assign${String(i + 1).padStart(4, "0")}`;
      const docRef = doc(collection(db, "assigningDoctor"), id);
  
      // Check if doctor already exists to avoid overwriting
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await setDoc(docRef, {
          assignId: id,
          name: doctors[i],
          createdAt: new Date().toISOString()
        });
        console.log(`✅ Added ${doctors[i]} with ID ${id}`);
      } else {
        console.log(`ℹ️ ${doctors[i]} already exists`);
      }
    }
  }

  async function fetchAssigningDoctors() {
    const snapshot = await getDocs(collection(db, "assigningDoctor"));
    const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    setAssigningDoctors(data);
  }

  useEffect(() => {
    (async () => {
      await fetchAssigningDoctors();
    })();
  }, []);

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
  //seedAssigningDoctors(); // ✅ this actually writes the docs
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
        const rmpRecords = allData.filter(doc => doc.processedStatus === 'rmp');
        const emptyRecords = allData.filter(doc => doc.processedStatus === 'empty');
        const flaggedRecords = allData.filter(doc => doc.processedStatus === 'flagged');
        const unmatchedProRecords = allData.filter(
          doc => doc.processedStatus === 'unmatchedPro'
        );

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
        setRmpData(rmpRecords);
        setSelfCount(selfRecords.length);
        setRmpCount(rmpRecords.length);
        setEmptyData(emptyRecords);
        setEmptyCount(emptyRecords.length);
        setUnmatchedProData(unmatchedProRecords);
        setUnmatchedProCount(unmatchedProRecords.length);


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
              case 'rmp':
              dataSource = rmpRecords;
              case 'unmatchedPro':               // <=== ADD THIS CASE
              dataSource = unmatchedProData;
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
      let unpaidCount=0;
      let unmatchedProCount=0;
      let notMatchedCount = 0;
      let emptyCount = 0;
      let selfCount = 0;
      let rmpCount=0;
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
        const receipt= uploadData['Receipt Status']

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

        if (receipt === 'Unpaid') {
          // SELF referring doctor

          batch.update(doc(db, 'uploads', uploadDoc.id), {
            processedStatus: 'Unpaid',
            matched: true,
            reason: 'UNPAID',
            unpaidAddedAt: now,
          });
          unpaidCount++;
          continue;
        }
        const doctorInfo = doctorMap.get(cleanRefDoctor);

        if (doctorInfo) {
          const presentProRaw = getField(doctorInfo, 'PRESENT PRO') || '';
          const hospital = getField(doctorInfo, 'HOSPITAL NAME') || '';

          const presentPro = presentProRaw.trim();

          const proValue = presentPro || 'NA';
          
          const isProMissing = 
            presentPro === null || 
            presentPro === undefined || 
            presentPro === '' || 
            (typeof presentPro === 'string' && presentPro.trim().toUpperCase() === 'NA');
        
          batch.update(doc(db, 'uploads', uploadDoc.id), {
            processedStatus: isProMissing ? 'unmatchedPro' : 'matched',
            matched: !isProMissing,
            Doctor: referringDoctor,
            PRO: proValue,
            INCENTIVE_GROUP: getField(doctorInfo, 'INCENTIVE GROUP') || null,
            INCENTIVE_CYCLE: getField(doctorInfo, 'INCENTIVE CYCLE') || null,
            PRESENT_PRO: presentPro || null,
            Hospital: hospital,
            OLD_PRO: getField(doctorInfo, 'OLD PRO') || null,
            CONFIRMATION: getField(doctorInfo, 'CONFIRMATION') || null,
            UniqueId: getField(doctorInfo, 'UniqueId') || null,
            matchedAt: now,
          });
        
          if (isProMissing) {
            unmatchedProCount++; // you can keep a separate counter
          } else {
            matchedCount++;
          }
        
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
      console.log(` unmatched pro: ${unmatchedProCount}`);
      console.log(`❌ Not Matched: ${notMatchedCount}`);
      console.log(`🚫 Empty: ${emptyCount}`);
      console.log(`🤝 SELF: ${selfCount}`);
      console.log(`🤝 RMP: ${rmpCount}`);
      console.log(`🚩 Flagged (zero values): ${flaggedCount}`);
      console.log(`🚩 Flagged (unpaid): ${unpaidCount}`);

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

    if (['A','B','C','D', 'E', 'F', 'G', 'NEL'].includes(group)) {//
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
        query(
          collection(db, 'uploads'),
          where('processedStatus', 'in', ['matched', 'unmatchedPro'])
        )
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

       // const already = uploadData.discountPrice != null;

        /* // Allow rerun if discountPrice === null (try fetching again)
        if (!INCLUDE_ALREADY_MATCHED_FOR_DISCOUNT && already && uploadData.discountPrice !== 0) {
          alreadyMatchedIds.push(uploadDoc.id);
          continue; // Skip already processed fully matched cases
        } */

         if (
            uploadData.discountStatus &&
            uploadData.discountStatus !== 'unmatched'
          ) {
            alreadyMatchedIds.push(uploadDoc.id);
            continue;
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
          let sDisPayable = Math.round(totalDiscountPrice - totalDiscountAmountInMatched);

            // 🔹 Force both values to 0 if sDisPayable is negative
  if (sDisPayable < 0) {
    sDisPayable = 0;
    totalDiscountPrice = 0;
  }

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
       //.filter(name => name && name.toUpperCase() !== 'SELF'); // Exclude SELF
      setProNames(names);
    };

    fetchPROs();
  }, []);

useEffect(() => {
  setMatchedCount(getFilteredDataForTab('matched').length);
  setPartialCount(getFilteredDataForTab('unmatched').length);
  setUnmatchedDoctorCount(getFilteredDataForTab('unmatchedDoctor').length);
  setSelfCount(getFilteredDataForTab('self').length);
  setRmpCount(getFilteredDataForTab('rmp').length);
  setEmptyCount(getFilteredDataForTab('empty').length);
  setFlaggedCount(getFilteredDataForTab('flagged').length);
}, [startDate, endDate, filters, matchedData, unmatchedDoctorData, selfData, rmpData, emptyData, flaggedData,unmatchedProData]);

 

  // Updated to fetch all data from uploads collection only
  useEffect(() => {
    

    fetchAllData();
  }, []);

  // Handle tab change to update filter options and clear filters

  
  useEffect(() => {
    setFilters({}); // Clear all filters on tab change
    setSortConfig({ key: null, direction: 'asc' }); // Reset sort on tab change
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
        case 'rmp':
          dataSource = rmpData;
          break;
        case 'empty':
          dataSource = emptyData;
          break;
          case 'unmatchedPro':               // <=== ADD THIS CASE
          dataSource = unmatchedProData;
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
    rmpData,
    emptyData,
    doctorConfirmationPendingData // Add this for reactivity
  ]);



  const handleSort = (column) => {
    let direction = 'asc';
    if (sortConfig.key === column && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key: column, direction });
  };
  
  const getSortIcon = (column) => {
    if (sortConfig.key !== column) {
      return (
        <svg className="w-4 h-4 text-slate-400 hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      );
    }
    
    if (sortConfig.direction === 'asc') {
      return (
        <svg className="w-4 h-4 text-blue-200 hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
        </svg>
      );
    } else {
      return (
        <svg className="w-4 h-4 text-blue-200 hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      );
    }
  };
  
  const filterData = () => {
    let data;
  
    // Choose dataset based on activeTab (your existing logic)
    if (activeTab === 'matched') {
      data = matchedData.filter(doc => doc.status === 'matched');
    } else if (activeTab === 'unmatched') {
      data = matchedData.filter(doc => doc.status === 'unmatched');
    } else if (activeTab === 'unmatchedDoctor') {
      data = unmatchedDoctorData;
    } else if (activeTab === 'unmatchedPro') {     // <== ADD THIS BLOCK
    data = unmatchedProData;
  } else if (activeTab === 'self') {
      data = selfData;
    } 
    else if (activeTab === 'rmp') {
      data = rmpData;
    } 
   else if (activeTab === 'unmatchedPro') {     // <== ADD THIS BLOCK
    data = unmatchedProData;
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
  
    // Apply date range filter (your existing logic)
    if (startDate || endDate) {
      data = data.filter(doc => {
        const rawDate = doc['Visit Date Time'];
        if (!rawDate) return false;
        const formattedVisitDate = formatDDMMYYYYtoYYYYMMDD(rawDate);
        if (startDate && formattedVisitDate < startDate) return false;
        if (endDate && formattedVisitDate > endDate) return false;
        return true;
      });
    }
  
    // Apply column filters (your existing logic)
    const filteredData = data.filter(doc => {
      if (Object.keys(filters).length === 0) return true;
      return Object.keys(filters).every(col => {
        const filterValues = filters[col];
        if (!filterValues || filterValues.length === 0) return false;
        const value = doc[col] || '';
        return filterValues.includes(value);
      });
    });
  
    // Apply sorting
    if (sortConfig.key) {
      filteredData.sort((a, b) => {
        const aValue = a[sortConfig.key] || '';
        const bValue = b[sortConfig.key] || '';
        
        // Handle numeric values
        if (!isNaN(aValue) && !isNaN(bValue)) {
          const numA = parseFloat(aValue);
          const numB = parseFloat(bValue);
          return sortConfig.direction === 'asc' ? numA - numB : numB - numA;
        }
        
        // Handle string values
        const stringA = String(aValue).toLowerCase();
        const stringB = String(bValue).toLowerCase();
        
        if (sortConfig.direction === 'asc') {
          return stringA.localeCompare(stringB);
        } else {
          return stringB.localeCompare(stringA);
        }
      });
    } else {
      // Default sort by Visit Date Time (your existing logic)
      filteredData.sort((a, b) => {
        const parseDate = (str) => {
          if (!str) return 0;
          const [day, month, year] = str.split('/');
          return new Date(`${year}-${month}-${day}`).getTime();
        };
  
        const dateA = parseDate(a['Visit Date Time']);
        const dateB = parseDate(b['Visit Date Time']);
        return dateB - dateA; // Descending (latest first)
      });
    }
  
    return filteredData;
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

  const getTabClass = (tab) =>
    `px-4 py-2 rounded ${activeTab === tab ? 'bg-gray-700 text-white' : 'bg-gray-300'}`;
  
  const renderTabs = () => (
    <div className="w-full overflow-x-auto scrollbar-hide mb-8">
      <div className="flex whitespace-nowrap gap-2 mb-4 min-w-max">
        <button onClick={() => setActiveTab('matched')} className={getTabClass('matched')}>
          Matched ({matchedCount})
        </button>
        <button onClick={() => setActiveTab('unmatchedPro')} className={getTabClass('unmatchedPro')}>
         Unmatched PRO ({unmatchedProCount})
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
        <button onClick={() => setActiveTab('rmp')} className={getTabClass('rmp')}>
          RMP ({rmpCount})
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



  
  const getNextRmpId = async () => {
    const snapshot = await getDocs(collection(db, 'RMP'));
    let maxIdNum = 0;
  
    snapshot.forEach((doc) => {
      const match = doc.id.match(/^RMP(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxIdNum) maxIdNum = num;
      }
    });
  
    const nextIdNum = maxIdNum + 1;
    return `RMP${String(nextIdNum).padStart(3, '0')}`;
  };
  
  const saveRmpIfNew = async (newRMP) => {
    if (!newRMP || rmpNames.includes(newRMP)) return;
  
    const nextId = await getNextRmpId();
    await setDoc(doc(db, 'RMP', nextId), {
      id:nextId,
      Location: '',
      PRO: '',
      name: newRMP,
      savedAt: new Date().toISOString(),
    });
    setRmpNames((prev) => [...prev, newRMP].sort());
  };
  
  // --- Updated handleSaveRefDoctor ---
  const handleSaveRefDoctor = async (docData) => {
    const newRefDoctor = editedRefDoctors[docData.id];
    const newRMP = editedRMP[docData.id];
    const newAssigningDoctor = selectedAssigningDoctorMapping[docData.id];
    const newProductivity = doctorProductivity[docData.id];  
  
    const refDoctorChanged = newRefDoctor && newRefDoctor !== docData['Referring Doctor'];
    const rmpChanged = newRMP && newRMP !== docData['RMP'];
    const assigningDoctorChanged = newAssigningDoctor && newAssigningDoctor !== docData.assigningDoctorId;
    const productivityChanged = newProductivity && newProductivity !== docData.docproductivity;
  
    if (!refDoctorChanged && !rmpChanged) return;
  
    try {
      const updateData = {
        require_approval: true,
        referringDoctorNameAddedByName: currentUserInfo.name,
        referringDoctorNameAddedByUid: currentUserInfo.uid,
      };
  
      if (refDoctorChanged) {
        updateData['Referring Doctor_new'] = newRefDoctor;
      }
      if (rmpChanged) {
        updateData['RMP'] = newRMP;
      }
      if (assigningDoctorChanged) {
        updateData['assigningDoctorId'] = newAssigningDoctor;
        updateData['assigningDoctorName'] =
          assigningDoctors.find(d => d.assignId === newAssigningDoctor)?.name || '';
      }
      if (productivityChanged) {
        updateData['docproductivity'] = newProductivity;
      }
  
      await updateDoc(doc(db, 'uploads', docData.id), updateData);
  
      if (rmpChanged) {
        await saveRmpIfNew(newRMP);
      }
  
      alert("Referring doctor and/or RMP updated");
    } catch (error) {
      console.error('Error updating referring doctor or RMP:', error);
      alert("Failed to update referring doctor or RMP.");
    }
  };
  
  // --- Updated handleSaveRMP ---
  const handleSaveRMP = async (docData) => {
    const newRMP = editedRMP[docData.id];
    const newPRO = editedPRO[docData.id];
    const newSDisPayable = editedSDisPayable[docData.id];
    const newAdjustment = editedAdjustment[docData.id];
    const newAdjRemarks = editedAdjRemarks[docData.id];
    const newAssigningDoctor = selectedAssigningDoctorMapping[docData.id];
    const newProductivity = doctorProductivity[docData.id];  
    
    // If nothing was edited, return early
    if (
      !newRMP &&
      !newPRO &&
      newSDisPayable === undefined &&
      newAdjustment === undefined &&
      newAdjRemarks === undefined &&
      newAssigningDoctor === undefined &&
      newProductivity === undefined
    ) {
      return;
    }
    
    const updatePayload = {};
    
    if (newRMP) updatePayload.RMP = newRMP;
    if (newPRO) updatePayload.PRO_new = newPRO;
    if (newSDisPayable !== undefined) updatePayload.sDisPayable = Number(newSDisPayable) || 0;
    if (newAdjustment !== undefined) updatePayload.userSDis = Number(newAdjustment) || 0;
    if (newAdjRemarks !== undefined) updatePayload.adjustmentRemarks = newAdjRemarks;
    if (newAssigningDoctor !== undefined) {
       updatePayload.assigningDoctorId = newAssigningDoctor;
      updatePayload.assigningDoctorName =
           assigningDoctors.find(d => d.assignId === newAssigningDoctor)?.name || '';
       }
    if (newProductivity !== undefined) updatePayload.docproductivity = newProductivity;
    
  
    try {
      await updateDoc(doc(db, "uploads", docData.id), updatePayload);
  
      if (newRMP) {
        await saveRmpIfNew(newRMP);
      }
  
      alert("Saved successfully");
    } catch (error) {
      console.error("Failed to update record:", error);
      alert("Failed to save");
    }
  };

  //update below function for kashis
const handleSaveSDis = async (doc) => {
  const isSpecialUser = currentUserInfo.uid === 'ujucVMyuGmNotHSUhXv1g8cnufz1';

  const proName = selectedPRO[doc.id];
  const selectedAssigningDoctorId = selectedAssigningDoctorMapping[doc.id];
  const selectedAssigningDoctorName =
    assigningDoctors.find((d) => d.assignId === selectedAssigningDoctorId)?.name || '';
    const productivityValue = doctorProductivity[doc.id]; // 🔹 Get productivity from state

  // 🔹 Special user logic
  if (isSpecialUser) {
    if (!selectedAssigningDoctorId) {
      alert('Please select an assigning doctor');
      return;
    }
    try {
      await updateDoc(docRef(db, 'uploads', doc.id), {
        assigningDoctorId: selectedAssigningDoctorId,
        assigningDoctorName: selectedAssigningDoctorName,
        ...(productivityValue !== undefined && { docproductivity: productivityValue }) // include if set
      });
      alert('Assigning Doctor saved');
    } catch (error) {
      console.error('❌ Error saving assigning doctor:', error);
      alert('Failed to save assigning doctor.');
    }
    return;
  }

  // 🔹 Normal user logic
  const rawUserSDis = editing[doc.id];
  const userSDis =
    rawUserSDis !== undefined && rawUserSDis !== ''
      ? parseFloat(rawUserSDis)
      : null;

 if (rawUserSDis !== undefined && rawUserSDis !== '' && isNaN(userSDis)) {
    alert('Enter valid S. Dis');
    return;
  } 

  const adjustmentRemarks = remarksEditing[doc.id] ?? doc.adjustmentRemarks ?? '';

  let updatePayload = {
    adjustmentRemarks,
  };

  // If userSDis is given, add approval fields
  if (userSDis !== null) {
    updatePayload = {
      ...updatePayload,
      userSDis,
      rejected:false,
      sDisAdded: true,
      approved: false,
      sDisAddedAt: new Date().toISOString(),
      sDisAddedByName: currentUserInfo.name,
      sDisAddedByUid: currentUserInfo.uid,
    };
  }

  // Add PRO if selected
  if (proName) {
    updatePayload.PRO = proName;
  }

  // Add assigning doctor if selected
  if (selectedAssigningDoctorId) {
    updatePayload.assigningDoctorId = selectedAssigningDoctorId;
    updatePayload.assigningDoctorName = selectedAssigningDoctorName;
  }

  // 🔹 Add doctor productivity if set
  if (productivityValue !== undefined) {
    updatePayload.docproductivity = productivityValue;
  }

  try {
    await updateDoc(docRef(db, 'uploads', doc.id), updatePayload);
    alert(
      userSDis !== null
        ? 'Data saved, pending admin approval'
        : 'Data saved successfully'
    );
  } catch (error) {
    console.error('❌ Error saving data:', error);
    alert('Failed to save data.');
  }
};
  
  




const excelDateToJSDate = (serial) => {
  if (typeof serial !== 'number' || isNaN(serial) || serial <= 0) {
    return null; // Return null for invalid or non-numeric serials
  }
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;
  const date_info = new Date(utc_value * 1000);

  // Handle fractional day
  const fractional_day = serial - Math.floor(serial);
  const total_seconds = Math.round(fractional_day * 86400);
  date_info.setSeconds(date_info.getSeconds() + total_seconds);

  // Check if the resulting date is valid
  if (isNaN(date_info.getTime())) {
    return null; // Return null for invalid dates
  }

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

  // Utility: Parse "DD/MM/YYYY" to "YYYY-MM-DD"
  const formatDDMMYYYYtoYYYYMMDD = (str) => {
    const [day, month, year] = str.split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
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
  }
    else if (tabName === 'rmp') {
    data = rmpData;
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
      const rawDate = doc['Visit Date Time']; // e.g., "01/08/2025"
      if (!rawDate) return false;

      // Use the same formatDDMMYYYYtoYYYYMMDD function as filterData
      const formattedVisitDate = formatDDMMYYYYtoYYYYMMDD(rawDate);

      if (startDate && formattedVisitDate < startDate) return false;
      if (endDate && formattedVisitDate > endDate) return false;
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
const handleDownloadExcel = async () => {
  const workbook = new ExcelJS.Workbook();

  // Define the desired column order and their display names
  const columnOrder = [
    { key: '#', displayName: '#' },
    { key: 'Visit Date Time', displayName: 'Visit Date Time' },
    { key: 'Last Receipt Date Time', displayName: 'Last Receipt Date Time' },
    { key: 'originalVisitId', displayName: 'Visit ID' },
    { key: 'Emergency', displayName: 'Emergency' },
    { key: 'Patient ID', displayName: 'Patient ID' },
    { key: 'Patient Name', displayName: 'Patient Name' },
    { key: 'Sex', displayName: 'Sex' },
    { key: 'Modalities', displayName: 'Modalities' },
    { key: 'Visit Description', displayName: 'Visit Description' },
    { key: 'Referring Doctor', displayName: 'Referring Doctor' },
    { key: 'Visit Status', displayName: 'Visit Status' },
    { key: 'Notes', displayName: 'Notes' },
    { key: 'Receipt Status', displayName: 'Receipt Status' },
    { key: '# billable items', displayName: '# billable items' },
    { key: 'Billable Items', displayName: 'Billable Items' },
    { key: 'Total Price', displayName: 'Total Price' },
    { key: 'Total Discount Amount', displayName: 'Total Discount Amount' },
    { key: 'Total Net Price', displayName: 'Total Net Price' },
    { key: 'Total Payment Received', displayName: 'Total Payment Received' },
    { key: 'Total Refund Amount', displayName: 'Total Refund Amount' },
    { key: 'Balance Amount', displayName: 'Balance Amount' },
    { key: 'No. of payments', displayName: 'No. of payments' },
    { key: 'Earliest Payment Date Time', displayName: 'Earliest Payment Date Time' },
    { key: 'Last Payment Date Time', displayName: 'Last Payment Date Time' },
    { key: 'Payment Types', displayName: 'Payment Types' },
    { key: 'Payment Notes', displayName: 'Payment Notes' },
    { key: 'Cashiers', displayName: 'Cashiers' },
    { key: 'PRO', displayName: 'PRO NAME' },
    // First-tab-only columns
    { key: 'INCENTIVE_GROUP', displayName: 'INCENTIVE_GROUP', firstTabOnly: true },
    { key: 'discountPrice', displayName: 'S DIS MASTER', firstTabOnly: true },
    { key: 'sDisPayable', displayName: 'S Dis Payable', firstTabOnly: true },
    { key: 'userSDis', displayName: 'ADJUSTMENT', firstTabOnly: true },
    { key: 'adjustmentRemarks', displayName: 'Adjustment Remarks', firstTabOnly: true },
    { key: 'approvedbyname', displayName: 'Adjustment Approved by', firstTabOnly: true },
    { key: 'paidAmount', displayName: 'Paid Amount', firstTabOnly: true },
    { key: 'paymentRemarks', displayName: 'Payment Remarks', firstTabOnly: true },
    { key: 'paidapprovedbyname', displayName: 'Payment Approved by', firstTabOnly: true },
    { key: 'Balance', displayName: 'Balance', firstTabOnly: true } // Balance column
  ];

  // Define date fields for proper formatting
  const dateFields = [
    'Visit Date Time',
    'Last Receipt Date Time',
    'Earliest Payment Date Time',
    'Last Payment Date Time'
  ];

  // Tab names as provided
  const tabNames = [
    'matched',
    'unmatched',
    'unmatchedDoctor',
    'delayCashier',
    'delayProToDoctor',
    'flagged',
    'empty',
    'self',
    'rmp',
  ];

  for (const tabName of tabNames) {
    const filteredData = getFilteredDataForTab(tabName); // Assume this function exists
    if (!Array.isArray(filteredData) || filteredData.length === 0) continue;

    // Create worksheet
    const worksheet = workbook.addWorksheet(tabName);

    // Filter columns for the current tab (include firstTabOnly columns only for 'matched')
    const tabColumns = columnOrder.filter(col => tabName === 'matched' || !col.firstTabOnly);

    // Define columns for the worksheet
    worksheet.columns = tabColumns.map(({ displayName }) => ({
      header: displayName,
      key: displayName,
      width: 20
    }));

    // Style header row (gray background)
    worksheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD3D3D3' } // Gray background
      };
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Apply yellow background to specific columns
    const yellowColumns = [
      'PRO NAME',
      'INCENTIVE_GROUP',
      'S DIS MASTER',
      'S Dis Payable',
      'ADJUSTMENT',
      'Adjustment Remarks',
      'Adjustment Approved by',
      'Paid Amount',
      'Payment Remarks',
      'Payment Approved by'
    ];
    worksheet.columns.forEach((column, index) => {
      if (yellowColumns.includes(column.header)) {
        worksheet.getColumn(index + 1).eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFFFFF00' } // Yellow background
          };
        });
      }
    });

    // Process and add data
    filteredData.forEach((row) => {
      const newRow = {};
      tabColumns.forEach(({ key, displayName }) => {
        let value = key === 'PRO' ? (row['PRO_new'] !== undefined ? row['PRO_new'] : row['PRO']) : row[key];

        // Handle date fields
        if (dateFields.includes(key)) {
          if (typeof value === 'number') {
            value = excelDateToJSDate(value); // Use provided function
          } else if (typeof value === 'string') {
            // Attempt to parse ISO or common date strings
            value = new Date(value);
            if (isNaN(value.getTime())) {
              value = null; // Invalid date string
            }
          } else {
            value = null; // Handle non-date values
          }
          newRow[displayName] = value instanceof Date && !isNaN(value.getTime()) ? value : '';
        } else {
          newRow[displayName] = (value ?? '') + ''; // Convert to string, handle null/undefined
        }
      });

      // Calculate Balance for 'matched' tab
      if (tabName === 'matched') {
        const sDisPayable = parseFloat(row['sDisPayable']) || 0;
        const userSDis = parseFloat(row['userSDis']) || 0;
        const paidAmount = parseFloat(row['paidAmount']) || 0;
        newRow['Balance'] = sDisPayable + userSDis - paidAmount;
      }

      worksheet.addRow(newRow);
    });

    // Apply date format to date columns
    dateFields.forEach((field) => {
      const col = worksheet.getColumn(field);
      if (col) {
        col.eachCell({ includeEmpty: false }, (cell) => {
          if (cell.value instanceof Date && !isNaN(cell.value.getTime())) {
            cell.numFmt = 'dd/mm/yyyy hh:mm';
          }
        });
      }
    });
  }

  // Save the workbook
  try {
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'All_Doctor_Data.xlsx';
    a.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error generating Excel:', error);
    alert('Failed to generate Excel file.');
  }
};


function handleAssigningDoctorChange(rowId, doctorId) {
  setSelectedAssigningDoctorMapping(prev => ({
    ...prev,
    [rowId]: doctorId
  }));
  
  //console.log(`✅ Changed assigning doctor for row ${rowId} → ${doctorId || 'None'}`);
}




const renderTable = () => {
  const filtered = filterData();
  const baseColumns = [
    { key: '#', label: 'Sr.No' },
    { key: 'Patient ID', label: 'Patient ID' },
    { key: 'Patient Name', label: 'Patient Name' },
    { key: 'Referring Doctor', label: 'Referring Doctor' },
    { key: 'Doctor', label: 'Doctor' },
    { key: 'Hospital', label: 'Hospital Name'},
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
    { key: 'adjustmentRemarks', label: 'Adjustment Remarks' }, // Always present
    { label: 'Approval Status', key:'rejected'},
    { key: 'difference', label: 'New Payable' },
    { key: 'status', label: 'Status' },
    { key: 'Visit Date Time', label: 'Date' },
    //{ key: 'docproductivity', label: 'Doctor Productivity' },
    { key: 'assignDoctor', label: 'Assigning Doctor' },
    { key: 'action', label: 'Action' },
  ];

  const columns = [...baseColumns];

  if (activeTab === 'unmatched') {
    columns.push({ key: 'mapBillableItems', label: 'Map Billable Items' });
  }
  if (activeTab === 'unmatchedDoctor') {
    columns.push({ key: 'mapDoctors', label: 'Map Doctors' });
  }
/*   if (activeTab === 'matched') {
    const actionIndex = columns.findIndex(col => col.key === 'action');
    if (actionIndex > 0) {
      columns.splice(actionIndex, 0, { key: 'assignDoctor', label: 'Assigning Doctor' });
      //columns.splice(actionIndex - 3, 0, { key: 'adjustmentRemarks', label: 'Adjustment Remarks' });
    }
  } */

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-slate-50 to-gray-50 p-6 border-b border-gray-200">
        {(activeTab === 'unmatched' || activeTab === 'unmatchedDoctor') && (
          <button
            onClick={downloadUnmatchedSummary}
            className="inline-flex items-center px-6 py-3 rounded-lg bg-black text-white font-medium shadow-md hover: transform hover:scale-[1.02] transition-all duration-200"
          >
            <Download className="w-5 h-5 mr-3" />
            Download Unmatched Data
          </button>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-auto max-h-[600px] scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
        <table className="w-full">
        <thead className="bg-gradient-to-r from-slate-700 to-slate-800 sticky top-0 z-40">
  <tr>
    {columns.map(col => {
      const hasActiveFilter = filters && filters[col.key] && filters[col.key].length > 0;
      const isActionColumn = ['action', 'mapBillableItems', 'mapDoctors', 'assignDoctor'].includes(col.key);
      
      return (
        <th 
          key={col.key} 
          className={`px-4 py-4 text-left font-semibold text-white text-sm border-r border-slate-600 last:border-r-0 transition-all duration-300 ${
            hasActiveFilter ? 'bg-gradient-to-r from-blue-600 to-blue-700 shadow-lg' : ''
          }`}
        >
          <div className="flex items-center justify-between min-w-0">
            <span className="truncate font-medium tracking-wide">{col.label}</span>
            
            {!isActionColumn && (
              <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                {/* Sort Button */}
                <button
                  onClick={() => handleSort(col.key)}
                  className="transition-all duration-200 hover:scale-110"
                  title={`Sort by ${col.label}`}
                >
                  {getSortIcon(col.key)}
                </button>
                
                {/* Filter Button */}
                <Filter
                  className={`w-4 h-4 cursor-pointer transition-all duration-200 ${
                    hasActiveFilter 
                      ? 'text-blue-200 hover:text-white drop-shadow-md' 
                      : 'text-slate-300 hover:text-white'
                  }`}
                  onClick={() => handleFilterClick(col.key)}
                  title={`Filter by ${col.label}`}
                />
              </div>
            )}
          </div>
        </th>
      );
    })}
  </tr>
</thead>


          <tbody className="bg-white divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-12 text-gray-500">
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <p className="text-lg font-medium text-gray-600">No data available</p>
                    <p className="text-sm text-gray-400">Try adjusting your filters or check back later</p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.slice(0, visibleCount).map((doc, index) => {
                const serialNo = doc['#'] || '-';
                const items = doc.discountDetails || [];
                const userSDis = editing[doc.id] ?? doc.userSDis ?? '';
                const sDisPayable = doc.sDisPayable ?? 0;
                const approved = doc.approved ?? false;
                const difference = approved ? (doc.userSDis || 0) + sDisPayable : sDisPayable;
                const date = doc['Visit Date Time'] ?? '';
                const status = doc.status || '-';

                return (
                  <tr 
                    key={doc.id} 
                    className={`hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 transition-all duration-200 ${
                      index % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'
                    }`}
                  >
                    <td className="px-4 py-3 text-sm text-gray-700 font-medium border-r border-gray-100">{serialNo}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['Patient ID']}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 border-r border-gray-100">{doc['Patient Name']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
                      {activeTab === 'empty' ? (
                        <input
                          type="text"
                          value={editedRefDoctors[doc.id] ?? doc['Referring Doctor'] ?? ''}
                          onChange={(e) => handleRefDoctorChange(doc.id, e.target.value)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                          placeholder="Enter referring doctor..."
                        />
                      ) : (
                        <span className="text-gray-700">{doc['Referring Doctor'] || '-'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['Doctor']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['Hospital']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
  {activeTab === 'self' || activeTab === 'matched' ? (
    <select
      value={editedPRO[doc.id] ?? doc['PRO_new'] ?? doc['PRO'] ?? ''}
      onChange={(e) =>
        setEditedPRO((prev) => ({
          ...prev,
          [doc.id]: e.target.value,
        }))
      }
      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
    >
      <option value="">Select PRO</option>
      {proNames.map((pro) => (
        <option key={pro} value={pro}>
          {pro}
        </option>
      ))}
    </select>
  ) : (
    <span className="text-gray-700">
      {doc['PRO_new'] || doc['PRO'] || 'NA'}
    </span>
  )}
</td>

                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100 max-w-xs">
                      <div className="whitespace-pre-wrap break-words line-clamp-3">{doc['Notes'] || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
  {(activeTab === 'self' || activeTab === 'empty') ? (
    <>
      <input
        list={`rmp-options-${doc.id}`}
        value={editedRMP[doc.id] ?? doc['RMP'] ?? ''}
        onChange={(e) =>
          setEditedRMP((prev) => ({
            ...prev,
            [doc.id]: e.target.value,
          }))
        }
        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
        placeholder="Select or enter RMP..."
      />
      <datalist id={`rmp-options-${doc.id}`}>
        {rmpNames.map((rmp) => (
          <option key={rmp} value={rmp} />
        ))}
      </datalist>
    </>
  ) : (
    <span className="text-gray-700">{doc['RMP'] || '-'}</span>
  )}
</td>

                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100 text-center">{doc['# billable items']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['Billable Items']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['Visit Description']}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-green-700 border-r border-gray-100">₹{doc['Total Price']}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-red-600 border-r border-gray-100">₹{Math.floor(doc['Total Discount Amount'] || 0)}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-blue-700 border-r border-gray-100">₹{Math.floor(doc['Total Net Price'] || 0)}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">{doc['INCENTIVE_GROUP']}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">₹{doc.discountPrice === null ? '0' : doc.discountPrice}</td>
                   {/* sDisPayable column */}
<td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
  {activeTab === 'self' ? (
    <input
      type="number"
      value={editedSDisPayable?.[doc.id] ?? doc.sDisPayable ?? ''}
      onChange={(e) =>
        setEditedSDisPayable(prev => ({ ...prev, [doc.id]: e.target.value }))
      }
      className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      placeholder="0"
    />
  ) : (
    <>₹{Math.floor(doc.sDisPayable === null ? 0 : doc.sDisPayable)}</>
  )}
</td>

                    {activeTab === 'matched' || activeTab === 'delayCashier' || activeTab === 'delayProToDoctor' ? (
                      <>
                        <td className="px-4 py-3 border-r border-gray-100">
                          <input
                            type="number"
                            value={userSDis}
                            onChange={(e) => handleInputChange(doc.id, e.target.value)}
                            className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                            placeholder="0"
                            disabled={currentUserInfo.uid === 'ujucVMyuGmNotHSUhXv1g8cnufz1'}
                          />
                        </td>
                          {/* Adjustment Remarks Input */}
                          <td className="px-4 py-3 border-r border-gray-100">
                          <input
                          type="text"
                          value={remarksEditing[doc.id] ?? doc.adjustmentRemarks ?? ''}
                           onChange={(e) => setRemarksEditing(prev => ({ ...prev, [doc.id]: e.target.value }))}
                          className="text-sm w-64 border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-blue-500 focus:outline-none"
                          placeholder="Enter adjustment remarks"
                          disabled={currentUserInfo.uid === 'ujucVMyuGmNotHSUhXv1g8cnufz1'}
                          />
                         </td>
                          <td className="px-4 py-3 text-sm font-semibold text-purple-700 border-r border-gray-100"> {doc.rejected ? "true" : ""}</td>
                        <td className="px-4 py-3 text-sm font-semibold text-purple-700 border-r border-gray-100">₹{Math.floor(difference)}</td>
                        <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
                          {status && (
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                              status === 'Approved' ? 'bg-green-100 text-green-800' :
                              status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                              status === 'Rejected' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {status}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100">
                          {date && (
                            <div className="flex items-center">
                              <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {date}
                            </div>
                          )}
                        </td>
                        {/*<td className="px-4 py-3 border-r border-gray-100">
  <input
    type="text"
    value={doctorProductivity[doc.id] ?? doc.docproductivity ?? ''}
    onChange={(e) =>
      setDoctorProductivity(prev => ({ ...prev, [doc.id]: e.target.value }))
    }
    className="text-sm w-40 border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-blue-500 focus:outline-none"
    placeholder="Enter doctor productivity"
    //disabled={currentUserInfo.uid === 'ujucVMyuGmNotHSUhXv1g8cnufz1'}
  />
</td>*/}

                        {activeTab === 'matched' && (
                          <>
                          <td className="px-4 py-3 border-r border-gray-100 relative z-50">
                            {/*<Select
                              className="text-sm w-64"
                              classNamePrefix="react-select"
                              styles={{
                                control: (base, state) => ({
                                  ...base,
                                  minHeight: '40px',
                                  fontSize: '14px',
                                  border: '2px solid #e5e7eb',
                                  borderRadius: '8px',
                                  boxShadow: state.isFocused ? '0 0 0 3px rgba(59, 130, 246, 0.1)' : 'none',
                                  '&:hover': {
                                    borderColor: '#3b82f6',
                                  },
                                }),
                                option: (base, state) => ({
                                  ...base,
                                  fontSize: '14px',
                                  padding: '12px 16px',
                                  backgroundColor: state.isSelected ? '#3b82f6' : state.isFocused ? '#eff6ff' : 'white',
                                  color: state.isSelected ? 'white' : '#374151',
                                }),
                                menu: base => ({ 
                                  ...base, 
                                  zIndex: 9999,
                                  borderRadius: '8px',
                                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                }),
                                menuPortal: base => ({ ...base, zIndex: 9999 }),
                              }}
                              menuPortalTarget={document.body}
                             
                              

                              options={[
  ...assigningDoctors.map((doctor) => ({
    label: doctor.name,
    value: doctor.assignId,
  })),
  { label: "Other (enter manually)", value: "other" }, // extra option
]}



                              value={
  !selectedAssigningDoctorMapping[doc.id] && doc.assigningDoctorId
    ? {
        label: assigningDoctors.find(d => d.assignId === doc.assigningDoctorId)?.name || '',
        value: doc.assigningDoctorId,
      }
    : selectedAssigningDoctorMapping[doc.id]
    ? {
        label: assigningDoctors.find(d => d.assignId === selectedAssigningDoctorMapping[doc.id])?.name || '',
        value: selectedAssigningDoctorMapping[doc.id],
      }
    : selectedAssigningDoctorMapping[doc.id] === "other" && (
  <input
    type="text"
    className="mt-2 border rounded px-2 py-1 w-full"
    placeholder="Enter doctor name"
    onChange={(e) =>
      setSelectedAssigningDoctorMapping((prev) => ({
        ...prev,
        [doc.id]: e.target.value,
      }))
    }
  />
)
}


                              onChange={option => handleAssigningDoctorChange(doc.id, option?.value || '')}
                              placeholder="Select Doctor"
                              isClearable
                              menuPosition="fixed"
                            />*/}
                            <Select
  className="text-sm w-64"
  classNamePrefix="react-select"
  styles={{
    control: (base, state) => ({
      ...base,
      minHeight: "40px",
      fontSize: "14px",
      border: "2px solid #e5e7eb",
      borderRadius: "8px",
      boxShadow: state.isFocused
        ? "0 0 0 3px rgba(59, 130, 246, 0.1)"
        : "none",
      "&:hover": {
        borderColor: "#3b82f6",
      },
    }),
    option: (base, state) => ({
      ...base,
      fontSize: "14px",
      padding: "12px 16px",
      backgroundColor: state.isSelected
        ? "#3b82f6"
        : state.isFocused
        ? "#eff6ff"
        : "white",
      color: state.isSelected ? "white" : "#374151",
    }),
    menu: (base) => ({
      ...base,
      zIndex: 9999,
      borderRadius: "8px",
      boxShadow:
        "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  }}
  menuPortalTarget={document.body}
  options={[
    ...assigningDoctors.map((doctor) => ({
      label: doctor.name,
      value: doctor.assignId,
    })),
    { label: "Other (enter manually)", value: "other" },
  ]}
  value={
    selectedAssigningDoctorMapping[doc.id] &&
    selectedAssigningDoctorMapping[doc.id] !== "other"
      ? {
          label:
            assigningDoctors.find(
              (d) => d.assignId === selectedAssigningDoctorMapping[doc.id]
            )?.name || "",
          value: selectedAssigningDoctorMapping[doc.id],
        }
      : selectedAssigningDoctorMapping[doc.id] === "other"
      ? { label: "Other (enter manually)", value: "other" }
      : null
  }
  onChange={(option) =>
    handleAssigningDoctorChange(doc.id, option?.value || "")
  }
  placeholder="Select Doctor"
  isClearable
  menuPosition="fixed"
/>

{/* Render text input ONLY when "Other" is chosen */}
{selectedAssigningDoctorMapping[doc.id] === "other" && (
  <input
    type="text"
    className="mt-2 border rounded px-2 py-1 w-full"
    placeholder="Enter doctor name"
    value={customDoctorMapping?.[doc.id] || ""}
    onChange={(e) =>
      setCustomDoctorMapping((prev) => ({
        ...prev,
        [doc.id]: e.target.value,
      }))
    }
  />
)}

                          </td>
  </>
                          
                        )}

                        <td className="sticky right-0 bg-white px-4 py-3 shadow-md z-10"/*"px-4 py-3"*/>
                          {activeTab === 'matched' ? (
                            <button
                              onClick={() => handleSaveSDis(doc)}
                              className="inline-flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-green-600 to-green-700 text-white font-medium text-sm shadow-md hover:from-green-700 hover:to-green-800 transform hover:scale-[1.02] transition-all duration-200"
                            >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              Save
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        {/* Adjustment column */}
<td className="px-4 py-3 border-r border-gray-100">
  {activeTab === 'self' ? (
    <input
      type="number"
      value={editedAdjustment?.[doc.id] ?? doc.userSDis ?? ''}
      onChange={(e) =>
        setEditedAdjustment(prev => ({ ...prev, [doc.id]: e.target.value }))
      }
      className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      placeholder="0"
    />
  ) : (
    <span className="text-gray-400">-</span>
  )}
</td>
{/* Adjustment Remarks column */}
<td className="px-4 py-3 border-r border-gray-100">
  {activeTab === 'self' ? (
    <input
      type="text"
      value={editedAdjRemarks?.[doc.id] ?? doc.adjustmentRemarks ?? ''}
      onChange={(e) =>
        setEditedAdjRemarks(prev => ({ ...prev, [doc.id]: e.target.value }))
      }
      className="text-sm w-64 border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-blue-500 focus:outline-none"
      placeholder="Enter adjustment remarks"
    />
  ) : (
    <span className="text-gray-400">-</span>
  )}
</td>
                        <td className="px-4 py-3 text-sm text-gray-400 border-r border-gray-100">-</td>
                        <td className="px-4 py-3 text-sm text-gray-400 border-r border-gray-100">-</td>
                        <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
                          {status !== '-' && (
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                              status === 'Approved' ? 'bg-green-100 text-green-800' :
                              status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                              status === 'Rejected' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {status}
                            </span>
                          )}
                        </td>     
                        <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100">
                          {date && (
                            <div className="flex items-center">
                              <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2z" />
                              </svg>
                              {date}
                            </div>
                          )}
                        </td>
                        
{(activeTab === 'empty' || activeTab === 'self') && (
  <>
    <td className="px-4 py-3 border-r border-gray-100 relative z-50">
      

      <Select
        className="text-sm w-64"
        classNamePrefix="react-select"
        styles={{
          control: (base, state) => ({
            ...base,
            minHeight: '40px',
            fontSize: '14px',
            border: '2px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: state.isFocused
              ? '0 0 0 3px rgba(59, 130, 246, 0.1)'
              : 'none',
            '&:hover': {
              borderColor: '#3b82f6',
            },
          }),
          option: (base, state) => ({
            ...base,
            fontSize: '14px',
            padding: '12px 16px',
            backgroundColor: state.isSelected
              ? '#3b82f6'
              : state.isFocused
              ? '#eff6ff'
              : 'white',
            color: state.isSelected ? 'white' : '#374151',
          }),
          menu: base => ({
            ...base,
            zIndex: 9999,
            borderRadius: '8px',
            boxShadow:
              '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          }),
          menuPortal: base => ({ ...base, zIndex: 9999 }),
        }}
        menuPortalTarget={document.body}
        options={assigningDoctors.map(doctor => ({
          label: doctor.name,
          value: doctor.assignId,
        }))}
        value={
          !selectedAssigningDoctorMapping[doc.id] && doc.assigningDoctorId
            ? {
                label:
                  assigningDoctors.find(
                    d => d.assignId === doc.assigningDoctorId
                  )?.name || '',
                value: doc.assigningDoctorId,
              }
            : selectedAssigningDoctorMapping[doc.id]
            ? {
                label:
                  assigningDoctors.find(
                    d =>
                      d.assignId === selectedAssigningDoctorMapping[doc.id]
                  )?.name || '',
                value: selectedAssigningDoctorMapping[doc.id],
              }
            : null
        }
        onChange={option =>
          handleAssigningDoctorChange(doc.id, option?.value || '')
        }
        placeholder="Select Doctor"
        isClearable
        menuPosition="fixed"
      />
    </td>
  </>
)}

                        <td className="sticky right-0 bg-white px-4 py-3 shadow-md z-10"/*"px-4 py-3"*/>
                          {(activeTab === 'empty' || activeTab === 'self') ? (
                            <button
                              onClick={() => {
                                if (activeTab === 'empty') {
                                  handleSaveRefDoctor(doc);
                                } else if (activeTab === 'self') {
                                  handleSaveRMP(doc);
                                }
                              }}
                              className="inline-flex items-center px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 text-white font-medium text-sm shadow-md hover:from-blue-700 hover:to-blue-800 transform hover:scale-[1.02] transition-all duration-200"
                            >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              Save
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>

                        {activeTab === 'unmatched' && (
                          <td className="px-4 py-3 relative z-50">
                            <div className="space-y-3">
                              <Select
                                className="text-sm"
                                classNamePrefix="react-select"
                                styles={{
                                  control: (base, state) => ({
                                    ...base,
                                    minHeight: '40px',
                                    fontSize: '14px',
                                    border: '2px solid #e5e7eb',
                                    borderRadius: '8px',
                                    boxShadow: state.isFocused ? '0 0 0 3px rgba(59, 130, 246, 0.1)' : 'none',
                                    '&:hover': {
                                      borderColor: '#3b82f6',
                                    },
                                  }),
                                  option: (base, state) => ({
                                    ...base,
                                    fontSize: '14px',
                                    padding: '12px 16px',
                                    backgroundColor: state.isSelected ? '#3b82f6' : state.isFocused ? '#eff6ff' : 'white',
                                    color: state.isSelected ? 'white' : '#374151',
                                  }),
                                  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                                  menu: (base) => ({ 
                                    ...base, 
                                    zIndex: 9999,
                                    borderRadius: '8px',
                                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                  }),
                                }}
                                menuPortalTarget={document.body}
                                options={specialDiscountItems.map(item => ({
                                  label: `${item.Name} (${item.Modalties})`,
                                  value: item.UniqueId,
                                }))}
                                value={
                                  specialDiscountItems.find(item => item.UniqueId === selectedMapping[doc.id])
                                    ? {
                                        label: `${specialDiscountItems.find(item => item.UniqueId === selectedMapping[doc.id]).Name} (${specialDiscountItems.find(item => item.UniqueId === selectedMapping[doc.id]).Modalities})`,
                                        value: selectedMapping[doc.id],
                                      }
                                    : null
                                }
                                onChange={(selectedOption) => handleUnmatchedMappingChange(doc.id, selectedOption?.value || '')}
                                placeholder="Select Match"
                                isClearable
                                menuPosition="fixed"
                              />

                              <div className="flex gap-2">
                                <button
                                  className="px-4 py-2 text-sm bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg hover:from-gray-700 hover:to-gray-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                                  onClick={() => openAddNewModal(doc)}
                                >
                                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                  </svg>
                                  Add New
                                </button>

                                {selectedMapping[doc.id] && (
                                  <button
                                    className="px-4 py-2 text-sm bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                                    onClick={() => handleApplyMapping(doc)}
                                  >
                                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Apply
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        )}

                        {activeTab === 'unmatchedDoctor' && (
                          <td className="px-4 py-3 relative z-50">
                            <div className="space-y-3">
                              <Select
                                className="text-sm w-64"
                                classNamePrefix="react-select"
                                styles={{
                                  control: (base, state) => ({
                                    ...base,
                                    minHeight: '40px',
                                    fontSize: '14px',
                                    border: '2px solid #e5e7eb',
                                    borderRadius: '8px',
                                    boxShadow: state.isFocused ? '0 0 0 3px rgba(59, 130, 246, 0.1)' : 'none',
                                    '&:hover': {
                                      borderColor: '#3b82f6',
                                    },
                                  }),
                                  option: (base, state) => ({
                                    ...base,
                                    fontSize: '14px',
                                    padding: '12px 16px',
                                    backgroundColor: state.isSelected ? '#3b82f6' : state.isFocused ? '#eff6ff' : 'white',
                                    color: state.isSelected ? 'white' : '#374151',
                                  }),
                                  menu: base => ({ 
                                    ...base, 
                                    zIndex: 9999,
                                    borderRadius: '8px',
                                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                  }),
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
                                        label: doctorMasterList.find(d => d.UniqueId === selectedDoctorMapping[doc.id])?.["DR.NAME  "] || '',
                                        value: selectedDoctorMapping[doc.id],
                                      }
                                    : null
                                }
                                onChange={option => handleDoctorMappingChange(doc.id, option?.value || '')}
                                placeholder="Select Doctor"
                                isClearable
                                menuPosition="fixed"
                              />

                              <div className="flex gap-2">
                                <button
                                  className="px-4 py-2 text-sm bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg hover:from-gray-700 hover:to-gray-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                                  onClick={() => openAddNewDoctorModal(doc)}
                                >
                                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                  </svg>
                                  Add New
                                </button>

                                {selectedDoctorMapping[doc.id] && (
                                  <button
                                    className="px-4 py-2 text-sm bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                                    onClick={() => handleApplyDoctorMapping(doc)}
                                  >
                                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Apply
                                  </button>
                                )}
                              </div>
                              
                            </div>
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
                <td colSpan={columns.length} className="text-center py-8 bg-gray-50/50">
                  <button
                    onClick={() => setVisibleCount(prev => prev + 20)}
                    className="inline-flex items-center px-6 py-3 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-medium shadow-md hover:from-indigo-700 hover:to-indigo-800 transform hover:scale-[1.02] transition-all duration-200"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                    Load More ({filtered.length - visibleCount} remaining)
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
    <div className="p-4">
      <div className="flex items-center justify-between mb-10">
  <h2 className="text-lg font-bold">Doctor Matching & Discount Processor</h2>
  <p>Last Date of Upload: {excelDateToJSDate()}</p>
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