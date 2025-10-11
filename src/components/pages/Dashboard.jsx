import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase";
import CloseIcon from "@mui/icons-material/Close";
import TopPatients from "./TopPatients";
import * as XLSX from "xlsx";

export default function Dashboard() {
  const [activeCard, setActiveCard] = useState(null);
  const [modalData, setModalData] = useState({
    payable: [],
    outstanding: [],
    paid: [],
  });
  const [totals, setTotals] = useState({
    payableAsOnDate: 0,
    monthlyOutstanding: 0,
    paidForTheMonth: 0,
    paidToDoctor: 0,
  });
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [payableTab, setPayableTab] = useState("gross");
  const [showAllGross, setShowAllGross] = useState(false);
  const [showAllOverdue, setShowAllOverdue] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const snapshot = await getDocs(collection(db, "uploads"));
      const data = [];
      const negativePaymentDocIds = [];

      snapshot.forEach((docSnap) => {
        const row = docSnap.data();
        row._id = docSnap.id;
        data.push(row);

        const totalPayment = Number(row["Net"] || 0);
        console.log(`Document ${docSnap.id}: Total Payment = ₹${totalPayment}`);
        if (totalPayment <= 0) {
          negativePaymentDocIds.push(docSnap.id);
        }
      });

      // Date filter logic
      const today = new Date();
      const start = startDate
        ? new Date(startDate)
        : new Date(today.getFullYear(), today.getMonth(), 1); // First of current month
      const end = endDate ? new Date(endDate) : today;

      // Normalize end date to end of the day
      end.setHours(23, 59, 59, 999);

      let payable = [];
      let outstanding = [];
      let paid = [];
      let totalOutstanding = 0;
      let totalPaid = 0;

      const skippedRows = [];
      let zeroOrNegativePayments = 0;

      // Helper function to convert Excel serial date to JavaScript Date
      const excelDateToJSDate = (excelDate) => {
        // Excel epoch is January 1, 1900 (but Excel incorrectly treats 1900 as a leap year)
        // JavaScript epoch is January 1, 1970
        // The difference is 25569 days, but we need to account for timezone

        // Convert Excel serial date to JavaScript timestamp
        const jsTimestamp = (excelDate - 25569) * 86400 * 1000;
        const jsDate = new Date(jsTimestamp);

        // Create a new date using local timezone components to avoid timezone shift
        const localDate = new Date(
          jsDate.getUTCFullYear(),
          jsDate.getUTCMonth(),
          jsDate.getUTCDate(),
          jsDate.getUTCHours(),
          jsDate.getUTCMinutes(),
          jsDate.getUTCSeconds()
        );

        return localDate;
      };

      let totalPaidToDoctor = 0;
      let paidToDoctor = [];

      data.forEach((item) => {
        const visitId = item["Visit ID"];
        const visitDate = item["Visit Date Time"];
        const balanceAmount = Number(item["Balance Amount"] || 0);
        const totalPayment = Number(item["Net"] || 0);
        const isPaidApproved = item["paid approved"] === true;
        const approvedPaymentAmount = Number(item["approvedPaymentAmount"] || 0);

        if (!visitId || !visitDate) {
          skippedRows.push({
            reason: "Missing Visit ID or Date",
            visitId: visitId || "N/A",
            row: item,
          });
          return;
        }

        const isValidVisit = !/_\w$/.test(visitId) || visitId.endsWith("_A");
        if (!isValidVisit) {
          skippedRows.push({
            reason: "Invalid Visit ID suffix",
            visitId,
            row: item,
          });
          return;
        }

        if (totalPayment <= 0) zeroOrNegativePayments += 1;

        // Use the fixed date conversion function
        const jsDate = excelDateToJSDate(visitDate);

        console.log(
          `Excel date ${visitDate} converted to: ${jsDate.toLocaleString()}`
        );

        if (jsDate < start || jsDate > end) {
          skippedRows.push({
            reason: "Outside selected date range",
            visitId,
            row: item,
          });
          return;
        }

        const record = {
          visitId: visitId,
          visitDate: jsDate,
          name: item["Patient Name"] || "",
          netAmount: Number(item["Total Net Price"] || 0),
          totalPayment: totalPayment,
          balanceAmount: balanceAmount,
          fullRow: item,
        };

        if (balanceAmount !== 0) {
          outstanding.push(record);
          totalOutstanding += balanceAmount;
        }

        if (totalPayment > 0) {
          paid.push(record);
          totalPaid += totalPayment;

          console.log("✅ Included in patient collection:", {
            visitId,
            visitDate: jsDate.toDateString(),
            patient: item["Patient Name"],
            totalPayment,
          });
        }
      });

      paidToDoctor = data
        .map((item) => {
          const visitId = item["Visit ID"];
          const visitDate = item["Visit Date Time"];
          const discountStatus = item["discountStatus"];
          const isPaidApproved = item["paid approved"] === true;
          const approvedPaymentAmount = Number(item["approvedPaymentAmount"] || 0);

          if (
            !visitId ||
            !visitDate ||
            discountStatus !== "matched" ||
            !isPaidApproved ||
            approvedPaymentAmount <= 0
          )
            return null;

          const jsDate = excelDateToJSDate(visitDate);
          if (jsDate < start || jsDate > end) return null;

          return {
            name: item["Patient Name"] || "",
            visitId,
            visitDate: jsDate,
            doctorName: item["Doctor"] || "",
            approvedPaymentAmount,
            fullRow: item,
          };
        })
        .filter(Boolean);

      totalPaidToDoctor = paidToDoctor.reduce(
        (acc, curr) => acc + curr.approvedPaymentAmount,
        0
      );

      // Group payable by doctor
      const payableMap = {};
      const fullRowsMap = {};

      data.forEach((item) => {
        const visitId = item["Visit ID"];
        const visitDate = item["Visit Date Time"];
        const discountStatus = item["discountStatus"];
        const doctorName = item["Doctor"] || "Unknown Doctor";

        if (!visitId || !visitDate || discountStatus !== "matched") return;

        const jsDate = excelDateToJSDate(visitDate);
        if (jsDate < start || jsDate > end) return;

        const sDisPayable = Number(item["sDisPayable"] || 0);
        const userSDis =
          item["approved"] === true ? Number(item["userSDis"] || 0) : 0;
        const approvedPaymentAmount =
          item["paid approved"] === true ? Number(item["approvedPaymentAmount"] || 0) : 0;

        const payableAmount = sDisPayable + userSDis - approvedPaymentAmount;
        if (payableAmount <= 0) return;

        if (!payableMap[doctorName]) {
          payableMap[doctorName] = 0;
          fullRowsMap[doctorName] = [];
        }
        payableMap[doctorName] += payableAmount;
        fullRowsMap[doctorName].push(item);
      });

      // Convert map to array of objects (for display or tables)
      payable = Object.entries(payableMap).map(
        ([doctorName, payableAmount]) => ({
          doctorName,
          payableAmount: Math.floor(payableAmount),
          fullRows: fullRowsMap[doctorName] || [],
        })
      );

      const today2 = new Date();
      today2.setHours(0, 0, 0, 0); // Normalize for comparison

      const overdueReport = [];
      const grossPayableReport = [];

      payable.forEach((doctor) => {
        const doctorName = doctor.doctorName;
        const rows = doctor.fullRows;

        let dueToday = 0;
        let dueIn7 = 0;
        let duePost7 = 0;

        let overdueLt7 = 0;
        let overdue7to15 = 0;
        let overdueGte15 = 0;

        rows.forEach((item) => {
          const visitDate = excelDateToJSDate(item["Visit Date Time"]);
          const cycle = parseInt(item["INCENTIVE CYCLE"]) || 0;

          const dueDate = new Date(visitDate);
          dueDate.setDate(dueDate.getDate() + cycle);

          const diffInDays = Math.floor(
            (dueDate - today2) / (1000 * 60 * 60 * 24)
          );
          const payableAmount = Math.floor(
            Number(item["sDisPayable"] || 0) +
              (item["approved"] ? Number(item["userSDis"] || 0) : 0) -
              (item["paid approved"] ? Number(item["approvedPaymentAmount"] || 0) : 0)
          );

          if (payableAmount <= 0) return;

          if (diffInDays < 0) {
            // Overdue
            if (diffInDays >= -6) overdueLt7 += payableAmount;
            else if (diffInDays >= -14) overdue7to15 += payableAmount;
            else overdueGte15 += payableAmount;
          } else {
            // Due
            if (diffInDays === 0) dueToday += payableAmount;
            else if (diffInDays <= 6) dueIn7 += payableAmount;
            else duePost7 += payableAmount;
          }
        });

        // Add to gross report (includes all DUEs)
        grossPayableReport.push({
          doctorName,
          payableAmount: doctor.payableAmount,
          dueToday,
          dueIn7Days: dueIn7,
          duePost7Days: duePost7,
        });

        // Add to overdue report
        overdueReport.push({
          doctorName,
          payableAmount: doctor.payableAmount,
          overdueLt7Days: overdueLt7, // Fixed: was overdueLt7
          overdue7to15Days: overdue7to15, // Fixed: was overdue7to15
          overdueGte15Days: overdueGte15, // Fixed: was overdueGte15
        });
      });

      const payableAmountTotal = payable.reduce(
        (acc, curr) => acc + curr.payableAmount,
        0
      );

      setModalData({
        payable,
        outstanding,
        paid,
        paidToDoctor,
        grossPayableReport,
        overdueReport,
        // Add this structure for the modal to work correctly
        payableTabs: {
          gross: grossPayableReport,
          overdue: overdueReport,
        },
      });

      setTotals({
        payableAsOnDate: Math.floor(payableAmountTotal),
        monthlyOutstanding: Math.floor(totalOutstanding),
        paidForTheMonth:
          Math.floor(totalOutstanding) - Math.floor(totalPaidToDoctor),
        paidToDoctor: Math.floor(totalPaidToDoctor),
      });

      console.log(
        "Filtered by date range:",
        start.toDateString(),
        "→",
        end.toDateString()
      );
      console.log("Skipped rows:", skippedRows.length);
      console.log("Zero/negative payments:", zeroOrNegativePayments);
    };

    fetchData();
  }, [startDate, endDate]);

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

    const processedData = data.map((row) => {
      const newRow = { ...row };
      dateFields.forEach((field) => {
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
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    return `${day}/${month}/${year}, ${displayHours}:${minutes} ${ampm}`;
  };

  const Card = ({ title, value, onClick }) => {
    // Clean value: remove ₹, commas, and convert to number
    const numericValue = parseFloat(
      value?.toString().replace(/[^\d.]/g, "") || 0
    );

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

  const handleDownloadFullReport = () => {
    const workbook = XLSX.utils.book_new();

    const dateFields = [
      "Visit Date Time",
      "Last Payment Date Time",
      "Last Receipt Date Time",
      "Earliest Payment Date Time",
    ];

    const formatDateFields = (rows) => {
      return rows.map((row) => {
        const formattedRow = { ...row };
        dateFields.forEach((field) => {
          const value = row[field];
          if (value && !isNaN(value)) {
            const jsDate =
              typeof value === "number"
                ? new Date((value - 25569) * 86400 * 1000)
                : new Date(value);
            formattedRow[field] = jsDate.toLocaleDateString("en-GB"); // e.g., 05/08/2025
          }
        });
        return formattedRow;
      });
    };

    // 1. Paid
    const paidData = formatDateFields(
      (modalData.paid || []).map((row) => row.fullRow)
    );
    if (paidData.length) {
      const ws = XLSX.utils.json_to_sheet(paidData);
      XLSX.utils.book_append_sheet(workbook, ws, "Collection from patient");
    }

    // 2. Paid to Doctor
    const paidToDoctorData = formatDateFields(
      (modalData.paidToDoctor || []).map((row) => row.fullRow)
    );
    if (paidToDoctorData.length) {
      const ws = XLSX.utils.json_to_sheet(paidToDoctorData);
      XLSX.utils.book_append_sheet(workbook, ws, "Paid to Doctors");
    }

    // 3. Outstanding
    const outstandingData = formatDateFields(
      (modalData.outstanding || []).map((row) => row.fullRow)
    );
    if (outstandingData.length) {
      const ws = XLSX.utils.json_to_sheet(outstandingData);
      XLSX.utils.book_append_sheet(workbook, ws, "Monthly Outstanding");
    }

    // 4. Payable: Gross
    const grossPayableData = formatDateFields(
      (modalData.grossPayableReport || []).flatMap(
        (doctor) =>
          modalData.payable.find((p) => p.doctorName === doctor.doctorName)
            ?.fullRows || []
      )
    );
    if (grossPayableData.length) {
      const ws = XLSX.utils.json_to_sheet(grossPayableData);
      XLSX.utils.book_append_sheet(workbook, ws, "Payable - Gross");
    }

    // 5. Payable: Overdue
    const overdueData = formatDateFields(
      (modalData.overdueReport || []).flatMap(
        (doctor) =>
          modalData.payable.find((p) => p.doctorName === doctor.doctorName)
            ?.fullRows || []
      )
    );
    if (overdueData.length) {
      const ws = XLSX.utils.json_to_sheet(overdueData);
      XLSX.utils.book_append_sheet(workbook, ws, "Payable - Overdue");
    }

    // Final download
    XLSX.writeFile(workbook, `Full_Report_${startDate}_to_${endDate}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white p-6">
      {/* Header and Date Range */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8">
        <h1 className="text-4xl font-bold text-black">Dashboard</h1>
        <div className="flex gap-4 mt-4 sm:mt-0">
          <div>
            <label className="text-sm text-gray-600 block mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-gray-300 rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-gray-300 rounded px-3 py-2"
            />
          </div>

          {/* 🔽 Add this button here */}
          <div className="flex items-end">
            <button
              className="ml-4 bg-black hover:bg-blue-700 text-white px-4 py-2 rounded text-sm"
              onClick={handleDownloadFullReport}
            >
              Download Full Report
            </button>
          </div>
        </div>
      </div>

      {/* Cards */}
      <section className="mb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Card
            title="Balance"
            value={totals.paidForTheMonth}
            onClick={() => setActiveCard("paid")}
          />
          <Card
            title="Paid to the Doctors"
            value={totals.paidToDoctor}
            onClick={() => setActiveCard("paidToDoctor")}
          />
          <Card
            title="Monthly Outstanding of Doctor"
            value={totals.monthlyOutstanding}
            onClick={() => setActiveCard("outstanding")}
          />
          <Card
            title="Payable as on Date"
            value={totals.payableAsOnDate}
            onClick={() => setActiveCard("payable")}
          />
        </div>
      </section>

      {/* Top Doctors */}
      <section>
        <h2 className="text-xl font-semibold text-gray-700 mb-4 border-l-4 pl-3 border-black">
          Top Performing Doctors
        </h2>
        <TopPatients />
      </section>

      {/* Modal */}
      {activeCard && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex justify-center items-center z-50">
          <div className="bg-white w-full max-w-5xl max-h-[80vh] rounded-lg shadow-xl p-6 relative overflow-y-auto">
            <button
              className="absolute top-2 right-4 text-gray-600 hover:text-red-600 text-xl"
              onClick={() => setActiveCard(null)}
            >
              <CloseIcon fontSize="small" />
            </button>

            <div className="flex justify-between items-center mb-4 mt-4">
              <h2 className="text-xl font-semibold capitalize">
                {activeCard.replace(/_/g, " ")} Details
              </h2>
              <button
                className="bg-gray-500 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
                // Replace your download button onClick with this:
                onClick={() => {
                  let dataToDownload = [];

                  if (activeCard === "payable") {
                    // Get the correct data based on current tab
                    const currentTabData =
                      payableTab === "gross"
                        ? modalData.grossPayableReport
                        : modalData.overdueReport;

                    // Flatten the fullRows from each doctor
                    dataToDownload = currentTabData.flatMap(
                      (doctor) =>
                        modalData.payable.find(
                          (p) => p.doctorName === doctor.doctorName
                        )?.fullRows || []
                    );
                  } else {
                    // For other cards, get fullRow data
                    dataToDownload = (modalData[activeCard] || []).map(
                      (row) => row.fullRow
                    );
                  }

                  downloadExcel(
                    dataToDownload,
                    `${activeCard}_${payableTab || ""}_data`
                  );
                }}
              >
                Download Excel
              </button>
            </div>

            {/* Tabs for Payable */}
            {activeCard === "payable" && (
              <div className="flex gap-4 mb-4">
                <button
                  onClick={() => setPayableTab("gross")}
                  className={`px-4 py-1 rounded ${
                    payableTab === "gross"
                      ? "bg-black text-white"
                      : "bg-gray-200"
                  }`}
                >
                  Gross Payable Report
                </button>
                <button
                  onClick={() => setPayableTab("overdue")}
                  className={`px-4 py-1 rounded ${
                    payableTab === "overdue"
                      ? "bg-black text-white"
                      : "bg-gray-200"
                  }`}
                >
                  Overdue Report
                </button>
              </div>
            )}

            {/* Table */}
            <table className="w-full border border-gray-300 text-sm">
              <thead className="bg-gray-100 sticky top-0">
                <tr>
                  {activeCard === "payable" && payableTab === "gross" && (
                    <>
                      <th className="border px-3 py-2 text-left">
                        Doctor Name
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Payable Amount
                      </th>
                      <th className="border px-3 py-2 text-left">Due Today</th>
                      <th className="border px-3 py-2 text-left">
                        Due in 7 Days
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Due Post 7 Days
                      </th>
                    </>
                  )}
                  {activeCard === "payable" && payableTab === "overdue" && (
                    <>
                      <th className="border px-3 py-2 text-left">
                        Doctor Name
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Payable Amount
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Overdue less than 7 Days
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Overdue 7-15 Days
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Overdue ≥ 15 Days
                      </th>
                    </>
                  )}

                  {activeCard === "paid" && (
                    <>
                      <th className="border px-3 py-2 text-left">Visit ID</th>
                      <th className="border px-3 py-2 text-left">Visit Date</th>
                      <th className="border px-3 py-2 text-left">
                        Patient Name
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Payment Received
                      </th>
                    </>
                  )}

                  {activeCard === "outstanding" && (
                    <>
                      <th className="border px-3 py-2 text-left">Visit ID</th>
                      <th className="border px-3 py-2 text-left">Visit Date</th>
                      <th className="border px-3 py-2 text-left">
                        Patient Name
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Payment Received
                      </th>
                      <th className="border px-3 py-2 text-left">Balance</th>
                    </>
                  )}

                  {activeCard === "paidToDoctor" && (
                    <>
                      <th className="border px-3 py-2 text-left">
                        Patient Name
                      </th>
                      <th className="border px-3 py-2 text-left">Visit Date</th>
                      <th className="border px-3 py-2 text-left">
                        Doctor Name
                      </th>
                      <th className="border px-3 py-2 text-left">
                        Paid Amount
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {activeCard === "payable"
                  ? (modalData?.payableTabs?.[payableTab] || [])
                      .sort((a, b) => b.payableAmount - a.payableAmount)
                      .filter((_, index) =>
                        payableTab === "gross"
                          ? showAllGross || index < 5
                          : showAllOverdue || index < 5
                      )
                      .map((row, index) => (
                        <tr key={index}>
                          <td className="border px-3 py-2">{row.doctorName}</td>
                          <td className="border px-3 py-2">
                            ₹{row.payableAmount.toLocaleString()}
                          </td>
                          {payableTab === "gross" && (
                            <>
                              <td className="border px-3 py-2">
                                ₹{row.dueToday.toLocaleString()}
                              </td>
                              <td className="border px-3 py-2">
                                ₹{row.dueIn7Days.toLocaleString()}
                              </td>
                              <td className="border px-3 py-2">
                                ₹{row.duePost7Days.toLocaleString()}
                              </td>
                            </>
                          )}
                          {payableTab === "overdue" && (
                            <>
                              <td className="border px-3 py-2">
                                ₹{row.overdueLt7Days.toLocaleString()}
                              </td>
                              <td className="border px-3 py-2">
                                ₹{row.overdue7to15Days.toLocaleString()}
                              </td>
                              <td className="border px-3 py-2">
                                ₹{row.overdueGte15Days.toLocaleString()}
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                  : (modalData[activeCard] || []).map((row, index) => (
                      <tr key={index}>
                        {/* Paid */}
                        {activeCard === "paid" && (
                          <>
                            <td className="border px-3 py-2">{row.visitId}</td>
                            <td className="border px-3 py-2">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="border px-3 py-2">{row.name}</td>
                            <td className="border px-3 py-2">
                              ₹{row.totalPayment.toLocaleString()}
                            </td>
                          </>
                        )}

                        {/* Outstanding */}
                        {activeCard === "outstanding" && (
                          <>
                            <td className="border px-3 py-2">{row.visitId}</td>
                            <td className="border px-3 py-2">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="border px-3 py-2">{row.name}</td>
                            <td className="border px-3 py-2">
                              ₹{row.totalPayment.toLocaleString()}
                            </td>
                            <td className="border px-3 py-2">
                              ₹{row.balanceAmount.toLocaleString()}
                            </td>
                          </>
                        )}

                        {/* Paid to Doctor */}
                        {activeCard === "paidToDoctor" && (
                          <>
                            <td className="border px-3 py-2">{row.name}</td>
                            <td className="border px-3 py-2">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="border px-3 py-2">
                              {row.doctorName || "—"}
                            </td>
                            <td className="border px-3 py-2">
                              ₹{row.approvedPaymentAmount.toLocaleString()}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
              </tbody>
            </table>

            {/* Show All/Less Toggle */}
            {activeCard === "payable" &&
              (modalData?.payableTabs?.[payableTab]?.length || 0) > 5 && (
                <div className="text-center py-3">
                  <button
                    onClick={() =>
                      payableTab === "gross"
                        ? setShowAllGross(!showAllGross)
                        : setShowAllOverdue(!showAllOverdue)
                    }
                    className="text-blue-600 underline text-sm"
                  >
                    {payableTab === "gross"
                      ? showAllGross
                        ? "Show Less"
                        : "Show All"
                      : showAllOverdue
                      ? "Show Less"
                      : "Show All"}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
