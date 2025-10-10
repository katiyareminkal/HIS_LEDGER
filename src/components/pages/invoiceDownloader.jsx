import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable'; // ensure this is installed

export const generateReferralInvoicePDF = (savedDocs, invoiceMeta) => {
  const docPDF = new jsPDF();
  const lightGray = [230, 230, 230];

  // Header
  docPDF.setFillColor(0, 0, 0);
  docPDF.rect(0, 0, 210, 20, 'F');
  docPDF.setTextColor(255, 255, 255);
  docPDF.setFontSize(16);
  docPDF.text('Referral Invoice', 105, 12, { align: 'center' });

  // Invoice Details
  const date = new Date().toLocaleDateString();
  const doctorNameFromTable = savedDocs?.[0]?.Doctor || '-';
  const infoFields = [
    ['Doctor Name:', doctorNameFromTable],
    ['PRO:', invoiceMeta?.PRO || savedDocs?.[0]?.PRO || '-'],
    ["Confirmation Date:", date],
    ['Amount Paid:', savedDocs.reduce((sum, doc) => sum + (doc['paidAmount'] || 0), 0)],
    ['Payment Approved By:', savedDocs?.[0]?.['paidapprovedbyname'] || '-'],
    ['Payment Approved At:', savedDocs?.[0]?.['paid approved at']?.toDate?.().toLocaleString() || '-'],
  ];

  docPDF.setFillColor(...lightGray);
  docPDF.rect(0, 22, 210, 10, 'F');
  docPDF.setTextColor(0, 0, 0);
  docPDF.setFontSize(12);
  docPDF.setFont('helvetica', 'bold');
  docPDF.text('INVOICE DETAILS', 105, 29, { align: 'center' });

  let currentY = 40;
  docPDF.setFontSize(10);
  infoFields.forEach(([label, value]) => {
    docPDF.setFont('helvetica', 'bold');
    docPDF.text(label, 14, currentY);
    docPDF.setFont('helvetica', 'normal');
    docPDF.text(String(value), 80, currentY);
    currentY += 6;
  });

  // Table headers
  const tableHeaders = [[
    'Sr.No', 'Visit Date Time', 'Patient Name', 'Billable Items',
    'Price', 'Dis', 'Net', 
    'Payable Amt', 'Balance Amount', 'Paid Amount', 'Approved'
  ]];

  // Table rows
  const tableData = savedDocs.map((doc, i) => {
  const payableAmt = doc['paid approved']
    ? (doc.userSDis || 0) + (doc.sDisPayable || 0)
    : doc.sDisPayable || 0;

  const paidAmount = doc['paid approved'] ? doc.paidAmount || 0 : 0;
  const balanceAmount = payableAmt - paidAmount;

  const formattedDate = doc['Visit Date Time']
    ? new Date((doc['Visit Date Time'] - 25569) * 86400 * 1000).toLocaleString()
    : '-';

  return [
    i + 1,
    formattedDate,
    doc['Patient Name'] || '-',
    doc['Billable Items'] || '-',
    doc['Total Price'] || 0,
    doc['Total Discount Amount'] || 0,
    doc['Total Net Price'] || 0,
    payableAmt,
    balanceAmount,
    doc['paidAmount'] || 0,
    doc['paid approved'] ? 'Yes' : 'No'
  ];
});


  autoTable(docPDF, {
    startY: currentY + 5,
    margin: { left: 0, right: 0 }, // ✅ Add space to left and right
    head: tableHeaders,
    body: tableData,
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [200, 200, 200],
      textColor: 0,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 12 },
      1: { cellWidth: 30 },
      2: { cellWidth: 28 },
      3: { cellWidth: 28 },
      4: { cellWidth: 15 },
      5: { cellWidth: 12 },
      6: { cellWidth: 15 },
      7: { cellWidth: 18 },
      8: { cellWidth: 18 },
      9: { cellWidth: 18 },
      10: { cellWidth: 18 },
    },
    didDrawPage: (data) => {
      // Add "Thank You" only at the end of the last page
      if (data.pageNumber === docPDF.internal.getNumberOfPages()) {
        const pageHeight = docPDF.internal.pageSize.getHeight();
        const footerHeight = 10;

        docPDF.setFillColor(0, 0, 0);
        docPDF.rect(0, pageHeight - footerHeight, 210, footerHeight, 'F');

        docPDF.setTextColor(255, 255, 255);
        docPDF.setFontSize(12);
        docPDF.setFont('helvetica', 'bold');
        docPDF.text('Thank You', 105, pageHeight - 3, { align: 'center' });
      }
    }
  });

  docPDF.save(`Referral_Invoice_${savedDocs?.[0]?.id || 'unnamed'}.pdf`);
};




const InvoiceDownloader = ({ savedDocs = [], downloadReady = false }) => {
    const handleDownload = () => {
        if (savedDocs?.length > 0) {
            generateReferralInvoicePDF(savedDocs, savedDocs[0]); // assuming meta comes from the first doc
        }
    };

    return (
        <button
            onClick={handleDownload}
            disabled={!downloadReady}
            className={`px-3 py-1 rounded text-sm transition  right-4 top-2
        ${downloadReady ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
        >
            Download Invoice
        </button>
    );
};

export default InvoiceDownloader;
