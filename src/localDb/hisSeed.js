// Seeds comprehensive CareFlow HIS collections in localStorage (idempotent, never wipes RRCP data).
import { readCollection, writeCollection } from './store';
import { ensureLocalAccount } from './auth';

const HIS_SEED_KEY = 'rrcp_local_db_v1:__his_seeded__';

export function seedHisDatabase() {
  // Always ensure department demo accounts exist
  const extraUsers = [
    { uid: 'local-superadmin-001', email: 'superadmin@local.dev', name: 'Super Admin', role: 'Super Admin', contact: '9000000001' },
    { uid: 'local-desk-001', email: 'desk@local.dev', name: 'Front Desk', role: 'Receptionist', contact: '9000000002' },
    { uid: 'local-doctor-001', email: 'doctor@local.dev', name: 'Dr. Anil Kumar', role: 'Doctor', contact: '9000000003' },
    { uid: 'local-lab-001', email: 'lab@local.dev', name: 'Lab Technician', role: 'Lab Tech', contact: '9000000004' },
    { uid: 'local-pharmacy-001', email: 'pharmacy@local.dev', name: 'Pharmacist', role: 'Pharmacist', contact: '9000000005' },
  ];

  const users = readCollection('users');
  let usersDirty = false;

  extraUsers.forEach((u) => {
    ensureLocalAccount({
      uid: u.uid,
      email: u.email,
      password: 'password123',
      displayName: u.name,
    });
    if (!users[u.uid]) {
      users[u.uid] = {
        email: u.email,
        name: u.name,
        contact: u.contact,
        role: u.role,
        status: 'Active',
        permission: ['HIS'],
        createdAt: new Date().toISOString(),
      };
      usersDirty = true;
    }
  });
  if (usersDirty) writeCollection('users', users);

  if (localStorage.getItem(HIS_SEED_KEY) === '1') return;

  const today = new Date().toISOString().split('T')[0];

  // 1. Patients (EMR Registry)
  writeCollection('his_patients', {
    'UHID-1001': {
      uhid: 'UHID-1001',
      name: 'Aarav Patel',
      age: 34,
      gender: 'Male',
      bloodGroup: 'B+',
      phone: '9820011223',
      email: 'aarav.patel@mail.com',
      address: 'Sector 15, Noida',
      emergencyContact: '9820011224 (Spouse)',
      insurance: 'Star Health',
      allergies: 'Penicillin',
      registeredAt: today,
      vitals: { bp: '120/80', pulse: '74 bpm', temp: '98.4°F', spo2: '99%' },
    },
    'UHID-1002': {
      uhid: 'UHID-1002',
      name: 'Meera Nair',
      age: 46,
      gender: 'Female',
      bloodGroup: 'O+',
      phone: '9811122334',
      email: 'meera.nair@mail.com',
      address: 'Indirapuram, Ghaziabad',
      emergencyContact: '9811122335 (Brother)',
      insurance: 'HDFC Ergo',
      allergies: 'None',
      registeredAt: today,
      vitals: { bp: '132/84', pulse: '80 bpm', temp: '98.8°F', spo2: '98%' },
    },
    'UHID-1003': {
      uhid: 'UHID-1003',
      name: 'Rohan Desai',
      age: 58,
      gender: 'Male',
      bloodGroup: 'A+',
      phone: '9899001122',
      email: 'rohan.desai@mail.com',
      address: 'Greater Kailash, Delhi',
      emergencyContact: '9899001123 (Son)',
      insurance: 'Self Pay',
      allergies: 'Sulfa drugs',
      registeredAt: today,
      vitals: { bp: '142/90', pulse: '88 bpm', temp: '99.1°F', spo2: '96%' },
    },
    'UHID-1004': {
      uhid: 'UHID-1004',
      name: 'Ananya Sharma',
      age: 29,
      gender: 'Female',
      bloodGroup: 'AB+',
      phone: '9711223344',
      email: 'ananya.s@mail.com',
      address: 'Vaishali, Ghaziabad',
      emergencyContact: '9711223345 (Mother)',
      insurance: 'Care Health',
      allergies: 'None',
      registeredAt: today,
      vitals: { bp: '116/76', pulse: '70 bpm', temp: '98.2°F', spo2: '99%' },
    },
  });

  // 2. Doctors & Clinical Staff
  writeCollection('his_staff', {
    'DOC-101': {
      staffId: 'DOC-101',
      name: 'Dr. Anil Kumar',
      role: 'Senior Consultant',
      department: 'Cardiology',
      qualification: 'MD, DM (Cardiology)',
      cabin: 'OPD-201',
      timings: '09:00 AM – 02:00 PM',
      fee: 800,
      phone: '9876543210',
      status: 'Available',
    },
    'DOC-102': {
      staffId: 'DOC-102',
      name: 'Dr. Sunita Verma',
      role: 'Consultant',
      department: 'Pulmonology',
      qualification: 'MBBS, MS',
      cabin: 'OPD-104',
      timings: '10:00 AM – 04:00 PM',
      fee: 700,
      phone: '9812345678',
      status: 'In Consultation',
    },
    'DOC-103': {
      staffId: 'DOC-103',
      name: 'Dr. Vishal Jindal',
      role: 'Head of Department',
      department: 'Radiology',
      qualification: 'MD (Radiology)',
      cabin: 'RAD-01',
      timings: '08:30 AM – 05:00 PM',
      fee: 1000,
      phone: '9810098100',
      status: 'Available',
    },
    'DOC-104': {
      staffId: 'DOC-104',
      name: 'Dr. Kavita Rao',
      role: 'Consultant',
      department: 'Neurology',
      qualification: 'MD, DM (Neuro)',
      cabin: 'OPD-305',
      timings: '11:00 AM – 04:00 PM',
      fee: 900,
      phone: '9811981100',
      status: 'On Leave',
    },
  });

  // 3. OPD Appointments / Token Queue
  writeCollection('his_opd', {
    'OPD-001': {
      token: 'T-01',
      patientUhid: 'UHID-1001',
      patientName: 'Aarav Patel',
      doctorName: 'Dr. Anil Kumar',
      department: 'Cardiology',
      date: today,
      slot: '10:00 AM',
      visitType: 'New Visit',
      referringDoctor: 'Dr. Anil Kumar',
      fee: 800,
      status: 'Completed',
    },
    'OPD-002': {
      token: 'T-02',
      patientUhid: 'UHID-1002',
      patientName: 'Meera Nair',
      doctorName: 'Dr. Sunita Verma',
      department: 'Pulmonology',
      date: today,
      slot: '10:30 AM',
      visitType: 'Follow-up',
      referringDoctor: 'Dr. Sunita Verma',
      fee: 700,
      status: 'In Consultation',
    },
    'OPD-003': {
      token: 'T-03',
      patientUhid: 'UHID-1004',
      patientName: 'Ananya Sharma',
      doctorName: 'Dr. Vishal Jindal',
      department: 'Radiology',
      date: today,
      slot: '11:15 AM',
      visitType: 'Walk-in',
      referringDoctor: 'SELF',
      fee: 1000,
      status: 'Waiting',
    },
  });

  // 4. IPD Wards & Beds (visual bed board)
  const beds = {};
  const wardDefs = [
    { ward: 'ICU', prefix: 'ICU', count: 6, rate: 8500 },
    { ward: 'Private', prefix: 'PRV', count: 6, rate: 5500 },
    { ward: 'Semi-Private', prefix: 'SMP', count: 6, rate: 3200 },
    { ward: 'General', prefix: 'GEN', count: 6, rate: 1500 },
  ];
  wardDefs.forEach(({ ward, prefix, count, rate }) => {
    for (let i = 1; i <= count; i++) {
      const id = `${prefix}-${String(i).padStart(2, '0')}`;
      beds[id] = {
        bedId: id,
        ward,
        ratePerDay: rate,
        status: 'Available',
        patientUhid: '',
        patientName: '',
        doctorName: '',
        admittedAt: '',
        diagnosis: '',
      };
    }
  });
  beds['ICU-01'] = {
    ...beds['ICU-01'],
    status: 'Occupied',
    patientUhid: 'UHID-1003',
    patientName: 'Rohan Desai',
    doctorName: 'Dr. Anil Kumar',
    admittedAt: today,
    diagnosis: 'Acute Chest Pain — Observation',
  };
  beds['PRV-02'] = {
    ...beds['PRV-02'],
    status: 'Occupied',
    patientUhid: 'UHID-1002',
    patientName: 'Meera Nair',
    doctorName: 'Dr. Sunita Verma',
    admittedAt: today,
    diagnosis: 'Lower Respiratory Infection',
  };
  beds['SMP-04'] = {
    ...beds['SMP-04'],
    status: 'Cleaning',
  };
  writeCollection('his_beds', beds);

  // 5. Lab & Radiology Orders (LIS/RIS)
  writeCollection('his_lab_orders', {
    'LAB-501': {
      orderId: 'LAB-501',
      patientUhid: 'UHID-1001',
      patientName: 'Aarav Patel',
      doctorName: 'Dr. Anil Kumar',
      category: 'Radiology',
      testName: 'MRI BRAIN',
      orderedAt: today,
      priority: 'Routine',
      price: 6000,
      status: 'Reported',
      result: 'No acute intracranial abnormality detected.',
    },
    'LAB-502': {
      orderId: 'LAB-502',
      patientUhid: 'UHID-1002',
      patientName: 'Meera Nair',
      doctorName: 'Dr. Sunita Verma',
      category: 'Radiology',
      testName: 'CT CHEST',
      orderedAt: today,
      priority: 'Urgent',
      price: 4500,
      status: 'Sample Collected',
      result: '',
    },
    'LAB-503': {
      orderId: 'LAB-503',
      patientUhid: 'UHID-1003',
      patientName: 'Rohan Desai',
      doctorName: 'Dr. Anil Kumar',
      category: 'Pathology',
      testName: 'Complete Blood Count (CBC)',
      orderedAt: today,
      priority: 'STAT',
      price: 650,
      status: 'Ordered',
      result: '',
    },
  });

  // 6. Pharmacy Inventory
  writeCollection('his_pharmacy', {
    'MED-01': { sku: 'MED-01', name: 'Paracetamol 650mg', category: 'Analgesic', batch: 'BT-2026A', expiry: '2027-08', stock: 420, reorderLevel: 100, unitPrice: 3.5 },
    'MED-02': { sku: 'MED-02', name: 'Amoxicillin 500mg', category: 'Antibiotic', batch: 'BT-2026B', expiry: '2027-04', stock: 48, reorderLevel: 80, unitPrice: 12 },
    'MED-03': { sku: 'MED-03', name: 'Pantoprazole 40mg', category: 'Gastro', batch: 'BT-2026C', expiry: '2027-11', stock: 260, reorderLevel: 75, unitPrice: 8 },
    'MED-04': { sku: 'MED-04', name: 'Atorvastatin 10mg', category: 'Cardiac', batch: 'BT-2026D', expiry: '2027-09', stock: 35, reorderLevel: 60, unitPrice: 14 },
    'MED-05': { sku: 'MED-05', name: 'Azithromycin 500mg', category: 'Antibiotic', batch: 'BT-2026E', expiry: '2027-06', stock: 190, reorderLevel: 50, unitPrice: 22 },
  });

  // 7. Hospital Billing / Invoices
  writeCollection('his_invoices', {
    'INV-9001': {
      invoiceId: 'INV-9001',
      date: today,
      patientUhid: 'UHID-1001',
      patientName: 'Aarav Patel',
      referringDoctor: 'Dr. Anil Kumar',
      items: [{ name: 'MRI BRAIN', category: 'Radiology', qty: 1, price: 6000 }],
      subtotal: 6000,
      discount: 300,
      gst: 0,
      netTotal: 5700,
      paidAmount: 5700,
      balance: 0,
      paymentMode: 'UPI',
      status: 'Paid',
      syncedToRrcp: true,
    },
    'INV-9002': {
      invoiceId: 'INV-9002',
      date: today,
      patientUhid: 'UHID-1002',
      patientName: 'Meera Nair',
      referringDoctor: 'Dr. Sunita Verma',
      items: [{ name: 'CT CHEST', category: 'Radiology', qty: 1, price: 4500 }],
      subtotal: 4500,
      discount: 100,
      gst: 0,
      netTotal: 4400,
      paidAmount: 4000,
      balance: 400,
      paymentMode: 'Card',
      status: 'Partial',
      syncedToRrcp: false,
    },
  });

  localStorage.setItem(HIS_SEED_KEY, '1');
}
