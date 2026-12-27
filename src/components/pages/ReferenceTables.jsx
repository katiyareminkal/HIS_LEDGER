import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import {
  db,
  storage,
  ref,
  uploadBytesResumable,
  auth,
} from "../../Firebase/firebase";
import {
  writeBatch,
  doc,
  getDoc,
  getDocs,
  collection,
  updateDoc,
  addDoc,
  setDoc,
  query,
  where,
  documentId,
} from "firebase/firestore";
import { getDownloadURL } from "firebase/storage"; // Use directly from firebase/storage
import { onAuthStateChanged } from "firebase/auth";

const ReferenceTables = () => {
  const [file, setFile] = useState(null);
  const [proFile, setProFile] = useState(null);
  const [rmpFile, setRmpFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [activeTab, setActiveTab] = useState("specialDiscount");
  const [editableData, setEditableData] = useState([]);
  const [columnKeys, setColumnKeys] = useState([]);
  const [userRole, setUserRole] = useState("Accountant"); // or "data-mapper"
  const [editingRowId, setEditingRowId] = useState(null);
  const [filters, setFilters] = useState({});
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [modalitiesList, setModalitiesList] = useState([]);
  const [visibleRows, setVisibleRows] = useState(20);

  const filteredData = editableData.filter((row) =>
    Object.entries(filters).every(
      ([key, selectedValues]) =>
        selectedValues.length === 0 || selectedValues.includes(row[key])
    )
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) return;

      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserRole(data.role); // Set user's role
        } else {
          console.warn("User document not found.");
        }
      } catch (error) {
        console.error("Error fetching user:", error);
      }
    });

    return () => unsubscribe(); // Cleanup
  }, []);

  const normalizedRole = String(userRole || "").trim().toLowerCase();
  const isAdminOrSuper =
    normalizedRole === "admin" ||
    normalizedRole === "super admin" ||
    normalizedRole === "superadmin";
  const canUploadMasters = isAdminOrSuper || normalizedRole === "data mapper";
  const canViewTables = isAdminOrSuper || normalizedRole === "accountant";

  const fixedSpecialDiscountColumns = [
    "Sr. No",
    "UniqueId",
    "Modalties",
    "Name",
    "Unit Price",
    "MAXIMUM S. DISCOUNT PRICE",
    "Group A (NO S. DISCOUNT FULL BILLING)",
    "Group B (NO S. DISCOUNT - MINIMUM DISCOUNT)",
    "Group C (NO S. DISCOUNT - MAXIMUM DISCOUNT)",
    "Group D (MINIMUM S. DISCOUNT )",
    "Group E (MODERATE S. DISCOUNT )",
    "Group G",
    "Group F (MAXIMUM S. DISCOUNT)",
    "Group NEL",
    "Exception",
    "status",
  ];

  const fixedDoctorColumns = [
    "LOCATION",
    "UniqueId",
    "DR.NAME",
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
    "beneficiaryName",
    "bankName",
    "accountNumber",
    "ifscCode",
    "upiId",
    "panNumber",
    "tdsPct",
    "status",
  ];

  {
    /*const fixedRmpColumns = [
  'LOCATION',
  'DR.NAME  ',
  'OLD PRO',
  'PRESENT PRO ',
];*/
  }

  const fixedProColumns = [
    "UniqueId",
    "name",
    "phone",
    "email",
    "zone",
    "targetAmount",
    "status",
    "uploadedAt",
  ];

  const fixedRmpColumns = [
    "UniqueId",
    "name",
    "Location",
    "PRO",
    "phone",
    "INCENTIVE GROUP",
    "accountNumber",
    "ifscCode",
    "upiId",
    "status",
  ];

  const fixedAssigningColumns = [
    "assignId",
    "name",
    "department",
    "qualification",
    "phone",
    "status",
    "createdAt",
  ];

  useEffect(() => {
    const activeFixedOrder =
      activeTab === "specialDiscount"
        ? fixedSpecialDiscountColumns
        : activeTab === "doctorMaster"
        ? fixedDoctorColumns
        : activeTab === "pro"
        ? fixedProColumns
        : activeTab === "rmp"
        ? fixedRmpColumns
        : activeTab === "assigningDoctor"
        ? fixedAssigningColumns
        : [];

    if (editableData?.length > 0) {
      const allKeys = new Set();

      editableData.forEach((row) => {
        Object.keys(row).forEach((key) => {
          if (key !== "id" && !key.endsWith("_new")) {
            allKeys.add(key);
          }
        });
      });

      const dynamicKeys = Array.from(allKeys).filter(
        (key) => !activeFixedOrder.includes(key)
      );

      setColumnKeys([...activeFixedOrder, ...dynamicKeys]);
    } else {
      setColumnKeys(activeFixedOrder);
    }
  }, [editableData, activeTab]);

  useEffect(() => {
    if (activeTab === "specialDiscount") {
      const fetchModalities = async () => {
        const snapshot = await getDocs(collection(db, "specialDiscountMaster"));
        const uniqueModalities = Array.from(
          new Set(
            snapshot.docs.map((doc) => doc.data().Modalties).filter(Boolean)
          )
        );
        setModalitiesList(uniqueModalities);
      };
      fetchModalities();
    }
  }, [activeTab]);

  // Handle file selection
  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadStatus("");
    }
  };

  const handleProFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setProFile(selectedFile);
      setUploadStatus("");
    }
  };

  const handleRmpFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setRmpFile(selectedFile);
      setUploadStatus("");
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setUploadStatus("Error: No file selected");
      return;
    }

    try {
      setUploadStatus("Uploading...");

      const storageRef = ref(storage, "master/master.xlsx");
      const uploadTask = uploadBytesResumable(storageRef, file);

      await new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress =
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            console.log(`Master file upload progress: ${progress.toFixed(2)}%`);
          },
          (error) => {
            console.error("Storage upload error:", error);
            reject(error);
          },
          () => {
            console.log("Master file successfully uploaded to Storage");
            resolve();
          }
        );
      });

      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        let discountMasterCount = 0;
        let doctorGroupCount = 0;

        for (const sheetName of workbook.SheetNames) {
          const cleanSheetName = sheetName.trim().toLowerCase();

          // ======== PROCESS DISCOUNT MASTER ============
          if (cleanSheetName.includes("discount calculation")) {
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, {
              header: 1,
              raw: false,
              defval: null,
            });

            const headers = jsonData[0];
            while (headers.length && headers[headers.length - 1] == null)
              headers.pop();
            const rows = jsonData.slice(3);

            let batch = writeBatch(db);
            let batchCount = 0;
            const discountDocMap = new Map();
            const discountDocIds = [];

            // Process rows and build doc map
            rows.forEach((row) => {
              if (row.every((cell) => cell === null || cell === "")) return;
              const docData = {};
              headers.forEach((header, index) => {
                if (!header) return;
                const cleanHeader = header.trim(); // 🔹 strip spaces
                docData[cleanHeader] = row[index] || null;
              });
              if (docData["UniqueId"]) {
                discountDocIds.push(docData["UniqueId"]);
                discountDocMap.set(docData["UniqueId"], docData);
              }
            });

            // Fetch existing docs in chunks of 30
            const existingDiscountData = new Map();
            for (let i = 0; i < discountDocIds.length; i += 30) {
              const chunk = discountDocIds.slice(i, i + 30);
              if (!chunk.length) continue;
              const q = query(
                collection(db, "specialDiscountMaster"),
                where(documentId(), "in", chunk)
              );
              const snapshot = await getDocs(q);
              snapshot.forEach((doc) =>
                existingDiscountData.set(doc.id, doc.data())
              );
            }

            // Process documents
            for (const docId of discountDocIds) {
              const docData = discountDocMap.get(docId);
              const existing = existingDiscountData.get(docId);
              const updateData = {
                require_approval: true,
                sheet: "S. DISCOUNT CALCULATION",
                uploadedAt: new Date().toISOString(),
              };

              if (existing) {
                let hasChanges = false;
                headers.forEach((header) => {
                  if (!header) return;
                  const cleanHeader = header.trim();
                  const currentVal = existing[cleanHeader] ?? null;
                  const newVal = docData[cleanHeader] ?? null;
                  const newField = `${cleanHeader}_new`;
                  const existingNewVal = existing[newField] ?? null;

                  if (
                    JSON.stringify(currentVal) !== JSON.stringify(newVal) &&
                    JSON.stringify(existingNewVal) !== JSON.stringify(newVal)
                  ) {
                    updateData[newField] = newVal;
                    hasChanges = true;
                  }
                });

                if (hasChanges) {
                  const docRef = doc(db, "specialDiscountMaster", docId);
                  batch.update(docRef, updateData);
                  batchCount++;
                  discountMasterCount++;
                }
              } else {
                const newDoc = { ...docData, ...updateData };
                const docRef = doc(db, "specialDiscountMaster", docId);
                batch.set(docRef, newDoc);
                batchCount++;
                discountMasterCount++;
              }

              if (batchCount >= 500) {
                await batch.commit();
                batch = writeBatch(db);
                batchCount = 0;
              }
            }

            if (batchCount > 0) await batch.commit();
            console.log(
              `Completed S. DISCOUNT CALCULATION: ${discountMasterCount} rows saved.`
            );
          }

          // ======== PROCESS DOCTOR GROUP ============
          else if (cleanSheetName.includes("doctor group 2")) {
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, {
              header: 1,
              raw: false,
              defval: null,
            });

            const headers = jsonData[2];
            while (headers.length && headers[headers.length - 1] == null)
              headers.pop();
            const rows = jsonData.slice(3);

            let batch = writeBatch(db);
            let batchCount = 0;
            const doctorDocMap = new Map();
            const doctorDocIds = [];

            // Process rows and build doc map
            rows.forEach((row) => {
              if (row.every((cell) => cell === null || cell === "")) return;
              const docData = {};
              headers.forEach((header, index) => {
                if (!header) return;
                const cleanHeader = header.trim(); // 🔹 strip spaces
                docData[cleanHeader] = row[index] || null;
              });
              if (docData["UniqueId"]) {
                doctorDocIds.push(docData["UniqueId"]);
                doctorDocMap.set(docData["UniqueId"], docData);
              }
            });

            // Fetch existing docs in chunks of 30
            const existingDoctorData = new Map();
            for (let i = 0; i < doctorDocIds.length; i += 30) {
              const chunk = doctorDocIds.slice(i, i + 30);
              if (!chunk.length) continue;
              const q = query(
                collection(db, "DoctorMaster"),
                where(documentId(), "in", chunk)
              );
              const snapshot = await getDocs(q);
              snapshot.forEach((doc) =>
                existingDoctorData.set(doc.id, doc.data())
              );
            }

            // Process documents
            for (const docId of doctorDocIds) {
              const docData = doctorDocMap.get(docId);
              const existing = existingDoctorData.get(docId);
              const updateData = {
                require_approval: true,
                sheet: "S. DISCOUNT DOCTOR GROUP 2",
                uploadedAt: new Date().toISOString(),
              };

              if (existing) {
                let hasChanges = false;
                headers.forEach((header) => {
                  if (!header) return;
                  const cleanHeader = header.trim();
                  const currentVal = existing[cleanHeader] ?? null;
                  const newVal = docData[cleanHeader] ?? null;
                  const newField = `${cleanHeader}_new`;
                  const existingNewVal = existing[newField] ?? null;

                  if (
                    JSON.stringify(currentVal) !== JSON.stringify(newVal) &&
                    JSON.stringify(existingNewVal) !== JSON.stringify(newVal)
                  ) {
                    updateData[newField] = newVal;
                    hasChanges = true;
                  }
                });

                if (hasChanges) {
                  const docRef = doc(db, "DoctorMaster", docId);
                  batch.update(docRef, updateData);
                  batchCount++;
                  doctorGroupCount++;
                }
              } else {
                const newDoc = { ...docData, ...updateData };
                const docRef = doc(db, "DoctorMaster", docId);
                batch.set(docRef, newDoc);
                batchCount++;
                doctorGroupCount++;
              }

              if (batchCount >= 500) {
                await batch.commit();
                batch = writeBatch(db);
                batchCount = 0;
              }
            }

            if (batchCount > 0) await batch.commit();
            console.log(
              `Completed Doctor Group: ${doctorGroupCount} rows saved.`
            );
          }

          // Skip unknown sheets
          else {
            console.warn(`Skipping unknown sheet: ${sheetName}`);
          }
        }

        setUploadStatus(
          `Upload successful! Discount Master: ${discountMasterCount} rows, Doctor Group: ${doctorGroupCount} rows.`
        );
      };

      reader.onerror = () => setUploadStatus("Error: Failed to read file");
      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error("Upload error:", error);
      setUploadStatus(`Error: ${error.message}`);
    }
  };

  const handleDownload = async () => {
    try {
      const fileRef = ref(storage, "master/master.xlsx");
      const url = await getDownloadURL(fileRef);

      // Create a temporary link to trigger download
      const a = document.createElement("a");
      a.href = url;
      a.download = "master.xlsx"; // Suggests filename in browser
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      console.log("Master file download triggered.");
    } catch (error) {
      console.error("Download error:", error);
      alert("Failed to download master file: " + error.message);
    }
  };

  // ======= PRO Upload Logic =======
  const handleProUpload = async () => {
    if (!proFile) {
      setUploadStatus("Error: No PRO file selected");
      return;
    }

    try {
      setUploadStatus("Uploading PRO file...");

      const storageRef = ref(storage, "master/pro.xlsx");
      const uploadTask = uploadBytesResumable(storageRef, proFile);

      await new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          null,
          (err) => reject(err),
          () => resolve()
        );
      });

      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const proData = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
        });

        let batch = writeBatch(db);
        let batchCount = 0;

        for (let i = 1; i < proData.length; i++) {
          const uniqueId = proData[i][0]?.trim();
          const proName = proData[i][1]?.trim();

          if (!uniqueId || !proName) continue;

          const docRef = doc(db, "PRO", uniqueId);
          const existingSnap = await getDoc(docRef);

          if (existingSnap.exists()) {
            const existingData = existingSnap.data();
            let updateData = {};
            let hasChanges = false;

            if (existingData.name !== proName) {
              updateData["name_new"] = proName;
              hasChanges = true;
            }

            if (hasChanges) {
              updateData["require_approval"] = true;
              batch.set(docRef, updateData, { merge: true });
              batchCount++;
            }
          } else {
            // New entry
            batch.set(docRef, {
              name: proName,
              uploadedAt: new Date().toISOString(),
              require_approval: true,
            });
            batchCount++;
          }

          if (batchCount === 500) {
            await batch.commit();
            batch = writeBatch(db);
            batchCount = 0;
          }
        }

        if (batchCount > 0) await batch.commit();

        setUploadStatus("PRO data uploaded successfully");
      };

      reader.readAsArrayBuffer(proFile);
    } catch (err) {
      console.error(err);
      setUploadStatus("Error uploading PRO file");
    }
  };

  const handleProDownload = async () => {
    try {
      const fileRef = ref(storage, "master/pro.xlsx");
      const url = await getDownloadURL(fileRef);

      const a = document.createElement("a");
      a.href = url;
      a.download = "pro.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      alert("Failed to download PRO file: " + err.message);
    }
  };

  const handleRmpUpload = async () => {
    if (!rmpFile) {
      setUploadStatus("Error: No RMP file selected");
      return;
    }

    try {
      setUploadStatus("Uploading RMP file...");

      // Upload RMP file to Firebase Storage
      const storageRef = ref(storage, "master/rmp.xlsx");
      const uploadTask = uploadBytesResumable(storageRef, rmpFile);

      await new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          null,
          (err) => reject(err),
          () => resolve()
        );
      });

      // Read Excel file content
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        // First row = headers, rest = rows
        const rmpData = XLSX.utils.sheet_to_json(sheet, { defval: "" });

        let batch = writeBatch(db);
        let batchCount = 0;

        for (let row of rmpData) {
          const uniqueId = row.ID || row.id || row.Id; // assumes first column is unique ID
          if (!uniqueId) continue;

          // Remove savedAt from Excel row if present
          const { savedAt, SavedAt, SAVEDAT, ...cleanRow } = row;

          const docRef = doc(db, "RMP", uniqueId.toString().trim());
          const existingSnap = await getDoc(docRef);

          if (existingSnap.exists()) {
            const existingData = existingSnap.data();
            let updateData = {};
            let hasChanges = false;

            // Compare each field (excluding savedAt)
            for (let key in cleanRow) {
              if (existingData[key] !== cleanRow[key]) {
                updateData[`${key}_new`] = cleanRow[key];
                hasChanges = true;
              }
            }

            if (hasChanges) {
              updateData["require_approval"] = true;
              batch.set(docRef, updateData, { merge: true });
              batchCount++;
            }
          } else {
            // New entry → save entire row (excluding Excel savedAt) + new savedAt
            batch.set(docRef, {
              ...cleanRow,
              savedAt: new Date().toISOString(),
              require_approval: true,
            });
            batchCount++;
          }

          // Commit in batches of 500
          if (batchCount === 500) {
            await batch.commit();
            batch = writeBatch(db);
            batchCount = 0;
          }
        }

        if (batchCount > 0) await batch.commit();

        setUploadStatus("RMP data uploaded successfully");
      };

      reader.readAsArrayBuffer(rmpFile);
    } catch (err) {
      console.error(err);
      setUploadStatus("Error uploading RMP file");
    }
  };

  const handleRmpDownload = async () => {
    try {
      const fileRef = ref(storage, "master/rmp.xlsx");
      const url = await getDownloadURL(fileRef);

      const a = document.createElement("a");
      a.href = url;
      a.download = "rmp.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      alert("Failed to download RMP file: " + err.message);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      const collectionMap = {
        specialDiscount: "specialDiscountMaster",
        doctorMaster: "DoctorMaster",
        pro: "PRO",
        rmp: "RMP",
        assigningDoctor: "assigningDoctor",
      };
      const collectionName = collectionMap[activeTab];

      if (!collectionName) return;

      try {
        const snapshot = await getDocs(collection(db, collectionName));
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        console.log(data);
        setEditableData(data);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    fetchData();
  }, [activeTab]);

  const handleFieldChange = (rowIndex, key, value) => {
    setEditableData((prev) => {
      const updated = [...prev];
      updated[rowIndex] = {
        ...updated[rowIndex],
        [`${key}_new`]: value,
        require_approval: true,
      };
      return updated;
    });
  };

  const handleSaveChange = async (row) => {
    // Map active tab to correct collection name
    const collectionMap = {
      specialDiscount: "specialDiscountMaster",
      doctorMaster: "DoctorMaster",
      pro: "PRO",
      rmp: "RMP",
      assigningDoctor: "assigningDoctor",
    };
  
    const collectionName = collectionMap[activeTab];
  
    if (!collectionName) {
      alert("Invalid collection for saving changes");
      return;
    }
  
    const ref = doc(db, collectionName, row.id);
    const updatePayload = {};
  
    // Loop through all keys ending with "_new" and store as string
    Object.keys(row).forEach((key) => {
      if (key.endsWith("_new")) {
        // Ensure the value is a plain string and trim unwanted spaces
        let value = row[key];
        if (value === null || value === undefined) value = "";
        else value = String(value).trim();
  
        updatePayload[key] = value;
      }
    });
  
    if (Object.keys(updatePayload).length === 0) {
      alert("No changes to save.");
      return;
    }
  
    // Mark for approval
    updatePayload.require_approval = true;
  
    try {
      await updateDoc(ref, updatePayload);
      alert("✅ Changes saved for approval.");
    } catch (error) {
      console.error("Error saving changes:", error);
      alert("❌ Failed to save changes.");
    }
  };
  

  const handleAddNewRow = async (row) => {
    const collectionMap = {
      specialDiscount: "specialDiscountMaster",
      doctorMaster: "DoctorMaster",
      pro: "PRO",
      rmp: "RMP",
      assigningDoctor: "assigningDoctor",
    };

    const collectionName = collectionMap[activeTab];
    if (!collectionName) {
      alert("Invalid collection for adding new row");
      return;
    }

    const payload = {};
    let customId = null;

    Object.keys(row).forEach((key) => {
      if (key.endsWith("_new")) {
        const baseKey = key.replace("_new", "");
        const value = row[key];

        payload[baseKey] = value;

        // If this key is the ID field, store it for use
        if (
          baseKey.toLowerCase() === "id" ||
          baseKey.toLowerCase() === "assignid" ||
          baseKey.toLowerCase().includes("uniqueid")
        ) {
          customId = value?.trim();
        }
      }
    });

    if (!customId) {
      alert(
        "Please provide a Unique ID (e.g., id_new or UniqueId_new) for the new row."
      );
      return;
    }

    if (Object.keys(payload).length === 0) {
      alert("Please enter values before adding.");
      return;
    }

    payload.require_approval = true;

    try {
      const docRef = doc(db, collectionName, customId);
      const docSnapshot = await getDoc(docRef);
      if (docSnapshot.exists()) {
        alert("❌ A document with this ID already exists.");
        return;
      }

      await setDoc(docRef, payload);

      alert("✅ New row added for approval.");
      setEditableData((prev) => prev.filter((r) => r.id !== row.id));
      setEditingRowId(null);
    } catch (error) {
      console.error("Error adding new row:", error);
      alert("❌ Failed to add new row.");
    }
  };

  const getUniqueValues = (key) => {
    const values = editableData.map((row) => row[key]).filter(Boolean);
    return [...new Set(values)];
  };

  const incentiveGroups = Array.from(
    new Set(editableData.map((row) => row["INCENTIVE GROUP"]).filter(Boolean))
  );

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reference Tables</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Upload master sheets or edit individual records. All edits are staged for admin approval.
        </p>
      </div>

      {canUploadMasters && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Upload Master Data */}
          <div className="brand-card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-900">Master Data</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                  Discount &amp; Doctor
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mb-4">
                {file ? file.name : "No master file chosen"}
              </p>
            </div>
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <label className="brand-btn-secondary flex-1 text-center px-3 py-2 text-xs cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept=".xlsx,.xls"
                    className="hidden"
                  />
                </label>
                <button
                  onClick={handleUpload}
                  className="brand-btn-primary flex-1 px-3 py-2 text-xs"
                >
                  Upload
                </button>
              </div>
              <button
                onClick={handleDownload}
                className="brand-btn-secondary w-full px-3 py-2 text-xs"
              >
                Download Master
              </button>
            </div>
          </div>

          {/* Upload PRO Data */}
          <div className="brand-card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-900">PRO Directory</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  .xlsx
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mb-4">
                {proFile ? proFile.name : "No PRO file chosen"}
              </p>
            </div>
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <label className="brand-btn-secondary flex-1 text-center px-3 py-2 text-xs cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    onChange={handleProFileChange}
                    accept=".xlsx,.xls"
                    className="hidden"
                  />
                </label>
                <button
                  onClick={handleProUpload}
                  className="brand-btn-primary flex-1 px-3 py-2 text-xs"
                >
                  Upload PRO
                </button>
              </div>
              <button
                onClick={handleProDownload}
                className="brand-btn-secondary w-full px-3 py-2 text-xs"
              >
                Download PRO
              </button>
            </div>
          </div>

          {/* Upload RMP Data */}
          <div className="brand-card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-900">RMP Directory</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/70">
                  .xlsx
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mb-4">
                {rmpFile ? rmpFile.name : "No RMP file chosen"}
              </p>
            </div>
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <label className="brand-btn-secondary flex-1 text-center px-3 py-2 text-xs cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    onChange={handleRmpFileChange}
                    accept=".xlsx,.xls"
                    className="hidden"
                  />
                </label>
                <button
                  onClick={handleRmpUpload}
                  className="brand-btn-primary flex-1 px-3 py-2 text-xs"
                >
                  Upload RMP
                </button>
              </div>
              <button
                onClick={handleRmpDownload}
                className="brand-btn-secondary w-full px-3 py-2 text-xs"
              >
                Download RMP
              </button>
            </div>
          </div>
        </div>
      )}

      {canUploadMasters && uploadStatus && (
        <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 text-xs font-semibold text-indigo-800">
          {uploadStatus}
        </div>
      )}

      {/* Segmented Tabs */}
      {canViewTables && (
        <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70">
          {[
            { id: "specialDiscount", label: "Special Discount" },
            { id: "doctorMaster", label: "Doctor Master" },
            { id: "pro", label: "PRO" },
            { id: "rmp", label: "RMP" },
            { id: "assigningDoctor", label: "Assigning Doctors" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setEditingRowId(null);
                setEditableData([]);
                setActiveTab(t.id);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === t.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {canViewTables && (
          <div className="brand-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-medium text-slate-500">
                Showing {Math.min(visibleRows, filteredData.length)} of {filteredData.length} records
              </div>
              <button
                onClick={() => {
                  const newRow = { id: `new_row_${Date.now()}` };
                  columnKeys.forEach((key) => {
                    newRow[`${key}_new`] = "";
                  });
                  setEditableData((prev) => [newRow, ...prev]);
                  setEditingRowId(newRow.id);
                }}
                className="brand-btn-primary px-4 py-2 text-xs"
              >
                + Add New Row
              </button>
            </div>

            <div className="overflow-x-auto overflow-y-auto max-h-[480px] rounded-xl border border-slate-200">
              <table className="min-w-full text-xs text-left relative">
                <thead className="sticky top-0 bg-slate-50 z-20 border-b border-slate-200">
                  <tr>
                    {columnKeys.map((key) => (
                      <th
                        key={key}
                        className="relative px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-r border-slate-200/70 whitespace-nowrap"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span>{key}</span>
                          <button
                            onClick={() => setFilterDropdownOpen(key)}
                            className="text-slate-400 hover:text-indigo-600 transition"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-3.5 h-3.5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L15 14.414V19a1 1 0 01-1.447.894l-4-2A1 1 0 019 17v-2.586L3.293 6.707A1 1 0 013 6V4z" />
                            </svg>
                          </button>
                        </div>

                        {/*Filter dropdown*/}
                        {filterDropdownOpen === key && (
                          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
                            <div className="relative brand-card shadow-2xl p-5 w-[320px] max-h-[80vh] overflow-y-auto z-50 font-normal normal-case tracking-normal">
                              {/*Close Button*/}
                              <button
                                className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 text-xl"
                                onClick={() => setFilterDropdownOpen(null)}
                              >
                                &times;
                              </button>

                              {/*Header*/}
                              <div className="font-bold text-slate-900 text-sm mb-3 pr-6">
                                Filter by {key}
                              </div>

                              {/*Search Input*/}
                              <input
                                type="text"
                                placeholder="Search..."
                                className="brand-input w-full mb-3 py-1.5 text-xs"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                              />

                              {/*Select/Deselect All*/}
                              <label className="flex items-center mb-2 text-xs font-medium text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="accent-indigo-600"
                                  checked={
                                    filters[key]?.length ===
                                    getUniqueValues(key).length
                                  }
                                  onChange={(e) => {
                                    setFilters((prev) => ({
                                      ...prev,
                                      [key]: e.target.checked
                                        ? getUniqueValues(key)
                                        : [],
                                    }));
                                  }}
                                />
                                <span className="ml-2">
                                  Select / Deselect All
                                </span>
                              </label>

                              {/*Value List*/}
                              <div className="max-h-48 overflow-y-auto border border-slate-200 p-2.5 rounded-lg space-y-1.5">
                                {getUniqueValues(key)
                                  .filter((val) =>
                                    val
                                      ?.toString()
                                      .toLowerCase()
                                      .includes(searchText.toLowerCase())
                                  )
                                  .map((val) => (
                                    <label
                                      key={val}
                                      className="flex items-center text-xs text-slate-700 cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        className="accent-indigo-600"
                                        checked={filters[key]?.includes(val)}
                                        onChange={(e) => {
                                          const current = new Set(
                                            filters[key] || []
                                          );
                                          if (e.target.checked)
                                            current.add(val);
                                          else current.delete(val);
                                          setFilters((prev) => ({
                                            ...prev,
                                            [key]: Array.from(current),
                                          }));
                                        }}
                                      />
                                      <span className="ml-2">
                                        {val || "(Empty)"}
                                      </span>
                                    </label>
                                  ))}
                              </div>

                              {/*Apply Button*/}
                              <button
                                className="brand-btn-primary mt-4 w-full py-2 text-xs"
                                onClick={() => setFilterDropdownOpen(null)}
                              >
                                Apply Filter
                              </button>
                            </div>
                          </div>
                        )}
                      </th>
                    ))}
                    {/* FIXED ACTION COLUMN */}
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 sticky right-0 bg-slate-50 border-l border-slate-200 z-30">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredData.slice(0, visibleRows).map((row, rowIndex) => {
                    const isEditing = editingRowId === row.id;

                    return (
                      <tr key={row.id} className="hover:bg-indigo-50/30 transition-colors">
                        {columnKeys.map((key) => (
                          <td
                            key={key}
                            className="px-3 py-2 border-r border-slate-100 text-slate-700"
                          >
                            {isEditing ? (
                              key === "INCENTIVE GROUP" ? (
                                <select
                                  className="brand-input py-1 text-xs w-[190px]"
                                  value={row[`${key}_new`] ?? row[key] ?? ""}
                                  onChange={(e) =>
                                    handleFieldChange(
                                      rowIndex,
                                      key,
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="">-- Select --</option>
                                  {incentiveGroups.map((group) => (
                                    <option key={group} value={group}>
                                      {group}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  className="brand-input py-1 text-xs w-[190px]"
                                  value={String(
                                    row[`${key}_new`] ?? row[key] ?? ""
                                  )}
                                  onChange={(e) =>
                                    handleFieldChange(
                                      rowIndex,
                                      key,
                                      e.target.value
                                    )
                                  }
                                />
                              )
                            ) : (
                              <div className="w-[190px] whitespace-normal">
                                {String(row[`${key}_new`] ?? row[key] ?? "")}
                              </div>
                            )}
                          </td>
                        ))}
                        {/* FIXED ACTION CELL */}
                        <td className="px-3 py-2 text-center sticky right-0 bg-white border-l border-slate-200 z-30">
                          {row.id.startsWith("new_row_") ? (
                            <button
                              onClick={() => handleAddNewRow(row)}
                              className="brand-btn-primary px-3 py-1 text-xs"
                            >
                              Add
                            </button>
                          ) : isEditing ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => {
                                  handleSaveChange(row);
                                  setEditingRowId(null);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold transition"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingRowId(null)}
                                className="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold transition"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setEditingRowId(row.id)}
                              className="brand-btn-secondary px-3 py-1 text-xs"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                  {visibleRows < filteredData.length && (
                    <tr>
                      <td
                        colSpan={columnKeys.length + 1}
                        className="text-center py-4 bg-slate-50"
                      >
                        <button
                          onClick={() => setVisibleRows((prev) => prev + 20)}
                          className="brand-btn-secondary px-5 py-2 text-xs"
                        >
                          Load More ({filteredData.length - visibleRows} remaining)
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
    </div>
  );
};

export default ReferenceTables;
