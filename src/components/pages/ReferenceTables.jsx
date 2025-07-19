import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { db,storage,ref,uploadBytesResumable } from '../../Firebase/firebase';
import { writeBatch, doc } from 'firebase/firestore';
import { getDownloadURL } from 'firebase/storage'; // Use directly from firebase/storage

const ReferenceTables = () => {
  const [file, setFile] = useState(null);
  const [proFile, setProFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');

  // Handle file selection
  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadStatus('');
    }
  };

  const handleProFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setProFile(selectedFile);
      setUploadStatus('');
    }
  };

  
  const sanitizeDocId = (id) => {
    return id ? id.replace(/[^a-zA-Z0-9]/g, '_') : 'unknown';
  };
  

const handleUpload = async () => {
  if (!file) {
    setUploadStatus('Error: No file selected');
    return;
  }

  try {
    setUploadStatus('Uploading...');

     // === Upload the file to storage as master/master.xlsx ===
     const storageRef = ref(storage, 'master/master.xlsx');
     const uploadTask = uploadBytesResumable(storageRef, file);
 
     await new Promise((resolve, reject) => {
       uploadTask.on('state_changed',
         (snapshot) => {
           const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
           console.log(`Master file upload progress: ${progress.toFixed(2)}%`);
         },
         (error) => {
           console.error('Storage upload error:', error);
           reject(error);
         },
         () => {
           console.log('Master file successfully uploaded to Storage');
           resolve();
         }
       );
     });

      // === Continue with reading and processing the Excel file ===

    const reader = new FileReader();
    reader.onload = async (e) => {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });

      let discountMasterCount = 0;
      let doctorGroupCount = 0;

      for (const sheetName of workbook.SheetNames) {
        const cleanSheetName = sheetName.trim().toLowerCase();

        // === Process S. DISCOUNT CALCULATION ===
        if (cleanSheetName.includes('discount calculation')) {
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            raw: false,
            defval: null,
          });

          console.log('Raw Sheet Data:', jsonData);

          const headers = jsonData[0];
          console.log('Detected Headers:', headers);

          const rows = jsonData.slice(3); // Start from row 4 (index 3)

          let currentModality = null;

          let batch = writeBatch(db);
          let batchCount = 0;

          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row.every(cell => cell === null || cell === '')) continue;

            const docData = {};
            headers.forEach((header, index) => {
              docData[header] = row[index] || null;
            });

            if (docData['Modalties']) {
              currentModality = docData['Modalties'];
            }
            docData['Modalties'] = currentModality;

            const name = `row_${i + 4}`;
            const docRef = doc(db, 'specialDiscountMaster', name);

            batch.set(docRef, {
              ...docData,
              sheet: 'S. DISCOUNT CALCULATION',
              uploadedAt: new Date().toISOString(),
            });

            batchCount++;
            discountMasterCount++;

            // Commit batch every 500
            if (batchCount === 500) {
              await batch.commit();
              console.log('Batch of 500 (Discount Master) committed');
              batch = writeBatch(db);
              batchCount = 0;
            }
          }

          if (batchCount > 0) {
            await batch.commit();
            console.log('Final Discount Master batch committed');
          }

          console.log(`Completed S. DISCOUNT CALCULATION: ${discountMasterCount} rows saved.`);
        }

        // === Process S. DISCOUNT DOCTOR GROUP 2 ===
        else if (cleanSheetName.includes('doctor group 2')) {
          const worksheet = workbook.Sheets[sheetName];
          const jsonDataRaw = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            raw: false,
            defval: null,
          });

          console.log(`Raw data for ${sheetName}:`, jsonDataRaw);

          const headers = jsonDataRaw[2];
          const dataRows = jsonDataRaw.slice(3);

          console.log('Detected Headers (Sheet 2):', headers);

          let batch = writeBatch(db);
          let batchCount = 0;

          for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            if (row.every(cell => cell === null || cell === '')) continue;

            const docData = {};
            headers.forEach((header, index) => {
              docData[header] = row[index] || null;
            });

            const rowId = `row_${i + 4}`;
            const docRef = doc(db, 'DoctorMaster', rowId);

            batch.set(docRef, {
              ...docData,
              sheet: 'S. DISCOUNT DOCTOR GROUP 2',
              uploadedAt: new Date().toISOString(),
            });

            batchCount++;
            doctorGroupCount++;

            // Commit batch every 500
            if (batchCount === 500) {
              await batch.commit();
              console.log('Batch of 500 (Doctor Group) committed');
              batch = writeBatch(db);
              batchCount = 0;
            }
          }

          if (batchCount > 0) {
            await batch.commit();
            console.log('Final Doctor Group batch committed');
          }
        }

        // === Skip other sheets ===
        else {
          console.warn(`Skipping unknown sheet: ${sheetName}`);
        }
      }

      setUploadStatus(`Upload successful! Discount Master: ${discountMasterCount} rows, Doctor Group: ${doctorGroupCount} rows.`);
    };

    reader.onerror = () => {
      setUploadStatus('Error: Failed to read file');
    };

    reader.readAsArrayBuffer(file);
  } catch (error) {
    console.error('Upload error:', error);
    setUploadStatus(`Error: ${error.message}`);
  }
};

