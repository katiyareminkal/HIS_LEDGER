import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { db, storage, ref, uploadBytesResumable } from '../../Firebase/firebase';
import { writeBatch, doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { getDownloadURL } from 'firebase/storage'; // Use directly from firebase/storage

const ReferenceTables = () => {
  const [file, setFile] = useState(null);
  const [proFile, setProFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');
  const [activeTab, setActiveTab] = useState('specialDiscount');
  const [editableData, setEditableData] = useState([]);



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

      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        let discountMasterCount = 0;
        let doctorGroupCount = 0;

        for (const sheetName of workbook.SheetNames) {
          const cleanSheetName = sheetName.trim().toLowerCase();

          // ======== PROCESS DISCOUNT MASTER ============
          if (cleanSheetName.includes('discount calculation')) {
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false, defval: null });

            const headers = jsonData[0];
            while (headers.length && headers[headers.length - 1] == null) headers.pop();
            const rows = jsonData.slice(3);

            let batch = writeBatch(db);
            let batchCount = 0;
            const discountDocMap = new Map();
            const discountDocIds = [];

            // Process rows and build doc map
            rows.forEach(row => {
              if (row.every(cell => cell === null || cell === '')) return;
              const docData = {};
              headers.forEach((header, index) => {
                if (header == null) return;
                docData[header] = row[index] || null;
              });
              if (docData['UniqueId']) {
                discountDocIds.push(docData['UniqueId']);
                discountDocMap.set(docData['UniqueId'], docData);
              }
            });

            // Fetch existing docs in chunks of 30
            const existingDiscountData = new Map();
            for (let i = 0; i < discountDocIds.length; i += 30) {
              const chunk = discountDocIds.slice(i, i + 30);
              if (chunk.length === 0) continue;
              const q = query(collection(db, 'specialDiscountMaster'), where(documentId(), 'in', chunk));
              const snapshot = await getDocs(q);
              snapshot.forEach(doc => existingDiscountData.set(doc.id, doc.data()));
            }

            // Process documents
            for (const docId of discountDocIds) {
              const docData = discountDocMap.get(docId);
              const existing = existingDiscountData.get(docId);
              const updateData = {
                require_approval: true,
                sheet: 'S. DISCOUNT CALCULATION',
                uploadedAt: new Date().toISOString()
              };

              if (existing) {
                let hasChanges = false;
                headers.forEach(header => {
                  if (!header) return;
                  const currentVal = existing[header] ?? null;
                  const newVal = docData[header] ?? null;
                  const newField = `${header}_new`;
                  const existingNewVal = existing[newField] ?? null;
                  if (JSON.stringify(currentVal) !== JSON.stringify(newVal) &&
                    JSON.stringify(existingNewVal) !== JSON.stringify(newVal)) {
                    updateData[newField] = newVal;
                    hasChanges = true;
                  }
                });
                if (hasChanges) {
                  const docRef = doc(db, 'specialDiscountMaster', docId);
                  batch.update(docRef, updateData);
                  batchCount++;
                  discountMasterCount++;
                }
              } else {
                const newDoc = { ...docData, ...updateData };
                const docRef = doc(db, 'specialDiscountMaster', docId);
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
            console.log(`Completed S. DISCOUNT CALCULATION: ${discountMasterCount} rows saved.`);
          }

          // ======== PROCESS DOCTOR GROUP ============
          else if (cleanSheetName.includes('doctor group 2')) {
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false, defval: null });

            const headers = jsonData[2];
            while (headers.length && headers[headers.length - 1] == null) headers.pop();
            const rows = jsonData.slice(3);

            let batch = writeBatch(db);
            let batchCount = 0;
            const doctorDocMap = new Map();
            const doctorDocIds = [];

            // Process rows and build doc map
            rows.forEach(row => {
              if (row.every(cell => cell === null || cell === '')) return;
              const docData = {};
              headers.forEach((header, index) => {
                if (header == null) return;
                docData[header] = row[index] || null;
              });
              if (docData['UniqueId']) {
                doctorDocIds.push(docData['UniqueId']);
                doctorDocMap.set(docData['UniqueId'], docData);
              }
            });

            // Fetch existing docs in chunks of 30
            const existingDoctorData = new Map();
            for (let i = 0; i < doctorDocIds.length; i += 30) {
              const chunk = doctorDocIds.slice(i, i + 30);
              if (chunk.length === 0) continue;
              const q = query(collection(db, 'DoctorMaster'), where(documentId(), 'in', chunk));
              const snapshot = await getDocs(q);
              snapshot.forEach(doc => existingDoctorData.set(doc.id, doc.data()));
            }

            // Process documents
            for (const docId of doctorDocIds) {
              const docData = doctorDocMap.get(docId);
              const existing = existingDoctorData.get(docId);
              const updateData = {
                require_approval: true,
                sheet: 'S. DISCOUNT DOCTOR GROUP 2',
                uploadedAt: new Date().toISOString()
              };

              if (existing) {
                let hasChanges = false;
                headers.forEach(header => {
                  if (!header) return;
                  const currentVal = existing[header] ?? null;
                  const newVal = docData[header] ?? null;
                  const newField = `${header}_new`;
                  const existingNewVal = existing[newField] ?? null;
                  if (JSON.stringify(currentVal) !== JSON.stringify(newVal) &&
                    JSON.stringify(existingNewVal) !== JSON.stringify(newVal)) {
                    updateData[newField] = newVal;
                    hasChanges = true;
                  }
                });
                if (hasChanges) {
                  const docRef = doc(db, 'DoctorMaster', docId);
                  batch.update(docRef, updateData);
                  batchCount++;
                  doctorGroupCount++;
                }
              } else {
                const newDoc = { ...docData, ...updateData };
                const docRef = doc(db, 'DoctorMaster', docId);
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
            console.log(`Completed Doctor Group: ${doctorGroupCount} rows saved.`);
          }

          // Skip unknown sheets
          else {
            console.warn(`Skipping unknown sheet: ${sheetName}`);
          }
        }

        setUploadStatus(`Upload successful! Discount Master: ${discountMasterCount} rows, Doctor Group: ${doctorGroupCount} rows.`);
      };

      reader.onerror = () => setUploadStatus('Error: Failed to read file');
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
          const uniqueId = proData[i][0]?.trim();
          const proName = proData[i][1]?.trim();

          if (!uniqueId || !proName) continue;

          const docRef = doc(db, 'PRO', uniqueId);
          const existingSnap = await getDoc(docRef);

          if (existingSnap.exists()) {
            const existingData = existingSnap.data();
            let updateData = {};
            let hasChanges = false;

            if (existingData.name !== proName) {
              updateData['name_new'] = proName;
              hasChanges = true;
            }

            if (hasChanges) {
              updateData['require_approval'] = true;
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

  const handleStandaloneChanges = async () => {
  let collectionName = '';
  if (activeTab === 'specialDiscount') collectionName = 'specialDiscountMaster';
  else if (activeTab === 'doctorMaster') collectionName = 'DoctorMaster';
  else if (activeTab === 'pro') collectionName = 'PRO';

  const snapshot = await getDocs(collection(db, collectionName));
  const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  setEditableData(data);  // state variable to store editable table
};

const handleFieldChange = (rowIndex, key, value) => {
  setEditableData(prev => {
    const updated = [...prev];
    updated[rowIndex] = {
      ...updated[rowIndex],
      [`${key}_new`]: value,
      require_approval: true
    };
    return updated;
  });
};

const handleSaveChange = async (row) => {
  const ref = doc(db, collectionName, row.id);
  const updatePayload = {};
  
  Object.keys(row).forEach(key => {
    if (key.endsWith('_new')) {
      updatePayload[key] = row[key];
    }
  });

  if (Object.keys(updatePayload).length === 0) return alert('No changes to save.');

  updatePayload.require_approval = true;
  await updateDoc(ref, updatePayload);
  alert('Changes saved for approval.');
};

console.log("editable data", editableData)


  return (
    <div className="w-full px-6 py-6">
      <h2 className="text-2xl font-semibold mb-6">Reference Tables</h2>

      <div className="flex flex-wrap lg:flex-nowrap gap-6 mb-8">
        {/* Upload Master Data */}
        <div className="bg-white rounded-xl shadow-md p-6 w-full lg:w-1/2">
          <h3 className="text-xl font-semibold mb-4">Upload Master Data</h3>
          <p className="text-sm text-gray-600 mb-4">
            {file ? file.name : 'No master file chosen'}
          </p>

          {/* Row with Choose + Upload Buttons */}
          <div className="flex gap-2 mt-10">
            <label className="bg-gray-500 text-center text-white px-4 py-2 text-sm rounded cursor-pointer hover:bg-black w-[200px]">
              Choose File
              <input type="file" onChange={handleFileChange} accept=".xlsx,.xls" className="hidden" />
            </label>
            <button onClick={handleUpload} className="bg-black text-white px-4 py-2 text-sm rounded hover:bg-gray-500 w-[200px]">
              Upload  File
            </button>
          </div>

          {/* Download Button Below */}
          <div className="mt-4">
            <button onClick={handleDownload} className="bg-gray-600 text-white px-5 py-2 rounded hover:bg-gray-800 w-full">
              Download Master
            </button>
          </div>
        </div>


        {/* Upload PRO Data */}
        <div className="bg-white rounded-xl shadow-md p-6 w-full lg:w-1/2">
          <h3 className="text-xl font-semibold mb-4">Upload PRO Data</h3>
          <p className="text-sm text-gray-600 mb-4">
            {proFile ? proFile.name : 'No PRO file chosen'}
          </p>
          <div className="flex  gap-2 mt-10">
            <label className="bg-gray-500 text-center text-white px-4 py-2 text-sm rounded cursor-pointer hover:bg-black w-[200px]">
              Choose  File
              <input type="file" onChange={handleProFileChange} accept=".xlsx,.xls" className="hidden" />
            </label>
            <button onClick={handleProUpload} className="bg-black text-white px-4 py-2 text-sm rounded hover:bg-gray-500 w-[200px]">
              Upload PRO
            </button>
          </div>
          <div className="mt-4">
            <button onClick={handleProDownload} className="bg-gray-600 text-white px-5 py-2 rounded hover:bg-gray-800 w-full">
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

      {/* Tabs */}
      <div className="flex justify-start space-x-4 border-b-2 border-gray-300 mb-4">
        <button
          onClick={() => setActiveTab('specialDiscount')}
          className={`px-4 py-2 font-semibold ${activeTab === 'specialDiscount'
              ? 'border-b-4 border-black text-black'
              : 'text-gray-500 hover:text-black'
            }`}
        >
          Special Discount Master
        </button>
        <button
          onClick={() => setActiveTab('doctorMaster')}
          className={`px-4 py-2 font-semibold ${activeTab === 'doctorMaster'
              ? 'border-b-4 border-black text-black'
              : 'text-gray-500 hover:text-black'
            }`}
        >
          Doctor Master
        </button>
        <button
          onClick={() => setActiveTab('pro')}
          className={`px-4 py-2 font-semibold ${activeTab === 'pro'
              ? 'border-b-4 border-black text-black'
              : 'text-gray-500 hover:text-black'
            }`}
        >
          PRO
        </button>
      </div>


      <div className="bg-gray-200 rounded-lg p-4 min-h-[300px] shadow-inner mt-8">
        {activeTab === 'specialDiscount' && (
          <div className="space-y-4">
            
            <div className="flex justify-center gap-4">
              <button onClick={handleStandaloneChanges} className="bg-black text-white px-4 py-2 rounded hover:bg-gray-700">Standalone Changes</button>
              <button className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-black">Add New Row</button>
            </div>
          </div>
        )}

        {activeTab === 'doctorMaster' && (
          <div className="space-y-4">
            
            <div className="flex justify-center gap-4">
              <button onClick={handleStandaloneChanges} className="bg-black text-white px-4 py-2 rounded hover:bg-gray-700">Standalone Changes</button>
              <button className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-black">Add New Row</button>
            </div>
          </div>
        )}

        {activeTab === 'pro' && (
          <div className="space-y-4">
           
            <div className="flex justify-center gap-4">
              <button onClick={handleStandaloneChanges} className="bg-black text-white px-4 py-2 rounded hover:bg-gray-700">Standalone Changes</button>
              <button className="bg-gray-700 text-white px-4 py-2 rounded hover:bg-black">Add New Row</button>
            </div>
          </div>
        )}

         {editableData?.length > 0 && (() => {
  // Step 1: Get consistent column headers (excluding 'id')
  const columnKeys = Array.from(
    new Set(
      editableData.flatMap(row =>
        Object.keys(row).filter(key => key !== 'id' && !key.endsWith('_new'))
      )
    )
  );

  return (
    <div className="overflow-auto mt-4">
      <table className="min-w-full text-sm text-left border border-gray-300">
        <thead>
          <tr className="bg-gray-300">
            {columnKeys.map((key) => (
              <th key={key} className="px-4 py-2 border border-gray-300 whitespace-nowrap">
                {key}
              </th>
            ))}
            <th className="px-4 py-2 border border-gray-300">Actions</th>
          </tr>
        </thead>
        <tbody>
          {editableData.map((row, rowIndex) => (
            <tr key={row.id} className="even:bg-gray-100">
              {columnKeys.map((key) => (
                <td key={key} className="px-2 py-1 border border-gray-300">
                  <input
                    type="text"
                    className="w-full border px-2 py-1 rounded bg-white"
                    value={String(row[`${key}_new`] ?? row[key] ?? '')}
                    onChange={(e) => handleFieldChange(rowIndex, key, e.target.value)}
                  />
                </td>
              ))}
              <td className="px-2 py-1 border border-gray-300 text-center">
                <button
                  onClick={() => handleSaveChange(row)}
                  className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                >
                  Save
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
})()}
      </div>

    


    </div>
  );
};

export default ReferenceTables;