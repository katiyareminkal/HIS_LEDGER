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
  ];

  {
    /*const fixedRmpColumns = [
  'LOCATION',
  'DR.NAME  ',
  'OLD PRO',
  'PRESENT PRO ',
];*/
  }

  useEffect(() => {
    if (editableData?.length > 0) {
      const allKeys = new Set();

      editableData.forEach((row) => {
        Object.keys(row).forEach((key) => {
          if (key !== "id" && !key.endsWith("_new")) {
            allKeys.add(key);
          }
        });
      });

      const activeFixedOrder =
        activeTab === "specialDiscount"
          ? fixedSpecialDiscountColumns
          : activeTab === "doctorMaster"
          ? fixedDoctorColumns
          : [];

      const dynamicKeys = Array.from(allKeys).filter(
        (key) => !activeFixedOrder.includes(key)
      );

      const fullColumnOrder = [...activeFixedOrder, ...dynamicKeys];

      setColumnKeys(fullColumnOrder);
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
      alert("Failed to download PRO file: " + err.message);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      const collectionMap = {
        specialDiscount: "specialDiscountMaster",
        doctorMaster: "DoctorMaster",
        pro: "PRO",
        rmp: "RMP",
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
    <div className="w-full px-6 py-6">
      <h2 className="text-2xl font-semibold mb-6">Reference Tables</h2>

      {(userRole === "Data Mapper" || userRole === "Admin") && (
        <div className="flex flex-wrap lg:flex-nowrap gap-6 mb-8">
          {/* Upload Master Data */}
          <div className="bg-white rounded-xl shadow-md p-6 w-[250px] mx-auto">
            <h3 className="text-xl font-semibold mb-4">Upload Master Data</h3>
            <p className="text-sm text-gray-600 mb-4">
              {file ? file.name : "No master file chosen"}
            </p>
            <div className="flex gap-2 mt-10">
              <label className="bg-gray-500 text-center text-white px-4 py-2 text-sm rounded cursor-pointer hover:bg-black w-[200px]">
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
                className="bg-black text-white px-4 py-2 text-sm rounded hover:bg-gray-500 w-[200px]"
              >
                Upload File
              </button>
            </div>
            <div className="mt-4">
              <button
                onClick={handleDownload}
                className="bg-gray-600 text-white px-5 py-2 rounded hover:bg-gray-800 w-full"
              >
                Download Master
              </button>
            </div>
          </div>

          {/* Upload RMP Data */}
          <div className="bg-white rounded-xl shadow-md p-6 w-[250px] mx-auto">
            <h3 className="text-xl font-semibold mb-4">Upload PRO Data</h3>
            <p className="text-sm text-gray-600 mb-4">
              {proFile ? proFile.name : "No PRO file chosen"}
            </p>
            <div className="flex gap-2 mt-10">
              <label className="bg-gray-500 text-center text-white px-4 py-2 text-sm rounded cursor-pointer hover:bg-black w-[200px]">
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
                className="bg-black text-white px-4 py-2 text-sm rounded hover:bg-gray-500 w-[200px]"
              >
                Upload PRO
              </button>
            </div>
            <div className="mt-4">
              <button
                onClick={handleProDownload}
                className="bg-gray-600 text-white px-5 py-2 rounded hover:bg-gray-800 w-full"
              >
                Download PRO
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 w-[250px] mx-auto">
            <h3 className="text-xl font-semibold mb-4">Upload RMP Data</h3>
            <p className="text-sm text-gray-600 mb-4">
              {rmpFile ? rmpFile.name : "No RMP file chosen"}
            </p>
            <div className="flex gap-2 mt-10">
              <label className="bg-gray-500 text-center text-white px-4 py-2 text-sm rounded cursor-pointer hover:bg-black w-[200px]">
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
                className="bg-black text-white px-4 py-2 text-sm rounded hover:bg-gray-500 w-[200px]"
              >
                Upload RMP
              </button>
            </div>
            <div className="mt-4">
              <button
                onClick={handleRmpDownload}
                className="bg-gray-600 text-white px-5 py-2 rounded hover:bg-gray-800 w-full"
              >
                Download RMP
              </button>
            </div>
          </div>
        </div>
      )}

      {(userRole === "Data Mapper" || userRole === "Admin") && uploadStatus && (
        <p className="text-sm text-blue-600 font-medium mb-2">{uploadStatus}</p>
      )}

      {/* Tabs */}
      {(userRole === "Admin" || userRole === "Accountant") && (
        <div className="flex justify-start space-x-4 border-b-2 border-gray-300 mb-4">
          <button
            onClick={() => {
              setEditingRowId(null);
              setEditableData([]);
              setActiveTab("specialDiscount");
            }}
            className={`px-4 py-2 font-semibold ${
              activeTab === "specialDiscount"
                ? "border-b-4 border-black text-black"
                : "text-gray-500 hover:text-black"
            }`}
          >
            Special Discount
          </button>
          <button
            onClick={() => {
              setEditingRowId(null);
              setEditableData([]);
              setActiveTab("doctorMaster");
            }}
            className={`px-4 py-2 font-semibold ${
              activeTab === "doctorMaster"
                ? "border-b-4 border-black text-black"
                : "text-gray-500 hover:text-black"
            }`}
          >
            Doctor Master
          </button>
          <button
            onClick={() => {
              setEditingRowId(null);
              setEditableData([]);
              setActiveTab("pro");
            }}
            className={`px-4 py-2 font-semibold ${
              activeTab === "pro"
                ? "border-b-4 border-black text-black"
                : "text-gray-500 hover:text-black"
            }`}
          >
            PRO
          </button>
          <button
            onClick={() => {
              setEditingRowId(null);
              setEditableData([]);
              setActiveTab("rmp");
            }}
            className={`px-4 py-2 font-semibold ${
              activeTab === "rmp"
                ? "border-b-4 border-black text-black"
                : "text-gray-500 hover:text-black"
            }`}
          >
            RMP
          </button>
        </div>
      )}

      {(userRole === "Accountant" || userRole === "Admin") &&
        editableData?.length > 0 && (
          <div className="bg-gray-200 rounded-lg p-4 min-h-[300px] shadow-inner mt-8">
            <button
              onClick={() => {
                const newRow = { id: `new_row_${Date.now()}` };
                columnKeys.forEach((key) => {
                  newRow[`${key}_new`] = "";
                });
                setEditableData((prev) => [newRow, ...prev]);
                setEditingRowId(newRow.id);
              }}
              className="mb-4 bg-black text-white px-4 py-2 rounded justify-end hover:bg-blue-700"
            >
              + Add New Row
            </button>

            <div className="overflow-x-auto mt-4 overflow-y-auto max-h-64">
              <table className="min-w-full text-sm text-left border border-gray-300 relative">
                <thead className="sticky top-0 bg-gray-300 z-20">
                  <tr className="bg-gray-300">
                    {columnKeys.map((key) => (
                      <th
                        key={key}
                        className="relative px-4 py-2 border border-gray-300 whitespace-nowrap"
                      >
                        <div className="flex items-center justify-between w-full">
                          <span>{key}</span>
                          <button
                            onClick={() => setFilterDropdownOpen(key)}
                            className="ml-auto"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-4 h-4"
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
                          <div className="fixed inset-0 bg-black bg-opacity-40 z-40 flex items-center justify-center">
                            <div className="relative bg-white border shadow-lg p-4 w-[320px] max-h-[80vh] overflow-y-auto rounded-xl z-50">
                              {/*Close Button*/}
                              <button
                                className="absolute top-2 right-2 text-gray-500 hover:text-red-600 text-2xl p-1"
                                onClick={() => setFilterDropdownOpen(null)}
                              >
                                &times;
                              </button>

                              {/*Header*/}
                              <div className="font-semibold text-lg mb-2">
                                Filter by {key}
                              </div>

                              {/*Search Input*/}
                              <input
                                type="text"
                                placeholder="Search..."
                                className="border w-full mb-3 px-2 py-1 text-sm rounded"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                              />

                              {/*Select/Deselect All*/}
                              <label className="block mb-2 text-sm font-medium">
                                <input
                                  type="checkbox"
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
                              <div className="max-h-48 overflow-y-auto border p-2 rounded">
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
                                      className="block text-sm mb-1"
                                    >
                                      <input
                                        type="checkbox"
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
                                className="mt-4 bg-[#064d84] text-white px-4 py-1.5 rounded hover:bg-[#043c66] w-full text-sm"
                                onClick={() => setFilterDropdownOpen(null)}
                              >
                                Apply
                              </button>
                            </div>
                          </div>
                        )}
                      </th>
                    ))}
                    {/* FIXED ACTION COLUMN */}
                    <th className="px-4 py-2 border border-gray-300 sticky right-0 bg-gray-300 z-30">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredData.slice(0, visibleRows).map((row, rowIndex) => {
                    const isEditing = editingRowId === row.id;

                    return (
                      <tr key={row.id} className="even:bg-gray-100">
                        {columnKeys.map((key) => (
                          <td
                            key={key}
                            className="px-2 py-1 border border-gray-300"
                          >
                            {isEditing ? (
                              key === "INCENTIVE GROUP" ? (
                                <select
                                  className="border px-2 py-1 rounded bg-white w-[200px]"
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
                                  className="border px-2 py-1 rounded bg-white w-[200px]"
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
                              <div className="w-[200px] whitespace-normal">
                                {String(row[`${key}_new`] ?? row[key] ?? "")}
                              </div>
                            )}
                          </td>
                        ))}
                        {/* FIXED ACTION CELL */}
                        <td className="px-2 py-1 border border-gray-300 text-center sticky right-0 bg-white z-30">
                          {row.id.startsWith("new_row_") ? (
                            <button
                              onClick={() => handleAddNewRow(row)}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                            >
                              Add
                            </button>
                          ) : isEditing ? (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  handleSaveChange(row);
                                  setEditingRowId(null);
                                }}
                                className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingRowId(null)}
                                className="bg-red-500 hover:bg-red-700 text-white px-3 py-1 rounded"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setEditingRowId(row.id)}
                              className="bg-gray-500 hover:bg-blue-700 text-white px-3 py-1 rounded"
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
                        className="text-center  py-4 border-t"
                      >
                        <button
                          onClick={() => setVisibleRows((prev) => prev + 20)}
                          className="bg-black hover:bg-blue-600 text-white px-4 py-2 rounded"
                        >
                          Load More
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