const handleDownload = async () => {
  try {
    const fileRef = ref(storage, 'master/master.xlsx');
    const url = await getDownloadURL(fileRef);

    // Create a temporary link to trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = 'master.xlsx'; // Suggests filename in browser
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    console.log('Master file download triggered.');
  } catch (error) {
    console.error('Download error:', error);
    alert('Failed to download master file: ' + error.message);
  }
};

 // ======= PRO Upload Logic =======
 const handleProUpload = async () => {
  if (!proFile) {
    setUploadStatus('Error: No PRO file selected');
    return;
  }

  try {
    setUploadStatus('Uploading PRO file...');

    const storageRef = ref(storage, 'master/pro.xlsx');
    const uploadTask = uploadBytesResumable(storageRef, proFile);

    await new Promise((resolve, reject) => {
      uploadTask.on('state_changed', null, (err) => reject(err), () => resolve());
    });

    const reader = new FileReader();
    reader.onload = async (e) => {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });

      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const proData = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

      let batch = writeBatch(db);
      let batchCount = 0;

      for (let i = 1; i < proData.length; i++) {
        const proName = proData[i][0]?.trim();
        if (!proName || proName.toUpperCase() === 'SELF') continue;

        const docId = `row_${i + 1}`;
        const docRef = doc(db, 'PRO', docId);

        batch.set(docRef, {
          name: proName,
          uploadedAt: new Date().toISOString(),
        });

        batchCount++;

        if (batchCount === 500) {
          await batch.commit();
          batch = writeBatch(db);
          batchCount = 0;
        }
      }

      if (batchCount > 0) await batch.commit();

      setUploadStatus('PRO data uploaded successfully');
    };

    reader.readAsArrayBuffer(proFile);
  } catch (err) {
    console.error(err);
    setUploadStatus('Error uploading PRO file');
  }
};

const handleProDownload = async () => {
  try {
    const fileRef = ref(storage, 'master/pro.xlsx');
    const url = await getDownloadURL(fileRef);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'pro.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    alert('Failed to download PRO file: ' + err.message);
  }
};

return (
  <div className="w-full px-6 py-6">
    <h2 className="text-2xl font-semibold mb-6">Reference Tables</h2>

    <div className="flex flex-wrap gap-6 mb-8">
      {/* Upload Master Data */}
      <div className="bg-white rounded-xl shadow-md p-6 w-full md:w-[48%]">
        <h3 className="text-xl font-semibold mb-4">Upload Master Data</h3>

        <p className="text-sm text-gray-600 mb-4">
          {file ? file.name : 'No master file chosen'}
        </p>

        <div className="flex flex-wrap gap-4 mt-2">
          <label className="bg-gray-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-black">
            Choose Master File
            <input type="file" onChange={handleFileChange} accept=".xlsx,.xls" className="hidden" />
          </label>

          <button onClick={handleUpload} className="bg-black text-white px-6 py-2 rounded hover:bg-gray-500">
            Upload Master
          </button>

          <button onClick={handleDownload} className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-800">
            Download Master
          </button>
        </div>
      </div>

      {/* Upload PRO Data */}
      <div className="bg-white rounded-xl shadow-md p-6 w-full md:w-[48%]">
        <h3 className="text-xl font-semibold mb-4">Upload PRO Data</h3>

        <p className="text-sm text-gray-600 mb-4">
          {proFile ? proFile.name : 'No PRO file chosen'}
        </p>

        <div className="flex flex-wrap gap-4 mt-2">
          <label className="bg-gray-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-black">
            Choose PRO File
            <input type="file" onChange={handleProFileChange} accept=".xlsx,.xls" className="hidden" />
          </label>

          <button onClick={handleProUpload} className="bg-black text-white px-6 py-2 rounded hover:bg-gray-500">
            Upload PRO
          </button>

          <button onClick={handleProDownload} className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-800">
            Download PRO
          </button>
        </div>
      </div>
    </div>

    {uploadStatus && (
      <div className={`mt-4 ${uploadStatus.includes('Error') ? 'text-red-500' : 'text-green-500'}`}>
        {uploadStatus}
      </div>
    )}

    <div className="bg-gray-200 rounded-lg p-4 min-h-[300px] shadow-inner mt-8">
      <p className="text-gray-600 text-center">Reference table data will appear here.</p>
    </div>
  </div>
);
};

export default ReferenceTables;