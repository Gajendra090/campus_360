const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: __dirname + '/.env' });
const User = require('./models/User');
const FeePayment = require('./models/FeePayment');

async function testFeeSuite() {
  console.log('--- Testing Phase 2: Fee Management & Accounting Suite ---');
  await mongoose.connect(process.env.MONGODB_URI);

  const student = await User.findOne({ role: 'student' });
  const accountant = await User.findOne({ role: 'accountant' });

  if (!student || !accountant) {
    console.error('❌ Missing prerequisite test users');
    process.exit(1);
  }

  // Clear previous test records for clean testing
  await FeePayment.deleteMany({ student: student._id });

  const studentToken = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const accountantToken = jwt.sign({ id: accountant._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

  // 1. Test GET /api/fees/my-fee (Initial auto-provisioning)
  const getRes = await fetch('http://localhost:5000/api/fees/my-fee', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const getData = await getRes.json();
  console.log('1. GET Student Fee Ledger:', getRes.status, getData.success);
  console.log('   Receipt No:', getData.data?.receiptNumber, 'Net Payable:', getData.data?.netPayable);
  if (!getData.success || getData.data?.paymentStatus !== 'PENDING') process.exit(1);

  const initialNet = getData.data.netPayable;
  const paymentRecordId = getData.data._id;

  // 2. Test POST /api/fees/pay (Student pays partial ₹25,000 online)
  const payRes = await fetch('http://localhost:5000/api/fees/pay', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({
      amount: 25000,
      paymentMethod: 'UPI',
      gatewayReference: 'RAZORPAY_TEST_REF_101',
    }),
  });
  const payData = await payRes.json();
  console.log('2. Student Online Payment ₹25,000:', payRes.status, payData.success);
  console.log('   Remaining Balance:', payData.data?.remainingBalance, 'Status:', payData.data?.paymentStatus);
  if (!payData.success || payData.data?.remainingBalance !== initialNet - 25000) process.exit(1);

  // 3. Test POST /api/fees/scholarship (Accountant applies SSP Karnataka ₹20,000 concession)
  const schRes = await fetch('http://localhost:5000/api/fees/scholarship', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accountantToken}`,
    },
    body: JSON.stringify({
      paymentRecordId,
      scholarshipType: 'SSP Karnataka',
      concessionAmount: 20000,
    }),
  });
  const schData = await schRes.json();
  console.log('3. Accountant Apply Scholarship ₹20,000:', schRes.status, schData.success);
  console.log('   Updated Net Payable:', schData.data?.netPayable, 'Balance:', schData.data?.balancePending);
  if (!schData.success || schData.data?.scholarshipOrConcession !== 20000) process.exit(1);

  // 4. Test GET /api/fees/overview (Accountant Financial Analytics)
  const ovRes = await fetch('http://localhost:5000/api/fees/overview', {
    headers: { Authorization: `Bearer ${accountantToken}` },
  });
  const ovData = await ovRes.json();
  console.log('4. Accountant Overview Analytics:', ovRes.status, ovData.success);
  console.log(
    '   Total Collected:',
    ovData.data?.summary?.totalCollected,
    'Total Outstanding:',
    ovData.data?.summary?.totalOutstanding
  );
  if (!ovData.success || ovData.data?.summary?.totalCollected < 25000) process.exit(1);

  // 5. Test POST /api/fees/manual-record (Accountant records offline counter payment)
  const offRes = await fetch('http://localhost:5000/api/fees/manual-record', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accountantToken}`,
    },
    body: JSON.stringify({
      paymentRecordId,
      amount: 15000,
      paymentMethod: 'CASH',
      ddOrReceiptRef: 'CASH-RCP-9921',
      notes: 'Counter payment collected at SDIT Finance Desk',
    }),
  });
  const offData = await offRes.json();
  console.log('5. Record Offline Cash Payment ₹15,000:', offRes.status, offData.success);
  console.log('   New Total Paid:', offData.data?.amountPaid, 'New Balance:', offData.data?.balancePending);
  if (!offData.success || offData.data?.amountPaid !== 40000) process.exit(1);

  console.log('🎉 PHASE 2 VERIFICATION COMPLETE: Fee Management & Accounting is 100% functional!');
  await mongoose.disconnect();
  process.exit(0);
}

testFeeSuite().catch((err) => {
  console.error('Fatal Test Error:', err);
  process.exit(1);
});
