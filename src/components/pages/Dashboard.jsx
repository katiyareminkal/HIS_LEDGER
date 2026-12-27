import { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../Firebase/firebase";
import CloseIcon from "@mui/icons-material/Close";
import TopPatients from "./TopPatients";
import { syncAllHisToRrcp } from "../../localDb/hisRrcpSync";
import * as XLSX from "xlsx";
import { autoFitColumns } from "../../utils/exportHelpers";
import {
  ResponsiveContainer,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
} from "recharts";
import {
  Wallet,
  ArrowUpRight,
  Clock,
  AlertTriangle,
  Download,
  Calendar,
  TrendingUp,
} from "lucide-react";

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
  const [topProPaid, setTopProPaid] = useState([]);
  const [paidToDoctorTrend, setPaidToDoctorTrend] = useState([]);
  const [uploadsData, setUploadsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError("");
      try {
      // Auto-pull any new HIS doctors, services & invoices before computing KPIs
      syncAllHisToRrcp();
      const snapshot = await getDocs(collection(db, "uploads"));
      const data = [];

      snapshot.forEach((docSnap) => {
        const row = docSnap.data();
        row._id = docSnap.id;
        data.push(row);
      });
      setUploadsData(data);

      // Date filter logic (parsed in local timezone to avoid UTC offset shifts)
      const parseLocalDate = (dateStr, endOfDay = false) => {
        const [y, m, d] = dateStr.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        if (endOfDay) dt.setHours(23, 59, 59, 999);
        else dt.setHours(0, 0, 0, 0);
        return dt;
      };
      const today = new Date();
      const start = startDate
        ? parseLocalDate(startDate, false)
        : new Date(today.getFullYear(), today.getMonth(), 1); // First of current month
      const end = endDate ? parseLocalDate(endDate, true) : new Date(today);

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

      const parsePaymentDate = (rawValue) => {
        if (!rawValue) return null;

        if (rawValue instanceof Date) {
          return new Date(rawValue);
        }

        if (typeof rawValue?.toDate === "function") {
          return rawValue.toDate();
        }

        if (
          typeof rawValue === "object" &&
          typeof rawValue.seconds === "number"
        ) {
          const millis = rawValue.seconds * 1000 + Math.floor((rawValue.nanoseconds || 0) / 1_000_000);
          return new Date(millis);
        }

        if (typeof rawValue === "number") {
          return excelDateToJSDate(rawValue);
        }

        if (typeof rawValue === "string") {
          const parsed = new Date(rawValue);
          if (!Number.isNaN(parsed.getTime())) {
            return parsed;
          }

          const normalized = rawValue.replace(" at ", " ");
          const parsedNormalized = new Date(normalized);
          if (!Number.isNaN(parsedNormalized.getTime())) {
            return parsedNormalized;
          }
        }

        return null;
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
        const jsDate = parsePaymentDate(visitDate);
        if (!jsDate || Number.isNaN(jsDate.getTime())) {
          skippedRows.push({
            reason: "Invalid Visit Date",
            visitId,
            row: item,
          });
          return;
        }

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
        }
      });

      paidToDoctor = data
        .map((item) => {
          const visitId = item["Visit ID"];
          const visitDate = item["Visit Date Time"];
          const discountStatus = item["discountStatus"];
          const isPaidApproved = item["paid approved"] === true;
          const approvedPaymentAmount = Number(item["approvedPaymentAmount"] || 0);
          const paidApprovedAtRaw =
            item["paid approved at"] ?? item["paid amount added at"];
          const paymentDate = parsePaymentDate(paidApprovedAtRaw);

          if (
            !visitId ||
            !visitDate ||
            discountStatus !== "matched" ||
            !isPaidApproved ||
            approvedPaymentAmount <= 0
          )
            return null;

          const jsDate = parsePaymentDate(visitDate);
          if (!jsDate || Number.isNaN(jsDate.getTime())) return null;
          if (jsDate < start || jsDate > end) return null;

          return {
            name: item["Patient Name"] || "",
            visitId,
            visitDate: jsDate,
            paymentDate,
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

      const paidToDoctorTrendMap = {};

      paidToDoctor.forEach(({ paymentDate, visitDate, approvedPaymentAmount }) => {
        const sourceDate = paymentDate || visitDate;
        if (!sourceDate) return;
        const key = new Date(sourceDate);
        if (Number.isNaN(key.getTime())) return;
        key.setHours(0, 0, 0, 0);
        const isoKey = key.toISOString();
        paidToDoctorTrendMap[isoKey] =
          (paidToDoctorTrendMap[isoKey] || 0) + approvedPaymentAmount;
      });

      const paidToDoctorTrendData = Object.entries(paidToDoctorTrendMap)
        .map(([isoKey, amount]) => {
          const jsDate = new Date(isoKey);
          return {
            dateKey: isoKey,
            dateLabel: jsDate.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
            }),
            fullDateLabel: jsDate.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            }),
            amount: Math.round(amount),
          };
        })
        .sort((a, b) => new Date(a.dateKey) - new Date(b.dateKey))
        .slice(-7);

      // Aggregate PRO payments directly from uploads data
      const proPaymentMap = {};

      data.forEach((item) => {
        const visitDate = item["Visit Date Time"];
        const proRaw = item["PRO"];
        const proName =
          typeof proRaw === "string" ? proRaw.trim() : proRaw ? String(proRaw) : "";
        const discountStatus = item["discountStatus"];
        const isPaidApproved = item["paid approved"] === true;
        const approvedPaymentAmount = Number(item["approvedPaymentAmount"] || 0);

        if (
          !visitDate ||
          !proName ||
          
          !isPaidApproved ||
          approvedPaymentAmount <= 0
        ) {
          return;
        }

        const jsDate = parsePaymentDate(visitDate);
        if (!jsDate || Number.isNaN(jsDate.getTime())) return;
        if (jsDate < start || jsDate > end) return;

        proPaymentMap[proName] =
          (proPaymentMap[proName] || 0) + approvedPaymentAmount;
      });

      const aggregatedProPayments = Object.entries(proPaymentMap)
        .map(([proName, amount]) => ({
          id: proName,
          Name: proName,
          Amount: amount,
        }))
        .sort((a, b) => b.Amount - a.Amount)
        .slice(0, 10);

      setTopProPaid(aggregatedProPayments);
      setPaidToDoctorTrend(paidToDoctorTrendData);

      // Group payable by doctor
      const payableMap = {};
      const fullRowsMap = {};

      data.forEach((item) => {
        const visitId = item["Visit ID"];
        const visitDate = item["Visit Date Time"];
        const discountStatus = item["discountStatus"];
        const doctorName = item["Doctor"] || "Unknown Doctor";

        if (!visitId || !visitDate || discountStatus !== "matched") return;

        const jsDate = parsePaymentDate(visitDate);
        if (!jsDate || Number.isNaN(jsDate.getTime())) return;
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
          const visitDate = parsePaymentDate(item["Visit Date Time"]);
          if (!visitDate || Number.isNaN(visitDate.getTime())) return;
          const cycle = parseInt(item["INCENTIVE CYCLE"], 10) || 0;

          const dueDate = new Date(visitDate);
          dueDate.setDate(dueDate.getDate() + cycle);

          const diffInDays = Math.floor(
            (dueDate - today2) / (1000 * 60 * 60 * 24)
          );
          const payableAmount =
            Number(item["sDisPayable"] || 0) +
            (item["approved"] === true ? Number(item["userSDis"] || 0) : 0) -
            (item["paid approved"] === true ? Number(item["approvedPaymentAmount"] || 0) : 0);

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
          dueToday: Math.round(dueToday),
          dueIn7Days: Math.round(dueIn7),
          duePost7Days: Math.round(duePost7),
        });

        // Add to overdue report
        overdueReport.push({
          doctorName,
          payableAmount: doctor.payableAmount,
          overdueLt7Days: Math.round(overdueLt7),
          overdue7to15Days: Math.round(overdue7to15),
          overdueGte15Days: Math.round(overdueGte15),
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
        paidForTheMonth: Math.floor(totalPaid),
        paidToDoctor: Math.floor(totalPaidToDoctor),
      });
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError("Failed to load dashboard data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [startDate, endDate]);

  const payableCardTrend = useMemo(() => {
    const doctorRows = Array.isArray(modalData?.payable)
      ? modalData.payable
      : [];
    if (!doctorRows.length) return [];

    const normaliseDate = (rawValue) => {
      if (!rawValue) return null;

      if (rawValue instanceof Date) {
        const clone = new Date(rawValue);
        clone.setHours(0, 0, 0, 0);
        return clone;
      }

      if (typeof rawValue?.toDate === "function") {
        const fromTimestamp = rawValue.toDate();
        if (fromTimestamp instanceof Date && !Number.isNaN(fromTimestamp)) {
          fromTimestamp.setHours(0, 0, 0, 0);
          return fromTimestamp;
        }
      }

      if (typeof rawValue === "number") {
        const jsTimestamp = (rawValue - 25569) * 86400 * 1000;
        const jsDate = new Date(jsTimestamp);
        if (!Number.isNaN(jsDate)) {
          const local = new Date(
            jsDate.getUTCFullYear(),
            jsDate.getUTCMonth(),
            jsDate.getUTCDate()
          );
          local.setHours(0, 0, 0, 0);
          return local;
        }
      }

      const parsed = new Date(rawValue);
      if (!Number.isNaN(parsed)) {
        parsed.setHours(0, 0, 0, 0);
        return parsed;
      }

      return null;
    };

    const totalsByDate = new Map();

    doctorRows.forEach((doctorRow) => {
      const fullRows = Array.isArray(doctorRow?.fullRows)
        ? doctorRow.fullRows
        : [];

      fullRows.forEach((visitRow) => {
        const visitDateRaw = visitRow?.["Visit Date Time"];
        const normalisedDate = normaliseDate(visitDateRaw);
        if (!normalisedDate) return;

        const payableAmount =
          Number(visitRow?.["sDisPayable"] || 0) +
          (visitRow?.["approved"] === true
            ? Number(visitRow?.["userSDis"] || 0)
            : 0) -
          (visitRow?.["paid approved"] === true
            ? Number(visitRow?.["approvedPaymentAmount"] || 0)
            : 0);

        if (payableAmount <= 0) return;

        const isoKey = normalisedDate.toISOString();
        totalsByDate.set(
          isoKey,
          (totalsByDate.get(isoKey) || 0) + payableAmount
        );
      });
    });

    return Array.from(totalsByDate.entries())
      .map(([isoKey, amount]) => {
        const jsDate = new Date(isoKey);
        return {
          dateKey: isoKey,
          dateLabel: jsDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
          }),
          fullDateLabel: jsDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          }),
          amount: Math.round(amount),
        };
      })
      .sort((a, b) => new Date(a.dateKey) - new Date(b.dateKey))
      .slice(-7);
  }, [modalData?.payable]);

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
    autoFitColumns(worksheet, processedData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `MedLedger_${sheetName}.xlsx`);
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

  const Card = ({
    title,
    subtitle,
    value,
    onClick,
    valueClassName = "text-slate-900",
    icon: Icon,
    iconBg = "bg-slate-100 text-slate-700",
    accentBorder = "hover:border-indigo-300",
  }) => {
    const numericValue =
      typeof value === "number"
        ? value
        : parseFloat(value?.toString().replace(/[^\d.-]/g, "") || 0) || 0;
    const handleCardClick = () => {
      if (typeof onClick === "function") {
        onClick();
      }
    };

    return (
      <div
        className={`brand-card brand-card-hover p-5 cursor-pointer group flex flex-col justify-between ${accentBorder}`}
        onClick={handleCardClick}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {title}
            </div>
            {subtitle && (
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                {subtitle}
              </div>
            )}
          </div>
          {Icon && (
            <div className={`h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
              <Icon className="h-4 w-4" />
            </div>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-2">
          <div className={`text-2xl xl:text-[26px] font-bold tracking-tight tabular-nums leading-none ${valueClassName}`}>
            {numericValue < 0 ? "-" : ""}₹{Math.abs(numericValue).toLocaleString("en-IN")}
          </div>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 opacity-70 group-hover:opacity-100 transition whitespace-nowrap">
            Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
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
      autoFitColumns(ws, paidData);
      XLSX.utils.book_append_sheet(workbook, ws, "Collection from patient");
    }

    // 2. Paid to Doctor
    const paidToDoctorData = formatDateFields(
      (modalData.paidToDoctor || []).map((row) => row.fullRow)
    );
    if (paidToDoctorData.length) {
      const ws = XLSX.utils.json_to_sheet(paidToDoctorData);
      autoFitColumns(ws, paidToDoctorData);
      XLSX.utils.book_append_sheet(workbook, ws, "Paid to Doctors");
    }

    // 3. Outstanding
    const outstandingData = formatDateFields(
      (modalData.outstanding || []).map((row) => row.fullRow)
    );
    if (outstandingData.length) {
      const ws = XLSX.utils.json_to_sheet(outstandingData);
      autoFitColumns(ws, outstandingData);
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
      autoFitColumns(ws, grossPayableData);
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
      autoFitColumns(ws, overdueData);
      XLSX.utils.book_append_sheet(workbook, ws, "Payable - Overdue");
    }

    // Final download
    XLSX.writeFile(workbook, `MedLedger_Full_Report_${startDate}_to_${endDate}.xlsx`);
  };

  const maxProAmount = topProPaid[0]?.Amount || 1;
  const periodLabel =
    startDate && endDate
      ? `${startDate} → ${endDate}`
      : startDate
      ? `From ${startDate}`
      : endDate
      ? `Until ${endDate}`
      : "Current Month";

  return (
    <div className="space-y-6 pb-10">
      {/* Executive Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-950 text-white p-6 md:p-7 shadow-lg">
        <div
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-indigo-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-indigo-200 mb-3">
              <Calendar className="h-3 w-3" />
              Reporting Period: {periodLabel}
            </div>
            <h1 className="text-2xl md:text-[28px] font-bold tracking-tight leading-tight">
              Executive Overview
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Real-time visibility into patient collections, approved doctor payouts, and payable exposure.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2.5 rounded-xl bg-white/5 border border-white/10 p-3 backdrop-blur-sm">
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
            </div>
            <button
              className="bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 shadow-sm transition"
              onClick={handleDownloadFullReport}
            >
              <Download className="h-3.5 w-3.5" />
              Export Report
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="brand-card px-4 py-3 text-sm text-slate-500 flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
          Loading executive metrics...
        </div>
      )}

      {/* Row 1: 4-Column KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card
          title="Patient Collections"
          subtitle="Net payments received"
          value={totals.paidForTheMonth}
          valueClassName="text-emerald-600"
          icon={Wallet}
          iconBg="bg-emerald-50 text-emerald-600"
          accentBorder="hover:border-emerald-300"
          onClick={() => setActiveCard("paid")}
        />
        <Card
          title="Paid to Doctors"
          subtitle="Approved & disbursed"
          value={totals.paidToDoctor}
          valueClassName="text-slate-900"
          icon={TrendingUp}
          iconBg="bg-indigo-50 text-indigo-600"
          accentBorder="hover:border-indigo-300"
          onClick={() => setActiveCard("paidToDoctor")}
        />
        <Card
          title="Monthly Outstanding"
          subtitle="Open patient balance"
          value={totals.monthlyOutstanding}
          valueClassName="text-amber-600"
          icon={AlertTriangle}
          iconBg="bg-amber-50 text-amber-600"
          accentBorder="hover:border-amber-300"
          onClick={() => setActiveCard("outstanding")}
        />
        <Card
          title="Payable as on Date"
          subtitle="Accrued referral liability"
          value={totals.payableAsOnDate}
          valueClassName="text-rose-600"
          icon={Clock}
          iconBg="bg-rose-50 text-rose-600"
          accentBorder="hover:border-rose-300"
          onClick={() => setActiveCard("payable")}
        />
      </section>

      {/* Row 2: Dedicated Analytics Trend Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div
          className="brand-card p-6 cursor-pointer hover:border-indigo-200 transition"
          onClick={() => setActiveCard("paidToDoctor")}
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Doctor Payout Trend</h3>
              <p className="text-xs text-slate-500 mt-0.5">Last 7 active payment dates</p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
              Disbursed
            </span>
          </div>
          <div className="h-56">
            {paidToDoctorTrend.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={paidToDoctorTrend}
                  margin={{ top: 6, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(79,70,229,0.06)" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 10px 25px -5px rgba(15,23,42,0.1)",
                      fontSize: "12px",
                    }}
                    formatter={(value) => [
                      `₹${Number(value).toLocaleString("en-IN")}`,
                      "Paid to Doctors",
                    ]}
                    labelFormatter={(label) => {
                      const match = paidToDoctorTrend.find((item) => item.dateLabel === label);
                      return match?.fullDateLabel || label;
                    }}
                  />
                  <Bar
                    dataKey="amount"
                    fill="#4f46e5"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No approved payout trend data for this range.
              </div>
            )}
          </div>
        </div>

        <div
          className="brand-card p-6 cursor-pointer hover:border-rose-200 transition"
          onClick={() => setActiveCard("payable")}
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Payable Exposure Trend</h3>
              <p className="text-xs text-slate-500 mt-0.5">Pending doctor accruals by visit date</p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">
              Outstanding
            </span>
          </div>
          <div className="h-56">
            {payableCardTrend.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={payableCardTrend}
                  margin={{ top: 6, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(225,29,72,0.06)" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 10px 25px -5px rgba(15,23,42,0.1)",
                      fontSize: "12px",
                    }}
                    formatter={(value) => [
                      `₹${Number(value).toLocaleString("en-IN")}`,
                      "Payable Amount",
                    ]}
                    labelFormatter={(label) => {
                      const match = payableCardTrend.find((item) => item.dateLabel === label);
                      return match?.fullDateLabel || label;
                    }}
                  />
                  <Bar
                    dataKey="amount"
                    fill="#e11d48"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No payable exposure trend data for this range.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Row 3: Top Performers */}
      <section>
        <div className="flex items-center gap-2.5 mb-4">
          <span className="h-5 w-1 rounded-full bg-indigo-600" />
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Top Performing Doctors &amp; Patients
          </h2>
        </div>
        <TopPatients uploadsData={uploadsData} />
      </section>

      {/* Row 4: Top PRO Paid Leaderboard */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-5 w-1 rounded-full bg-indigo-600" />
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Top PRO Paid Leaderboard
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {topProPaid.length} PRO{topProPaid.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="brand-card overflow-hidden">
          {topProPaid.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">
              No PRO payment data available for the selected range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-20">
                      Rank
                    </th>
                    <th className="px-6 py-3.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      PRO Name
                    </th>
                    <th className="px-6 py-3.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-64">
                      Relative Share
                    </th>
                    <th className="px-6 py-3.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Total Amount Paid
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {topProPaid.map((pro, index) => {
                    const pct = Math.max(4, Math.round((pro.Amount / maxProAmount) * 100));
                    return (
                      <tr
                        key={pro.id}
                        className="hover:bg-indigo-50/40 transition-colors"
                      >
                        <td className="px-6 py-3.5 whitespace-nowrap text-sm">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                              index === 0
                                ? "bg-amber-100 text-amber-800 ring-1 ring-amber-200"
                                : index === 1
                                ? "bg-slate-200 text-slate-800"
                                : index === 2
                                ? "bg-orange-100 text-orange-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {index + 1}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-800">
                          {pro.Name}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap text-sm text-right font-bold tabular-nums text-slate-900">
                          ₹{pro.Amount.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Modal */}
      {activeCard && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="brand-card w-full max-w-5xl max-h-[82vh] shadow-2xl p-6 relative overflow-y-auto">
            <button
              className="absolute top-4 right-4 h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              onClick={() => setActiveCard(null)}
            >
              <CloseIcon fontSize="small" />
            </button>

            <div className="flex flex-wrap justify-between items-center gap-3 mb-5 pr-10">
              <h2 className="text-lg font-bold text-slate-900 capitalize tracking-tight">
                {activeCard.replace(/([A-Z])/g, " $1").replace(/_/g, " ")} Details
              </h2>
              <button
                className="brand-btn-secondary px-3.5 py-1.5 text-xs"
                onClick={() => {
                  let dataToDownload = [];

                  if (activeCard === "payable") {
                    const currentTabData =
                      payableTab === "gross"
                        ? modalData.grossPayableReport
                        : modalData.overdueReport;

                    dataToDownload = currentTabData.flatMap(
                      (doctor) =>
                        modalData.payable.find(
                          (p) => p.doctorName === doctor.doctorName
                        )?.fullRows || []
                    );
                  } else {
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
              <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 mb-5">
                <button
                  onClick={() => setPayableTab("gross")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    payableTab === "gross"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Gross Payable Report
                </button>
                <button
                  onClick={() => setPayableTab("overdue")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    payableTab === "overdue"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Overdue Report
                </button>
              </div>
            )}

            {/* Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {activeCard === "payable" && payableTab === "gross" && (
                    <>
                      <th className="px-4 py-3 text-left">Doctor Name</th>
                      <th className="px-4 py-3 text-right">Payable Amount</th>
                      <th className="px-4 py-3 text-right">Due Today</th>
                      <th className="px-4 py-3 text-right">Due in 7 Days</th>
                      <th className="px-4 py-3 text-right">Due Post 7 Days</th>
                    </>
                  )}
                  {activeCard === "payable" && payableTab === "overdue" && (
                    <>
                      <th className="px-4 py-3 text-left">Doctor Name</th>
                      <th className="px-4 py-3 text-right">Payable Amount</th>
                      <th className="px-4 py-3 text-right">Overdue &lt; 7 Days</th>
                      <th className="px-4 py-3 text-right">Overdue 7–15 Days</th>
                      <th className="px-4 py-3 text-right">Overdue ≥ 15 Days</th>
                    </>
                  )}

                  {activeCard === "paid" && (
                    <>
                      <th className="px-4 py-3 text-left">Visit ID</th>
                      <th className="px-4 py-3 text-left">Visit Date</th>
                      <th className="px-4 py-3 text-left">Patient Name</th>
                      <th className="px-4 py-3 text-right">Payment Received</th>
                    </>
                  )}

                  {activeCard === "outstanding" && (
                    <>
                      <th className="px-4 py-3 text-left">Visit ID</th>
                      <th className="px-4 py-3 text-left">Visit Date</th>
                      <th className="px-4 py-3 text-left">Patient Name</th>
                      <th className="px-4 py-3 text-right">Payment Received</th>
                      <th className="px-4 py-3 text-right">Balance</th>
                    </>
                  )}

                  {activeCard === "paidToDoctor" && (
                    <>
                      <th className="px-4 py-3 text-left">Patient Name</th>
                      <th className="px-4 py-3 text-left">Visit Date</th>
                      <th className="px-4 py-3 text-left">Doctor Name</th>
                      <th className="px-4 py-3 text-right">Paid Amount</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {activeCard === "payable"
                  ? (modalData?.payableTabs?.[payableTab] || [])
                      .sort((a, b) => b.payableAmount - a.payableAmount)
                      .filter((_, index) =>
                        payableTab === "gross"
                          ? showAllGross || index < 5
                          : showAllOverdue || index < 5
                      )
                      .map((row, index) => (
                        <tr key={index} className="hover:bg-indigo-50/40 transition-colors">
                          <td className="px-4 py-3 font-semibold text-slate-900">{row.doctorName}</td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                            ₹{row.payableAmount.toLocaleString("en-IN")}
                          </td>
                          {payableTab === "gross" && (
                            <>
                              <td className="px-4 py-3 text-right tabular-nums">
                                ₹{row.dueToday.toLocaleString("en-IN")}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums">
                                ₹{row.dueIn7Days.toLocaleString("en-IN")}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums">
                                ₹{row.duePost7Days.toLocaleString("en-IN")}
                              </td>
                            </>
                          )}
                          {payableTab === "overdue" && (
                            <>
                              <td className="px-4 py-3 text-right tabular-nums text-amber-700">
                                ₹{row.overdueLt7Days.toLocaleString("en-IN")}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-orange-700">
                                ₹{row.overdue7to15Days.toLocaleString("en-IN")}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums text-rose-700 font-semibold">
                                ₹{row.overdueGte15Days.toLocaleString("en-IN")}
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                  : (modalData[activeCard] || []).map((row, index) => (
                      <tr key={index} className="hover:bg-indigo-50/40 transition-colors">
                        {activeCard === "paid" && (
                          <>
                            <td className="px-4 py-3 font-medium text-slate-900">{row.visitId}</td>
                            <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                              ₹{row.totalPayment.toLocaleString("en-IN")}
                            </td>
                          </>
                        )}

                        {activeCard === "outstanding" && (
                          <>
                            <td className="px-4 py-3 font-medium text-slate-900">{row.visitId}</td>
                            <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              ₹{row.totalPayment.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-amber-700">
                              ₹{row.balanceAmount.toLocaleString("en-IN")}
                            </td>
                          </>
                        )}

                        {activeCard === "paidToDoctor" && (
                          <>
                            <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                            <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                              {formatDate(row.visitDate)}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {row.doctorName || "—"}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                              ₹{row.approvedPaymentAmount.toLocaleString("en-IN")}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
              </tbody>
            </table>
            </div>

            {/* Show All/Less Toggle */}
            {activeCard === "payable" &&
              (modalData?.payableTabs?.[payableTab]?.length || 0) > 5 && (
                <div className="text-center pt-4">
                  <button
                    onClick={() =>
                      payableTab === "gross"
                        ? setShowAllGross(!showAllGross)
                        : setShowAllOverdue(!showAllOverdue)
                    }
                    className="brand-btn-secondary px-4 py-1.5 text-xs"
                  >
                    {payableTab === "gross"
                      ? showAllGross
                        ? "Show Less"
                        : "Show All Doctors"
                      : showAllOverdue
                      ? "Show Less"
                      : "Show All Doctors"}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
