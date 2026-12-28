// Branded executive clinical PDF generators for CareFlow HIS (by askmesolutions.com)
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const fmtInr = (n) =>
  `Rs. ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function drawBrandHeader(doc, docType, refCode) {
  // Deep slate letterhead
  doc.setFillColor(11, 18, 32); // #0b1220
  doc.rect(0, 0, 210, 28, 'F');
  // Teal accent rule
  doc.setFillColor(13, 148, 136); // #0d9488
  doc.rect(0, 28, 210, 2.2, 'F');

  // Monogram mark
  doc.setFillColor(13, 148, 136);
  doc.roundedRect(14, 7, 12, 12, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CF', 20, 15, { align: 'center' });

  // Hospital title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CareFlow Multi-Specialty Hospital', 30, 12.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text('D-9, Sector-3, Noida, UP - 201301  |  +91 9111900007  |  info@askmesolutions.com', 30, 18.5);
  doc.text('CareFlow HIS Clinical Suite', 30, 23);

  // Right document type & ID
  doc.setTextColor(45, 212, 191);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(docType, 196, 12.5, { align: 'right' });
  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(String(refCode || ''), 196, 18.5, { align: 'right' });
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text(`Printed: ${new Date().toLocaleDateString('en-IN')}`, 196, 23, { align: 'right' });
}

function drawMetaCard(doc, leftItems, rightItems, startY = 36) {
  const rows = Math.max(leftItems.length, rightItems.length);
  const height = 8 + rows * 6.5;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, startY, 182, height, 2, 2, 'FD');

  doc.setFontSize(8.8);
  leftItems.forEach(([label, val], idx) => {
    const y = startY + 7 + idx * 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 19, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(val || '—'), 48, y);
  });

  rightItems.forEach(([label, val], idx) => {
    const y = startY + 7 + idx * 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 115, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(val || '—'), 145, y);
  });

  return startY + height + 6;
}

function drawFootersAllPages(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, h - 15, 196, h - 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Computer-generated clinical document • CareFlow HIS by askmesolutions.com',
      14,
      h - 9.5
    );
    doc.text(`Page ${i} of ${pageCount}`, 196, h - 9.5, { align: 'right' });
  }
}

export function downloadPatientInvoicePDF(inv) {
  const doc = new jsPDF();
  drawBrandHeader(doc, 'PATIENT INVOICE', inv.invoiceId || '');

  const tableStartY = drawMetaCard(
    doc,
    [
      ['Patient Name', `${inv.patientName || '—'}`],
      ['UHID', inv.patientUhid || '—'],
      ['Referring Dr.', inv.referringDoctor || 'SELF'],
    ],
    [
      ['Invoice Date', inv.date || new Date().toISOString().split('T')[0]],
      ['Payment Mode', inv.paymentMode || 'Cash'],
      ['Status', inv.status || 'Paid'],
    ]
  );

  const rows = (inv.items || []).map((it, i) => [
    i + 1,
    it.name || '—',
    it.category || '—',
    it.qty || 1,
    fmtInr(it.price),
    fmtInr(Number(it.qty || 1) * Number(it.price || 0)),
  ]);

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: 14, right: 14 },
    head: [['#', 'Service / Procedure', 'Category', 'Qty', 'Unit Price', 'Amount']],
    body: rows.length ? rows : [[1, 'Hospital Services', 'General', 1, fmtInr(inv.subtotal), fmtInr(inv.subtotal)]],
    theme: 'striped',
    styles: { fontSize: 8.8, cellPadding: 3.5, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.1 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      3: { halign: 'center', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 28 },
      5: { halign: 'right', cellWidth: 30 },
    },
  });

  // Right-aligned totals box
  const boxY = Math.min(doc.lastAutoTable.finalY + 8, 230);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(122, boxY, 74, 42, 2, 2, 'FD');

  doc.setFontSize(8.8);
  const drawTotalLine = (label, value, y, bold = false, color = [15, 23, 42]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...color);
    doc.text(label, 127, y);
    doc.text(value, 191, y, { align: 'right' });
  };

  drawTotalLine('Subtotal', fmtInr(inv.subtotal), boxY + 7);
  drawTotalLine('Discount', `- ${fmtInr(inv.discount)}`, boxY + 13);
  drawTotalLine('GST / Tax', fmtInr(inv.gst), boxY + 19);
  doc.setDrawColor(203, 213, 225);
  doc.line(127, boxY + 22.5, 191, boxY + 22.5);
  drawTotalLine('Net Total', fmtInr(inv.netTotal), boxY + 28, true, [15, 23, 42]);
  drawTotalLine('Amount Paid', fmtInr(inv.paidAmount), boxY + 34, true, [5, 150, 105]);
  drawTotalLine('Balance Due', fmtInr(inv.balance), boxY + 39.5, true, [217, 119, 6]);

  // Authorized signatory on left
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text('Thank you for choosing CareFlow Hospital.', 14, boxY + 10);
  doc.text('Please retain this receipt for insurance/TPA claims.', 14, boxY + 15.5);
  doc.setDrawColor(148, 163, 184);
  doc.line(14, boxY + 34, 68, boxY + 34);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Billing Desk / Authorized Signatory', 14, boxY + 39);

  drawFootersAllPages(doc);
  doc.save(`CareFlow_Invoice_${inv.invoiceId || 'receipt'}.pdf`);
}

export function downloadLabReportPDF(order) {
  const doc = new jsPDF();
  drawBrandHeader(doc, 'DIAGNOSTIC REPORT', order.orderId || '');

  const nextY = drawMetaCard(
    doc,
    [
      ['Patient Name', order.patientName || '—'],
      ['UHID', order.patientUhid || '—'],
      ['Referring Dr.', order.doctorName || '—'],
    ],
    [
      ['Order Date', order.orderedAt || '—'],
      ['Category', order.category || 'Diagnostic'],
      ['Priority', order.priority || 'Routine'],
    ]
  );

  // Highlighted test header bar
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(14, nextY, 182, 13, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 118, 110);
  doc.text(`${order.testName || 'Diagnostic Investigation'}`, 19, nextY + 8.5);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Status: ${order.status || 'Ordered'}`, 191, nextY + 8.2, { align: 'right' });

  // Findings container
  const bodyY = nextY + 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('CLINICAL FINDINGS / IMPRESSION', 14, bodyY);
  doc.setDrawColor(203, 213, 225);
  doc.line(14, bodyY + 2.5, 196, bodyY + 2.5);

  const lines = doc.splitTextToSize(
    order.result || 'Pending final pathologist / radiologist verification.',
    174
  );
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  const contentH = Math.max(46, lines.length * 5.8 + 16);
  doc.roundedRect(14, bodyY + 6, 182, contentH, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(lines, 19, bodyY + 14);

  // Signatory block
  const sigY = Math.max(bodyY + contentH + 26, 155);
  doc.setDrawColor(148, 163, 184);
  doc.line(134, sigY, 196, sigY);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Authorized Signatory', 165, sigY + 5.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Consultant Radiologist / Pathologist', 165, sigY + 10.5, { align: 'center' });

  drawFootersAllPages(doc);
  doc.save(`CareFlow_Report_${order.orderId || 'lab'}.pdf`);
}

