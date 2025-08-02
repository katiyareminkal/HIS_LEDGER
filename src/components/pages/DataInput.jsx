import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { db,storage,ref,uploadBytesResumable,auth } from '../../Firebase/firebase';
import { query, where, getDocs, collection, writeBatch, doc } from "firebase/firestore";

const DataInput = () => {
    const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  async function fetchExistingDocIds(ids) {
    const existingDocIds = new Set();
    const chunks = [];

    for (let i = 0; i < ids.length; i += 30) {
      chunks.push(ids.slice(i, i + 30));
    }

    const promises = chunks.map(async (chunk) => {
      const q = query(collection(db, "uploads"), where("Visit ID", "in", chunk));
      const snapshot = await getDocs(q);
      snapshot.forEach(docSnap => {
        existingDocIds.add(docSnap.id);
      });
    });

    await Promise.all(promises);
    return existingDocIds;
  }

//change this function for multiple items for billable items more than 1 
const handleFileUpload = async () => {
  if (!file) {
    alert("Please select a file to upload.");
    return;
  }
  setUploading(true);

  try {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      alert("User not logged in.");
      setUploading(false);
      return;
    }

    const uid = currentUser.uid;
    const fileName = `${Date.now()}_${file.name}`;
    const storageRef = ref(storage, `uploads/${uid}/${fileName}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        console.log(`File Upload Progress: ${progress.toFixed(2)}%`);
      },
      (error) => {
        console.error("Storage upload error:", error);
        alert(`Storage upload error: ${error.message}`);
        setUploading(false);
      },
      async () => {
        console.log("File successfully uploaded to Storage.");
        const reader = new FileReader();

        reader.onload = async (e) => {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array" });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 0, defval: null });

          // Fetch special discount master
          const specialDiscountSnap = await getDocs(collection(db, "specialDiscountMaster"));
          const priceMap = {};
          specialDiscountSnap.forEach((doc) => {
            const item = doc.data();
            const cleanName = item["Name"]?.trim().toLowerCase();
            const unitPrice = parseFloat(item["Unit Price"]);
            if (cleanName && !isNaN(unitPrice)) {
              priceMap[cleanName] = unitPrice;
            }
          });

          const visitIdCounters = {};
          const allVisitIds = jsonData.map(row => row["Visit ID"]).filter(Boolean);
          const uniqueVisitIds = [...new Set(allVisitIds)];
          const existingDocIds = await fetchExistingDocIds(uniqueVisitIds);

          let uploadCount = 0, skipCount = 0, repCount = 0, missingVisitIdCount = 0;
          const BATCH_SIZE = 500;
          const chunks = [];
          for (let i = 0; i < jsonData.length; i += BATCH_SIZE) {
            chunks.push(jsonData.slice(i, i + BATCH_SIZE));
          }

          await Promise.all(chunks.map(async (chunk) => {
            const batch = writeBatch(db);

            for (const row of chunk) {
              const visitId = row["Visit ID"];
              if (!visitId) {
                console.warn(`⚠️ Skipping row (no Visit ID). Row:`, row);
                missingVisitIdCount++;
                continue;
              }

              const originalItems = row["Billable Items"]?.split(",").map(s => s.trim()).filter(Boolean) || [];

              // === SINGLE ITEM ROW ===
              if (originalItems.length <= 1) {
                const docId = visitIdCounters[visitId]
                  ? `Rep_${visitId}_${visitIdCounters[visitId]++}`
                  : (visitIdCounters[visitId] = 1, visitId);

                if (existingDocIds.has(docId)) {
                  skipCount++;
                  continue;
                }

                const docRef = doc(db, "uploads", docId);
                batch.set(docRef, {
                  ...row,
                  uploadedAt: new Date().toISOString(),
                  originalVisitId: visitId,
                  docType: visitIdCounters[visitId] > 1 ? "rep_visit" : "visit"
                });
                uploadCount++;
                continue;
              }

              // === MULTI-ITEM ROW ===
              let rawDocId;
              let repIndex = 0;
              if (visitIdCounters[visitId]) {
                repIndex = visitIdCounters[visitId]++;
                rawDocId = `Rep_${visitId}_${repIndex}`;
              } else {
                visitIdCounters[visitId] = 1;
                rawDocId = visitId;
              }

              // Save raw upload
              const originalRef = doc(db, "rawUploads", rawDocId);
              batch.set(originalRef, {
                ...row,
                uploadedAt: new Date().toISOString(),
                originalVisitId: visitId,
                docType: "split_source"
              });

              const totalDiscount = Number(row["Total Discount Amount"]) || 0;
              let matchedPrices = [], unmatchedItems = [];

              originalItems.forEach(item => {
                const lookupKey = item.trim().toLowerCase();
                if (priceMap[lookupKey] !== undefined) {
                  matchedPrices.push({ item, price: priceMap[lookupKey] });
                } else {
                  unmatchedItems.push(item);
                }
              });

              const totalMatchedPrice = matchedPrices.reduce((sum, p) => sum + p.price, 0);
              const totalPrice = Number(row["Total Price"]) || totalMatchedPrice;
              const remainingPrice = totalPrice - totalMatchedPrice;

              let finalItems = [...matchedPrices];
              if (unmatchedItems.length > 0) {
                const fallbackPrice = remainingPrice > 0 ? (remainingPrice / unmatchedItems.length) : 0;
                unmatchedItems.forEach(item => {
                  finalItems.push({ item, price: parseFloat(fallbackPrice.toFixed(2)) });
                });
              }

              const finalTotalPrice = finalItems.reduce((sum, i) => sum + i.price, 0);

              finalItems.forEach((entry, index) => {
                const priceRatio = entry.price / finalTotalPrice;
                const discount = parseFloat((totalDiscount * priceRatio).toFixed(2));
                const net = parseFloat((entry.price - discount).toFixed(2));
                const suffix = String.fromCharCode(65 + index); // A, B, C...

                let docId;
                if (repIndex > 0) {
                  docId = `Rep_${visitId}_${repIndex}_${suffix}`;
                } else {
                  docId = `${visitId}_${suffix}`;
                }

                if (existingDocIds.has(docId)) {
                  skipCount++;
                  return;
                }

                const docRef = doc(db, "uploads", docId);
                const newRow = {
                  ...row,
                  "Visit ID": docId,
                  "Billable Items": entry.item,
                  "# billable items": 1,
                  "Total Price": parseFloat(entry.price.toFixed(2)),
                  "Total Discount Amount": discount,
                  "Total Net Price": net,
                  uploadedAt: new Date().toISOString(),
                  originalVisitId: visitId,
                  docType: repIndex > 0 ? "rep_split" : "split"
                };

                batch.set(docRef, newRow);
                uploadCount++;
              });
            }

            await batch.commit();
            console.log(`✅ Committed batch of ${chunk.length}`);
          }));

          console.log(
            `✅ Upload Complete!\n` +
            `Uploaded: ${uploadCount}\n` +
            `Skipped (already in DB): ${skipCount}\n` +
            `Repeated Visit IDs: ${repCount}\n` +
            `Missing Visit IDs: ${missingVisitIdCount}`
          );
          setUploading(false);
        };

        reader.onerror = () => {
          alert("Failed to read file.");
          setUploading(false);
        };

        reader.readAsArrayBuffer(file);
      }
    );
  } catch (error) {
    console.error("Upload error:", error);
    alert(`Error: ${error.message}`);
    setUploading(false);
  }
};



  const handleDownload = () => {
    alert(`Downloading ${selectedMonth}/${selectedYear} data...`);
    // Optional: Add download logic
  };

  return (
    <div className="p-6 bg-gray-100 h-screen">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Data Input</h1>

        <div className="flex items-center gap-4">
      {/* Start Date */}
      <div className="flex flex-col">
        <label className="text-sm text-gray-600 mb-1">Start Date</label>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
        />
      </div>

      {/* End Date */}
      <div className="flex flex-col">
        <label className="text-sm text-gray-600 mb-1">End Date</label>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
        />
      </div>
    </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white shadow-md rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-4">Upload Data</h2>
          <p className="text-sm text-gray-600 mb-8">
            {file ? `Selected: ${file.name}` : 'No file chosen'}
          </p>
          <div className="flex items-center gap-4 mt-2">
            <label className="bg-gray-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-black">
              Choose File
              <input
                type="file"
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />
            </label>

            <button
  onClick={handleFileUpload}
  disabled={uploading}
  className={`px-4 py-2 rounded text-white transition-all duration-300 ${
    uploading ? 'bg-gray-400 cursor-not-allowed' : 'bg-black hover:bg-gray-500'
  }`}
>
  {uploading ? (
    <div className="flex items-center gap-2">
      <svg
        className="animate-spin h-4 w-4 text-white"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        ></circle>
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
        ></path>
      </svg>
      Uploading...
    </div>
  ) : (
    'Upload'
  )}
</button>

          </div>
        </div>

        <div className="bg-white shadow-md rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-15">Download Data</h2>
          <button
            onClick={handleDownload}
            className="bg-black text-white px-4 py-2 rounded hover:bg-gray-700 w-full"
          >
            Download
          </button>
        </div>
      </div>
    </div>
  );
};

export default DataInput;
