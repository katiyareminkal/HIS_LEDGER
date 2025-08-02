import { useEffect, useState } from 'react';
import {
  getDocs,
  collection,
  query,
  where,
  updateDoc,
  doc,
  getDoc,
  deleteField, serverTimestamp,
  writeBatch,
  deleteDoc
} from 'firebase/firestore';
import { auth, db } from '../../Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

const PendingApprovalPage = () => {
  const [activeTab, setActiveTab] = useState('adjustment');
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adjustmentData, setAdjustmentData] = useState([]);
  const [paymentApprovalData, setPaymentApprovalData] = useState([]);
  const [doctorMappingData, setDoctorMappingData] = useState([]);
  const [specialDiscountData, setSpecialDiscountData] = useState([]);
  const [proUpdateData, setProUpdateData] = useState([]);
  const [referringDoctorUpdateData, setreferringDoctorUpdateData] = useState([]);
  const [currentUserInfo, setCurrentUserInfo] = useState({
    uid: '',
    name: '',
  });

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
            setUserRole(data.role || '');
          }
        } catch (error) {
          console.error('Error fetching user:', error);
        }
      }
    });

    return () => unsubscribe();
  }, []);



  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch from uploads where processedStatus === 'matched'
        const matchedSnap = await getDocs(
          query(collection(db, 'uploads'), where('processedStatus', '==', 'matched'))
        );
        const matched = matchedSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setAdjustmentData(matched.filter((item) => item.approved === false));
        setPaymentApprovalData(matched.filter((item) => item['paid approved'] === false));

        // Doctor Master
        const doctorSnap = await getDocs(
          query(collection(db, 'DoctorMaster'), where('require_approval', '==', true))
        );
        setDoctorMappingData(doctorSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));

        // Special Discount Master
        const discountSnap = await getDocs(
          query(collection(db, 'specialDiscountMaster'), where('require_approval', '==', true))
        );
        setSpecialDiscountData(discountSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));

        // PRO
        const proSnap = await getDocs(
          query(collection(db, 'PRO'), where('require_approval', '==', true))
        );
        setProUpdateData(proSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));

        // Referring Doctor updates from uploads where processedStatus === 'empty'
        const repoSnap = await getDocs(
          query(
            collection(db, 'uploads'),
            where('processedStatus', '==', 'empty'),
            where('require_approval', '==', true)
          )
        );
        setreferringDoctorUpdateData(repoSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));

      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);





  const excelDateToString = (serial) => {
    const days = Math.floor(serial);
    const secondsInDay = 86400;
    const excelEpoch = new Date(1899, 11, 30);
    const datePart = new Date(excelEpoch.getTime() + days * 24 * 60 * 60 * 1000);
    const fractionalDay = serial - days;
    const totalSeconds = Math.round(fractionalDay * secondsInDay);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const day = String(datePart.getDate()).padStart(2, '0');
    const month = String(datePart.getMonth() + 1).padStart(2, '0');
    const year = datePart.getFullYear();
    return `${day}/${month}/${year}, ${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
  };

  const handleApprove = async (collectionName, docId) => {
    try {
      const isAdjustment = activeTab === 'adjustment';
      const isPayment = activeTab === 'payment';
      const isDoctor = activeTab === 'doctor';
      const isDiscount = activeTab === 'discount';
      const isPro = activeTab === 'pro';
      const isRef = activeTab === 'ReferringDoctors';

      // For adjustment, payment, referringDoctor → Use 'uploads' collection
      const actualCollection = (isAdjustment || isPayment || isRef) ? 'uploads' : collectionName;
      const docRef = doc(db, actualCollection, docId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) throw new Error('Document does not exist');

      const docData = docSnap.data();
      const userSDis = docData.userSDis || 0;
      const paidAmount = docData.paidAmount || 0;

      const updateData = {};
      const deleteFields = {};

      if (isAdjustment && userSDis > 0) {
        updateData.approved = true;
        updateData.approvalTimestamp = serverTimestamp();
        updateData.approvedbyname = currentUserInfo?.name || '';
        updateData.approvedbyuid = currentUserInfo?.uid || '';
      }

      if (isPayment && paidAmount > 0) {
        updateData['paid approved'] = true;
        updateData['paid approved at'] = serverTimestamp();
        updateData.paidapprovedbyname = currentUserInfo?.name || '';
        updateData.paidapprovedbyuid = currentUserInfo?.uid || '';
      }

      if (isRef) {
        updateData['Referring Doctor'] = docData['Referring Doctor_new'];
        updateData.referringDoctorNameAddedByName = docData.referringDoctorNameAddedByName || '';
        updateData.referringDoctorNameAddedByUid = docData.referringDoctorNameAddedByUid || '';
        deleteFields['Referring Doctor_new'] = deleteField();
        deleteFields.processedStatus = deleteField();
      }

      if (isDoctor || isDiscount || isPro) {
        Object.entries(docData).forEach(([key, value]) => {
          if (key.endsWith('_new')) {
            const originalField = key.replace('_new', '');
            updateData[originalField] = value;
            deleteFields[key] = deleteField();
          }
        });
      }

      // ✅ Clear require_approval in all cases
      updateData.require_approval = false;

      if (
        Object.keys(updateData).length === 0 &&
        Object.keys(deleteFields).length === 0
      ) {
        alert('Nothing to approve for this entry');
        return;
      }

      await updateDoc(docRef, {
        ...updateData,
        ...deleteFields,
      });

      if (isAdjustment) {
        setAdjustmentData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isPayment) {
        setPaymentApprovalData((prev) => prev.filter((item) => item.id !== docId));
      } else if (isDoctor) {
        setDoctorMappingData?.((prev) => prev.filter((item) => item.id !== docId));
      } else if (isDiscount) {
        setSpecialDiscountData?.((prev) => prev.filter((item) => item.id !== docId));
      } else if (isPro) {
        setProUpdateData?.((prev) => prev.filter((item) => item.id !== docId));
      } else if (isRef) {
        setreferringDoctorUpdateData?.((prev) => prev.filter((item) => item.id !== docId));
      }

      alert('✅ Approved successfully');
    } catch (err) {
      console.error('Approval failed:', err);
      alert('❌ Error approving record');
    }
  };



  const handleApproveAll = async () => {
    const collectionMap = {
      doctor: 'DoctorMaster',
      discount: 'specialDiscountMaster',
      pro: 'PRO',
      ReferringDoctors: 'uploads', // Fixed collection name
    };

    const collectionName = collectionMap[activeTab];
    if (!collectionName) {
      alert('Approve All not supported for this tab');
      return;
    }

    let dataToApprove = [];

    if (activeTab === 'doctor') {
      dataToApprove = doctorMappingData;
    } else if (activeTab === 'discount') {
      dataToApprove = specialDiscountData;
    } else if (activeTab === 'pro') {
      dataToApprove = proUpdateData;
    } else if (activeTab === 'ReferringDoctors') {
      dataToApprove = referringDoctorUpdateData;
    }

    const batch = writeBatch(db);
    const updatedIds = [];

    for (const row of dataToApprove) {
      const docRefItem = doc(db, collectionName, row.id);
      const updateData = {};

      if (activeTab === 'ReferringDoctors') {
        if (row['Referring Doctor_new']) {
          updateData['Referring Doctor'] = row['Referring Doctor_new'];
          updateData['Referring Doctor_new'] = deleteField();
          updateData.require_approval = false;
          updateData.referringDoctorNameAddedByName = row.referringDoctorNameAddedByName || '';
          updateData.referringDoctorNameAddedByUid = row.referringDoctorNameAddedByUid || '';
          batch.update(docRefItem, updateData);
          updatedIds.push(row.id);
        }
      } else {
        let hasChanges = false;

        for (const key in row) {
          if (key.endsWith('_new')) {
            const originalKey = key.replace('_new', '');
            updateData[originalKey] = row[key];
            updateData[key] = deleteField();
            hasChanges = true;
          }
        }

        if (hasChanges || row.require_approval === true) {
          updateData.require_approval = false;
          batch.update(docRefItem, updateData);
          updatedIds.push(row.id);
        }
      }
    }

    if (updatedIds.length === 0) {
      alert('✅ No entries to approve');
      return;
    }

    try {
      await batch.commit();

      if (activeTab === 'doctor') {
        setDoctorMappingData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'discount') {
        setSpecialDiscountData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'pro') {
        setProUpdateData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'ReferringDoctors') {
        setreferringDoctorUpdateData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      }

      alert(`✅ Approved ${updatedIds.length} entries`);
    } catch (err) {
      console.error('Batch approval failed:', err);
      alert('❌ Error approving entries');
    }
  };






  const renderAdjustmentTable = (data, collectionName) => {
    const headers = [
      { label: 'Visit ID', key: 'Visit ID' },
      { label: 'Visit Date Time', key: 'Visit Date Time' },
      { label: 'Patient Name', key: 'Patient Name' },
      // { label: 'Patient ID', key: 'Patient ID' },
      { label: 'Referring Doctor', key: 'Referring Doctor' },

      { label: 'INCENTIVE_GROUP', key: 'INCENTIVE_GROUP' },

      { label: 'Total Price', key: 'Total Price' },
      { label: 'Total Discount Amount', key: 'Total Discount Amount' },


      { label: 'Total Net Price', key: 'Total Net Price' },
      { label: 'S Discount Master', key: 'discountPrice' },
      { label: 'Payable Amount', key: 'sDisPayable' },
      { label: 'Adjustment', key: 'userSDis' }, // 🔁 changed label but same key

    ];


    return (
      <div className="overflow-auto max-h-[600px] border rounded-lg text-sm">
        <table className="min-w-full border-separate border-spacing-0">
          <thead className="bg-gray-200 sticky top-0 shadow-sm z-10">
            <tr>
              {headers.map(({ label }) => (
                <th
                  key={label}
                  className="border-b border-r border-gray-300 px-3 py-2 text-left font-semibold text-gray-700 min-w-[120px] whitespace-nowrap first:rounded-tl-lg last:rounded-tr-lg"
                >
                  {label}
                </th>
              ))}
              <th className="border-b border-gray-300 px-3 py-2 text-left font-semibold text-gray-700">Action</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, idx) => (
              <tr key={item.id || idx} className="hover:bg-gray-50 transition-all">
                {headers.map(({ key, label }) => {
                  let value = item[key] || '';
                  if (key === 'Visit Date Time' && typeof value === 'number') {
                    value = excelDateToString(value);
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
                <td className="border-b border-gray-200 px-3 py-2">
                  <button
                    className="bg-black text-white text-xs px-3 py-1 rounded hover:bg-gray-800 transition"
                    onClick={() => handleApprove(collectionName, item.id)}
                  >
                    Approve
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  };

  const paymentHeaders = [
    { label: 'Visit ID', key: 'Visit ID' },
    { label: 'Visit Date Time', key: 'Visit Date Time' },
    //  { label: 'Patient ID', key: 'Patient ID' },
    { label: 'Patient Name', key: 'Patient Name' },
    { label: 'Referring Doctor', key: 'Referring Doctor' },
    { label: 'INCENTIVE_GROUP', key: 'INCENTIVE_GROUP' },
    { label: 'PRO', key: 'PRO' },
    { label: 'Total Price', key: 'Total Price' },
    { label: 'Total Discount Amount', key: 'Total Discount Amount' },
    { label: 'Total Net Price', key: 'Total Net Price' },
    { label: 'paidAmount', key: 'paidAmount' },
    { label: 'Payable Amount', key: 'sDisPayable' },
  ];


  const TabButton = ({ tab, label, count }) => (
  <button
    onClick={() => setActiveTab(tab)}
    className={`relative px-4 py-2 rounded text-sm flex items-center gap-2 ${
      activeTab === tab ? 'bg-black text-white' : 'bg-gray-200 text-black'
    }`}
  >
    <span>{label}</span>
    {typeof count === 'number' && (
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

    return (
      <div className="overflow-auto max-h-[600px] border rounded-lg text-sm">
        <table className="min-w-full border-separate border-spacing-0">
          <thead className="bg-gray-200 sticky top-0 shadow-sm z-10">
            <tr>
              {headers.map((header, index) => (
                <th
                  key={header.label || header}
                  className={`border border-gray-300 px-4 py-2 text-left font-semibold text-gray-700 min-w-[140px] whitespace-nowrap ${index === 0 ? 'rounded-tl-lg' : ''
                    }`}
                >
                  {header.label || header}
                </th>
              ))}
              <th className="border border-gray-300 px-4 py-2 text-left font-semibold text-gray-700 rounded-tr-lg">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((item, idx) => (
              <tr key={item.id || idx} className="hover:bg-gray-50 transition">
                {headers.map((header) => {
                  const key = header.key || header;
                  let value = item[key] || '';
                  if (
                    (header.label === 'Visit Date Time' || key === 'Visit Date Time') &&
                    typeof value === 'number'
                  ) {
                    value = excelDateToString(value);
                  }
                  return (
                    <td key={key} className="border border-gray-200 px-4 py-2 whitespace-nowrap text-gray-800">
                      {String(value)}
                    </td>
                  );
                })}
                <td className="border border-gray-200 px-4 py-2">
                  <button
                    className="bg-black text-white text-xs px-3 py-1 rounded hover:bg-gray-800 transition"
                    onClick={() => handleApprove(collectionName, item.id)}
                  >
                    Approve
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  };


  if (loading) return <div className="p-6">Loading...</div>;
  // if (userRole === 'unauthorized')
  //   return <div className="p-6 text-red-600">Access Denied</div>;

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4">Pending Approvals</h1>

      <div className="flex gap-2 mb-10">
  {(userRole === 'Admin' || userRole === 'Accountant') && (
    <>
      <TabButton
        tab="adjustment"
        label="Adjustment Approval"
        count={adjustmentData?.length || 0}
      />
      <TabButton
        tab="payment"
        label="Payment Approval"
        count={paymentApprovalData?.length || 0}
      />
    </>
  )}

  {(userRole === 'Admin' || userRole === 'Data Mapper') && (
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
    </>
  )}
</div>



      {['doctor', 'discount', 'pro', 'ReferringDoctors'].includes(activeTab) && (
        <div className="mb-4">
          <button
            onClick={handleApproveAll}
            className="bg-black hover:bg-green-700 text-white px-4 py-2 rounded "
          >
            ✅ Approve All
          </button>
        </div>
      )}

      {activeTab === 'adjustment' && renderAdjustmentTable(adjustmentData, 'uploads')}
      {activeTab === 'payment' && renderTable(paymentApprovalData, 'uploads', paymentHeaders)}
      {activeTab === 'doctor' && renderTable(doctorMappingData, 'DoctorMaster')}
      {activeTab === 'discount' && renderTable(specialDiscountData, 'specialDiscountMaster')}
      {activeTab === 'pro' && renderTable(proUpdateData, 'PRO')}
      {activeTab === 'ReferringDoctors' && renderTable(referringDoctorUpdateData, 'uploads')}

    </div>
  );
};

export default PendingApprovalPage;
