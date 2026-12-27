import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { db,storage,ref,uploadBytesResumable,auth } from '../../Firebase/firebase';
import { query, where, getDocs, collection, writeBatch, doc } from "firebase/firestore";
import { RefreshCw, CheckCircle2, ArrowRightLeft } from 'lucide-react';
import { syncAllHisToRrcp } from '../../localDb/hisRrcpSync';

const DataInput = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [syncStats, setSyncStats] = useState({ total: 0, synced: 0, pending: 0 });
  const [syncingHis, setSyncingHis] = useState(false);
  const [lastSyncMsg, setLastSyncMsg] = useState('');
  const [syncError, setSyncError] = useState('');

  const loadHisSyncStats = async () => {
    try {
      const [invSnap, upSnap] = await Promise.all([
        getDocs(collection(db, 'his_invoices')),
        getDocs(collection(db, 'uploads')),
      ]);
      const uploadIds = new Set(upSnap.docs.map((d) => d.id));
      const invs = invSnap.docs.map((d) => ({ docId: d.id, ...d.data() }));
      // Verify against actual `uploads` collection (not just the flag)
      const synced = invs.filter((inv) => uploadIds.has(inv.invoiceId || inv.docId)).length;
      setSyncStats({ total: invs.length, synced, pending: Math.max(0, invs.length - synced) });
    } catch (err) {
      console.error('Error loading HIS sync stats:', err);
      setSyncError(err.message || 'Failed to read CareFlow HIS invoices.');
    }
  };

  useEffect(() => {
    loadHisSyncStats();
  }, []);

  const handleManualHisSync = async () => {
    setSyncingHis(true);
    setSyncError('');
    setLastSyncMsg('');
    try {
      const res = syncAllHisToRrcp();
      const totalAdded = res.invoicesSynced + res.doctorsAdded + res.itemsAdded;
      const timeStr = new Date(res.syncedAt || Date.now()).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      if (totalAdded > 0) {
        setLastSyncMsg(
          `Synced ${res.invoicesSynced} invoice(s), ${res.doctorsAdded} doctor(s), and ${res.itemsAdded} service(s) at ${timeStr}.`
        );
      } else {
        setLastSyncMsg(
          `All ${res.totalHisInvoices} CareFlow HIS invoice(s) are already synced in MedLedger (checked at ${timeStr}).`
        );
      }
      await loadHisSyncStats();
    } catch (err) {
      console.error('HIS Sync failed:', err);
      setSyncError(err.message || 'Sync failed. Check browser console for details.');
    } finally {
      setSyncingHis(false);
    }
  };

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
          try {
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
          const MAX_BATCH_OPS = 450;
          let batch = writeBatch(db);
          let opCount = 0;

          const flushBatch = async () => {
            if (opCount === 0) return;
            await batch.commit();
            batch = writeBatch(db);
            opCount = 0;
          };

          for (const row of jsonData) {
            const rawVisitId = row["Visit ID"];
            const visitId = rawVisitId != null ? String(rawVisitId).trim() : "";
            if (!visitId) {
              missingVisitIdCount++;
              continue;
            }

            const billableStr = row["Billable Items"] != null ? String(row["Billable Items"]) : "";
            const originalItems = billableStr.split(",").map(s => s.trim()).filter(Boolean);

            // === SINGLE ITEM ROW ===
            if (originalItems.length <= 1) {
              const isRep = Boolean(visitIdCounters[visitId]);
              const docId = isRep
                ? `Rep_${visitId}_${visitIdCounters[visitId]++}`
                : (visitIdCounters[visitId] = 1, visitId);
              if (isRep) repCount++;

              if (existingDocIds.has(docId)) {
                skipCount++;
                continue;
              }

              const docRef = doc(db, "uploads", docId);
              batch.set(docRef, {
                ...row,
                uploadedAt: new Date().toISOString(),
                originalVisitId: visitId,
                docType: isRep ? "rep_visit" : "visit"
              });
              uploadCount++;
              opCount++;
              if (opCount >= MAX_BATCH_OPS) await flushBatch();
              continue;
            }

            // === MULTI-ITEM ROW ===
            let rawDocId;
            let repIndex = 0;
            if (visitIdCounters[visitId]) {
              repIndex = visitIdCounters[visitId]++;
              repCount++;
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
            opCount++;
            if (opCount >= MAX_BATCH_OPS) await flushBatch();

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

            for (let index = 0; index < finalItems.length; index++) {
              const entry = finalItems[index];
              const priceRatio = finalTotalPrice > 0 ? entry.price / finalTotalPrice : 0;
              const discount = parseFloat((totalDiscount * priceRatio).toFixed(2));
              const net = parseFloat((entry.price - discount).toFixed(2));
              const suffix = String.fromCharCode(65 + index); // A, B, C...

              const docId = repIndex > 0
                ? `Rep_${visitId}_${repIndex}_${suffix}`
                : `${visitId}_${suffix}`;

              if (existingDocIds.has(docId)) {
                skipCount++;
                continue;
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
              opCount++;
              if (opCount >= MAX_BATCH_OPS) await flushBatch();
            }
          }

          await flushBatch();

          const summary =
            `Upload Complete!\n` +
            `Uploaded: ${uploadCount}\n` +
            `Skipped (already in DB): ${skipCount}\n` +
            `Repeated Visit IDs: ${repCount}\n` +
            `Missing Visit IDs: ${missingVisitIdCount}`;
          console.log(summary);
          alert(summary);
          } catch (uploadParseErr) {
            console.error("Error processing uploaded file:", uploadParseErr);
            alert(`Failed to process file: ${uploadParseErr.message}`);
          } finally {
            setUploading(false);
          }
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
    const rangeLabel = startDate && endDate ? `${startDate} to ${endDate}` : "all available";
    alert(`Download for ${rangeLabel} data is not yet configured.`);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Data Input</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload billing Excel sheets to split multi-item visits and queue them for matching.
          </p>
        </div>

        <div className="brand-card p-3 flex flex-wrap items-end gap-3">
          <div className="flex flex-col">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="brand-input py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="brand-input py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Live HIS Auto-Sync Card */}
      <div className="brand-card p-5 border-l-4 border-l-teal-500 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-900">Live CareFlow HIS Auto-Fetch</h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="h-3 w-3" /> Active
            </span>
          </div>
          <p className="text-xs text-slate-500">
            New HIS invoices, referring doctors, and billable items auto-sync straight into MedLedger. Use manual Excel upload below only for legacy or external clinic sheets.
          </p>
          {lastSyncMsg && (
            <p className="text-xs font-semibold text-teal-700 pt-1">{lastSyncMsg}</p>
          )}
          {syncError && (
            <p className="text-xs font-semibold text-rose-700 pt-1">Error: {syncError}</p>
          )}
        </div>
        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="flex items-center gap-3 text-center text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-semibold uppercase text-slate-400">HIS Bills</div>
              <div className="font-bold text-slate-900 tabular-nums">{syncStats.total}</div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-semibold uppercase text-emerald-600">Synced</div>
              <div className="font-bold text-emerald-800 tabular-nums">{syncStats.synced}</div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[10px] font-semibold uppercase text-amber-600">Pending</div>
              <div className="font-bold text-amber-800 tabular-nums">{syncStats.pending}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualHisSync}
            disabled={syncingHis}
            className="brand-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingHis ? 'animate-spin' : ''}`} />
            {syncingHis ? 'Syncing...' : 'Sync Now'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="brand-card p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-bold text-slate-900">Upload Billing Sheet</h2>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                .xlsx / .xls
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              Multi-item visits are automatically split using the Special Discount Master unit prices.
            </p>

            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-400 transition cursor-pointer py-8 px-4 text-center mb-5">
              <span className="text-sm font-semibold text-slate-800">
                {file ? file.name : 'Click to choose an Excel file'}
              </span>
              <span className="text-xs text-slate-500 mt-1">
                {file ? `${(file.size / 1024).toFixed(1)} KB selected` : 'Supports standard visit export sheets'}
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <label className="brand-btn-secondary px-4 py-2.5 text-sm cursor-pointer">
              Browse File
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files[0])}
                className="hidden"
              />
            </label>

            <button
              onClick={handleFileUpload}
              disabled={uploading}
              className="brand-btn-primary flex-1 px-4 py-2.5 text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? (
                <>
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
                  Uploading &amp; Processing...
                </>
              ) : (
                'Upload & Process'
              )}
            </button>
          </div>
        </div>

        <div className="brand-card p-7 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2">Download Raw Data</h2>
            <p className="text-xs text-slate-500 mb-6">
              Export uploaded billing records for the selected date range to review or archive.
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-5 text-xs text-slate-600 space-y-1.5 mb-6">
              <div className="font-semibold text-slate-800">Selected Range</div>
              <div>
                {startDate || 'Beginning'} &rarr; {endDate || 'Latest'}
              </div>
            </div>
          </div>

          <button
            onClick={handleDownload}
            className="brand-btn-primary w-full py-2.5 text-sm"
          >
            Download Data
          </button>
        </div>
      </div>
    </div>
  );
};

export default DataInput;
