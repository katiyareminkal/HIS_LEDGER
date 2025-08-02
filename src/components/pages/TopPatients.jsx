import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase"; // adjust this import path

const TopPatients = () => {
  const [topPaid, setTopPaid] = useState([]);
  const [topOutstanding, setTopOutstanding] = useState([]);

  useEffect(() => {
  const fetchData = async () => {
    const snapshot = await getDocs(collection(db, "uploads"));
    const allData = snapshot.docs.map((doc) => doc.data());

    const seen = new Set();

    const filtered = allData.filter((doc) => {
      const visitId = doc["Visit ID"];
      if (!visitId) return false;

      const baseId = visitId.includes("_") ? visitId.split("_")[0] : visitId;
      const suffix = visitId.split("_")[1];

      if (seen.has(baseId)) return false;
      if (visitId.includes("_") && suffix !== "A") return false;

      seen.add(baseId);
      return true;
    });

    // 🟢 Top Paid Patients (Balance Amount = 0)
    const paid = filtered
      .filter((d) => d["Balance Amount"] === 0)
      .sort((a, b) => (b["Total Payment Received"] || 0) - (a["Total Payment Received"] || 0))
      .slice(0, 5)
      .map((d) => ({
        name: d["Patient Name"] || d["Visit ID"],
        amount: `₹${Number(d["Total Payment Received"] || 0).toLocaleString("en-IN")}`,
      }));

    // 🟠 Top Outstanding Patients (Balance Amount > 0)
    const outstanding = filtered
      .filter((d) => d["Balance Amount"] > 0)
      .sort((a, b) => b["Balance Amount"] - a["Balance Amount"])
      .slice(0, 5)
      .map((d) => ({
        name: d["Patient Name"] || d["Visit ID"],
        amount: `₹${Number(d["Balance Amount"]).toLocaleString("en-IN")}`,
      }));

    setTopPaid(paid);
    setTopOutstanding(outstanding);
  };

  fetchData();
}, []);


  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-white rounded-lg shadow p-5 border border-gray-200">
        <div className="text-lg font-semibold text-black mb-4">Top 5 Paid</div>
        <ul className="space-y-2 text-gray-700 text-sm">
          {topPaid.map((item, idx) => (
            <li key={idx} className="flex justify-between">
              <span>{item.name}</span>
              <span>{item.amount}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-lg shadow p-5 border border-gray-200">
        <div className="text-lg font-semibold text-black mb-4">Top 5 Outstanding</div>
        <ul className="space-y-2 text-gray-700 text-sm">
          {topOutstanding.map((item, idx) => (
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
