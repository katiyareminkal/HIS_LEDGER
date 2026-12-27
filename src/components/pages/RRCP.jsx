import React, { useState, useEffect } from "react";
import { auth, db } from "../../Firebase/firebase";
import {
  collection,
  query,
  getDocs,
  writeBatch,
  doc,
  updateDoc,
  doc as docRef,
  getDoc,
  where,
  setDoc,
  deleteDoc 
} from "firebase/firestore";
import * as XLSX from "xlsx";
import { X } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import ExcelJS from "exceljs";
import TableComponent from "./TableComponent"; // Import the TableComponent
import { syncAllHisToRrcp } from "../../localDb/hisRrcpSync";
import { exportStyledExcel } from "../../utils/exportHelpers";

const DoctorMatcher = () => {
  const [loading, setLoading] = useState(false);
  const [lastDate, setLastDate] = useState("");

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
  const [activeTab, setActiveTab] = useState("matched");

  const [editing, setEditing] = useState({});
  const [remarksEditing, setRemarksEditing] = useState({}); // for Adjustment Remarks
  const [proNames, setProNames] = useState([]);
  const [selectedPRO, setSelectedPRO] = useState({});
  const [filters, setFilters] = useState({});
  const [filterOptions, setFilterOptions] = useState({});
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState(null);
  const [searchTerm, setSearchTerm] = useState(""); // New state for search
  const [delayByCashierData, setDelayByCashierData] = useState([]);
  const [delayByProToDoctorData, setDelayByProToDoctorData] = useState([]);
  const [doctorConfirmationPendingData, setDoctorConfirmationPendingData] =
    useState([]);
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
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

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
    uid: "",
    name: "",
  });

  const [assigningDoctors, setAssigningDoctors] = useState([]);
  const [selectedAssigningDoctorMapping, setSelectedAssigningDoctorMapping] =
    useState({});
  const [customDoctorMapping, setCustomDoctorMapping] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [rmpNames, setRmpNames] = useState([]);
  const [doctorProductivity, setDoctorProductivity] = useState({});
  const [showAddDoctorModal, setShowAddDoctorModal] = useState(false);
  const [newDoctorName, setNewDoctorName] = useState("");
  const [latestAssignId, setLatestAssignId] = useState(""); // auto-generated



  useEffect(() => {
    const fetchRMPs = async () => {
      try {
        const rmpSnapshot = await getDocs(collection(db, "RMP"));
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
        console.error("Error fetching RMPs:", error);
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
      "NA",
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
          createdAt: new Date().toISOString(),
        });
        console.log(`✅ Added ${doctors[i]} with ID ${id}`);
      } else {
        console.log(`ℹ️ ${doctors[i]} already exists`);
      }
    }
  }

  async function fetchAssigningDoctors() {
    const snapshot = await getDocs(collection(db, "assigningDoctor"));
    const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
          const userRef = doc(db, "users", user.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setCurrentUserInfo({
              uid: user.uid,
              name: data.name || "User",
            });
          }
        } catch (error) {
          console.error("Error fetching user:", error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchDoctorMaster = async () => {
      const q = query(
        collection(db, "DoctorMaster"),
        where("require_approval", "==", false)
      );

      const snapshot = await getDocs(q);

      // Include docs where require_approval doesn't exist
      const allDocs = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Fetch other docs (those with no require_approval field)
      const fullSnapshot = await getDocs(collection(db, "DoctorMaster"));
      const missingApprovalDocs = fullSnapshot.docs
        .filter((doc) => doc.data().require_approval === undefined)
        .map((doc) => ({ id: doc.id, ...doc.data() }));

      // Combine both lists
      setDoctorMasterList([...allDocs, ...missingApprovalDocs]);
    };

    fetchDoctorMaster();
    //seedAssigningDoctors(); // ✅ this actually writes the docs
  }, []);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      // Automatically pull latest HIS doctors, diagnostic items, and invoices
      syncAllHisToRrcp();

      const uploadsSnapshot = await getDocs(collection(db, "uploads"));
      const allData = uploadsSnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          "Visit Date Time": data["Visit Date Time"]
            ? excelDateToString(data["Visit Date Time"])
            : "",
        };
      });

      // Separate data based on processedStatus
      const matchedRecords = allData.filter(
        (doc) => doc.processedStatus === "matched"
      );
      const unmatchedDoctorRecords = allData.filter(
        (doc) => doc.processedStatus === "unmatchedDoctor"
      );
      const selfRecords = allData.filter(
        (doc) => doc.processedStatus === "self"
      );
      const rmpRecords = allData.filter((doc) => doc.processedStatus === "rmp");
      const emptyRecords = allData.filter(
        (doc) => doc.processedStatus === "empty"
      );
      const flaggedRecords = allData.filter(
        (doc) => doc.processedStatus === "flagged"
      );
      const unmatchedProRecords = allData.filter(
        (doc) => doc.processedStatus === "unmatchedPro"
      );

      let fullyMatchedWithDiscount = 0;
      let fullyMatchedDiscountNull = 0;
      let unmatchedInMatched = 0;
      const matchedResult = [];

      // Delay tab data
      const matchedDelayCashier = [];
      const matchedDelayProToDoctor = [];
      const now = new Date();

      matchedRecords.forEach((doc) => {
        const items = doc.discountDetails || [];

        // --- Existing logic for matched/unmatched discount
        if (doc.discountStatus === "unmatched" || items.length === 0) {
          unmatchedInMatched++;
          matchedResult.push({ ...doc, status: "unmatched" });
        } else {
          if (doc.discountPrice === null) {
            fullyMatchedDiscountNull++;
          } else {
            fullyMatchedWithDiscount++;
          }
          matchedResult.push({ ...doc, status: "matched" });
        }

        // --- Delay by Cashier logic
        const paidAmountAddedAt = doc["paid amount added at"];
        if (
          doc["paid approved"] === false &&
          paidAmountAddedAt &&
          now - new Date(paidAmountAddedAt) > 24 * 60 * 60 * 1000
        ) {
          matchedDelayCashier.push(doc);
        }

        // --- Delay by PRO to Doctor logic
        const paidApprovedAtRaw = doc["paid approved at"];
        let paidApprovedAt;

        if (paidApprovedAtRaw instanceof Date) {
          paidApprovedAt = paidApprovedAtRaw;
        } else if (typeof paidApprovedAtRaw?.toDate === "function") {
          // Firestore Timestamp object
          paidApprovedAt = paidApprovedAtRaw.toDate();
        } else if (typeof paidApprovedAtRaw === "string") {
          // Fix format like: "18 July 2025 at 21:43:50 UTC+5:30"
          const cleanedDateStr = paidApprovedAtRaw.replace(" at", "");
          paidApprovedAt = new Date(cleanedDateStr);
        }

        if (
          doc["paid approved"] === true &&
          !doc["paymentConfirm"] &&
          paidApprovedAt instanceof Date &&
          !isNaN(paidApprovedAt.getTime()) &&
          Date.now() - paidApprovedAt.getTime() > 24 * 60 * 60 * 1000
        ) {
          matchedDelayProToDoctor.push(doc);
        }
      });
      // Calculate last upload date
      const validDates = allData
        .map((doc) => doc["Visit Date Time"])
        .filter(Boolean)
        .map((d) => new Date(formatDDMMYYYYtoYYYYMMDD(d)))
        .filter((dt) => !isNaN(dt.getTime()));
      if (validDates.length > 0) {
        const latestDate = validDates.reduce((latest, current) =>
          current > latest ? current : latest
        );
        setLastDate(latestDate.toISOString().split("T")[0]);
      } else {
        setLastDate("");
      }

      console.log("========== BREAKUP (RRCP) ==========");
      console.log(`🗂️ Total Records in uploads: ${allData.length}`);
      console.log(
        `✅ Fully Matched (Discount Found): ${fullyMatchedWithDiscount}`
      );
      console.log(
        `⚠️ Fully Matched (Discount NULL at Doc Level): ${fullyMatchedDiscountNull}`
      );
      console.log(`❌ Unmatched (No discountDetails): ${unmatchedInMatched}`);
      console.log(`Cashier Delay: ${matchedDelayCashier.length}`);
      console.log(`PRO to Doctor Delay: ${matchedDelayProToDoctor.length}`);
      console.log("=====================================");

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
          "#",
          "Patient ID",
          "Patient Name",
          "Referring Doctor",
          "Doctor",
          "PRO",
          "Notes",
          "RMP",
          "Items",
          "Billable Items",
          "Visit Description",
          "Total Price",
          "Total Discount Amount",
          "Total Net Price",
          "INCENTIVE_GROUP",
          "discountPrice",
          "sDisPayable",
          "userSDis",
          "Visit Date Time",
        ];
        const options = {};
        let dataSource;
        switch (activeTab) {
          case "matched":
            dataSource = matchedResult.filter(
              (doc) => doc.status === "matched"
            );
            break;
          case "unmatched":
            dataSource = matchedResult.filter(
              (doc) => doc.status === "unmatched"
            );
            break;
          case "unmatchedDoctor":
            dataSource = unmatchedDoctorRecords;
            break;
          case "self":
            dataSource = selfRecords;
            break;
          case "rmp":
            dataSource = rmpRecords;
            break;
          case "unmatchedPro":
            dataSource = unmatchedProRecords;
            break;
          case "empty":
            dataSource = emptyRecords;
            break;
          case "delayCashier":
            dataSource = matchedDelayCashier;
            break;
          case "delayProToDoctor":
            dataSource = matchedDelayProToDoctor;
            break;
          case "flagged":
            dataSource = flaggedRecords;
            break;
          default:
            dataSource = [];
        }

        columns.forEach((col) => {
          const values = [...new Set(dataSource.map((doc) => doc[col] || ""))]
            .filter((val) => val !== "" && val !== null && val !== undefined)
            .sort();

          options[col] = values.map((val) => ({
            value: col === "Visit Date Time" ? excelDateToString(val) : val,
            selected: true,
          }));
        });

        setFilterOptions(options);
      };

      updateFilterOptions();
    } catch (err) {
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  // console.log("doctor master list", doctorMasterList)
  const handleDoctorMappingChange = (docId, selectedValue) => {
    setSelectedDoctorMapping((prev) => ({ ...prev, [docId]: selectedValue }));
  };

  const cleanName = (name) => {
    if (!name) return "";

    let result = name.trim();
    const isDoctor = /^dr\.?\s*/i.test(result);
    const wordCount = result.split(/\s+/).length;

    // Remove brackets only if likely to be a doctor's name (with or without "Dr.")
    if (isDoctor || wordCount <= 3) {
      result = result.replace(/DR\.?\s*/i, ""); // Remove DR.
      result = result.replace(/\(.*?\)/g, ""); // Remove brackets
    }

    result = result
      .replace(/[^a-zA-Z\s]/g, "") // Remove special characters (Y/50 etc)
      .replace(/\s+/g, " ") // Normalize spaces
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

      const uploadSnapshot = await getDocs(query(collection(db, "uploads")));

      const doctorSnapshot = await getDocs(collection(db, "DoctorMaster"));

      const doctorList = doctorSnapshot.docs
        .map((doc) => doc.data())
        .filter((doc) => doc.require_approval !== true);

      const doctorMap = new Map();
      doctorList.forEach((docData) => {
        const drName = getField(docData, "DR.NAME");
        if (drName) {
          doctorMap.set(cleanName(drName), docData);
        }
      });

      let matchedCount = 0;
      let unpaidCount = 0;
      let unmatchedProCount = 0;
      let notMatchedCount = 0;
      let emptyCount = 0;
      let selfCount = 0;
      let rmpCount = 0;
      let flaggedCount = 0;

      console.log("--- Processing uploads (excluding already processed) ---");

      const now = new Date().toISOString();
      let batch = writeBatch(db);
      let batchOps = 0;
      const flushBatch = async () => {
        if (batchOps === 0) return;
        await batch.commit();
        batch = writeBatch(db);
        batchOps = 0;
      };

      for (const uploadDoc of uploadSnapshot.docs) {
        const uploadData = uploadDoc.data();

        // Skip if already processed
        if (uploadData.matched == true) continue;

        const {
          "Total Price": totalPrice,
          "Total Net Price": netPrice,
          "Total Discount Amount": discount,
          "Total Payment Received": payment,
        } = uploadData;

        const allZero = [totalPrice, netPrice, discount, payment].every(
          (val) => Number(val) === 0
        );

        if (allZero) {
          // Flagged record
          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: "flagged",
            flaggedAt: now,
            matched: false,
            reason: "All financials zero",
          });
          flaggedCount++;
          batchOps++;
          if (batchOps >= 450) await flushBatch();
          continue;
        }

        const referringDoctor = uploadData["Referring Doctor"];
        const notes = uploadData["Notes"];
        const receipt = uploadData["Receipt Status"];

        if (!referringDoctor || referringDoctor.trim() === "") {
          // Empty Referring Doctor
          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: "empty",
            matched: false,
            reason: "Empty Referring Doctor",
            emptyAddedAt: now,
          });
          emptyCount++;
          batchOps++;
          if (batchOps >= 450) await flushBatch();
          continue;
        }

        const cleanRefDoctor = cleanName(referringDoctor);

        if (cleanRefDoctor === "self") {
          // SELF referring doctor
          const { RMP, PRO } = extractRmpAndProFromNotes(notes);

          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: "self",
            matched: true,
            reason: "SELF",
            selfAddedAt: now,
            //RMPName: '',
            //PRO: '',
          });
          selfCount++;
          batchOps++;
          if (batchOps >= 450) await flushBatch();
          continue;
        }

        if (receipt === "Unpaid") {
          // SELF referring doctor

          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: "Unpaid",
            matched: true,
            reason: "UNPAID",
            unpaidAddedAt: now,
          });
          unpaidCount++;
          batchOps++;
          if (batchOps >= 450) await flushBatch();
          continue;
        }
        const doctorInfo = doctorMap.get(cleanRefDoctor);

        if (doctorInfo) {
          const presentProRaw = getField(doctorInfo, "PRESENT PRO") || "";
          const hospital = getField(doctorInfo, "HOSPITAL NAME") || "";

          const presentPro = presentProRaw.trim();

          const proValue = presentPro || "NA";

          const isProMissing =
            presentPro === null ||
            presentPro === undefined ||
            presentPro === "" ||
            (typeof presentPro === "string" &&
              presentPro.trim().toUpperCase() === "NA");

          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: isProMissing ? "unmatchedPro" : "matched",
            matched: !isProMissing,
            Doctor: referringDoctor,
            PRO: proValue,
            INCENTIVE_GROUP: getField(doctorInfo, "INCENTIVE GROUP") || null,
            INCENTIVE_CYCLE: getField(doctorInfo, "INCENTIVE CYCLE") || null,
            PRESENT_PRO: presentPro || null,
            Hospital: hospital,
            OLD_PRO: getField(doctorInfo, "OLD PRO") || null,
            CONFIRMATION: getField(doctorInfo, "CONFIRMATION") || null,
            UniqueId: getField(doctorInfo, "UniqueId") || null,
            matchedAt: now,
          });

          if (isProMissing) {
            unmatchedProCount++;
          } else {
            matchedCount++;
          }
          batchOps++;
          if (batchOps >= 450) await flushBatch();
        } else {
          // Doctor not found
          batch.update(doc(db, "uploads", uploadDoc.id), {
            processedStatus: "unmatchedDoctor",
            matched: false,
            reason: "No Match Found",
            unmatchedAt: now,
          });
          notMatchedCount++;
          batchOps++;
          if (batchOps >= 450) await flushBatch();
        }
      }

      await flushBatch();

      console.log("============================");
      console.log(`✅ Matched: ${matchedCount}`);
      console.log(` unmatched pro: ${unmatchedProCount}`);
      console.log(`❌ Not Matched: ${notMatchedCount}`);
      console.log(`🚫 Empty: ${emptyCount}`);
      console.log(`🤝 SELF: ${selfCount}`);
      console.log(`🤝 RMP: ${rmpCount}`);
      console.log(`🚩 Flagged (zero values): ${flaggedCount}`);
      console.log(`🚩 Flagged (unpaid): ${unpaidCount}`);

      console.log("============================");
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const INCLUDE_ALREADY_MATCHED_FOR_DISCOUNT = false;

  const getGroupPrice = (discountData, group) => {
    if (!discountData) return { price: null, keyUsed: null };

    if (["A", "B", "C", "D", "E", "F", "G", "NEL"].includes(group)) {
      //
      const groupKey = Object.keys(discountData).find((k) =>
        k.trim().toUpperCase().startsWith(`GROUP ${group}`)
      );
      const price = groupKey ? discountData[groupKey] || null : null;
      return { price, keyUsed: groupKey || null };
    } else {
      const maxDiscountKey = Object.keys(discountData).find(
        (k) => k.trim().toUpperCase() === "MAXIMUM S. DISCOUNT PRICE"
      );
      const price = maxDiscountKey
        ? discountData[maxDiscountKey] || null
        : null;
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
          collection(db, "uploads"),
          where("processedStatus", "in", ["matched", "unmatchedPro"])
        )
      );
      const discountSnapshot = await getDocs(
        collection(db, "specialDiscountMaster")
      );

      const discountList = discountSnapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .filter((item) => item.require_approval !== true);

      let totalProcessed = 0;
      let fullyMatchedAndUpdated = 0;
      let fullyMatchedDiscountNull = 0;
      let partialMatches = [];
      let fullyUnmatched = [];
      const alreadyMatchedIds = [];
      let skippedDueToEmptyBillable = 0;
      let skippedEmptyIds = [];

      let batch = writeBatch(db);
      let batchOps = 0;
      const flushBatch = async () => {
        if (batchOps === 0) return;
        await batch.commit();
        batch = writeBatch(db);
        batchOps = 0;
      };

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
          uploadData.discountStatus !== "unmatched"
        ) {
          alreadyMatchedIds.push(uploadDoc.id);
          continue;
        }

        const group = uploadData.INCENTIVE_GROUP || "";
        const billableItemsRaw = uploadData["Billable Items"];
        const billableItemsStr =
          billableItemsRaw != null ? String(billableItemsRaw) : "";
        const billableItemsArray = billableItemsStr
          ? billableItemsStr
              .split(",")
              .map((item) => item.trim())
              .filter((item) => item.length > 0)
          : [];

        if (billableItemsArray.length === 0) {
          skippedDueToEmptyBillable++;
          skippedEmptyIds.push(uploadDoc.id);
          console.log(
            `⏩ Skipping DocID: ${uploadDoc.id} because Billable Items is empty`
          );
          continue;
        }

        let totalDiscountPrice = 0;
        let totalUnitPrice = 0;
        let missingItems = [];
        let foundItems = [];

        let perItemDetails = [];

        for (const item of billableItemsArray) {
          const discountData = discountList.find(
            (d) =>
              d["Name"] &&
              d["Name"].trim().toLowerCase() === item.trim().toLowerCase()
          );

          if (discountData) {
            foundItems.push(item);

            const unitPrice = parseFloat(discountData["Unit Price"]) || 0;
            totalUnitPrice += unitPrice;

            const { price, keyUsed } = getGroupPrice(discountData, group);
            const numericPrice = price !== null ? parseFloat(price) : NaN;

            if (!isNaN(numericPrice)) {
              totalDiscountPrice += numericPrice;
            }

            perItemDetails.push({
              item: item,
              unitPrice: unitPrice,
              discountPrice: isNaN(numericPrice) ? null : numericPrice,
              groupKeyUsed: keyUsed,
            });
          } else {
            missingItems.push(item);
          }
        }

        if (foundItems.length === billableItemsArray.length) {
          // Fully matched
          const totalDiscountAmountInMatched =
            parseFloat(uploadData["Total Discount Amount"]) || 0;
          let sDisPayable = Math.round(
            totalDiscountPrice - totalDiscountAmountInMatched
          );

          // 🔹 Force both values to 0 if sDisPayable is negative
          if (sDisPayable < 0) {
            sDisPayable = 0;
            totalDiscountPrice = 0;
          }

          if (totalDiscountPrice === 0) {
            fullyMatchedDiscountNull++;
            console.log(
              `⚠️ Discount NULL but all items matched. DocID: ${uploadDoc.id}`
            );

            // Mark as unmatched discount
            batch.update(doc(db, "uploads", uploadDoc.id), {
              discountStatus: "matched",
              unitPrice: totalUnitPrice,
              discountPrice: null,
              sDisPayable: sDisPayable,
              discountGroupUsed: group,
              discountDetails: perItemDetails,
              discountPriceMatchedAt: new Date().toISOString(),
            });
            batchOps++;
            if (batchOps >= 450) await flushBatch();
          } else {
            fullyMatchedAndUpdated++;

            // Mark as matched discount
            batch.update(doc(db, "uploads", uploadDoc.id), {
              discountStatus: "matched",
              unitPrice: totalUnitPrice,
              discountPrice: totalDiscountPrice,
              sDisPayable: sDisPayable,
              discountGroupUsed: group,
              discountDetails: perItemDetails,
              discountPriceMatchedAt: new Date().toISOString(),
            });
            batchOps++;
            if (batchOps >= 450) await flushBatch();
          }
        } else if (foundItems.length === 0) {
          // Fully unmatched
          fullyUnmatched.push({
            id: uploadDoc.id,
            missingItems: billableItemsArray, // All items are missing in fully unmatched
          });

          batch.update(doc(db, "uploads", uploadDoc.id), {
            discountStatus: "unmatched",
            missingItems: billableItemsArray,
            discountPriceMatchedAt: new Date().toISOString(),
          });
          batchOps++;
          if (batchOps >= 450) await flushBatch();
        } else {
          // Partial match
          partialMatches.push({
            id: uploadDoc.id,
            foundItems,
            missingItems,
          });

          batch.update(doc(db, "uploads", uploadDoc.id), {
            discountStatus: "unmatched",
            foundItems: foundItems,
            missingItems: missingItems,
            discountPriceMatchedAt: new Date().toISOString(),
          });
          batchOps++;
          if (batchOps >= 450) await flushBatch();
        }
      }

      await flushBatch();

      // Logs
      console.log("============================");
      console.log(`✅ Total Processed: ${totalProcessed}`);
      console.log(
        `🟢 Fully Matched & Updated (Discount Found): ${fullyMatchedAndUpdated}`
      );
      console.log(
        `⚠️ Fully Matched but Discount NULL: ${fullyMatchedDiscountNull}`
      );
      console.log(`🔴 Partial Matches: ${partialMatches.length}`);
      console.log(`❌ Fully Unmatched: ${fullyUnmatched.length}`);
      console.log(
        `⏩ Skipped due to Empty Billable Items: ${skippedDueToEmptyBillable}`
      );
      console.log(
        `🔄 Already Matched & Skipped (Discount exists): ${alreadyMatchedIds.length}`
      );

      if (partialMatches.length > 0) {
        console.log("--- Partial Matches ---");
        partialMatches.forEach((item) => {
          console.log(
            `ID: ${item.id}, Missing Items: ${item.missingItems.join(", ")}`
          );
        });
      }

      if (fullyUnmatched.length > 0) {
        console.log("--- Fully Unmatched Doc IDs ---");
        fullyUnmatched.forEach((item) => {
          console.log(
            `ID: ${item.id}, Missing Items: ${item.missingItems.join(", ")}`
          );
        });
      }

      console.log("============================");
      fetchAllData();
    } catch (error) {
      console.error("Error in handleAddDiscountPrices:", error);
    } finally {
      setLoading(false);
    }
  };

  const runDoctorAndDiscountUpdate = async () => {
    try {
      setLoading(true);
      syncAllHisToRrcp();
      await handleFetchDoctorMappings();
      await handleAddDiscountPrices();
    } catch (err) {
      console.error("Error in doctor + discount processing:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (id, value) => {
    setEditing((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

  const downloadUnmatchedSummary = () => {
    const uniqueDoctors = [
      ...new Set(unmatchedDoctorData.map((doc) => doc["Referring Doctor"])),
    ].filter(Boolean);
    const uniqueItems = [
      ...new Set(
        matchedData
          .filter((doc) => doc.discountStatus === "unmatched")
          .map((doc) => doc["Billable Items"])
      ),
    ].filter(Boolean);

    exportStyledExcel(
      [
        { name: "Unmatched Doctors", rows: uniqueDoctors.map((name) => ({ Doctor: name })) },
        { name: "Unmatched Billable Items", rows: uniqueItems.map((item) => ({ "Billable Item": item })) },
      ],
      "MedLedger_Unmatched_Doctors_and_Items.xlsx"
    );
  };
  //comment this
  useEffect(() => {
    const fetchPROs = async () => {
      const snapshot = await getDocs(collection(db, "PRO"));
      const names = snapshot.docs.map((doc) => doc.data().name);
      //.filter(name => name && name.toUpperCase() !== 'SELF'); // Exclude SELF
      setProNames(names);
    };

    fetchPROs();
  }, []);

  useEffect(() => {
    setMatchedCount(getFilteredDataForTab("matched").length);
    setPartialCount(getFilteredDataForTab("unmatched").length);
    setUnmatchedDoctorCount(getFilteredDataForTab("unmatchedDoctor").length);
    setUnmatchedProCount(getFilteredDataForTab("unmatchedPro").length);
    setSelfCount(getFilteredDataForTab("self").length);
    setRmpCount(getFilteredDataForTab("rmp").length);
    setEmptyCount(getFilteredDataForTab("empty").length);
    setFlaggedCount(getFilteredDataForTab("flagged").length);
  }, [
    startDate,
    endDate,
    filters,
    matchedData,
    unmatchedDoctorData,
    selfData,
    rmpData,
    emptyData,
    flaggedData,
    unmatchedProData,
  ]);

  // Updated to fetch all data from uploads collection only
  useEffect(() => {
    fetchAllData();
  }, []);

  // Handle tab change to update filter options and clear filters

  useEffect(() => {
    setFilters({}); // Clear all filters on tab change
    setSortConfig({ key: null, direction: "asc" }); // Reset sort on tab change
    const updateFilterOptions = () => {
      let columns = [
        "#",
        "Patient ID",
        "Patient Name",
        "Referring Doctor",
        "Doctor",
        "PRO",
        "Notes",
        "RMP",
        "Items",
        "Billable Items",
        "Visit Description",
        "Total Price",
        "Total Discount Amount",
        "Total Net Price",
        "INCENTIVE_GROUP",
        "discountPrice",
        "sDisPayable",
        "userSDis",
        "rejected",
        "Visit Date Time",
      ];

      let dataSource;
      switch (activeTab) {
        case "matched":
          dataSource = matchedData.filter((doc) => doc.status === "matched");
          break;
        case "unmatched":
          dataSource = matchedData.filter((doc) => doc.status === "unmatched");
          break;
        case "unmatchedDoctor":
          dataSource = unmatchedDoctorData;
          break;
        case "self":
          dataSource = selfData;
          break;
        case "rmp":
          dataSource = rmpData;
          break;
        case "empty":
          dataSource = emptyData;
          break;
        case "unmatchedPro": // <=== ADD THIS CASE
          dataSource = unmatchedProData;
          break;
        case "delayCashier":
          dataSource = delayByCashierData;
          break;
        case "delayProToDoctor":
          dataSource = delayByProToDoctorData;
          break;
        default:
          dataSource = [];
      }

      const options = {};
      columns.forEach((col) => {
        const values = [...new Set(dataSource.map((doc) => doc[col] || ""))]
          .filter((val) => val !== "" && val !== null && val !== undefined)
          .sort();
        options[col] = values.map((val) => ({ value: val, selected: true }));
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
    doctorConfirmationPendingData, // Add this for reactivity
  ]);

  const handleSort = (column) => {
    let direction = "asc";
    if (sortConfig.key === column && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key: column, direction });
  };

  const getSortIcon = (column) => {
    if (sortConfig.key !== column) {
      return (
        <svg
          className="w-4 h-4 text-slate-400 hover:text-white transition-colors"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
          />
        </svg>
      );
    }

    if (sortConfig.direction === "asc") {
      return (
        <svg
          className="w-4 h-4 text-blue-200 hover:text-white transition-colors"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 15l7-7 7 7"
          />
        </svg>
      );
    } else {
      return (
        <svg
          className="w-4 h-4 text-blue-200 hover:text-white transition-colors"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      );
    }
  };

  const filterData = () => {
    let data;

    // Choose dataset based on activeTab (your existing logic)
    if (activeTab === "matched") {
      data = matchedData.filter((doc) => doc.status === "matched");
    } else if (activeTab === "unmatched") {
      data = matchedData.filter((doc) => doc.status === "unmatched");
    } else if (activeTab === "unmatchedDoctor") {
      data = unmatchedDoctorData;
    } else if (activeTab === "unmatchedPro") {
      data = unmatchedProData;
    } else if (activeTab === "self") {
      data = selfData;
    } else if (activeTab === "rmp") {
      data = rmpData;
    } else if (activeTab === "empty") {
      data = emptyData;
    } else if (activeTab === "delayCashier") {
      data = delayByCashierData;
    } else if (activeTab === "delayProToDoctor") {
      data = delayByProToDoctorData;
    } else if (activeTab === "flagged") {
      data = flaggedData;
    } else {
      data = [];
    }

    // Apply date range filter (your existing logic)
    if (startDate || endDate) {
      data = data.filter((doc) => {
        const rawDate = doc["Visit Date Time"];
        if (!rawDate) return false;
        const formattedVisitDate = formatDDMMYYYYtoYYYYMMDD(rawDate);
        if (startDate && formattedVisitDate < startDate) return false;
        if (endDate && formattedVisitDate > endDate) return false;
        return true;
      });
    }

    // Apply column filters (your existing logic)
    const filteredData = data.filter((doc) => {
      if (Object.keys(filters).length === 0) return true;
      return Object.keys(filters).every((col) => {
        const filterValues = filters[col];
        if (!filterValues || filterValues.length === 0) return false;
        const value = doc[col] || "";
        return filterValues.includes(value);
      });
    });

    // Apply sorting
    if (sortConfig.key) {
      filteredData.sort((a, b) => {
        const aValue = a[sortConfig.key] || "";
        const bValue = b[sortConfig.key] || "";

        // Handle numeric values
        if (!isNaN(aValue) && !isNaN(bValue)) {
          const numA = parseFloat(aValue);
          const numB = parseFloat(bValue);
          return sortConfig.direction === "asc" ? numA - numB : numB - numA;
        }

        // Handle string values
        const stringA = String(aValue).toLowerCase();
        const stringB = String(bValue).toLowerCase();

        if (sortConfig.direction === "asc") {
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
          const [day, month, year] = str.split("/");
          return new Date(`${year}-${month}-${day}`).getTime();
        };

        const dateA = parseDate(a["Visit Date Time"]);
        const dateB = parseDate(b["Visit Date Time"]);
        return dateB - dateA; // Descending (latest first)
      });
    }

    return filteredData;
  };

  const handleRefDoctorChange = (id, value) => {
    setEditedRefDoctors((prev) => ({ ...prev, [id]: value }));
  };

  const handleFilterClick = (column) => {
    setSelectedColumn(column);
    setShowFilterPopup(true);
    setSearchTerm(""); // Reset search term when opening popup
  };

  const handleFilterChange = (value, checked) => {
    setFilterOptions((prev) => ({
      ...prev,
      [selectedColumn]: prev[selectedColumn].map((opt) =>
        opt.value === value ? { ...opt, selected: checked } : opt
      ),
    }));
  };

  const handleSelectAll = (checked) => {
    setFilterOptions((prev) => ({
      ...prev,
      [selectedColumn]: prev[selectedColumn].map((opt) => ({
        ...opt,
        selected: checked,
      })),
    }));
  };

  const handleApplyFilter = () => {
    setFilters((prev) => {
      const newFilters = { ...prev };
      newFilters[selectedColumn] = filterOptions[selectedColumn]
        .filter((opt) => opt.selected)
        .map((opt) => opt.value);
      if (
        newFilters[selectedColumn].length ===
        filterOptions[selectedColumn].length
      ) {
        delete newFilters[selectedColumn];
      } else if (newFilters[selectedColumn].length === 0) {
        newFilters[selectedColumn] = [];
      }
      setShowFilterPopup(false);
      return newFilters;
    });
  };

  useEffect(() => {
    if (activeTab === "unmatched") {
      const fetchSpecialDiscountItems = async () => {
        const snapshot = await getDocs(collection(db, "specialDiscountMaster"));

        const items = snapshot.docs
          .map((doc) => doc.data())
          .filter(
            (item) =>
              item.require_approval === false ||
              item.require_approval === undefined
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

    const newId = formData.get("UniqueId")?.trim();
    const name = formData.get("Name")?.trim();

    if (!newId || !name) {
      alert("Please fill out all required fields.");
      return;
    }

    const ref = docRef(db, "specialDiscountMaster", newId);
    const snapshot = await getDoc(ref);

    if (snapshot.exists()) {
      alert("A document with this ID already exists.");
      return;
    }

    // Build the new document data from all input fields
    const data = {
      require_approval: true,
    };

    for (const [key, value] of formData.entries()) {
      if (key !== "submit") {
        data[key] = value.trim();
      }
    }

    // Save to Firestore
    await setDoc(ref, data);

    alert("✅ New item added for approval");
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

    const nextNumber =
      matchingIds.length > 0 ? Math.max(...matchingIds) + 1 : 1;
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

    alert(
      `✅ New mapping "${unmatchedDoc["Billable Items"]}" created as "${newId}"`
    );
  };

  useEffect(() => {
    const fetchModalities = async () => {
      const snap = await getDocs(collection(db, "specialDiscountMaster"));
      const uniqueModalities = new Set();
      snap.forEach((doc) => {
        const item = doc.data();
        if (item["Modalties"])
          uniqueModalities.add(item["Modalties"].toLowerCase());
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

    const nextNumber =
      matchingIds.length > 0 ? Math.max(...matchingIds) + 1 : 1;
    const newId = `${prefix}_${nextNumber}`;

    setUniqueId(newId);
  };

  const handleApplyDoctorMapping = async (doc) => {
    console.log("doc", doc);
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
        DEGREE: "",
        "CONTACT NO": "",
        "OLD PRO": "",
        "PRESENT PRO": "",
        "INCENTIVE GROUP": "",
        "CONVERSION INCENTIVE GROUP": "",
        "INCENTIVE CYCLE": "",
        CONFIRMATION: "",
        VERIFIED: "",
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
    const allSelected = options.every((opt) => opt.selected);

    // Filter options based on search term
    const filteredOptions = options.filter((opt) =>
      opt.value.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        onClick={() => setShowFilterPopup(false)}
      >
        <div
          className="brand-card p-5 shadow-2xl w-full max-w-sm max-h-[80vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Filter by {selectedColumn}
            </h3>
            <button
              onClick={() => setShowFilterPopup(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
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
              <span>{allSelected ? "Deselect All" : "Select All"}</span>
            </label>
          </div>

          <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg p-2.5 space-y-1.5">
            {filteredOptions.length === 0 ? (
              <p className="text-xs text-slate-400 py-2 text-center">No options available</p>
            ) : (
              filteredOptions.map((opt) => (
                <label key={opt.value} className="flex items-center py-0.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt.selected}
                    onChange={(e) =>
                      handleFilterChange(opt.value, e.target.checked)
                    }
                    className="mr-2 h-4 w-4 accent-indigo-600"
                  />
                  <span className="truncate">{opt.value}</span>
                </label>
              ))
            )}
          </div>
          <button
            onClick={handleApplyFilter}
            className="brand-btn-primary mt-4 w-full py-2 text-xs"
          >
            Apply Filter
          </button>
        </div>
      </div>
    );
  };

  const getTabClass = (tab) =>
    `px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
      activeTab === tab
        ? "bg-slate-900 text-white shadow-sm ring-1 ring-slate-900"
        : "bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-slate-900"
    }`;

  const renderTabs = () => (
    <div className="w-full py-1">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveTab("matched")}
          className={getTabClass("matched")}
        >
          Matched ({matchedCount})
        </button>
        <button
          onClick={() => setActiveTab("unmatchedPro")}
          className={getTabClass("unmatchedPro")}
        >
          Unmatched PRO ({unmatchedProCount})
        </button>

        <button
          onClick={() => setActiveTab("unmatched")}
          className={getTabClass("unmatched")}
        >
          Unmatched Items ({partialCount})
        </button>
        <button
          onClick={() => setActiveTab("unmatchedDoctor")}
          className={getTabClass("unmatchedDoctor")}
        >
          Unmatched Doctor ({unmatchedDoctorCount})
        </button>
        <button
          onClick={() => setActiveTab("self")}
          className={getTabClass("self")}
        >
          SELF ({selfCount})
        </button>
        <button
          onClick={() => setActiveTab("rmp")}
          className={getTabClass("rmp")}
        >
          RMP ({rmpCount})
        </button>
        <button
          onClick={() => setActiveTab("empty")}
          className={getTabClass("empty")}
        >
          Empty Referring Doctor ({emptyCount})
        </button>
        <button
          onClick={() => setActiveTab("delayCashier")}
          className={getTabClass("delayCashier")}
        >
          Delay: Cashier Handover
        </button>
        <button
          onClick={() => setActiveTab("delayProToDoctor")}
          className={getTabClass("delayProToDoctor")}
        >
          Delay: PRO to Doctor
        </button>
        <button
          onClick={() => setActiveTab("flagged")}
          className={getTabClass("flagged")}
        >
          Flagged Items ({flaggedCount})
        </button>
      </div>
    </div>
  );


  const getNextRmpId = async () => {
    const snapshot = await getDocs(collection(db, "RMP"));
    let maxIdNum = 0;

    snapshot.forEach((doc) => {
      const match = doc.id.match(/^RMP(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxIdNum) maxIdNum = num;
      }
    });

    const nextIdNum = maxIdNum + 1;
    return `RMP${String(nextIdNum).padStart(3, "0")}`;
  };

  const saveRmpIfNew = async (newRMP) => {
    if (!newRMP) return;
  
    const newRmpLower = newRMP.toLowerCase();
  
    try {
      // 1️⃣ Check if RMP already exists in DB (case-insensitive)
      const rmpRef = collection(db, "RMP");
      const snapshot = await getDocs(rmpRef);
      const exists = snapshot.docs.some(doc =>
        doc.data().name.toLowerCase() === newRmpLower
      );
      if (exists) {
        console.log(`RMP "${newRMP}" already exists`);
        return;
      }
  
      // 2️⃣ Generate new ID and save
      const nextId = await getNextRmpId();
      await setDoc(doc(db, "RMP", nextId), {
        id: nextId,
        Location: "",
        PRO: "",
        name: newRMP,
        savedAt: new Date().toISOString(),
      });
  
      // 3️⃣ Update local state
      setRmpNames((prev) => [...prev, newRMP].sort());
      console.log(`✅ Added new RMP: ${newRMP}`);
    } catch (error) {
      console.error("❌ Failed to save RMP:", error);
    }
  };
  
  

  // --- Updated handleSaveRefDoctor ---
  const handleSaveRefDoctor = async (docData) => {
    const newRefDoctor = editedRefDoctors[docData.id];
    const newRMP = editedRMP[docData.id];
    const newAssigningDoctor = selectedAssigningDoctorMapping[docData.id];
    const newProductivity = doctorProductivity[docData.id];

    const refDoctorChanged =
      newRefDoctor && newRefDoctor !== docData["Referring Doctor"];
    const rmpChanged = newRMP && newRMP !== docData["RMP"];
    const assigningDoctorChanged =
      newAssigningDoctor && newAssigningDoctor !== docData.assigningDoctorId;
    const productivityChanged =
      newProductivity && newProductivity !== docData.docproductivity;

    if (!refDoctorChanged && !rmpChanged) return;

    try {
      const updateData = {
        require_approval: true,
        referringDoctorNameAddedByName: currentUserInfo.name,
        referringDoctorNameAddedByUid: currentUserInfo.uid,
      };

      if (refDoctorChanged) {
        updateData["Referring Doctor_new"] = newRefDoctor;
      }
      if (rmpChanged) {
        updateData["RMP"] = newRMP;
      }
      if (assigningDoctorChanged) {
        updateData["assigningDoctorId"] = newAssigningDoctor;
        updateData["assigningDoctorName"] =
          assigningDoctors.find((d) => d.assignId === newAssigningDoctor)
            ?.name || "";
      }
      if (productivityChanged) {
        updateData["docproductivity"] = newProductivity;
      }

      await updateDoc(doc(db, "uploads", docData.id), updateData);

      if (rmpChanged) {
        await saveRmpIfNew(newRMP);
      }

      alert("Referring doctor and/or RMP updated");
    } catch (error) {
      console.error("Error updating referring doctor or RMP:", error);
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
    if (newSDisPayable !== undefined)
      updatePayload.sDisPayable = Number(newSDisPayable) || 0;
    if (newAdjustment !== undefined)
      updatePayload.userSDis = Number(newAdjustment) || 0;
    if (newAdjRemarks !== undefined)
      updatePayload.adjustmentRemarks = newAdjRemarks;
    if (newAssigningDoctor !== undefined) {
      updatePayload.assigningDoctorId = newAssigningDoctor;
      updatePayload.assigningDoctorName =
        assigningDoctors.find((d) => d.assignId === newAssigningDoctor)?.name ||
        "";
    }
    if (newProductivity !== undefined)
      updatePayload.docproductivity = newProductivity;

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

  const updateDoctorProNewByName = async (doctorName, proName) => {
    try {
      const targetName = cleanName(doctorName);
  
      // 🔍 Fetch all doctors (since Firestore can't do case-insensitive fuzzy queries easily)
      const snapshot = await getDocs(collection(db, "DoctorMaster"));
  
      let found = false;
  
      for (const doctorDoc of snapshot.docs) {
        const dbName = cleanName(doctorDoc.data()["DR.NAME"]);
  
        if (dbName === targetName) {
          await updateDoc(doc(db, "DoctorMaster", doctorDoc.id), {
            "PRESENT PRO_new": proName,
            require_approval: true,
          });
  
          console.log(`✅ Updated PRESENT PRO_new for doctor: ${doctorName} (${doctorDoc.id})`);
          found = true;
          break; // stop after first match
        }
      }
  
      if (!found) {
        console.warn(`⚠️ No doctor found matching name: ${doctorName}`);
      }
    } catch (error) {
      console.error("❌ Error updating doctor PRO:", error);
    }
  };

  //update below function for kashis
  const handleSaveSDis = async (doc) => {
    const isSpecialUser =
      currentUserInfo.uid === "ujucVMyuGmNotHSUhXv1g8cnufz1";

    const proName =  editedPRO[doc.id];
    const selectedAssigningDoctorId = selectedAssigningDoctorMapping[doc.id];
    const selectedAssigningDoctorName =
      assigningDoctors.find((d) => d.assignId === selectedAssigningDoctorId)
        ?.name || "";
    const productivityValue = doctorProductivity[doc.id]; // 🔹 Get productivity from state
    //console.log (JSON.stringify(doc,null,2))
    //console.log(selectedAssigningDoctorId,selectedAssigningDoctorName)

    // 🔹 Special user logic
    if (isSpecialUser) {
      if (!selectedAssigningDoctorId) {
        alert("Please select an assigning doctor");
        return;
      }
      try {
        await updateDoc(docRef(db, "uploads", doc.id), {
          assigningDoctorId: selectedAssigningDoctorId,
          assigningDoctorName: selectedAssigningDoctorName,
          ...(productivityValue !== undefined && {
            docproductivity: productivityValue,
          }), // include if set
        });
        alert("Assigning Doctor saved");
      } catch (error) {
        console.error("❌ Error saving assigning doctor:", error);
        alert("Failed to save assigning doctor.");
      }
      return;
    }

    // 🔹 Normal user logic
    const rawUserSDis = editing[doc.id];
    const userSDis =
      rawUserSDis !== undefined && rawUserSDis !== ""
        ? parseFloat(rawUserSDis)
        : null;

    if (rawUserSDis !== undefined && rawUserSDis !== "" && isNaN(userSDis)) {
      alert("Enter valid S. Dis");
      return;
    }

    const adjustmentRemarks =
      remarksEditing[doc.id] ?? doc.adjustmentRemarks ?? "";

    let updatePayload = {
      adjustmentRemarks,
    };

    // If userSDis is given, add approval fields
    if (userSDis !== null) {
      updatePayload = {
        ...updatePayload,
        userSDis,
        rejected: false,
        sDisAdded: true,
        approved: false,
        sDisAddedAt: new Date().toISOString(),
        sDisAddedByName: currentUserInfo.name,
        sDisAddedByUid: currentUserInfo.uid,
      };
    }

    // Add PRO if selected
    if (proName) {
      console.log(proName)
      // 🔥 Call update function
      await updateDoctorProNewByName(doc.Doctor, proName);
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
      await updateDoc(docRef(db, "uploads", doc.id), updatePayload);
      alert(
        userSDis !== null
          ? "Data saved, pending admin approval"
          : "Data saved successfully"
      );
    } catch (error) {
      console.error("❌ Error saving data:", error);
      alert("Failed to save data.");
    }
  };

  const excelDateToJSDate = (serial) => {
    if (typeof serial !== "number" || isNaN(serial) || serial <= 0) {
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
    if (typeof serial !== "number") return ""; // prevent NaN

    const excelEpoch = new Date(1899, 11, 30);
    const date = new Date(excelEpoch.getTime() + serial * 24 * 60 * 60 * 1000);

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
  };

  // Utility: Parse "DD/MM/YYYY" to "YYYY-MM-DD"
  const formatDDMMYYYYtoYYYYMMDD = (str) => {
    if (!str || typeof str !== "string" || !str.includes("/")) return "";
    const parts = str.split("/");
    if (parts.length !== 3) return "";
    const [day, month, year] = parts;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };

  const getFilteredDataForTab = (tabName) => {
    let data;
    if (tabName === "matched") {
      data = matchedData.filter((doc) => doc.status === "matched");
    } else if (tabName === "unmatched") {
      data = matchedData.filter((doc) => doc.status === "unmatched");
    } else if (tabName === "unmatchedDoctor") {
      data = unmatchedDoctorData;
    } else if (tabName === "unmatchedPro") {
      data = unmatchedProData;
    } else if (tabName === "self") {
      data = selfData;
    } else if (tabName === "rmp") {
      data = rmpData;
    } else if (tabName === "empty") {
      data = emptyData;
    } else if (tabName === "delayCashier") {
      data = delayByCashierData;
    } else if (tabName === "delayProToDoctor") {
      data = delayByProToDoctorData;
    } else if (tabName === "flagged") {
      data = flaggedData;
    } else {
      data = [];
    }

    // Apply date range filter
    if (startDate || endDate) {
      data = data.filter((doc) => {
        const rawDate = doc["Visit Date Time"]; // e.g., "01/08/2025"
        if (!rawDate) return false;

        // Use the same formatDDMMYYYYtoYYYYMMDD function as filterData
        const formattedVisitDate = formatDDMMYYYYtoYYYYMMDD(rawDate);

        if (startDate && formattedVisitDate < startDate) return false;
        if (endDate && formattedVisitDate > endDate) return false;
        return true;
      });
    }

    // Apply column filters
    return data
      .filter((doc) => {
        if (Object.keys(filters).length === 0) return true;
        return Object.keys(filters).every((col) => {
          const filterValues = filters[col];
          if (!filterValues || filterValues.length === 0) return false;
          const value = doc[col] || "";
          return filterValues.includes(value);
        });
      })
      .sort((a, b) => {
        const serialA = parseInt(a["#"], 10) || 0;
        const serialB = parseInt(b["#"], 10) || 0;
        return serialA - serialB;
      });
  };
  const handleDownloadExcel = async () => {
    const workbook = new ExcelJS.Workbook();

    // Define the desired column order and their display names
    const columnOrder = [
      { key: "#", displayName: "#" },
      { key: "Visit Date Time", displayName: "Visit Date Time" },
      { key: "Last Receipt Date Time", displayName: "Last Receipt Date Time" },
      { key: "originalVisitId", displayName: "Visit ID" },
      { key: "Emergency", displayName: "Emergency" },
      { key: "Patient ID", displayName: "Patient ID" },
      { key: "Patient Name", displayName: "Patient Name" },
      { key: "Sex", displayName: "Sex" },
      { key: "Modalities", displayName: "Modalities" },
      { key: "Visit Description", displayName: "Visit Description" },
      { key: "Referring Doctor", displayName: "Referring Doctor" },
      { key: "Visit Status", displayName: "Visit Status" },
      { key: "Notes", displayName: "Notes" },
      { key: "Receipt Status", displayName: "Receipt Status" },
      { key: "# billable items", displayName: "# billable items" },
      { key: "Billable Items", displayName: "Billable Items" },
      { key: "Total Price", displayName: "Total Price" },
      { key: "Total Discount Amount", displayName: "Total Discount Amount" },
      { key: "Total Net Price", displayName: "Total Net Price" },
      { key: "Total Payment Received", displayName: "Total Payment Received" },
      { key: "Total Refund Amount", displayName: "Total Refund Amount" },
      { key: "Balance Amount", displayName: "Balance Amount" },
      { key: "No. of payments", displayName: "No. of payments" },
      {
        key: "Earliest Payment Date Time",
        displayName: "Earliest Payment Date Time",
      },
      { key: "Last Payment Date Time", displayName: "Last Payment Date Time" },
      { key: "Payment Types", displayName: "Payment Types" },
      { key: "Payment Notes", displayName: "Payment Notes" },
      { key: "Cashiers", displayName: "Cashiers" },
      { key: "PRO", displayName: "PRO NAME" },
      // First-tab-only columns
      {
        key: "INCENTIVE_GROUP",
        displayName: "INCENTIVE_GROUP",
        firstTabOnly: true,
      },
      { key: "discountPrice", displayName: "S DIS MASTER", firstTabOnly: true },
      { key: "sDisPayable", displayName: "S Dis Payable", firstTabOnly: true },
      { key: "userSDis", displayName: "ADJUSTMENT", firstTabOnly: true },
      {
        key: "adjustmentRemarks",
        displayName: "Adjustment Remarks",
        firstTabOnly: true,
      },
      {
        key: "approvedbyname",
        displayName: "Adjustment Approved by",
        firstTabOnly: true,
      },
      { key: "approvedPaymentAmount", displayName: "Approved Payment Amount", firstTabOnly: true },
      { key: "paidAmount", displayName: "Pending Payment Amount", firstTabOnly: true },
      {
        key: "paymentRemarks",
        displayName: "Payment Remarks",
        firstTabOnly: true,
      },
      {
        key: "paidapprovedbyname",
        displayName: "Payment Approved by",
        firstTabOnly: true,
      },
      { key: "Balance", displayName: "Balance", firstTabOnly: true }, // Balance column
    ];

    // Define date fields for proper formatting
    const dateFields = [
      "Visit Date Time",
      "Last Receipt Date Time",
      "Earliest Payment Date Time",
      "Last Payment Date Time",
    ];

    // Tab names as provided
    const tabNames = [
      "matched",
      "unmatched",
      "unmatchedDoctor",
      "delayCashier",
      "delayProToDoctor",
      "flagged",
      "empty",
      "self",
      "rmp",
    ];

    for (const tabName of tabNames) {
      const filteredData = getFilteredDataForTab(tabName); // Assume this function exists
      if (!Array.isArray(filteredData) || filteredData.length === 0) continue;

      // Create worksheet
      const worksheet = workbook.addWorksheet(tabName);

      // Filter columns for the current tab (include firstTabOnly columns only for 'matched')
      const tabColumns = columnOrder.filter(
        (col) => tabName === "matched" || !col.firstTabOnly
      );

      // Define columns for the worksheet
      worksheet.columns = tabColumns.map(({ displayName }) => ({
        header: displayName,
        key: displayName,
        width: 20,
      }));

      // Style header row (gray background)
      worksheet.getRow(1).eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD3D3D3" }, // Gray background
        };
        cell.font = { bold: true };
        cell.alignment = { horizontal: "center", vertical: "middle" };
      });

      // Apply yellow background to specific columns
      const yellowColumns = [
        "PRO NAME",
        "INCENTIVE_GROUP",
        "S DIS MASTER",
        "S Dis Payable",
        "ADJUSTMENT",
        "Adjustment Remarks",
        "Adjustment Approved by",
        "Approved Payment Amount",
        "Pending Payment Amount",
        "Payment Remarks",
        "Payment Approved by",
      ];
      worksheet.columns.forEach((column, index) => {
        if (yellowColumns.includes(column.header)) {
          worksheet.getColumn(index + 1).eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFFFF00" }, // Yellow background
            };
          });
        }
      });

      // Process and add data
      filteredData.forEach((row) => {
        const newRow = {};
        tabColumns.forEach(({ key, displayName }) => {
          let value =
            key === "PRO"
              ? row["PRO_new"] !== undefined
                ? row["PRO_new"]
                : row["PRO"]
              : row[key];

          // Handle date fields
          if (dateFields.includes(key)) {
            if (typeof value === "number") {
              value = excelDateToJSDate(value); // Use provided function
            } else if (typeof value === "string") {
              // Attempt to parse ISO or common date strings
              value = new Date(value);
              if (isNaN(value.getTime())) {
                value = null; // Invalid date string
              }
            } else {
              value = null; // Handle non-date values
            }
            newRow[displayName] =
              value instanceof Date && !isNaN(value.getTime()) ? value : "";
          } else {
            newRow[displayName] = (value ?? "") + ""; // Convert to string, handle null/undefined
          }
        });

        // Calculate Balance for 'matched' tab
        if (tabName === "matched") {
          const sDisPayable = parseFloat(row["sDisPayable"]) || 0;
          const userSDis =
            row.approved === true ? parseFloat(row["userSDis"]) || 0 : 0;
          const approvedPaymentAmount =
            parseFloat(row["approvedPaymentAmount"]) || 0;
          const paidAmount = parseFloat(row["paidAmount"]) || 0;
          newRow["Balance"] =
            sDisPayable + userSDis - approvedPaymentAmount - paidAmount;
        }

        worksheet.addRow(newRow);
      });

      // Apply date format to date columns
      dateFields.forEach((field) => {
        const col = worksheet.getColumn(field);
        if (col) {
          col.eachCell({ includeEmpty: false }, (cell) => {
            if (cell.value instanceof Date && !isNaN(cell.value.getTime())) {
              cell.numFmt = "dd/mm/yyyy hh:mm";
            }
          });
        }
      });
    }

    // Save the workbook
    try {
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "All_Doctor_Data.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error generating Excel:", error);
      alert("Failed to generate Excel file.");
    }
  };

  function handleAssigningDoctorChange(rowId, doctorId) {
    setSelectedAssigningDoctorMapping((prev) => ({
      ...prev,
      [rowId]: doctorId,
    }));

    //console.log(`✅ Changed assigning doctor for row ${rowId} → ${doctorId || 'None'}`);
  }
  const handledelete = async (doc) => {
    try {
      if (!doc?.id) {
        console.error("No document ID found:", doc);
        return;
      }
  
      await deleteDoc(docRef(db, "uploads", doc.id));
      console.log(`Document ${doc.id} deleted successfully`);
       // ✅ Optionally update local state so UI refreshes
    setFlaggedData((prev) => prev.filter((row) => row.id !== doc.id));
    } catch (error) {
      console.error("Error deleting document:", error);
    }
  };
   

  const calculateLatestAssignId = () => {
    if (assigningDoctors.length === 0) return "assign0001";
  
    // Sort by existing IDs and get the last number
    const lastId = assigningDoctors
      .map((d) => parseInt(d.assignId.replace("assign", ""), 10))
      .sort((a, b) => a - b)
      .pop();
  
    return `assign${String(lastId + 1).padStart(4, "0")}`;
  };
  const handleAddNewDoctor = async () => {
    if (!newDoctorName.trim()) {
      alert("Enter doctor name");
      return;
    }
  
    const id = latestAssignId;
    const docRef = doc(db, "assigningDoctor", id);
  
    try {
      await setDoc(docRef, {
        assignId: id,
        name: newDoctorName.trim(),
        createdAt: new Date().toISOString(),
      });
  
      // Update local state so dropdown shows immediately
      setAssigningDoctors((prev) => [...prev, { assignId: id, name: newDoctorName.trim() }]);
      setShowAddDoctorModal(false);
      setNewDoctorName("");
      alert(`Doctor added with ID ${id}`);
    } catch (err) {
      console.error(err);
      alert("Failed to add doctor");
    }
  };
  const renderTable = () => (
    <TableComponent
      activeTab={activeTab}
      filters={filters}
      filterData={filterData} // Pass the filterData function
      handleSort={handleSort}
      getSortIcon={getSortIcon}
      handleFilterClick={handleFilterClick}
      downloadUnmatchedSummary={downloadUnmatchedSummary}
      proNames={proNames}
      rmpNames={rmpNames}
      editedPRO={editedPRO}
      setEditedPRO={setEditedPRO}
      editedRMP={editedRMP}
      setEditedRMP={setEditedRMP}
      editedRefDoctors={editedRefDoctors}
      handleRefDoctorChange={handleRefDoctorChange}
      editedSDisPayable={editedSDisPayable}
      setEditedSDisPayable={setEditedSDisPayable}
      editing={editing}
      handleInputChange={handleInputChange}
      remarksEditing={remarksEditing}
      setRemarksEditing={setRemarksEditing}
      currentUserInfo={currentUserInfo}
      assigningDoctors={assigningDoctors}
      selectedAssigningDoctorMapping={selectedAssigningDoctorMapping}
      handleAssigningDoctorChange={handleAssigningDoctorChange}
      customDoctorMapping={customDoctorMapping}
      setCustomDoctorMapping={setCustomDoctorMapping}
      handleSaveSDis={handleSaveSDis}
      handleSaveRefDoctor={handleSaveRefDoctor}
      handleSaveRMP={handleSaveRMP}
      handledelete={handledelete}
      specialDiscountItems={specialDiscountItems}
      selectedMapping={selectedMapping}
      handleUnmatchedMappingChange={handleUnmatchedMappingChange}
      openAddNewModal={openAddNewModal}
      handleApplyMapping={handleApplyMapping}
      doctorMasterList={doctorMasterList}
      selectedDoctorMapping={selectedDoctorMapping}
      handleDoctorMappingChange={handleDoctorMappingChange}
      openAddNewDoctorModal={openAddNewDoctorModal}
      handleApplyDoctorMapping={handleApplyDoctorMapping}
      visibleCount={visibleCount}
      setVisibleCount={setVisibleCount}
      editedAdjustment={editedAdjustment}
      setEditedAdjustment={setEditedAdjustment}
      editedAdjRemarks={editedAdjRemarks}
      setEditedAdjRemarks={setEditedAdjRemarks}
      setLatestAssignId={setLatestAssignId}
      calculateLatestAssignId={calculateLatestAssignId}
      setShowAddDoctorModal={setShowAddDoctorModal}
    />

  );


  return (
    <div className="space-y-5 pb-10">
      {/* Executive RRCP Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 text-white p-6 md:p-7 shadow-lg">
        <div
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-indigo-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                MedLedger Engine
              </span>
              {lastDate && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-slate-200 border border-white/10">
                  Last upload: {lastDate}
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-[28px] font-bold tracking-tight leading-tight">
              Doctor Matching &amp; Discount Processor
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Match uploaded visits against Doctor &amp; Discount masters, resolve exceptions, and stage adjustments.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5 rounded-xl bg-white/5 border border-white/10 p-3 backdrop-blur-sm">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <button
              onClick={runDoctorAndDiscountUpdate}
              disabled={loading}
              className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-4 py-2 rounded-lg text-xs transition disabled:opacity-50"
            >
              {loading ? "Processing..." : "Process Data"}
            </button>
            <button
              onClick={handleDownloadExcel}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold px-4 py-2 rounded-lg text-xs transition"
            >
              Download Excel
            </button>
          </div>
        </div>
      </div>

      {/* Clickable Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Matched Visits", value: matchedCount, tab: "matched", tone: "text-emerald-600", bar: "bg-emerald-500" },
          { label: "Unmatched Items", value: partialCount, tab: "unmatched", tone: "text-amber-600", bar: "bg-amber-500" },
          { label: "Unmatched Doctors", value: unmatchedDoctorCount, tab: "unmatchedDoctor", tone: "text-rose-600", bar: "bg-rose-500" },
          { label: "Unmatched PRO", value: unmatchedProCount, tab: "unmatchedPro", tone: "text-indigo-600", bar: "bg-indigo-500" },
        ].map((stat) => (
          <button
            key={stat.tab}
            type="button"
            onClick={() => setActiveTab(stat.tab)}
            className={`brand-card brand-card-hover p-4 text-left relative overflow-hidden ${
              activeTab === stat.tab ? "ring-2 ring-indigo-500/40 border-indigo-300" : ""
            }`}
          >
            <div className={`absolute top-0 left-0 right-0 h-1 ${stat.bar}`} />
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {stat.label}
            </div>
            <div className={`text-2xl font-bold tabular-nums mt-1.5 ${stat.tone}`}>
              {stat.value}
            </div>
          </button>
        ))}
      </div>

      {renderTabs()}
      {loading ? (
        <div className="brand-card p-6 text-sm text-slate-500 flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
          Loading RRCP records...
        </div>
      ) : (
        renderTable()
      )}
      {renderFilterPopup()}
      {newEntryModalDoc && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="brand-card p-6 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add New Billable Item</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Item will be staged in Special Discount Master for Admin approval.
                </p>
              </div>
              <button
                onClick={() => setNewEntryModalDoc(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition text-xl"
              >
                &times;
              </button>
            </div>

            <form
              onSubmit={(e) => handleAddNewBillableItem(e, newEntryModalDoc)}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unique ID</label>
                  <input
                    type="text"
                    name="UniqueId"
                    className="brand-input w-full bg-slate-50 text-slate-500 font-mono text-xs"
                    value={uniqueId}
                    readOnly
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Modality</label>
                  <select
                    name="Modalities"
                    className="brand-input w-full text-xs"
                    value={selectedModality}
                    onChange={handleModalityChange}
                    required
                  >
                    <option value="">Select modality</option>
                    {modalities.map((mod) => (
                      <option key={mod} value={mod}>
                        {mod.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
                  <input
                    type="text"
                    name="Name"
                    className="brand-input w-full text-xs"
                    defaultValue={newEntryModalDoc["Billable Items"]}
                  />
                </div>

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
                  <div key={field}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{field}</label>
                    <input
                      type="number"
                      step="0.01"
                      name={field}
                      placeholder="0.00"
                      className="brand-input w-full text-xs"
                    />
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Exception</label>
                  <input
                    type="text"
                    name="Exception"
                    placeholder="Optional note"
                    className="brand-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewEntryModalDoc(null)}
                  className="brand-btn-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="brand-btn-primary px-5 py-2 text-xs"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showAddDoctorModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm z-50 p-4">
          <div className="brand-card p-6 shadow-2xl w-full max-w-md">
            <h3 className="text-base font-bold text-slate-900 mb-1">Add New Assigning Doctor</h3>
            <p className="text-xs text-slate-500 mb-4">Generated ID: <span className="font-mono font-semibold text-slate-700">{latestAssignId}</span></p>
            <input
              type="text"
              placeholder="Enter doctor name"
              value={newDoctorName}
              onChange={(e) => setNewDoctorName(e.target.value)}
              className="brand-input w-full py-2.5 mb-5"
            />
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setShowAddDoctorModal(false)}
                className="brand-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleAddNewDoctor}
                className="brand-btn-primary px-4 py-2 text-xs"
              >
                Save Doctor
              </button>
            </div>
          </div>
        </div>
      )}

      {addDoctorModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
          <div className="brand-card p-6 shadow-2xl max-h-[90vh] overflow-y-auto w-full max-w-4xl">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add New Doctor</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Doctor will be staged in Doctor Master for Admin approval.
                </p>
              </div>
              <button
                onClick={() => setAddDoctorModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition text-xl"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.keys(newDoctorData).map((key) => {
                if (key === "require_approval") return null;
                const isReadOnly = key === "UniqueId" || key === "DR.NAME  ";
                return (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {key.trim()}
                    </label>
                    <input
                      type="text"
                      value={newDoctorData[key] ?? ""}
                      readOnly={isReadOnly}
                      className={`brand-input w-full text-xs ${
                        isReadOnly ? "bg-slate-50 text-slate-500 font-medium" : ""
                      }`}
                      onChange={(e) =>
                        setNewDoctorData((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                onClick={() => setAddDoctorModalOpen(false)}
                className="brand-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitNewDoctor}
                className="brand-btn-primary px-5 py-2 text-xs"
              >
                Submit for Approval
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorMatcher;