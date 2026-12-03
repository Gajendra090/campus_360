import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  CreditCard,
  CheckCircle,
  Clock,
  Printer,
  RefreshCw,
  Award,
  X,
  Receipt,
  Download,
} from 'lucide-react';

export const StudentFeePortal = () => {
  const { token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [feeRecord, setFeeRecord] = useState(null);
  const [allRecords, setAllRecords] = useState([]);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Payment Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('ONLINE_GATEWAY');
  const [processingPay, setProcessingPay] = useState(false);

  // Receipt Modal
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  useEffect(() => {
    fetchFeeDetails();
  }, []);

  const fetchFeeDetails = async (semester = null) => {
    setLoading(true);
    setError(null);
    try {
      const url = semester ? `/api/fees/my-fee?semester=${semester}` : '/api/fees/my-fee';
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success) {
        setFeeRecord(json.data || null);
        setAllRecords(json.records || []);
        setPayAmount(json.data?.balancePending > 0 ? json.data.balancePending : '');
      } else {
        setError(json.message || 'Unable to retrieve fee records.');
      }
    } catch (err) {
      console.error('Error fetching fee details:', err);
      setError('Network connection error while retrieving fee records.');
    } finally {
      setLoading(false);
    }
  };

  const handleOnlinePayment = async (e) => {
    e.preventDefault();
    if (!feeRecord) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid amount.');
      return;
    }

    setProcessingPay(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/fees/pay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          paymentRecordId: feeRecord._id,
          amount: amt,
          paymentMethod: payMethod,
          gatewayReference: `GATEWAY_${Date.now()}`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowPayModal(false);
        fetchFeeDetails(feeRecord.semester);
      } else {
        setError(json.message || 'Payment failed.');
      }
    } catch (err) {
      console.error('Payment error:', err);
      setError('Network error during online transaction.');
    } finally {
      setProcessingPay(false);
    }
  };

  const handleDownloadReceipt = () => {
    if (!feeRecord) return;
    const r = feeRecord;
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Fee Receipt ${r.receiptNumber}</title>
<style>body{font-family:Arial,sans-serif;padding:32px;color:#0f172a;max-width:720px;margin:auto}h1,h2{margin:4px 0;text-align:center}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}.right{text-align:right}.box{background:#f8fafc;border:1px solid #cbd5e1;padding:12px;margin-top:16px;font-size:13px}</style>
</head><body>
<h1>Shree Devi Institute of Technology</h1>
<h2>Kenjar, Mangalore - 574142 &bull; Official Fee Receipt</h2>
<div class="box">
  <strong>Student:</strong> ${r.studentName} | <strong>USN:</strong> ${r.collegeId}<br>
  <strong>Department &amp; Sem:</strong> ${r.department} &bull; Sem ${r.semester} (${r.academicYear})<br>
  <strong>Receipt No:</strong> ${r.receiptNumber} | <strong>Status:</strong> ${r.paymentStatus}
</div>
<table>
  <tr><th>Particulars</th><th class="right">Amount (INR)</th></tr>
  <tr><td>Total Academic Fees</td><td class="right">&#8377;${(r.totalTuitionFee || 0).toLocaleString('en-IN')}</td></tr>
  <tr><td>Less: Scholarship / Concession (${r.scholarshipType || 'None'})</td><td class="right">- &#8377;${(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}</td></tr>
  <tr><td>Add: Additional Approved Charges ${r.additionalChargesReason ? `(${r.additionalChargesReason})` : ''}</td><td class="right">+ &#8377;${(r.additionalCharges || 0).toLocaleString('en-IN')}</td></tr>
  <tr><td><strong>Net Fees Payable</strong></td><td class="right"><strong>&#8377;${(r.netPayable || 0).toLocaleString('en-IN')}</strong></td></tr>
  <tr><td>Total Amount Paid</td><td class="right">&#8377;${(r.amountPaid || 0).toLocaleString('en-IN')}</td></tr>
  <tr><td><strong>Outstanding Balance</strong></td><td class="right"><strong>&#8377;${(r.balancePending || 0).toLocaleString('en-IN')}</strong></td></tr>
</table>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SDIT_Fee_Receipt_${r.receiptNumber}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Loading Student Fee Portal...</h3>
        <p className="text-xs text-slate-500 mt-1">Retrieving your official college fee ledger</p>
      </div>
    );
  }

  if (!feeRecord) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs space-y-2">
        <CreditCard className="w-10 h-10 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">No fee records available.</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Your individual fee structure has not been assigned by the Administration yet. Once assigned, your fee breakdown, payment options, and receipts will appear here.
        </p>
      </div>
    );
  }

  const r = feeRecord;
  const statusBadgeClass =
    r.paymentStatus === 'PAID'
      ? 'bg-emerald-100 text-emerald-800'
      : r.paymentStatus === 'OVERDUE'
      ? 'bg-rose-100 text-rose-800'
      : r.paymentStatus === 'PARTIALLY PAID' || r.paymentStatus === 'PARTIAL'
      ? 'bg-amber-100 text-amber-800'
      : 'bg-slate-100 text-slate-700';

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Accounts & Fee Operations • SDIT Mangalore</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Student Fee & Financial Ledger
            </h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Semester {r.semester} • Receipt #{r.receiptNumber} • Academic Year {r.academicYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {allRecords.length > 1 && (
              <select
                value={r.semester}
                onChange={(e) => fetchFeeDetails(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold border border-white/20"
              >
                {allRecords.map((rec) => (
                  <option key={rec._id} value={rec.semester} className="text-slate-900">
                    Sem {rec.semester} ({rec.academicYear})
                  </option>
                ))}
              </select>
            )}

            {r.balancePending > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold">
                <CreditCard className="w-4 h-4" />
                <span>Pay at Accounts Desk • Due ₹{r.balancePending?.toLocaleString('en-IN')}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>All Fees Cleared</span>
              </span>
            )}

            <button
              onClick={() => setShowReceiptModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition border border-white/20 shadow-xs cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              <span>View / Print Receipt</span>
            </button>

            <button
              onClick={handleDownloadReceipt}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition border border-white/20 shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Receipt</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Stat Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Net Fees Payable
          </span>
          <div className="text-2xl md:text-3xl font-extrabold text-slate-900">
            ₹{(r.netPayable || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Base: ₹{(r.totalTuitionFee || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Amount Paid
          </span>
          <div className="text-2xl md:text-3xl font-extrabold text-emerald-600">
            ₹{(r.amountPaid || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Credited to SDIT Account
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Outstanding Balance
          </span>
          <div
            className={`text-2xl md:text-3xl font-extrabold ${
              r.balancePending > 0 ? 'text-amber-600' : 'text-slate-800'
            }`}
          >
            ₹{(r.balancePending || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Due by: {r.dueDate ? new Date(r.dueDate).toLocaleDateString('en-IN') : 'N/A'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Payment Status
          </span>
          <div className="mt-1">
            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${statusBadgeClass}`}>
              {r.paymentStatus}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Scholarship: ₹{(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* 3. Fee Breakdown & Transaction History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Fee Breakdown Summary
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                Department of {r.department} • Sem {r.semester}
              </span>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Total Academic Fees</span>
                <span className="font-bold text-slate-900">₹{(r.totalTuitionFee || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 text-emerald-700 font-semibold">
                <span>Less: Scholarship / Concession ({r.scholarshipType || 'None'})</span>
                <span>- ₹{(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 text-blue-700 font-semibold">
                <span>
                  Add: Additional Approved Charges
                  {r.additionalChargesReason ? ` (${r.additionalChargesReason})` : ''}
                </span>
                <span>+ ₹{(r.additionalCharges || 0).toLocaleString('en-IN')}</span>
              </div>
              {r.lateFeeCharged > 0 && (
                <div className="flex justify-between py-2 border-b border-slate-100 text-rose-600 font-bold">
                  <span>Late Fee Surcharge</span>
                  <span>+ ₹{r.lateFeeCharged.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 text-sm font-extrabold text-slate-900">
                <span>Net Fees Payable</span>
                <span>₹{(r.netPayable || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Payment History ({(r.transactions || []).length} Recorded Transactions)
              </h3>
            </div>

            {(r.transactions || []).length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
                No payments have been logged yet for this semester.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-500 uppercase font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Transaction ID</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {r.transactions.map((tx, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">{tx.transactionId}</td>
                        <td className="py-2.5 px-4 text-slate-600">{new Date(tx.paymentDate).toLocaleDateString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-slate-700 font-medium">{tx.paymentMethod.replace('_', ' ')}</td>
                        <td className="py-2.5 px-4 font-bold text-emerald-700">₹{tx.amount.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Col */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-3 mb-3 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Concession & Charges</span>
            </h4>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] text-slate-400 block">Scholarship Scheme</span>
                <strong className="text-slate-800 font-bold block mt-0.5">{r.scholarshipType || 'None'}</strong>
                <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
                  Concession: ₹{(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] text-slate-400 block">Additional Approved Charges</span>
                <strong className="text-slate-800 font-bold block mt-0.5">
                  ₹{(r.additionalCharges || 0).toLocaleString('en-IN')}
                </strong>
                {r.additionalChargesReason && (
                  <span className="text-[11px] text-slate-600 mt-1 block">{r.additionalChargesReason}</span>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Payment Support
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              For RTGS/NEFT transaction verification or fee receipts, contact the{' '}
              <strong>SDIT Finance Desk (Admin Block, Room 102)</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Modal: Online Payment */}
      {showPayModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Campus360 Fee Payment</h3>
              <button onClick={() => setShowPayModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOnlinePayment} className="space-y-4 text-xs">
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-100 text-blue-900">
                <div className="flex justify-between font-bold">
                  <span>Current Outstanding Balance:</span>
                  <span>₹{(r.balancePending || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  max={r.balancePending}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-medium"
                >
                  <option value="ONLINE_GATEWAY">Credit / Debit Card</option>
                  <option value="UPI">Instant UPI</option>
                  <option value="NET_BANKING">Net Banking</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingPay}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {processingPay ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                  <span>Pay ₹{Number(payAmount || 0).toLocaleString('en-IN')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official Printable Fee Receipt */}
      {showReceiptModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-slate-300 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-6 print:hidden">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Official Tuition Fee Receipt
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadReceipt}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>
                <button
                  onClick={() => setShowReceiptModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="border-2 border-slate-900 p-6 rounded-xl space-y-5">
              <div className="text-center border-b-2 border-slate-900 pb-4">
                <h2 className="text-lg font-extrabold uppercase text-slate-900">
                  Shree Devi Institute of Technology
                </h2>
                <h3 className="text-xs font-bold text-slate-600 uppercase">
                  Kenjar, Mangalore - 574142 • Affiliated to VTU Belagavi
                </h3>
                <div className="inline-block mt-2 px-3 py-0.5 bg-slate-900 text-white text-[11px] font-bold rounded-md uppercase">
                  Official Academic Fee Receipt
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">Student Name: </span>
                  <strong className="text-slate-900 uppercase">{r.studentName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Receipt Number: </span>
                  <strong className="font-mono text-blue-900 font-bold">{r.receiptNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-500">USN: </span>
                  <strong className="font-mono text-slate-900">{r.collegeId}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Department & Sem: </span>
                  <strong className="text-slate-900">{r.department} • Semester {r.semester}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Academic Year: </span>
                  <strong className="text-slate-900">{r.academicYear}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Status: </span>
                  <strong className="text-emerald-700 font-bold">{r.paymentStatus}</strong>
                </div>
              </div>

              <table className="w-full text-xs text-left border border-slate-300">
                <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-300">
                  <tr>
                    <th className="p-2 border-r border-slate-300">Fee Particulars</th>
                    <th className="p-2 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="p-2 border-r border-slate-200">Total Academic Fees</td>
                    <td className="p-2 text-right font-semibold">₹{(r.totalTuitionFee || 0).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-slate-200 text-emerald-700">Less: Scholarship Concession ({r.scholarshipType || 'None'})</td>
                    <td className="p-2 text-right font-bold text-emerald-700">- ₹{(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="p-2 border-r border-slate-200 text-blue-700">
                      Add: Additional Approved Charges {r.additionalChargesReason ? `(${r.additionalChargesReason})` : ''}
                    </td>
                    <td className="p-2 text-right font-bold text-blue-700">+ ₹{(r.additionalCharges || 0).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold">
                    <td className="p-2 border-r border-slate-200">Net Fees Payable</td>
                    <td className="p-2 text-right text-slate-900">₹{(r.netPayable || 0).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="bg-emerald-50 text-emerald-900 font-extrabold">
                    <td className="p-2 border-r border-slate-200">Total Amount Paid</td>
                    <td className="p-2 text-right">₹{(r.amountPaid || 0).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold text-slate-700">
                    <td className="p-2 border-r border-slate-200">Outstanding Balance</td>
                    <td className="p-2 text-right">₹{(r.balancePending || 0).toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
