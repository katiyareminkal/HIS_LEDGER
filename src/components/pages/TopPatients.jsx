import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase"; // adjust this import path

const TopPatients = () => {
  const [topPaid, setTopPaid] = useState([]);
const [topOutstanding, setTopOutstanding] = useState([]);
const [topPaidDoctors, setTopPaidDoctors] = useState([]);

useEffect(() => {
  const fetchData = async () => {
    const snapshot = await getDocs(collection(db, "uploads"));
    const allData = snapshot.docs.map((doc) => doc.data());

    const seen = new Set();

    const filtered = allData.filter((doc) => {
  const visitId = doc["Visit ID"];
  const discountStatus = doc["discountStatus"];
  if (!visitId || discountStatus !== "matched") return false;
  return true;
});


    // 🟢 Top Paid Patients (Balance Amount = 0)
   const paidMap = {};

allData.forEach((d) => {
  if (Number(d["Balance Amount"]) !== 0) return;

  const name = d["Patient Name"] || d["Visit ID"];
  const amount = Number(d["Total Payment Received"] || 0);

  if (!paidMap[name]) {
    paidMap[name] = 0;
  }

  paidMap[name] += amount;
});

const paid = Object.entries(paidMap)
  .map(([name, amount]) => ({
    name,
    amount,
  }))
  .sort((a, b) => b.amount - a.amount)
  .slice(0, 5)
  .map(({ name, amount }) => ({
    name,
    amount: `₹${amount.toLocaleString("en-IN")}`,
  }));


    // 🟠 Top Outstanding Patients (Balance Amount > 0)
    // 🟠 Top Outstanding Doctors (Grouped by Doctor)
const doctorOutstandingMap = {};

filtered.forEach((doc) => {
  const doctor = doc["Doctor"] || "Unknown";

  const sDisPayable = Number(doc["sDisPayable"] || 0);
  const userSDis = Number(doc["userSDis"] || 0);
  const paidAmount = Number(doc["paidAmount"] || 0);

  if (!doctorOutstandingMap[doctor]) {
    doctorOutstandingMap[doctor] = { total: 0, paid: 0 };
  }

  // Add payable amount
  doctorOutstandingMap[doctor].total += sDisPayable;
  if (doc.approved === true) {
    doctorOutstandingMap[doctor].total += userSDis;
  }

  // Subtract paid amount if approved
  if (doc["paid approved"] === true) {
    doctorOutstandingMap[doctor].paid += paidAmount;
  }
});

const outstanding = Object.entries(doctorOutstandingMap)
  .map(([doctor, { total, paid }]) => ({
    name: doctor,
    amountValue: total - paid,
    amount: `₹${(total - paid).toLocaleString("en-IN")}`,
  }))
  .filter((entry) => entry.amountValue > 0)
  .sort((a, b) => b.amountValue - a.amountValue)
  .slice(0, 5);


    // 🔵 Top Paid to Doctors (Grouped by Doctor)
    const doctorMap = {};

    filtered.forEach((d) => {
      if (d["discountStatus"] !== "matched") return;
      if (d["paid approved"] !== true) return;

      const doctor = d["Doctor"] || "Unknown";
      const paidAmount = Number(d["paidAmount"] || 0);

      if (!doctorMap[doctor]) doctorMap[doctor] = 0;
      doctorMap[doctor] += paidAmount;
    });

    const topDoctors = Object.entries(doctorMap)
      .sort((a, b) => b[1] - a[1]) // Sort descending by amount
      .slice(0, 5)
      .map(([doctor, amount]) => ({
        name: doctor,
        amount: `₹${amount.toLocaleString("en-IN")}`,
      }));

    // Set states
    setTopPaid(paid);
    setTopOutstanding(outstanding);
    setTopPaidDoctors(topDoctors);
  };

  fetchData();
}, []);



  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-white rounded-lg shadow p-5 border border-gray-200">
        <div className="text-lg font-semibold text-black mb-4">Top 5 Paid</div>
        <ul className="space-y-2 text-gray-700 text-sm">
          {topPaidDoctors.map((item, idx) => (
            <li key={idx} className="flex justify-between">
              <span>{item.name}</span>
              <span>{item.amount}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-lg shadow p-5 border border-gray-200">
        <div className="text-lg font-semibold text-black mb-4">Top 5 Received</div>
        <ul className="space-y-2 text-gray-700 text-sm">
          {topPaid.map((item, idx) => (
            <li key={idx} className="flex justify-between">
              <span>{item.name}</span>
              <span>{item.amount}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default TopPatients;
