// Automatic live bridge between CareFlow HIS and RefCalc RRCP.
// Keeps DoctorMaster, specialDiscountMaster, and uploads automatically synced
// without manual Excel exports/imports. Idempotent & safe to call on mount or write.
import { readCollection, writeCollection } from './store';
import { logActivity } from './auditLog';

function cleanName(name) {
  return String(name || '')
    .replace(/DR\.?\s*/i, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function toExcelSerial(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const ms = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
  return ms / (86400 * 1000) + 25569;
}

export function syncSingleInvoiceToRrcp(inv) {
  if (!inv || !inv.invoiceId) return false;
  const uploads = readCollection('uploads');
  const invoices = readCollection('his_invoices');
  const doctors = readCollection('DoctorMaster');
  const discounts = readCollection('specialDiscountMaster');

  // 1. Ensure referring doctor exists in DoctorMaster
  const refDoc = (inv.referringDoctor || '').trim();
  if (refDoc && refDoc.toUpperCase() !== 'SELF') {
    const cleanRef = cleanName(refDoc);
    const exists = Object.values(doctors).some(
      (d) => cleanName(d['DR.NAME'] || d['DR.NAME  ']) === cleanRef
    );
    if (!exists && cleanRef) {
      const drId = `dr_his_${Date.now().toString(36).slice(-4)}`;
      doctors[drId] = {
        UniqueId: drId,
        'DR.NAME': refDoc.toUpperCase(),
        'HOSPITAL NAME': 'CareFlow HIS',
        'PRESENT PRO': 'Rahul Sharma',
        'INCENTIVE GROUP': 'A',
        'INCENTIVE CYCLE': '7',
        CONFIRMATION: 'yes',
        VERIFIED: 'yes',
        beneficiaryName: refDoc.toUpperCase(),
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        upiId: '',
        panNumber: '',
        tdsPct: '10',
        status: 'Active',
        require_approval: false,
        source: 'HIS_AUTO',
      };
      writeCollection('DoctorMaster', doctors);
    }
  }

  // 2. Ensure invoice items exist in specialDiscountMaster
  let discountDirty = false;
  (inv.items || []).forEach((it) => {
    const name = String(it.name || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    const exists = Object.values(discounts).some(
      (d) => String(d.Name || '').trim().toLowerCase() === key
    );
    if (!exists) {
      const price = Number(it.price || 0);
      const id = `HIS_${name.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase().slice(0, 12)}`;
      discounts[id] = {
        UniqueId: id,
        Modalties: it.category || 'HIS',
        Name: name,
        'Unit Price': String(price),
        'MAXIMUM S. DISCOUNT PRICE': String(Math.round(price * 0.25)),
        'Group A (NO S. DISCOUNT FULL BILLING)': String(Math.round(price * 0.2)),
        'Group B (NO S. DISCOUNT - MINIMUM DISCOUNT)': String(Math.round(price * 0.15)),
        'Group C (NO S. DISCOUNT - MAXIMUM DISCOUNT)': String(Math.round(price * 0.1)),
        status: 'Active',
        require_approval: false,
        source: 'HIS_AUTO',
      };
      discountDirty = true;
    }
  });
  if (discountDirty) writeCollection('specialDiscountMaster', discounts);

  // 3. Upsert invoice into uploads if not already present (never overwrite approved payouts)
  if (!uploads[inv.invoiceId]) {
    const items = inv.items || [];
    const billableNames = items.map((i) => i.name).filter(Boolean).join(', ');
    uploads[inv.invoiceId] = {
      '#': Object.keys(uploads).length + 1,
      'Visit ID': inv.invoiceId,
      originalVisitId: inv.invoiceId,
      'Visit Date Time': toExcelSerial(inv.date),
      'Patient ID': inv.patientUhid || '',
      'Patient Name': inv.patientName || '',
      'Referring Doctor': inv.referringDoctor || 'SELF',
      'Billable Items': billableNames,
      '# billable items': items.length || 1,
      'Visit Description': billableNames,
      'Receipt Status': inv.status === 'Paid' ? 'Paid' : 'Unpaid',
      'Total Price': Number(inv.subtotal || 0),
      'Total Discount Amount': Number(inv.discount || 0),
      'Total Net Price': Number(inv.netTotal || 0),
      Net: Number(inv.paidAmount || 0),
      'Balance Amount': Number(inv.balance || 0),
      uploadedAt: new Date().toISOString(),
      source: 'HIS_AUTO',
    };
    writeCollection('uploads', uploads);
  }

  // 4. Mark HIS invoice as synced
  if (invoices[inv.invoiceId] && !invoices[inv.invoiceId].syncedToRrcp) {
    invoices[inv.invoiceId].syncedToRrcp = true;
    writeCollection('his_invoices', invoices);
  }

  return true;
}

export function syncAllHisToRrcp() {
  const hisStaff = readCollection('his_staff');
  const hisInvoices = readCollection('his_invoices');
  const hisLabs = readCollection('his_lab_orders');
  const doctors = readCollection('DoctorMaster');
  const discounts = readCollection('specialDiscountMaster');
  const uploads = readCollection('uploads');

  let doctorsAdded = 0;
  let itemsAdded = 0;
  let invoicesSynced = 0;

  // 1. Auto-sync HIS Doctors -> DoctorMaster
  Object.values(hisStaff).forEach((s) => {
    const clean = cleanName(s.name);
    if (!clean) return;
    const exists = Object.values(doctors).some(
      (d) => cleanName(d['DR.NAME'] || d['DR.NAME  ']) === clean
    );
    if (!exists) {
      const id = `dr_${s.staffId || Date.now().toString(36).slice(-4)}`;
      doctors[id] = {
        UniqueId: id,
        'DR.NAME': s.name.toUpperCase(),
        'HOSPITAL NAME': 'CareFlow HIS',
        'CONTACT NO': s.phone || '',
        'PRESENT PRO': 'Rahul Sharma',
        'OLD PRO': 'Rahul Sharma',
        'INCENTIVE GROUP': 'A',
        'INCENTIVE CYCLE': '7',
        CONFIRMATION: 'yes',
        VERIFIED: 'yes',
        beneficiaryName: s.name.toUpperCase(),
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        upiId: '',
        panNumber: '',
        tdsPct: '10',
        status: 'Active',
        require_approval: false,
        source: 'HIS_AUTO',
      };
      doctorsAdded++;
    }
  });
  if (doctorsAdded > 0) writeCollection('DoctorMaster', doctors);

  // 2. Auto-sync HIS Lab/Radiology tests AND Invoice line items -> specialDiscountMaster
  const ensureServiceItem = (rawName, category, rawPrice, prefix = 'HIS') => {
    const name = String(rawName || '').trim();
    if (!name) return;
    const exists = Object.values(discounts).some(
      (d) => String(d.Name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (!exists) {
      const price = Number(rawPrice || 0);
      const id = `${prefix}_${name.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase().slice(0, 12)}`;
      discounts[id] = {
        UniqueId: id,
        Modalties: category || 'HIS',
        Name: name,
        'Unit Price': String(price),
        'MAXIMUM S. DISCOUNT PRICE': String(Math.round(price * 0.25)),
        'Group A (NO S. DISCOUNT FULL BILLING)': String(Math.round(price * 0.2)),
        'Group B (NO S. DISCOUNT - MINIMUM DISCOUNT)': String(Math.round(price * 0.15)),
        'Group C (NO S. DISCOUNT - MAXIMUM DISCOUNT)': String(Math.round(price * 0.1)),
        status: 'Active',
        require_approval: false,
        source: 'HIS_AUTO',
      };
      itemsAdded++;
    }
  };

  Object.values(hisLabs).forEach((l) => {
    ensureServiceItem(l.testName, l.category || 'Lab', l.price, 'LAB');
  });
  Object.values(hisInvoices).forEach((inv) => {
    (inv.items || []).forEach((it) => {
      ensureServiceItem(it.name, it.category || 'HIS', it.price, 'HIS');
    });
  });
  if (itemsAdded > 0) writeCollection('specialDiscountMaster', discounts);

  // 3. Auto-sync HIS Invoices -> RRCP uploads (using doc key fallback if invoiceId missing)
  let invoicesDirty = false;
  Object.entries(hisInvoices).forEach(([docId, inv]) => {
    const invId = inv?.invoiceId || docId;
    if (!invId) return;
    if (!uploads[invId]) {
      const items = inv.items || [];
      const billableNames = items.map((i) => i.name).filter(Boolean).join(', ');
      uploads[invId] = {
        '#': Object.keys(uploads).length + 1,
        'Visit ID': invId,
        originalVisitId: invId,
        'Visit Date Time': toExcelSerial(inv.date),
        'Patient ID': inv.patientUhid || '',
        'Patient Name': inv.patientName || '',
        'Referring Doctor': inv.referringDoctor || 'SELF',
        'Billable Items': billableNames,
        '# billable items': items.length || 1,
        'Visit Description': billableNames,
        'Receipt Status': inv.status === 'Paid' ? 'Paid' : 'Unpaid',
        'Total Price': Number(inv.subtotal || 0),
        'Total Discount Amount': Number(inv.discount || 0),
        'Total Net Price': Number(inv.netTotal || 0),
        Net: Number(inv.paidAmount || 0),
        'Balance Amount': Number(inv.balance || 0),
        uploadedAt: new Date().toISOString(),
        source: 'HIS_AUTO',
      };
      invoicesSynced++;
    }
    if (!inv.syncedToRrcp) {
      hisInvoices[docId].syncedToRrcp = true;
      invoicesDirty = true;
    }
  });
  if (invoicesSynced > 0) writeCollection('uploads', uploads);
  if (invoicesDirty) writeCollection('his_invoices', hisInvoices);

  if (doctorsAdded > 0 || itemsAdded > 0 || invoicesSynced > 0) {
    logActivity({
      module: 'RRCP',
      action: 'Auto-Synced from HIS',
      target: 'HIS ↔ RRCP',
      details: `Added ${doctorsAdded} doctors, ${itemsAdded} services, ${invoicesSynced} invoices automatically`,
    });
  }

  return {
    doctorsAdded,
    itemsAdded,
    invoicesSynced,
    totalHisInvoices: Object.keys(hisInvoices).length,
    totalUploads: Object.keys(uploads).length,
    syncedAt: new Date().toISOString(),
  };
}