export function downloadPrescriptionPDF(rx) {
  const doc = new jsPDF();
  drawBrandHeader(doc, 'E-PRESCRIPTION', rx.rxId || '');

  const nextY = drawMetaCard(
    doc,
    [
      ['Patient Name', rx.patientName || '—'],
      ['UHID', rx.patientUhid || '—'],
    ],
    [
      ['Date', rx.date || '—'],
      ['Consultant', rx.doctorName || '—'],
    ]
  );

  // Clinical summary box
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(14, nextY, 182, 18, 2, 2, 'FD');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('Chief Complaints:', 19, nextY + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(String(rx.complaints || '—'), 52, nextY + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text('Diagnosis:', 19, nextY + 13.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(String(rx.diagnosis || '—'), 52, nextY + 13.5);

  // Rx symbol
  const rxY = nextY + 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(13, 148, 136);
  doc.text('Rx', 14, rxY);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Prescribed Medications', 24, rxY - 0.5);

  const medRows = (rx.medicines || []).map((m, i) => [
    i + 1,
    m.name || '—',
    m.dosage || '1 Tab',
    m.frequency || '1-0-1',
    m.duration || '5 days',
  ]);

  autoTable(doc, {
    startY: rxY + 4,
    margin: { left: 14, right: 14 },
    head: [['#', 'Medicine Name', 'Dosage', 'Frequency', 'Duration']],
    body: medRows.length ? medRows : [['—', 'No medicines prescribed', '—', '—', '—']],
    theme: 'striped',
    styles: { fontSize: 9, cellPadding: 3.5, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.1 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 28 },
      3: { halign: 'center', cellWidth: 28 },
      4: { halign: 'center', cellWidth: 28 },
    },
  });

  let y = doc.lastAutoTable.finalY + 10;
  if ((rx.tests || []).length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Advised Investigations:', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const tLines = doc.splitTextToSize(rx.tests.join(', '), 182);
    doc.text(tLines, 14, y + 6);
    y += 8 + tLines.length * 5;
  }

  if (rx.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Advice / Special Notes:', 14, y + 2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const nLines = doc.splitTextToSize(rx.notes, 182);
    doc.text(nLines, 14, y + 8);
    y += 10 + nLines.length * 5;
  }

  if (rx.followUpDate) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, y + 2, 72, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(13, 148, 136);
    doc.text(`Follow-up Date: ${rx.followUpDate}`, 19, y + 8.5);
  }

  // Doctor signature
  const sigY = Math.max(y + 28, 210);
  doc.setDrawColor(148, 163, 184);
  doc.line(134, sigY, 196, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(String(rx.doctorName || 'Consulting Doctor'), 165, sigY + 5.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('CareFlow Multi-Specialty Hospital', 165, sigY + 10, { align: 'center' });

  drawFootersAllPages(doc);
  doc.save(`CareFlow_Rx_${rx.rxId || 'prescription'}.pdf`);
}
