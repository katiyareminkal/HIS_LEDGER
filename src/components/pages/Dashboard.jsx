import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase";
import CloseIcon from "@mui/icons-material/Close";
import TopPatients from "./TopPatients";
import * as XLSX from "xlsx";


export default function Dashboard() {
  const [activeCard, setActiveCard] = useState(null);
  const [modalData, setModalData] = useState({ payable: [], outstanding: [], paid: [] });
  const [totals, setTotals] = useState({ payableAsOnDate: 0, monthlyOutstanding: 0, paidForTheMonth: 0 });

useEffect(() => {
  const fetchData = async () => {
    const snapshot = await getDocs(collection(db, "uploads"));
    console.log("📄 Total documents in 'uploads' collection:", snapshot.size);

    const data = [];
    const negativePaymentDocIds = [];

    snapshot.forEach(docSnap => {
      const row = docSnap.data();
      row._id = docSnap.id; // Attach document ID for future use
      data.push(row);

      const totalPayment = Number(row["Total Payment Received"] || 0);
      if (totalPayment <= 0) {
        negativePaymentDocIds.push(docSnap.id);
      }
    });

    let payable = [];
    let outstanding = [];
    let paid = [];
    let totalPayable = 0;
    let totalOutstanding = 0;
    let totalPaid = 0;

    const skippedRows = [];
    let zeroOrNegativePayments = 0;

    data.forEach(item => {
      const visitId = item["Visit ID"];
      const visitDate = item["Visit Date Time"];
      const balanceAmount = Number(item["Balance Amount"] || 0);
      const totalPayment = Number(item["Total Payment Received"] || 0);

      // Skip if no Visit ID or Date
      if (!visitId || !visitDate) {
        skippedRows.push({
          reason: "Missing Visit ID or Date",
          visitId: visitId || "N/A",
          row: item
        });
        return;
      }

      // Include only if visitId has no suffix or ends with _A
      const isValidVisit = !/_\w$/.test(visitId) || visitId.endsWith("_A");
      if (!isValidVisit) {
        skippedRows.push({
          reason: "Invalid Visit ID suffix",
          visitId,
          row: item
        });
        return;
      }

      // Count rows with zero or negative payment
      if (totalPayment <= 0) {
        zeroOrNegativePayments += 1;
      }

      // Convert Excel serial date to JS Date
      const jsDate = new Date((visitDate - 25569) * 86400 * 1000);

      const record = {
        visitId: visitId,
        visitDate: jsDate,
        name: item["Patient Name"] || "",
        netAmount: Number(item["Total Net Price"] || 0),
        totalPayment: totalPayment,
        balanceAmount: balanceAmount,
        fullRow: item
      };

      totalPayable += balanceAmount;

      if (balanceAmount !== 0) {
        outstanding.push(record);
        totalOutstanding += balanceAmount;
      }

      if (totalPayment > 0) {
        paid.push(record);
        totalPaid += totalPayment;
      }
    });

    // Logs
    console.log("❌ Skipped Rows:", skippedRows.length);
    console.log("🧾 Processed Rows:", data.length - skippedRows.length);
    console.log("💵 Rows with payment > 0:", paid.length);
    console.log("🚫 Rows with payment ≤ 0:", zeroOrNegativePayments);
    console.log("🔴 Document IDs with payment < 0:", negativePaymentDocIds);
    console.log("🔢 Count of docs with payment < 0:", negativePaymentDocIds.length);

    // Dummy data manually added to 'payable'
    payable = [
      ...payable,
      {
        name: "Dr. Smith",
        visitDate: new Date(), // today
        payableAmount: 1200,
        fullRow: {
          "Patient Name": "Dr. Smith",
          "Visit Date Time": 45567,
          "Payable Amount": 1200,
          "Doctor Name": "Dr. Smith"
        }
      },
      {
        name: "Dr. Ayesha",
        visitDate: new Date(new Date().setDate(new Date().getDate() - 5)),
        payableAmount: 800,
        fullRow: {
          "Patient Name": "Dr. Ayesha",
          "Visit Date Time": 45562,
          "Payable Amount": 800,
          "Doctor Name": "Dr. Ayesha"
        }
      }
    ];

    setModalData({ payable, outstanding, paid });
    setTotals({
      payableAsOnDate: totalPayable,
      monthlyOutstanding: totalOutstanding,
      paidForTheMonth: totalPaid
    });
  };

  fetchData();
}, []);



const downloadExcel = (data, sheetName = "Sheet1") => {
  const dateFields = [
    "Visit Date Time",
    "Last Payment Date Time",
    "Last Receipt Date Time",
    "Earliest Payment Date Time",
  ];

  const convertExcelDate = (serial) => {
    if (!serial || typeof serial !== "number") return "";
    const utcDays = Math.floor(serial - 25569);
    const utcValue = utcDays * 86400;
    const fractionalDay = serial - Math.floor(serial) + 0.0000001;
    const totalSeconds = Math.floor(86400 * fractionalDay);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const hours = Math.floor(totalSeconds / 3600);
    const date = new Date(utcValue * 1000);
    date.setUTCHours(hours, minutes, seconds);
    return date.toISOString().replace("T", " ").substring(0, 19); // "YYYY-MM-DD HH:MM:SS"
  };

  const processedData = data.map(row => {
    const newRow = { ...row };
    dateFields.forEach(field => {
      if (newRow[field]) {
        const parsed = parseFloat(newRow[field]);
        if (!isNaN(parsed)) {
          newRow[field] = convertExcelDate(parsed);
        }
      }
    });
    return newRow;
  });

  const worksheet = XLSX.utils.json_to_sheet(processedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${sheetName}.xlsx`);
};



 const formatDate = (date) => {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${day}/${month}/${year}, ${displayHours}:${minutes} ${ampm}`;
};


  const Card = ({ title, value, onClick }) => {
  // Clean value: remove ₹, commas, and convert to number
  const numericValue = parseFloat(value?.toString().replace(/[^\d.]/g, "") || 0);

  return (
    <div
      className="bg-white rounded-2xl shadow-lg p-6 border border-gray-100 hover:shadow-xl transition cursor-pointer"
      onClick={onClick}
    >
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-3xl font-bold text-black mt-2">
        ₹{numericValue.toLocaleString("en-IN")}
      </div>
    </div>
  );
};


  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white p-6">
      <h1 className="text-4xl font-bold text-black mb-8"> Dashboard</h1>

      {/* As on Date Section */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-700 mb-4 border-l-4 pl-3 border-black">
          As on Date
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card
            title="Payable as on Date"
            value={totals.payableAsOnDate}
            onClick={() => setActiveCard("payable")}
          />
        </div>
      </section>

      {/* Monthly Overview Section */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-gray-700 mb-4 border-l-4 pl-3 border-black">
          Monthly Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card
            title="Monthly Outstanding"
            value={totals.monthlyOutstanding}
            onClick={() => setActiveCard("outstanding")}
          />
          <Card
            title="Collection from patient"
            value={totals.paidForTheMonth}
            onClick={() => setActiveCard("paid")}
          />
        </div>
      </section>

      {/* Top Patients Section */}
      <section>
        <h2 className="text-xl font-semibold text-gray-700 mb-4 border-l-4 pl-3 border-black">
          Top Performing Patients
        </h2>
        <TopPatients />
      </section>

      {/* Modal for popup details */}
      {activeCard && (
  <div className="fixed inset-0 bg-black bg-opacity-30 flex justify-center items-center z-50">
    <div className="bg-white w-full max-w-3xl max-h-[80vh] rounded-lg shadow-xl p-6 relative overflow-y-auto">
      <button
        className="absolute top-2 right-4 text-gray-600 hover:text-red-600 text-xl"
        onClick={() => setActiveCard(null)}
      >
        <CloseIcon fontSize="small" />
      </button>

      <div className="flex justify-between items-center mb-4 mt-4 ">
        <h2 className="text-xl font-semibold capitalize">
          {activeCard.replace(/_/g, " ")} Details
        </h2>
        <button
  className="bg-gray-500 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
  onClick={() => {
    const dataToDownload = modalData[activeCard].map(row => row.fullRow);
    downloadExcel(dataToDownload, `${activeCard}_data`);
  }}
>
  Download Excel
</button>

      </div>

      <table className="w-full border border-gray-300 text-sm">
  <thead className="bg-gray-100 sticky top-0">
    <tr>
      {activeCard === "outstanding" && (
        <>
          <th className="border px-3 py-2 text-left">Visit ID</th>
          <th className="border px-3 py-2 text-left">Visit Date</th>
          <th className="border px-3 py-2 text-left">Patient Name</th>
          {/* <th className="border px-3 py-2 text-left">Net Amount</th> */}
          <th className="border px-3 py-2 text-left">Payment Received</th>
          <th className="border px-3 py-2 text-left">Balance</th>
        </>
      )}

      {activeCard === "paid" && (
        <>
          <th className="border px-3 py-2 text-left">Visit ID</th>
          <th className="border px-3 py-2 text-left">Visit Date</th>
          <th className="border px-3 py-2 text-left">Patient Name</th>
          {/* <th className="border px-3 py-2 text-left">Net Amount</th> */}
          <th className="border px-3 py-2 text-left">Payment Received</th>
        </>
      )}

      {activeCard === "payable" && (
  <>
    <th className="border px-3 py-2 text-left">Patient Name</th>
    <th className="border px-3 py-2 text-left">Visit Date</th>
    <th className="border px-3 py-2 text-left">Doctor Name</th>
    <th className="border px-3 py-2 text-left">Payable Amount</th>
  </>
)}

    </tr>
  </thead>
  <tbody>
    {(modalData[activeCard] || []).map((row, index) => (
      <tr key={index}>
        {activeCard === "outstanding" && (
          <>
            <td className="border px-3 py-2">{row.visitId}</td>
            <td className="border px-3 py-2">{formatDate(row.visitDate)}</td>


            <td className="border px-3 py-2">{row.name}</td>
            {/* <td className="border px-3 py-2">₹{row.netAmount.toLocaleString()}</td> */}
            <td className="border px-3 py-2">₹{row.totalPayment.toLocaleString()}</td>
            <td className="border px-3 py-2">₹{row.balanceAmount.toLocaleString()}</td>
          </>
        )}

        {activeCard === "paid" && (
          <>
            <td className="border px-3 py-2">{row.visitId}</td>
            <td className="border px-3 py-2">{formatDate(row.visitDate)}</td>

            <td className="border px-3 py-2">{row.name}</td>
            {/* <td className="border px-3 py-2">₹{row.netAmount.toLocaleString()}</td> */}
            <td className="border px-3 py-2">₹{row.totalPayment.toLocaleString()}</td>
          </>
        )}

        {activeCard === "payable" && (
  <>
    <td className="border px-3 py-2">{row.name}</td>
    <td className="border px-3 py-2">{formatDate(row.visitDate)}</td>
    <td className="border px-3 py-2">{row.fullRow?.["Doctor Name"] || "—"}</td>
    <td className="border px-3 py-2">₹{row.payableAmount.toLocaleString()}</td>
  </>
)}

      </tr>
    ))}
    {(modalData[activeCard] || []).length === 0 && (
      <tr>
        <td colSpan={6} className="text-center py-4 text-gray-500">
          No data available.
        </td>
      </tr>
    )}
  </tbody>
</table>

    </div>
  </div>
)}

    </div>
  );
}

