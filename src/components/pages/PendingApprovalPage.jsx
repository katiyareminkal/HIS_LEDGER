import React, { useEffect, useState } from 'react';
import { getDoc,getDocs, collection, query, where, updateDoc, doc as docRef, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../Firebase/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { AlertTriangle, CheckCircle } from 'lucide-react';

const PendingApprovalPage = () => {
  const [user] = useAuthState(auth);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingData, setPendingData] = useState([]);

  useEffect(() => {
    const fetchAdminAndData = async () => {
      if (!user?.email) return;

      try {
        setLoading(true);

        // Fetch role from users collection
        const userQuery = query(
          collection(db, 'users'),
          where('email', '==', user.email)
        );
        const userSnapshot = await getDocs(userQuery);

        if (userSnapshot.empty) {
          console.error('User not found in users collection');
          setUserRole('unauthorized');
          setLoading(false);
          return;
        }

        const userData = userSnapshot.docs[0].data();

        if (userData.role !== 'Admin') {
          setUserRole('unauthorized');
          setLoading(false);
          return;
        }

        setUserRole('admin');

        // Fetch pending approvals from matched collection
        const matchedSnapshot = await getDocs(collection(db, 'matched'));
        const allMatched = matchedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const pending = allMatched.filter(item => item.approved === false || item['paid approved'] === false);

        setPendingData(pending);
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdminAndData();
  }, [user]);

  const handleApprove = async (docId) => {
    try {
      const docSnap = await getDoc(docRef(db, 'matched', docId));
      if (!docSnap.exists()) {
        throw new Error('Document does not exist');
      }
      const docData = docSnap.data();
      const userSDis = docData.userSDis || 0;
      const paidAmount = docData.paidAmount || 0;
  
      const updateData = {};
  
      if (userSDis > 0) {
        updateData.approved = true;
        updateData.approvalTimestamp = serverTimestamp();
      }
  
      if (paidAmount > 0) {
        updateData['paid approved'] = true;
        updateData['paid approved at'] = serverTimestamp();
      }
  
      if (Object.keys(updateData).length === 0) {
        alert('Cannot approve: userSDis or PaidAmount must be greater than 0');
        return;
      }
  
      await updateDoc(docRef(db, 'matched', docId), updateData);
  
      // Remove from local state after approval
      setPendingData(prev => prev.filter(item => item.id !== docId));
  
      alert('Approved successfully');
    } catch (err) {
      console.error('Approval failed:', err);
      alert('Error approving record');
    }
  };

  const excelDateToString = (serial) => {
    const days = Math.floor(serial);
    const secondsInDay = 86400;
    const excelEpoch = new Date(1899, 11, 30);

    const datePart = new Date(excelEpoch.getTime() + days * 24 * 60 * 60 * 1000);
    const fractionalDay = serial - days;
    const totalSeconds = Math.round(fractionalDay * secondsInDay);

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);

    const day = String(datePart.getDate()).padStart(2, '0');
    const month = String(datePart.getMonth() + 1).padStart(2, '0');
    const year = datePart.getFullYear();

    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    const time = `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;

    return `${day}/${month}/${year}, ${time}`;
  };

  if (loading) {
    return <div className="p-8 text-center">Loading...</div>;
  }

  if (userRole === 'unauthorized') {
    return (
      <div className="p-8 text-center text-red-600 font-semibold">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-yellow-500" />
        Access Denied: Admins Only
      </div>
    );
  }

  const sortedData = [...pendingData].sort((a, b) => {
    const doctorA = (a['Referring Doctor'] || '').toLowerCase();
    const doctorB = (b['Referring Doctor'] || '').toLowerCase();
    return doctorA.localeCompare(doctorB);
  });
  

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-4 flex items-center gap-2">
        <CheckCircle className="text-green-600" />
        Pending S. Dis Approvals
      </h1>

      {pendingData.length === 0 ? (
        <p className="text-gray-500">No pending approvals found.</p>
      ) : (
        <div className="overflow-auto max-h-[600px] border rounded text-xs">
          <table className="min-w-full border">
            <thead className="bg-gray-100 sticky top-0 text-xs">
              <tr>
                <th className="border px-2 py-1">Sr.No</th>
                <th className="border px-2 py-1">Patient ID</th>
                <th className="border px-2 py-1">Visit ID</th>
                <th className="border px-2 py-1">Doctor</th>
                <th className="border px-2 py-1">Price</th>
                <th className="border px-2 py-1">Discount</th>
                <th className="border px-2 py-1">Net Amount</th>
                <th className="border px-2 py-1">S. Dis Master</th>
                <th className="border px-2 py-1">S. Dis Payable</th>
                <th className="border px-2 py-1">Adjustment</th>
                <th className="border px-2 py-1">PRO name</th>
                <th className="border px-2 py-1">Paid Amount</th>
                <th className="border px-2 py-1">Date</th>
                <th className="border px-2 py-1">Action</th>
              </tr>
            </thead>
            <tbody>
            {sortedData.map((doc, index) => (
                <tr key={doc.id}>
                  <td className="border px-2 py-1">{index + 1}</td>
                  <td className="border px-2 py-1">{doc['Patient ID']}</td>
                  <td className="border px-2 py-1">{doc['Visit ID']}</td>
                  <td className="border px-2 py-1">{doc['Referring Doctor']}</td>
                  <td className="border px-2 py-1">{doc['Total Price']}</td>
                  <td className="border px-2 py-1">{doc['Total Discount Amount']}</td>
                  <td className="border px-2 py-1">{doc['Total Net Price']}</td>
                  <td className="border px-2 py-1">{doc.discountPrice === null ? 'NULL' : doc.discountPrice}</td>
                  <td className="border px-2 py-1">{doc.sDisPayable === null ? 'N/A' : doc.sDisPayable}</td>
                  <td className="border px-2 py-1">{doc.userSDis || '-'}</td>
                  <td className="border px-2 py-1">{doc['PRO']}</td>
                  <td className="border px-2 py-1">{doc.paidAmount || '-'}</td>
                  <td className="border px-2 py-1">{doc['Visit Date Time'] ? excelDateToString(doc['Visit Date Time']) : '-'}</td>
                  <td className="border px-2 py-1">
                    <button
                      onClick={() => handleApprove(doc.id)}
                      className="bg-green-600 text-white px-2 py-1 rounded hover:bg-green-800 text-xs"
                    >
                      Approve
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default PendingApprovalPage;
