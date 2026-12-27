import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const fmtInr = (n) =>
  `Rs. ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const generateReferralInvoicePDF = (savedDocs, invoiceMeta) => {
  if (!savedDocs || savedDocs.length === 0) return;
  const docPDF = new jsPDF({ orientation: 'landscape' }); // Wider layout so all 11 columns fit cleanly!
  const pageW = docPDF.internal.pageSize.getWidth();
  const pageH = docPDF.internal.pageSize.getHeight();

  // Executive header band
  docPDF.setFillColor(11, 18, 32); // #0b1220
  docPDF.rect(0, 0, pageW, 26, 'F');
  docPDF.setFillColor(79, 70, 229); // #4f46e5 MedLedger indigo
  docPDF.rect(0, 26, pageW, 2, 'F');

  // Monogram mark
  docPDF.setFillColor(79, 70, 229);
  docPDF.roundedRect(12, 6.5, 13, 13, 2.5, 2.5, 'F');
  docPDF.setTextColor(255, 255, 255);
  docPDF.setFont('helvetica', 'bold');
  docPDF.setFontSize(10);
  docPDF.text('ML', 18.5, 14.8, { align: 'center' });

  docPDF.setFont('helvetica', 'bold');
  docPDF.setFontSize(14);
  docPDF.text('MedLedger — Partner Settlement Statement', 29, 12.5);
  docPDF.setFont('helvetica', 'normal');
  docPDF.setFontSize(8.2);
  docPDF.setTextColor(203, 213, 225);
  docPDF.text('CareFlow HIS Finance Suite  |  Powered by askmesolutions.com', 29, 18.8);

  const date = new Date().toLocaleDateString('en-IN');
  docPDF.setTextColor(165, 180, 252);
  docPDF.setFont('helvetica', 'bold');
  docPDF.setFontSize(10.5);
  docPDF.text('PAYOUT STATEMENT', pageW - 12, 12.5, { align: 'right' });
  docPDF.setTextColor(226, 232, 240);
  docPDF.setFont('helvetica', 'normal');
  docPDF.setFontSize(8.2);
  docPDF.text(`Statement Date: ${date}`, pageW - 12, 18.8, { align: 'right' });

  // Compute summary totals
  let sumPrice = 0;
  let sumNet = 0;
  let sumPayable = 0;
  let sumPaid = 0;
  let sumBalance = 0;

  const tableData = savedDocs.map((d, i) => {
    const price = Number(d['Total Price'] || 0);
    const dis = Number(d['Total Discount Amount'] || 0);
    const net = Number(d['Total Net Price'] || 0);
    const payableAmt =
      Number(d.sDisPayable || 0) + (d.approved === true ? Number(d.userSDis || 0) : 0);
    const paidAmount = Number(d['approvedPaymentAmount'] || 0);
    const balanceAmount = payableAmt - paidAmount;

    sumPrice += price;
    sumNet += net;
    sumPayable += payableAmt;
    sumPaid += paidAmount;
    sumBalance += balanceAmount;

    const formattedDate =
      typeof d['Visit Date Time'] === 'number'
        ? new Date((d['Visit Date Time'] - 25569) * 86400 * 1000).toLocaleDateString('en-IN')
        : '—';

    return [
      i + 1,
      formattedDate,
      d['Patient Name'] || '—',
      d['Billable Items'] || '—',
      fmtInr(price),
      fmtInr(dis),
      fmtInr(net),
      fmtInr(payableAmt),
      fmtInr(balanceAmount),
      fmtInr(paidAmount),
      d['paid approved'] ? 'Yes' : 'No',
    ];
  });

  // Metadata & KPI strip
  const doctorName = invoiceMeta?.Doctor || savedDocs[0]?.Doctor || savedDocs[0]?.['Referring Doctor'] || '—';
  const proName = invoiceMeta?.PRO || savedDocs[0]?.PRO || '—';
  const approvedBy = savedDocs[0]?.['paidapprovedbyname'] || '—';
  const approvedAtRaw = savedDocs[0]?.['paid approved at'];
  const approvedAt = approvedAtRaw?.toDate?.()?.toLocaleString('en-IN') || '—';

  docPDF.setFillColor(248, 250, 252);
  docPDF.setDrawColor(226, 232, 240);
  docPDF.roundedRect(12, 34, pageW - 24, 20, 2, 2, 'FD');

  docPDF.setFontSize(8.8);
  const drawMeta = (label, val, x, y) => {
    docPDF.setFont('helvetica', 'bold');
    docPDF.setTextColor(71, 85, 105);
    docPDF.text(`${label}:`, x, y);
    docPDF.setFont('helvetica', 'normal');
    docPDF.setTextColor(15, 23, 42);
    docPDF.text(String(val), x + 28, y);
  };

  drawMeta('Doctor', doctorName, 17, 41.5);
  drawMeta('PRO', proName, 17, 48.5);
  drawMeta('Approved By', approvedBy, 112, 41.5);
  drawMeta('Approved At', approvedAt, 112, 48.5);
  drawMeta('Visits', `${savedDocs.length}`, 215, 41.5);
  docPDF.setFont('helvetica', 'bold');
  docPDF.setTextColor(5, 150, 105);
  docPDF.text(`Total Paid: ${fmtInr(sumPaid)}`, pageW - 17, 48.5, { align: 'right' });

  // Executive table
  autoTable(docPDF, {
    startY: 60,
    margin: { left: 12, right: 12, bottom: 18 },
    head: [[
      '#',
      'Visit Date',
      'Patient Name',
      'Billable Items',
      'Price',
      'Disc.',
      'Net',
      'Payable',
      'Balance',
      'Paid',
      'Approved',
    ]],
    body: tableData,
    foot: [[
      '',
      '',
      'TOTALS',
      `${savedDocs.length} visits`,
      fmtInr(sumPrice),
      '',
      fmtInr(sumNet),
      fmtInr(sumPayable),
      fmtInr(sumBalance),
      fmtInr(sumPaid),
      '',
    ]],
    theme: 'striped',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: 255,
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [238, 242, 255],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 22 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right' },
      10: { halign: 'center', cellWidth: 18 },
    },
  });

  // Footer on every page
  const totalPages = docPDF.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    docPDF.setPage(i);
    docPDF.setDrawColor(226, 232, 240);
    docPDF.line(12, pageH - 13, pageW - 12, pageH - 13);
    docPDF.setFont('helvetica', 'normal');
    docPDF.setFontSize(7.8);
    docPDF.setTextColor(100, 116, 139);
    docPDF.text(
      'Confidential financial statement • MedLedger (CareFlow HIS) by askmesolutions.com',
      12,
      pageH - 8
    );
    docPDF.text(`Page ${i} of ${totalPages}`, pageW - 12, pageH - 8, { align: 'right' });
  }

  const safeDocName = String(doctorName).replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30);
  docPDF.save(`MedLedger_Statement_${safeDocName}_${new Date().toISOString().split('T')[0]}.pdf`);
};

const InvoiceDownloader = ({ savedDocs = [], downloadReady = false }) => {
  const handleDownload = () => {
    if (savedDocs?.length > 0) {
      generateReferralInvoicePDF(savedDocs, savedDocs[0]);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={!downloadReady}
      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
        downloadReady
          ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
      }`}
    >
      Download Statement PDF
    </button>
  );
};

export default InvoiceDownloader;
