import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase"; // adjust this import path

const TopPatients = ({ uploadsData = null }) => {
  const [topPaid, setTopPaid] = useState([]);
  const [topOutstanding, setTopOutstanding] = useState([]);
  const [topPaidDoctors, setTopPaidDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const processData = (allData) => {
      const filtered = allData.filter((doc) => {
        const visitId = doc["Visit ID"];
        const discountStatus = doc["discountStatus"];
        if (!visitId || discountStatus !== "matched") return false;
        return true;
      });

      // Top Paid Patients (Balance Amount = 0)
      const paidMap = {};
      allData.forEach((d) => {
        if (Number(d["Balance Amount"]) !== 0) return;

        const name = d["Patient Name"] || d["Visit ID"];
        const amount = Number(d["Total Net Price"] || 0);

        if (!paidMap[name]) {
          paidMap[name] = 0;
        }
        paidMap[name] += amount;
      });

      const paid = Object.entries(paidMap)
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map(({ name, amount }) => ({
          name,
          amount: `₹${amount.toLocaleString("en-IN")}`,
        }));

      // Top Outstanding Doctors (Grouped by Doctor)
      const doctorOutstandingMap = {};
      filtered.forEach((doc) => {
        const doctor = doc["Doctor"] || "Unknown";

        const sDisPayable = Number(doc["sDisPayable"] || 0);
        const userSDis = Number(doc["userSDis"] || 0);
        const approvedPaymentAmount = Number(doc["approvedPaymentAmount"] || 0);

        if (!doctorOutstandingMap[doctor]) {
          doctorOutstandingMap[doctor] = { total: 0, paid: 0 };
        }

        doctorOutstandingMap[doctor].total += sDisPayable;
        if (doc.approved === true) {
          doctorOutstandingMap[doctor].total += userSDis;
        }
        if (doc["paid approved"] === true) {
          doctorOutstandingMap[doctor].paid += approvedPaymentAmount;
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

      // Top Paid to Doctors (Grouped by Doctor)
      const doctorMap = {};
      filtered.forEach((d) => {
        if (d["discountStatus"] !== "matched") return;
        if (d["paid approved"] !== true) return;

        const doctor = d["Doctor"] || "Unknown";
        const paidAmount = Number(d["approvedPaymentAmount"] || 0);

        if (!doctorMap[doctor]) doctorMap[doctor] = 0;
        doctorMap[doctor] += paidAmount;
      });

      const topDoctors = Object.entries(doctorMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([doctor, amount]) => ({
          name: doctor,
          amount: `₹${amount.toLocaleString("en-IN")}`,
        }));

      setTopPaid(paid);
      setTopOutstanding(outstanding);
      setTopPaidDoctors(topDoctors);
      setLoading(false);
    };

    const fetchData = async () => {
      try {
        setLoading(true);
        const snapshot = await getDocs(collection(db, "uploads"));
        const allData = snapshot.docs.map((doc) => doc.data());
        processData(allData);
      } catch (err) {
        console.error("Error fetching top patients:", err);
        setLoading(false);
      }
    };

    if (Array.isArray(uploadsData)) {
      processData(uploadsData);
    } else {
      fetchData();
    }
  }, [uploadsData]);

  if (loading) {
    return (
      <div className="brand-card p-6 text-sm text-slate-500">
        Loading top performers...
      </div>
    );
  }

  const parseAmt = (str) => Number(String(str || '').replace(/[^\d.-]/g, '')) || 0;
  const maxDoctorAmt = Math.max(1, ...topPaidDoctors.map((d) => parseAmt(d.amount)));
  const maxPatientAmt = Math.max(1, ...topPaid.map((p) => parseAmt(p.amount)));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div className="brand-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900">Top 5 Paid Doctors</h3>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
            Approved
          </span>
        </div>
        {topPaidDoctors.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No approved doctor payouts yet.</p>
        ) : (
          <ul className="space-y-3.5">
            {topPaidDoctors.map((item, idx) => {
              const pct = Math.max(6, Math.round((parseAmt(item.amount) / maxDoctorAmt) * 100));
              return (
                <li key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-6 w-6 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                    </div>
                    <span className="font-bold tabular-nums text-slate-900 ml-3">{item.amount}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="brand-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900">Top 5 Received Patients</h3>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
            Settled
          </span>
        </div>
        {topPaid.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No settled patient payments yet.</p>
        ) : (
          <ul className="space-y-3.5">
            {topPaid.map((item, idx) => {
              const pct = Math.max(6, Math.round((parseAmt(item.amount) / maxPatientAmt) * 100));
              return (
                <li key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-6 w-6 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                    </div>
                    <span className="font-bold tabular-nums text-emerald-700 ml-3">{item.amount}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default TopPatients;
