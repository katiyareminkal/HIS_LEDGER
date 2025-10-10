import { useEffect, useState, useMemo } from "react";
import {
  getDocs,
  collection,
  query,
  where,
  updateDoc,
  doc,
  getDoc,
  deleteField,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "../../Firebase/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { Calendar1Icon } from "lucide-react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { parse, format } from "date-fns";

const PendingApprovalPage = () => {
  const [activeTab, setActiveTab] = useState("adjustment");
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adjustmentData, setAdjustmentData] = useState([]);
  const [rejectedData, setRejectedData] = useState([]);
  const [paymentApprovalData, setPaymentApprovalData] = useState([]);
  const [doctorMappingData, setDoctorMappingData] = useState([]);
  const [specialDiscountData, setSpecialDiscountData] = useState([]);
  const [proUpdateData, setProUpdateData] = useState([]);
  const [remarks, setRemarks] = useState({}); // store remarks by row id
  const [referringDoctorUpdateData, setReferringDoctorUpdateData] = useState(
    []
  );
  const [currentUserInfo, setCurrentUserInfo] = useState({
    uid: "",
    name: "",
  });
  const [selected, setSelected] = useState([]);
  const [dateFilter, setDateFilter] = useState("");
  const [dateRange, setDateRange] = useState([null, null]);
  //const [startDate, endDate] = dateRange;
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleRemarkChange = (id, value) => {
    setRemarks((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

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
            setUserRole(data.role || "");
          }
        } catch (error) {
          console.error("Error fetching user:", error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        const matchedSnap = await getDocs(
          query(
            collection(db, "uploads"),
            where("processedStatus", "==", "matched")
          )
        );
        const matched = matchedSnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setAdjustmentData(
          matched.filter(
            (item) => item.approved === false && item.rejected !== true
          )
        );

        setPaymentApprovalData(
          matched.filter((item) => 
            item["paid approved"] === false && 
            item.rejected !== true
          )
        );

        const doctorSnap = await getDocs(
          query(
            collection(db, "DoctorMaster"),
            where("require_approval", "==", true)
          )
        );
        setDoctorMappingData(
          doctorSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        const discountSnap = await getDocs(
          query(
            collection(db, "specialDiscountMaster"),
            where("require_approval", "==", true)
          )
        );
        setSpecialDiscountData(
          discountSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        const proSnap = await getDocs(
          query(collection(db, "PRO"), where("require_approval", "==", true))
        );
        setProUpdateData(
          proSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        const repoSnap = await getDocs(
          query(
            collection(db, "uploads"),
            where("processedStatus", "==", "empty"),
            where("require_approval", "==", true)
          )
        );
        setReferringDoctorUpdateData(
          repoSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch matched uploads
        const matchedSnap = await getDocs(
          query(
            collection(db, "uploads"),
            where("processedStatus", "==", "matched")
          )
        );
        const matched = matchedSnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        // Adjustment data
        setAdjustmentData(
          matched.filter(
            (item) => item.approved === false && item.rejected !== true
          )
        );

        // Payment approval data
        setPaymentApprovalData(
          matched.filter((item) => 
            item["paid approved"] === false && 
            item.rejected !== true
          )
        );

        // 🔹 Rejected data
        setRejectedData(matched.filter((item) => item.rejected === true));

        // Doctor master
        const doctorSnap = await getDocs(
          query(
            collection(db, "DoctorMaster"),
            where("require_approval", "==", true)
          )
        );
        setDoctorMappingData(
          doctorSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        // Special discount
        const discountSnap = await getDocs(
          query(
            collection(db, "specialDiscountMaster"),
            where("require_approval", "==", true)
          )
        );
        setSpecialDiscountData(
          discountSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        // PRO update
        const proSnap = await getDocs(
          query(collection(db, "PRO"), where("require_approval", "==", true))
        );
        setProUpdateData(
          proSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );

        // Referring doctor updates
        const repoSnap = await getDocs(
          query(
            collection(db, "uploads"),
            where("processedStatus", "==", "empty"),
            where("require_approval", "==", true)
          )
        );
        setReferringDoctorUpdateData(
          repoSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
        );
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    setSelected([]);
    setDateFilter("");
  }, [activeTab]);

  const totalAdjustmentAmount = adjustmentData.reduce(
    (sum, item) => sum + (Number(item.userSDis) || 0),
    0
  );
  const totalPaidAmount = paymentApprovalData.reduce(
    (sum, item) => sum + (Number(item.paidAmount) || 0),
    0
  );

  const selectedSum = useMemo(() => {
    let data = [];
    if (activeTab === "adjustment") {
      data = adjustmentData;
      return data
        .filter((item) => selected.includes(item.id))
        .reduce((sum, item) => sum + (Number(item.userSDis) || 0), 0);
    } else if (activeTab === "payment") {
      data = paymentApprovalData;
      return data
        .filter((item) => selected.includes(item.id))
        .reduce((sum, item) => sum + (Number(item.paidAmount) || 0), 0);
    }
    return 0;
  }, [activeTab, selected, adjustmentData, paymentApprovalData]);

  const excelDateToString = (serial, dateOnly = false) => {
    const days = Math.floor(serial);
    const excelEpoch = new Date(1899, 11, 30);
    const datePart = new Date(
      excelEpoch.getTime() + days * 24 * 60 * 60 * 1000
    );
    const day = String(datePart.getDate()).padStart(2, "0");
    const month = String(datePart.getMonth() + 1).padStart(2, "0");
    const year = datePart.getFullYear();

    if (dateOnly) {
      return `${day}/${month}/${year}`;
    }

    const fractionalDay = serial - days;
    const totalSeconds = Math.round(fractionalDay * 86400);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? "PM" : "AM";
    return `${day}/${month}/${year}, ${String(displayHours).padStart(
      2,
      "0"
    )}:${String(minutes).padStart(2, "0")} ${ampm}`;
  };

  const handleApprove = async (collectionName, docId) => {
    try {
      console.log("handleApprove called:", {
        collectionName,
        docId,
        activeTab,
      });
      const isAdjustment = activeTab === "adjustment";
      const isPayment = activeTab === "payment";
      const isDoctor = activeTab === "doctor";
      const isDiscount = activeTab === "discount";
      const isPro = activeTab === "pro";
      const isRef = activeTab === "ReferringDoctors";

      const actualCollection =
        isAdjustment || isPayment || isRef ? "uploads" : collectionName;
      const docRef = doc(db, actualCollection, docId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        console.error("Document does not exist:", { collectionName, docId });
        throw new Error("Document does not exist");
      }

      const docData = docSnap.data();
      console.log("Document data:", docData);

      const updateData = {};
      const deleteFields = {};

      if (isAdjustment) {
        if (docData.approved === true) {
          console.warn("Document already approved:", docId);
          alert("This adjustment is already approved");
          return;
        }
        updateData.approved = true;

        updateData.approvalTimestamp = serverTimestamp();
        updateData.approvedbyname = currentUserInfo?.name || "Unknown";
        updateData.approvedbyuid = currentUserInfo?.uid || "Unknown";
        // ✅ Save remarks only for adjustment
        if (remarks[docId]) {
          updateData.approvalRemarks = remarks[docId];
        }
      }

      if (isPayment) {
        if (docData["paid approved"] === true) {
          console.warn("Document already paid approved:", docId);
          alert("This payment is already approved");
          return;
        }
        if (docData.paidAmount <= 0) {
          console.warn("Invalid paidAmount:", docData.paidAmount);
          alert("No valid payment amount to approve");
          return;
        }
        
        // Track approved payment separately from pending payments
        const currentApprovedAmount = Number(docData.approvedPaymentAmount || 0);
        const pendingPaymentAmount = Number(docData.paidAmount || 0);
        
        updateData["paid approved"] = true;
        updateData["paid approved at"] = serverTimestamp();
        updateData.paidapprovedbyname = currentUserInfo?.name || "Unknown";
        updateData.paidapprovedbyuid = currentUserInfo?.uid || "Unknown";
        updateData.approvedPaymentAmount = currentApprovedAmount + pendingPaymentAmount;
        updateData.paidAmount = 0; // Reset pending payment to 0 after approval
      }

      if (isRef) {
        if (!docData["Referring Doctor_new"]) {
          console.warn("No Referring Doctor_new field:", docId);
          alert("No referring doctor update to approve");
          return;
        }
        updateData["Referring Doctor"] = docData["Referring Doctor_new"];
        updateData.referringDoctorNameAddedByName =
          docData.referringDoctorNameAddedByName || "";
        updateData.referringDoctorNameAddedByUid =
          docData.referringDoctorNameAddedByUid || "";
        deleteFields["Referring Doctor_new"] = deleteField();
        deleteFields.processedStatus = deleteField();
      }

      if (isDoctor || isDiscount || isPro) {
        let hasNewFields = false;
        Object.entries(docData).forEach(([key, value]) => {
          if (key.endsWith("_new")) {
            hasNewFields = true;
            const originalField = key.replace("_new", "");
            updateData[originalField] = value;
            deleteFields[key] = deleteField();
          }
        });
        if (!hasNewFields) {
          console.warn("No fields to update:", docId);
          alert("No fields to approve for this entry");
          return;
        }
      }

      updateData.require_approval = false;

      if (
        Object.keys(updateData).length === 0 &&
        Object.keys(deleteFields).length === 0
      ) {
        console.warn("No fields to update or delete:", docId);
        alert("Nothing to approve for this entry");
        return;
      }

      console.log("Updating document with:", { updateData, deleteFields });
      await updateDoc(docRef, {
        ...updateData,
        ...deleteFields,
      });

      console.log("Document updated successfully:", docId);
      if (isAdjustment) {
        setAdjustmentData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isPayment) {
        setPaymentApprovalData((prev) =>
          prev.filter((item) => item.id !== docId)
        );
      } else if (isDoctor) {
        setDoctorMappingData((prev) =>
          prev.filter((item) => item.id !== docId)
        );
      } else if (isDiscount) {
        setSpecialDiscountData((prev) =>
          prev.filter((item) => item.id !== docId)
        );
      } else if (isPro) {
        setProUpdateData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isRef) {
        setReferringDoctorUpdateData((prev) =>
          prev.filter((item) => item.id !== docId)
        );
      }

      setSelected((prev) => prev.filter((id) => id !== docId));
      alert("✅ Approved successfully");
    } catch (err) {
      console.error("Approval failed:", err.message, err.code);
      alert(`❌ Error approving record: ${err.message}`);
    }
  };

  const handleReject = async (collectionName, docId) => {
    const confirmed = window.confirm(
      "Are you sure you want to reject this record?"
    );
    if (!confirmed) return;

    try {
      console.log("handleReject called:", { collectionName, docId, activeTab });

      const isAdjustment = activeTab === "adjustment";
      const isPayment = activeTab === "payment";
      const isDoctor = activeTab === "doctor";
      const isDiscount = activeTab === "discount";
      const isPro = activeTab === "pro";
      const isRef = activeTab === "ReferringDoctors";

      const actualCollection =
        isAdjustment || isPayment || isRef ? "uploads" : collectionName;
      const docRef = doc(db, actualCollection, docId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        console.error("Document does not exist:", { collectionName, docId });
        throw new Error("Document does not exist");
      }

      const docData = docSnap.data();
      console.log("Document data (Reject):", docData);

      const updateData = {};
      const deleteFields = {};

      if (isAdjustment) {
        if (docData.rejected === true) {
          console.warn("Document already rejected:", docId);
          alert("This adjustment is already rejected");
          return;
        }
        updateData.approved = false;
        updateData.rejected = true;
        updateData.rejectionTimestamp = serverTimestamp();
        updateData.rejectedbyname = currentUserInfo?.name || "Unknown";
        updateData.rejectedbyuid = currentUserInfo?.uid || "Unknown";
        if (remarks[docId]) {
          updateData.rejectionRemarks = remarks[docId];
        }
      }

      if (isPayment) {
        if (docData["paid approved"] === false && docData.rejected === true) {
          console.warn("Payment already rejected:", docId);
          alert("This payment is already rejected");
          return;
        }
        
        // 🔴 NEW FIX: Use approvedPaymentAmount to preserve approved payments
        const currentPendingPayment = Number(docData.paidAmount || 0);
        const approvedPaymentAmount = Number(docData.approvedPaymentAmount || 0);
        
        console.log("Payment rejection details:", {
          currentPendingPayment,
          approvedPaymentAmount,
          rejecting: currentPendingPayment,
        });
        
        // 🔴 FIX: Reset pending payment to 0, keep approved amount intact
        updateData.paidAmount = 0; // Clear pending payment
        updateData.approvedPaymentAmount = approvedPaymentAmount; // Preserve approved
        updateData["paid approved"] = approvedPaymentAmount > 0 ? true : false;
        updateData.rejected = true;
        updateData.rejectedAmount = currentPendingPayment;
        updateData["rejected at"] = serverTimestamp();
        updateData.rejectedbyname = currentUserInfo?.name || "Unknown";
        updateData.rejectedbyuid = currentUserInfo?.uid || "Unknown";
        
        if (remarks[docId]) {
          updateData.rejectionRemarks = remarks[docId];
        }
      }

      if (isRef) {
        if (!docData["Referring Doctor_new"]) {
          console.warn("No Referring Doctor_new field to reject:", docId);
          alert("No referring doctor update to reject");
          return;
        }
        // Just discard the new suggestion
        deleteFields["Referring Doctor_new"] = deleteField();
        deleteFields.processedStatus = deleteField();
        updateData.rejected = true;
        updateData.rejectionTimestamp = serverTimestamp();
        updateData.rejectedbyname = currentUserInfo?.name || "Unknown";
        updateData.rejectedbyuid = currentUserInfo?.uid || "Unknown";
      }

      if (isDoctor || isDiscount || isPro) {
        let hasNewFields = false;
        Object.entries(docData).forEach(([key]) => {
          if (key.endsWith("_new")) {
            hasNewFields = true;
            deleteFields[key] = deleteField(); // remove the suggested new value
          }
        });
        if (!hasNewFields) {
          console.warn("No fields to reject:", docId);
          alert("No fields to reject for this entry");
          return;
        }
        updateData.rejected = true;
        updateData.rejectionTimestamp = serverTimestamp();
        updateData.rejectedbyname = currentUserInfo?.name || "Unknown";
        updateData.rejectedbyuid = currentUserInfo?.uid || "Unknown";
      }

      updateData.require_approval = false;

      if (
        Object.keys(updateData).length === 0 &&
        Object.keys(deleteFields).length === 0
      ) {
        console.warn("No fields to reject:", docId);
        alert("Nothing to reject for this entry");
        return;
      }

      console.log("Rejecting document with:", { updateData, deleteFields });
      await updateDoc(docRef, {
        ...updateData,
        ...deleteFields,
      });

      console.log("Document rejected successfully:", docId);
      
      // Update state based on active tab
      if (isAdjustment) {
        const rejectedItem = adjustmentData.find((item) => item.id === docId);
        setAdjustmentData((prev) => prev.filter((item) => item.id !== docId));
        if (rejectedItem) {
          setRejectedData((prev) => [...prev, { ...rejectedItem, rejected: true }]);
        }
      } else if (isPayment) {
        setPaymentApprovalData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isDoctor) {
        setDoctorMappingData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isDiscount) {
        setSpecialDiscountData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isPro) {
        setProUpdateData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isRef) {
        setReferringDoctorUpdateData((prev) => prev.filter((item) => item.id !== docId));
      }
      
      setSelected((prev) => prev.filter((id) => id !== docId));
      alert("❌ Rejected successfully");
    } catch (err) {
      console.error("Rejection failed:", err.message, err.code);
      alert(`❌ Error rejecting record: ${err.message}`);
    }
  };

  const handleApproveAll = async () => {
    const batch = writeBatch(db);
    let dataToApprove = [];
    let collectionName = "uploads";

    if (activeTab === "adjustment") {
      dataToApprove = filteredAdjustmentData;
    } else if (activeTab === "payment") {
      dataToApprove = filteredPaymentData;
    } else if (activeTab === "doctor") {
      collectionName = "DoctorMaster";
      dataToApprove = doctorMappingData;
    } else if (activeTab === "discount") {
      collectionName = "specialDiscountMaster";
      dataToApprove = specialDiscountData;
    } else if (activeTab === "pro") {
      collectionName = "PRO";
      dataToApprove = proUpdateData;
    } else if (activeTab === "ReferringDoctors") {
      dataToApprove = referringDoctorUpdateData;
    } /*else if (activeTab === 'StatusRejected') {
      dataToApprove = rejectedData;
    }*/

    const updatedIds = [];

    for (const row of dataToApprove) {
      const docRefItem = doc(db, collectionName, row.id);
      const updateData = {};

      if (activeTab === "adjustment") {
        updateData.approved = true;
        updateData.approvalTimestamp = serverTimestamp();
        updateData.approvedbyname = currentUserInfo?.name || "";
        updateData.approvedbyuid = currentUserInfo?.uid || "";
        updateData.require_approval = false;
        if (remarks[docId]) {
          updateData.approvalRemarks = remarks[docId];
        }
      }

      if (activeTab === "payment") {
        if (row.paidAmount > 0) {
          // Track approved payment separately from pending payments
          const currentApprovedAmount = Number(row.approvedPaymentAmount || 0);
          const pendingPaymentAmount = Number(row.paidAmount || 0);
          
          updateData["paid approved"] = true;
          updateData["paid approved at"] = serverTimestamp();
          updateData.paidapprovedbyname = currentUserInfo?.name || "";
          updateData.paidapprovedbyuid = currentUserInfo?.uid || "";
          updateData.approvedPaymentAmount = currentApprovedAmount + pendingPaymentAmount;
          updateData.paidAmount = 0; // Reset pending payment to 0 after approval
          updateData.require_approval = false;
        }
      }

      if (["doctor", "discount", "pro"].includes(activeTab)) {
        for (const key in row) {
          if (key.endsWith("_new")) {
            const originalKey = key.replace("_new", "");
            updateData[originalKey] = row[key];
            updateData[key] = deleteField();
          }
        }
        updateData.require_approval = false;
      }

      if (activeTab === "ReferringDoctors") {
        if (row["Referring Doctor_new"]) {
          updateData["Referring Doctor"] = row["Referring Doctor_new"];
          updateData["Referring Doctor_new"] = deleteField();
          updateData.require_approval = false;
          updateData.referringDoctorNameAddedByName =
            row.referringDoctorNameAddedByName || "";
          updateData.referringDoctorNameAddedByUid =
            row.referringDoctorNameAddedByUid || "";
        }
      }

      if (Object.keys(updateData).length > 0) {
        batch.update(docRefItem, updateData);
        updatedIds.push(row.id);
      }
    }

    if (updatedIds.length === 0) {
      alert("✅ No entries to approve");
      return;
    }

    try {
      await batch.commit();

      if (activeTab === "adjustment") {
        setAdjustmentData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "payment") {
        setPaymentApprovalData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "doctor") {
        setDoctorMappingData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "discount") {
        setSpecialDiscountData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "pro") {
        setProUpdateData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "ReferringDoctors") {
        setReferringDoctorUpdateData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } /*else if (activeTab === 'StatusRejected') {
        setRejectedData((prev) => prev.filter((row) => !updatedIds.includes(row.id)));
      }*/

      setSelected([]);
      alert(`✅ Approved ${updatedIds.length} entries`);
    } catch (err) {
      console.error("Batch approval failed:", err);
      alert("❌ Error approving entries");
    }
  };

  const handleRejectSelected = async () => {
    if (selected.length === 0) {
      alert("No items selected");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to reject ${selected.length} selected records?`
    );
    if (!confirmed) return;

    const batch = writeBatch(db);
    let dataToProcess = [];
    let collectionName = "uploads";

    if (activeTab === "adjustment") {
      dataToProcess = filteredAdjustmentData;
    } else if (activeTab === "payment") {
      dataToProcess = filteredPaymentData;
    } else {
      alert("Reject selected is only available for adjustment and payment tabs");
      return;
    }

    const updatedIds = [];

    for (const id of selected) {
      const row = dataToProcess.find((item) => item.id === id);
      if (!row) continue;

      const docRef = doc(db, collectionName, row.id);
      const updateData = {
        rejected: true,
        rejectionTimestamp: serverTimestamp(),
        rejectedbyname: currentUserInfo?.name || "Unknown",
        rejectedbyuid: currentUserInfo?.uid || "Unknown"
      };

      if (activeTab === "adjustment") {
        updateData.approved = false;
        if (remarks[row.id]) {
          updateData.rejectionRemarks = remarks[row.id];
        }
      }

      if (activeTab === "payment") {
        // 🔴 NEW FIX: Use approvedPaymentAmount to preserve approved payments
        const currentPendingPayment = Number(row.paidAmount || 0);
        const approvedPaymentAmount = Number(row.approvedPaymentAmount || 0);
        
        updateData.paidAmount = 0;
        updateData.approvedPaymentAmount = approvedPaymentAmount;
        updateData["paid approved"] = approvedPaymentAmount > 0 ? true : false;
        updateData.rejectedAmount = currentPendingPayment;
        
        if (remarks[row.id]) {
          updateData.rejectionRemarks = remarks[row.id];
        }
      }

      batch.update(docRef, updateData);
      updatedIds.push(row.id);
    }

    if (updatedIds.length === 0) {
      alert("No entries to reject");
      return;
    }

    try {
      await batch.commit();

      if (activeTab === "adjustment") {
        setAdjustmentData(prev => prev.filter(row => !updatedIds.includes(row.id)));
        // Add to rejected data
        const rejectedItems = adjustmentData
          .filter(item => updatedIds.includes(item.id))
          .map(item => ({ ...item, rejected: true }));
        setRejectedData(prev => [...prev, ...rejectedItems]);
      } else if (activeTab === "payment") {
        setPaymentApprovalData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      }

      setSelected([]);
      alert(`❌ Rejected ${updatedIds.length} entries`);
    } catch (err) {
      console.error("Batch rejection failed:", err);
      alert("❌ Error rejecting entries");
    }
  };

  const handleRejectAll = async () => {
    let dataToReject = [];
    
    if (activeTab === "adjustment") {
      dataToReject = filteredAdjustmentData;
    } else if (activeTab === "payment") {
      dataToReject = filteredPaymentData;
    } else {
      alert("Reject all is only available for adjustment and payment tabs");
      return;
    }

    if (dataToReject.length === 0) {
      alert("No entries to reject");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to reject all ${dataToReject.length} entries?`
    );
    if (!confirmed) return;

    const batch = writeBatch(db);
    const updatedIds = [];

    for (const row of dataToReject) {
      const docRef = doc(db, "uploads", row.id);
      const updateData = {
        rejected: true,
        rejectionTimestamp: serverTimestamp(),
        rejectedbyname: currentUserInfo?.name || "Unknown",
        rejectedbyuid: currentUserInfo?.uid || "Unknown"
      };

      if (activeTab === "adjustment") {
        updateData.approved = false;
        if (remarks[row.id]) {
          updateData.rejectionRemarks = remarks[row.id];
        }
      }

      if (activeTab === "payment") {
        // 🔴 NEW FIX: Use approvedPaymentAmount to preserve approved payments
        const currentPendingPayment = Number(row.paidAmount || 0);
        const approvedPaymentAmount = Number(row.approvedPaymentAmount || 0);
        
        updateData.paidAmount = 0;
        updateData.approvedPaymentAmount = approvedPaymentAmount;
        updateData["paid approved"] = approvedPaymentAmount > 0 ? true : false;
        updateData.rejectedAmount = currentPendingPayment;
        
        if (remarks[row.id]) {
          updateData.rejectionRemarks = remarks[row.id];
        }
      }

      batch.update(docRef, updateData);
      updatedIds.push(row.id);
    }

    try {
      await batch.commit();

      if (activeTab === "adjustment") {
        // Add to rejected data first
        const rejectedItems = adjustmentData
          .filter(item => updatedIds.includes(item.id))
          .map(item => ({ ...item, rejected: true }));
        setRejectedData(prev => [...prev, ...rejectedItems]);
        // Then remove from adjustment data
        setAdjustmentData([]);
      } else if (activeTab === "payment") {
        setPaymentApprovalData([]);
      }

      setSelected([]);
      alert(`❌ Rejected all ${updatedIds.length} entries`);
    } catch (err) {
      console.error("Batch rejection failed:", err);
      alert("❌ Error rejecting entries");
    }
  };

  const handleApproveSelected = async () => {
    if (selected.length === 0) {
      alert("No items selected");
      return;
    }

    const batch = writeBatch(db);
    let dataToApprove = [];
    let collectionName = "uploads";

    if (activeTab === "adjustment") {
      dataToApprove = filteredAdjustmentData;
    } else if (activeTab === "payment") {
      dataToApprove = filteredPaymentData;
    } else if (activeTab === "doctor") {
      collectionName = "DoctorMaster";
      dataToApprove = doctorMappingData;
    } else if (activeTab === "discount") {
      collectionName = "specialDiscountMaster";
      dataToApprove = specialDiscountData;
    } else if (activeTab === "pro") {
      collectionName = "PRO";
      dataToApprove = proUpdateData;
    } else if (activeTab === "ReferringDoctors") {
      dataToApprove = referringDoctorUpdateData;
    } /*else if (activeTab === 'StatusRejected') {
      dataToApprove = rejectedData;
    }*/

    const updatedIds = [];

    for (const id of selected) {
      const row = dataToApprove.find((item) => item.id === id);
      if (!row) continue;

      const docRefItem = doc(db, collectionName, row.id);
      const updateData = {};

      if (activeTab === "adjustment") {
        updateData.approved = true;
        updateData.approvalTimestamp = serverTimestamp();
        updateData.approvedbyname = currentUserInfo?.name || "";
        updateData.approvedbyuid = currentUserInfo?.uid || "";
        updateData.require_approval = false;
        if (remarks[docId]) {
          updateData.approvalRemarks = remarks[docId];
        }
      }

      if (activeTab === "payment") {
        if (row.paidAmount > 0) {
          // Track approved payment separately from pending payments
          const currentApprovedAmount = Number(row.approvedPaymentAmount || 0);
          const pendingPaymentAmount = Number(row.paidAmount || 0);
          
          updateData["paid approved"] = true;
          updateData["paid approved at"] = serverTimestamp();
          updateData.paidapprovedbyname = currentUserInfo?.name || "";
          updateData.paidapprovedbyuid = currentUserInfo?.uid || "";
          updateData.approvedPaymentAmount = currentApprovedAmount + pendingPaymentAmount;
          updateData.paidAmount = 0; // Reset pending payment to 0 after approval
          updateData.require_approval = false;
        }
      }

      if (["doctor", "discount", "pro"].includes(activeTab)) {
        for (const key in row) {
          if (key.endsWith("_new")) {
            const originalKey = key.replace("_new", "");
            updateData[originalKey] = row[key];
            updateData[key] = deleteField();
          }
        }
        updateData.require_approval = false;
      }

      if (activeTab === "ReferringDoctors") {
        if (row["Referring Doctor_new"]) {
          updateData["Referring Doctor"] = row["Referring Doctor_new"];
          updateData["Referring Doctor_new"] = deleteField();
          updateData.require_approval = false;
          updateData.referringDoctorNameAddedByName =
            row.referringDoctorNameAddedByName || "";
          updateData.referringDoctorNameAddedByUid =
            row.referringDoctorNameAddedByUid || "";
        }
      }

      if (Object.keys(updateData).length > 0) {
        batch.update(docRefItem, updateData);
        updatedIds.push(id);
      }
    }

    if (updatedIds.length === 0) {
      alert("✅ No valid entries to approve");
      return;
    }

    try {
      await batch.commit();

      if (activeTab === "adjustment") {
        setAdjustmentData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "payment") {
        setPaymentApprovalData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "doctor") {
        setDoctorMappingData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "discount") {
        setSpecialDiscountData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "pro") {
        setProUpdateData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } else if (activeTab === "ReferringDoctors") {
        setReferringDoctorUpdateData((prev) =>
          prev.filter((row) => !updatedIds.includes(row.id))
        );
      } /*else if (activeTab === 'StatusRejected') {
        setRejectedData((prev) => prev.filter((row) => !updatedIds.includes(row.id)));
      }*/

      setSelected([]);
      alert(`✅ Approved ${updatedIds.length} selected entries`);
    } catch (err) {
      console.error("Batch approval failed:", err);
      alert("❌ Error approving selected entries");
    }
  };

  const handleSelectAll = (data) => {
    if (selected.length === data.length) {
      setSelected([]);
    } else {
      setSelected(data.map((item) => item.id));
    }
  };

  const handleToggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((selId) => selId !== id) : [...prev, id]
    );
  };

  const filteredAdjustmentData = useMemo(() => {
    if (!adjustmentData) return [];

    const excelDateToJSDate = (serial) => {
      const utc_days = Math.floor(serial - 25569);
      const utc_value = utc_days * 86400;
      const date_info = new Date(utc_value * 1000);
      const fractional_day = serial - Math.floor(serial);
      const total_seconds = Math.round(fractional_day * 86400);
      date_info.setSeconds(date_info.getSeconds() + total_seconds);
      return date_info;
    };

    const normalizeDate = (value) => {
      if (!value) return null;

      // If it's a number, treat as Excel serial
      if (typeof value === "number") {
        return excelDateToJSDate(value);
      }

      // If it's already a Date
      if (value instanceof Date) {
        return value;
      }

      // If it's a string (try to parse)
      const parsed = new Date(value);
      return isNaN(parsed.getTime()) ? null : parsed;
    };

    return adjustmentData
      .filter((doc) => {
        const visitDate = normalizeDate(doc["Visit Date Time"]);

        if ((startDate || endDate) && visitDate) {
          const visitDateStr = visitDate.toISOString().split("T")[0];
          const start = startDate
            ? new Date(startDate).toISOString().split("T")[0]
            : null;
          const end = endDate
            ? new Date(endDate).toISOString().split("T")[0]
            : null;

          if (start && visitDateStr < start) return false;
          if (end && visitDateStr > end) return false;
        } else if ((startDate || endDate) && !visitDate) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const serialA = parseInt(a["#"], 10) || 0;
        const serialB = parseInt(b["#"], 10) || 0;
        return serialA - serialB;
      });
  }, [adjustmentData, startDate, endDate]);

  const filteredPaymentData = useMemo(() => {
    if (!paymentApprovalData) return [];

    const excelDateToJSDate = (serial) => {
      const utc_days = Math.floor(serial - 25569);
      const utc_value = utc_days * 86400;
      const date_info = new Date(utc_value * 1000);
      const fractional_day = serial - Math.floor(serial);
      const total_seconds = Math.round(fractional_day * 86400);
      date_info.setSeconds(date_info.getSeconds() + total_seconds);
      return date_info;
    };

    const normalizeDate = (value) => {
      if (!value) return null;

      if (typeof value === "number") {
        return excelDateToJSDate(value);
      }

      if (value instanceof Date) {
        return value;
      }

      const parsed = new Date(value);
      return isNaN(parsed.getTime()) ? null : parsed;
    };

    return paymentApprovalData
      .filter((item) => {
        const visitDate = normalizeDate(item["Visit Date Time"]);

        if ((startDate || endDate) && visitDate) {
          const visitDateStr = visitDate.toISOString().split("T")[0];
          const start = startDate
            ? new Date(startDate).toISOString().split("T")[0]
            : null;
          const end = endDate
            ? new Date(endDate).toISOString().split("T")[0]
            : null;

          if (start && visitDateStr < start) return false;
          if (end && visitDateStr > end) return false;
        } else if ((startDate || endDate) && !visitDate) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const serialA = parseInt(a["#"], 10) || 0;
        const serialB = parseInt(b["#"], 10) || 0;
        return serialA - serialB;
      });
  }, [paymentApprovalData, startDate, endDate]);

  const getUniqueDates = (data) => {
    const dates = new Set();
    data.forEach((item) => {
      if (typeof item["Visit Date Time"] === "number") {
        dates.add(excelDateToString(item["Visit Date Time"], true));
      }
    });
    return Array.from(dates).sort();
  };

  const renderAdjustmentTable = (data, collectionName) => {
    const baseHeaders = [
      { label: "Visit ID", key: "Visit ID" },
      { label: "Visit Date Time", key: "Visit Date Time" },
      { label: "Patient Name", key: "Patient Name" },
      { label: "Referring Doctor", key: "Referring Doctor" },
      { label: "Incentive Group", key: "INCENTIVE_GROUP" },
      { label: "Total Price", key: "Total Price" },
      { label: "Total Discount Amount", key: "Total Discount Amount" },
      { label: "Total Net Price", key: "Total Net Price" },
      { label: "Procedure", key: "Billable Items" },
      { label: "S Discount Master", key: "discountPrice" },
      { label: "Payable Amount", key: "sDisPayable" },
      { label: "Adjustment", key: "userSDis" },
      { label: "Rejected", key: "rejected" },
      { label: "Adjustment Remark", key: "adjustmentRemarks" },
      { label: "Rejection At", key: "rejectionTimestamp" },
      { label: "Rejected By", key: "rejectedbyname" },
    ];
    const headers =
      activeTab === "adjustment"
        ? baseHeaders.filter(
            (h) => !["rejectionTimestamp", "rejectedbyname"].includes(h.key)
          )
        : baseHeaders;

    const uniqueDates = getUniqueDates(data);

    const selectedDate = dateFilter
      ? parse(dateFilter, "dd/MM/yyyy", new Date())
      : null;

    return (
      <div className="space-y-4">
        {(activeTab === "adjustment" || activeTab === "payment") && (
          <div className="flex items-center gap-2">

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
        )}

        <div className="overflow-auto max-h-[600px] border rounded-lg text-sm">
          <table className="min-w-full border-separate border-spacing-0">
            <thead className="bg-gray-200 sticky top-0 shadow-sm z-10">
              <tr>
              {activeTab === "adjustment" && (
                <th className="border-b border-r border-gray-300 px-3 py-2 text-left font-semibold text-gray-700 min-w-[50px] whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={selected.length === data.length && data.length > 0}
                    onChange={() => handleSelectAll(data)}
                  />
                </th>
              )}
                {headers.map(({ label, key }) => (
                  <th
                    key={label}
                    className="border-b border-r border-gray-300 px-3 py-2 text-left font-semibold text-gray-700 min-w-[120px] whitespace-nowrap"
                  >
                    <div className="flex items-center gap-2">
                      {label}
                      {key === "Visit Date Time" && (
                        <Calendar1Icon className="h-4 w-4 text-gray-500" />
                      )}
                    </div>
                  </th>
                ))}
                <th className="border-b border-gray-300 px-20 py-2 text-left font-semibold text-gray-700">
                  Approval/Rejection Remark
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className="hover:bg-gray-50 transition-all"
                >
                  {activeTab === "adjustment" && (
                    <td className="border-b border-r border-gray-200 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selected.includes(item.id)}
                        onChange={() => handleToggleSelect(item.id)}
                      />
                    </td>
                  )}

                  {headers.map(({ key, label }) => {
                    let value = item[key] || "";
                    if (
                      key === "Visit Date Time" &&
                      typeof value === "number"
                    ) {
                      value = excelDateToString(value, true);
                    }
                    // Firestore / JS timestamp handling
                    if (key === "rejectionTimestamp" && value) {
                      // If it's Firestore Timestamp
                      if (value.seconds) {
                        value = new Date(value.seconds * 1000).toLocaleString();
                      }
                      // If it's stored as millis
                      else if (typeof value === "number") {
                        value = new Date(value).toLocaleString();
                      }
                    }
                    return (
                      <td
                        key={label}
                        className="border-b border-r border-gray-200 px-3 py-2 whitespace-nowrap text-gray-800"
                      >
                        {String(value)}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2 border">
                    {activeTab !== "StatusRejected" ? (
                      <input
                        type="text"
                        value={remarks[item.id] ?? item.approvalRemarks ?? ""}
                        onChange={(e) =>
                          handleRemarkChange(item.id, e.target.value)
                        }
                        placeholder="Enter remark"
                        className="w-full border rounded px-2 py-1 text-sm"
                      />
                    ) : (
                      <span>
                        {remarks[item.id] ?? item.rejectionRemarks ?? ""}
                      </span>
                    )}
                  </td>

                  <td className="sticky right-0 bg-white border-l border-gray-300 z-20 px-3 py-2">
                    {activeTab !== "StatusRejected" && (
                      <div className="flex items-center gap-2">
                        <button
                          className="bg-black text-white text-xs px-3 py-1 rounded hover:bg-gray-800 transition"
                          onClick={() => handleApprove(collectionName, item.id)}
                        >
                          Approve
                        </button>
                        <button
                          className="bg-black text-white text-xs px-3 py-1 rounded hover:bg-gray-800 transition"
                          onClick={() => handleReject(collectionName, item.id)}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const paymentHeaders = [
    { label: "Visit ID", key: "Visit ID" },
    { label: "Visit Date Time", key: "Visit Date Time" },
    { label: "Patient Name", key: "Patient Name" },
    { label: "Referring Doctor", key: "Referring Doctor" },
    { label: "Incentive Group", key: "INCENTIVE_GROUP" },
    { label: "PRO", key: "PRO" },
    { label: "Total Price", key: "Total Price" },
    { label: "Total Discount Amount", key: "Total Discount Amount" },
    { label: "Total Net Price", key: "Total Net Price" },
    { label: "Paid Amount", key: "paidAmount" },
    { label: "Payable Amount", key: "sDisPayable" },
    { label: "Payment Remarks", key: "paymentRemarks" },
  ];

  const TabButton = ({ tab, label, count }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`relative px-4 py-2 rounded text-sm flex items-center gap-2 ${
        activeTab === tab ? "bg-black text-white" : "bg-gray-200 text-black"
      }`}
    >
      <span>{label}</span>
      {typeof count === "number" && (
        <span className="bg-white text-black text-xs px-2 py-0.5 rounded-full">
          {count}
        </span>
      )}
      {activeTab === tab && (
        <div className="absolute bottom-[-6px] left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-black"></div>
      )}
    </button>
  );

  const renderTable = (data, collectionName, customHeaders = null) => {
    const headers = customHeaders || Object.keys(data[0] || {});
    const uniqueDates = getUniqueDates(data);

    const selectedDate = dateFilter
      ? parse(dateFilter, "dd/MM/yyyy", new Date())
      : null;
  
    return (
      <div className="space-y-4">
       {(activeTab === "adjustment" || activeTab === "payment") && (
          <div className="flex items-center gap-2">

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
        )}
  
        <div className="overflow-auto max-h-[600px] border rounded-lg text-sm">
          <table className="min-w-full border-separate border-spacing-0">
            <thead className="bg-gray-200 sticky top-0 shadow-sm z-10">
              <tr>
                <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-700 min-w-[50px] whitespace-nowrap rounded-tl-lg">
                  <input
                    type="checkbox"
                    checked={selected.length === data.length && data.length > 0}
                    onChange={() => handleSelectAll(data)}
                  />
                </th>
                {headers.map((header, index) => {
                  const key = header.key || header;
                  const isNewColumn = key.endsWith('_new');
                  return (
                    <th
                      key={key}
                      className={`border border-gray-300 px-4 py-2 text-left font-semibold min-w-[140px] whitespace-nowrap ${
                        isNewColumn
                          ? 'bg-yellow-100 text-yellow-900'
                          : 'text-gray-700 bg-gray-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {header.label || header}
                      </div>
                    </th>
                  );
                })}
                <th className="border border-gray-300 px-4 py-2 text-left font-semibold rounded-tr-lg">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((item, idx) => (
                <tr key={item.id || idx} className="hover:bg-gray-50 transition">
                  <td className="border border-gray-200 px-4 py-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(item.id)}
                      onChange={() => handleToggleSelect(item.id)}
                    />
                  </td>
                  {headers.map((header) => {
                    const key = header.key || header;
                    let value = item[key] ?? '';
                    const isNewColumn = key.endsWith('_new');
                    if (
                      key === "Visit Date Time" &&
                      typeof value === "number"
                    ) {
                      value = excelDateToString(value, true);
                    }
  
                    return (
                      <td
                        key={key}
                        className={`border border-gray-200 px-4 py-2 whitespace-nowrap ${
                          isNewColumn ? 'bg-yellow-50 text-yellow-800 font-medium' : 'text-gray-800'
                        }`}
                      >
                        {String(value)}
                      </td>
                    );
                  })}
                  <td className="border border-gray-200 px-4 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        className="bg-black text-white text-xs px-3 py-1 rounded hover:bg-gray-800 transition"
                        onClick={() => handleApprove(collectionName, item.id)}
                      >
                        Approve
                      </button>
                      <button
                        className="bg-red-600 text-white text-xs px-3 py-1 rounded hover:bg-red-700 transition"
                        onClick={() => handleReject(collectionName, item.id)}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  

  if (loading) return <div className="p-6">Loading...</div>;

  const approveSelectedLabel =
    selectedSum > 0
      ? `✅ Approve Selected (${
          selected.length
        }) - Sum: ₹${selectedSum.toLocaleString()}`
      : `✅ Approve Selected (${selected.length})`;

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">Pending Approvals</h1>

      <div className="flex gap-2 mb-10">
        {(userRole === "Admin" || userRole === "Accountant") && (
          <>
            <TabButton
              tab="adjustment"
              label="Adjustment Approval"
              count={filteredAdjustmentData.length}
            />
            <TabButton
              tab="payment"
              label="Payment Approval"
              count={filteredPaymentData.length}
            />
          </>
        )}

        {(userRole === "Admin" || userRole === "Data Mapper") && (
          <>
            <TabButton
              tab="doctor"
              label="Doctor Mapping"
              count={doctorMappingData?.length || 0}
            />
            <TabButton
              tab="discount"
              label="Special Discount Master"
              count={specialDiscountData?.length || 0}
            />
            <TabButton
              tab="pro"
              label="PRO Update"
              count={proUpdateData?.length || 0}
            />
            <TabButton
              tab="ReferringDoctors"
              label="Referring Doctors Update"
              count={referringDoctorUpdateData?.length || 0}
            />
            <TabButton
              tab="StatusRejected"
              label="Rejected"
              count={rejectedData?.length || 0}
            />
          </>
        )}
      </div>

      {[
        "adjustment",
        "payment",
        "doctor",
        "discount",
        "pro",
        "ReferringDoctors",
      ].includes(activeTab) && (
        <div className="mb-4 flex items-center gap-6">
          {activeTab === "adjustment" && (
            <span className="font-semibold text-blue-700">
              Total Adjustment Amount: ₹{totalAdjustmentAmount.toLocaleString()}
            </span>
          )}
          {activeTab === "payment" && (
            <span className="font-semibold text-green-700">
              Total Paid Amount: ₹{totalPaidAmount.toLocaleString()}
            </span>
          )}
          <button
            onClick={handleApproveSelected}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
          >
            {approveSelectedLabel}
          </button>
          <button
            onClick={handleApproveAll}
            className="bg-black hover:bg-green-700 text-white px-4 py-2 rounded"
          >
            ✅ Approve All
          </button>
          <button
            onClick={handleRejectSelected}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
          >
            ❌ Reject Selected ({selected.length})
          </button>
          <button
            onClick={handleRejectAll}
            className="bg-red-800 hover:bg-red-900 text-white px-4 py-2 rounded"
          >
            ❌ Reject All
          </button>
        </div>
      )}

      {activeTab === "adjustment" &&
        renderAdjustmentTable(filteredAdjustmentData, "uploads")}
      {activeTab === "payment" &&
        renderTable(filteredPaymentData, "uploads", paymentHeaders)}
      {activeTab === "doctor" && renderTable(doctorMappingData, "DoctorMaster")}
      {activeTab === "discount" &&
        renderTable(specialDiscountData, "specialDiscountMaster")}
      {activeTab === "pro" && renderTable(proUpdateData, "PRO")}
      {activeTab === "ReferringDoctors" &&
        renderTable(referringDoctorUpdateData, "uploads")}
      {activeTab === "StatusRejected" && renderAdjustmentTable(rejectedData)}
    </div>
  );
};

export default PendingApprovalPage;
