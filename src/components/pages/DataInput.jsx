import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { db,storage,ref,uploadBytesResumable,auth } from '../../Firebase/firebase';
import { query, where, getDocs, collection, writeBatch, doc } from "firebase/firestore";

const DataInput = () => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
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


  const handleFileUpload = async () => {
    if (!file) {
      alert("Please select a file to upload.");
      return;
    }
    setUploading(true); // Start loader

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
      
      // Upload the file to Firebase Storage (no URL saving in Firestore)
      const uploadTask = uploadBytesResumable(storageRef, file);
  
      uploadTask.on('state_changed', 
        (snapshot) => {
          // Optional: Track progress here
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

        console.log(`Uploading from sheet: ${sheetName}`);
        console.log(`Total rows found: ${jsonData.length}`);

        const visitIdCounters = {};
        const allVisitIds = jsonData.map(row => row["Visit ID"]).filter(Boolean);
        const uniqueVisitIds = [...new Set(allVisitIds)];
        const existingDocIds = await fetchExistingDocIds(uniqueVisitIds);

        let uploadCount = 0;
        let skipCount = 0;
        let repCount = 0;
        let missingVisitIdCount = 0;

        // Split data into parallel batches
        const BATCH_SIZE = 500;
        const chunks = [];
        for (let i = 0; i < jsonData.length; i += BATCH_SIZE) {
          chunks.push(jsonData.slice(i, i + BATCH_SIZE));
        }

        // Parallel processing of batches
        await Promise.all(
          chunks.map(async (chunk) => {
            const batch = writeBatch(db);

            for (const [index, row] of chunk.entries()) {
              const visitId = row["Visit ID"];

              if (!visitId) {
                console.warn(`⚠️ Skipping row (no Visit ID). Row:`, row);
                missingVisitIdCount++;
                continue;
              }

              visitIdCounters[visitId] = (visitIdCounters[visitId] || 0) + 1;

              let docId = visitId;
              let docType = "visit";

              if (visitIdCounters[visitId] > 1) {
                docId = `Rep_${visitId}_${visitIdCounters[visitId] - 1}`;
                docType = "rep_visit";
                repCount++;
              }

              if (existingDocIds.has(docId)) {
                //console.log(`Skipping existing doc: ${docId}`);
                skipCount++;
                continue;
              }

              const docRef = doc(db, "uploads", docId);
              batch.set(docRef, {
                ...row,
                uploadedAt: new Date().toISOString(),
                originalVisitId: visitId,
                docType: docType
              });

              uploadCount++;
            }

            await batch.commit();
            console.log(`Committed batch of ${chunk.length}`);
          })
        );

        const totalVisitIds = Object.keys(visitIdCounters).length;

        console.log(
          `✅ Upload Complete!\n` +
          `Unique Visit IDs: ${totalVisitIds}\n` +
          `Repeated Visit IDs: ${repCount}\n` +
          `Uploaded: ${uploadCount}\n` +
          `Skipped (already in DB): ${skipCount}\n` +
          `Skipped (missing Visit ID): ${missingVisitIdCount}`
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
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          >
            {Array.from({ length: new Date().getFullYear() - 2020 + 1 }, (_, i) => {
              const year = 2020 + i;
              return <option key={year} value={year}>{year}</option>;
            })}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          >
            {[
              'January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December'
            ].map((month, index) => (
              <option key={index} value={index + 1}>
                {month}
              </option>
            ))}
          </select>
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
