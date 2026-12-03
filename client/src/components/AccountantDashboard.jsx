import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { PaginationControls } from './PaginationControls';
import {
  CreditCard,
  Search,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Download,
  X,
  UserPlus,
  Users,
  Edit3,
  History,
  ListChecks,
} from 'lucide-react';

const SCHOLARSHIP_OPTIONS = [
  { value: 'None', label: 'None' },
  { value: 'SSP Karnataka', label: 'SSP Karnataka (Govt e-Attestation)' },
  { value: 'SNQ Quota', label: 'SNQ Supernumerary Quota' },
  { value: 'Merit Waiver', label: 'Institutional Merit Waiver' },
  { value: 'Sports Concession', label: 'Sports / Athletic Concession' },
  { value: 'Management Quota', label: 'Management Quota Adjustment' },
  { value: 'Institutional', label: 'Institutional Concession' },
];

const DEPARTMENTS = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC'];
const ACADEMIC_YEARS = ['2026-2027', '2025-2026', '2024-2025'];

const formatStatusBadge = (status) => {
  const s = (status || 'UNPAID').toUpperCase();
  if (s === 'PAID') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  if (s === 'OVERDUE') return 'bg-rose-50 text-rose-700 border border-rose-200';
  if (s === 'PARTIALLY PAID' || s === 'PARTIAL') {
    return 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
};

export const AccountantDashboard = () => {
  const { user, token: authToken } = useAuth();
  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const getAuthToken = () =>
    authToken || localStorage.getItem('campus360_token') || localStorage.getItem('token');

  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'individual' | 'bulk'
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState({ summary: {}, records: [] });
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Ledger filters & pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [indPage, setIndPage] = useState(1);
  const [bulkPage, setBulkPage] = useState(1);
  const FEE_PAGE_SIZE = 25;

  // Modals (Ledger actions)
  const [showScholarshipModal, setShowScholarshipModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showModifyModal, setShowModifyModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const [scholarshipForm, setScholarshipForm] = useState({
    scholarshipType: 'SSP Karnataka',
    concessionAmount: 0,
  });

  const [offlineForm, setOfflineForm] = useState({
    amount: 0,
    paymentMethod: 'CASH',
    ddOrReceiptRef: '',
    notes: 'Collected at SDIT Accounts Counter',
  });

  const [modifyForm, setModifyForm] = useState({
    totalTuitionFee: '',
    scholarshipOrConcession: '0',
    scholarshipType: 'None',
    additionalCharges: '0',
    additionalChargesReason: '',
    dueDate: '',
    reason: '',
  });

  // Individual Assignment State
  const [indSearch, setIndSearch] = useState('');
  const [indStudents, setIndStudents] = useState([]);
  const [loadingIndStudents, setLoadingIndStudents] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [indForm, setIndForm] = useState({
    academicYear: '2026-2027',
    semester: '5',
    totalTuitionFee: '',
    scholarshipOrConcession: '0',
    scholarshipType: 'None',
    additionalCharges: '0',
    additionalChargesReason: '',
    dueDate: '',
    reason: '',
  });

  // Bulk Assignment State
  const [bulkFilters, setBulkFilters] = useState({
    department: 'ALL',
    academicYear: '2026-2027',
    semester: 'ALL',
    section: 'ALL',
  });
  const [bulkStudents, setBulkStudents] = useState([]);
  const [loadingBulkStudents, setLoadingBulkStudents] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState([]);
  const [excludeIndividual, setExcludeIndividual] = useState(true);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [bulkForm, setBulkForm] = useState({
    totalTuitionFee: '',
    scholarshipOrConcession: '0',
    scholarshipType: 'None',
    additionalCharges: '0',
    additionalChargesReason: '',
    dueDate: '',
    reason: '',
  });

  useEffect(() => {
    fetchFeeOverview();
  }, [statusFilter, departmentFilter]);

  useEffect(() => {
    if (activeTab === 'individual' && isAdmin) {
      fetchStudentsForTab('individual');
    } else if (activeTab === 'bulk' && isAdmin) {
      fetchStudentsForTab('bulk');
    }
  }, [activeTab, bulkFilters]);

  const fetchFeeOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `/api/fees/overview?status=${encodeURIComponent(statusFilter)}&department=${encodeURIComponent(departmentFilter)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      } else {
        setError(json.message || 'Failed to retrieve fee overview.');
      }
    } catch (err) {
      console.error('Error fetching fee overview:', err);
      setError('Network connection error while retrieving financial overview.');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentsForTab = async (mode, customSearch = null) => {
    const isBulk = mode === 'bulk';
    if (isBulk) setLoadingBulkStudents(true);
    else setLoadingIndStudents(true);

    try {
      const params = new URLSearchParams();
      if (isBulk) {
        if (bulkFilters.department !== 'ALL') params.append('department', bulkFilters.department);
        if (bulkFilters.semester !== 'ALL') params.append('semester', bulkFilters.semester);
        if (bulkFilters.section !== 'ALL') params.append('section', bulkFilters.section);
        params.append('academicYear', bulkFilters.academicYear);
      } else {
        const q = customSearch !== null ? customSearch : indSearch;
        if (q.trim()) params.append('search', q.trim());
      }

      const res = await fetch(`/api/fees/students?${params.toString()}`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success) {
        const list = json.data || [];
        if (isBulk) {
          setBulkStudents(list);
          setSelectedBulkIds(list.map((s) => s._id));
        } else {
          setIndStudents(list);
        }
      }
    } catch (err) {
      console.error('Error loading students for fee assignment:', err);
    } finally {
      if (isBulk) setLoadingBulkStudents(false);
      else setLoadingIndStudents(false);
    }
  };

  const handleSelectIndividualStudent = (stu) => {
    setSelectedStudent(stu);
    const ef = stu.existingFee;
    setIndForm({
      academicYear: ef?.academicYear || '2026-2027',
      semester: String(ef?.semester || stu.semester || 5),
      totalTuitionFee: ef ? String(ef.totalTuitionFee ?? '') : '',
      scholarshipOrConcession: ef ? String(ef.scholarshipOrConcession ?? 0) : '0',
      scholarshipType: ef?.scholarshipType || 'None',
      additionalCharges: ef ? String(ef.additionalCharges ?? 0) : '0',
      additionalChargesReason: ef?.additionalChargesReason || '',
      dueDate: ef?.dueDate ? new Date(ef.dueDate).toISOString().split('T')[0] : '',
      reason: '',
    });
    setError(null);
  };

  const computePreview = (form, existingPaid = 0) => {
    const total = Number(form.totalTuitionFee) || 0;
    const sch = Number(form.scholarshipOrConcession) || 0;
    const add = Number(form.additionalCharges) || 0;
    const net = Math.max(0, total - sch + add);
    const balance = Math.max(0, net - existingPaid);
    const status = balance === 0 && total >= 0 ? 'PAID' : existingPaid > 0 ? 'PARTIALLY PAID' : 'UNPAID';
    return { total, sch, add, net, balance, status };
  };

  const indPreview = useMemo(
    () => computePreview(indForm, selectedStudent?.existingFee?.amountPaid || 0),
    [indForm, selectedStudent]
  );

  const modifyPreview = useMemo(
    () => computePreview(modifyForm, selectedRecord?.amountPaid || 0),
    [modifyForm, selectedRecord]
  );

  const bulkAffectedStats = useMemo(() => {
    const selectedSet = new Set(selectedBulkIds);
    const selectedList = bulkStudents.filter((s) => selectedSet.has(s._id));
    const skipped = excludeIndividual
      ? selectedList.filter((s) => s.hasIndividualAssignment).length
      : 0;
    return {
      selectedCount: selectedList.length,
      affectedCount: selectedList.length - skipped,
      skippedCount: skipped,
    };
  }, [bulkStudents, selectedBulkIds, excludeIndividual]);

  const handleSaveIndividualAssignment = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/fees/assign-individual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          studentId: selectedStudent._id,
          academicYear: indForm.academicYear,
          semester: Number(indForm.semester),
          totalTuitionFee: Number(indForm.totalTuitionFee),
          scholarshipOrConcession: Number(indForm.scholarshipOrConcession || 0),
          scholarshipType: indForm.scholarshipType,
          additionalCharges: Number(indForm.additionalCharges || 0),
          additionalChargesReason: indForm.additionalChargesReason,
          dueDate: indForm.dueDate || undefined,
          reason: indForm.reason,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        await fetchFeeOverview();
        await fetchStudentsForTab('individual');
        if (json.data) {
          setSelectedStudent((prev) =>
            prev ? { ...prev, existingFee: json.data, hasIndividualAssignment: true } : prev
          );
        }
      } else {
        setError(json.message || 'Failed to save individual fee assignment.');
      }
    } catch (err) {
      console.error('Individual fee assignment error:', err);
      setError('Network error saving individual fee assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBulkAssignment = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/fees/assign-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          studentIds: selectedBulkIds,
          academicYear: bulkFilters.academicYear,
          semester: bulkFilters.semester !== 'ALL' ? Number(bulkFilters.semester) : undefined,
          totalTuitionFee: Number(bulkForm.totalTuitionFee),
          scholarshipOrConcession: Number(bulkForm.scholarshipOrConcession || 0),
          scholarshipType: bulkForm.scholarshipType,
          additionalCharges: Number(bulkForm.additionalCharges || 0),
          additionalChargesReason: bulkForm.additionalChargesReason,
          dueDate: bulkForm.dueDate || undefined,
          excludeIndividual,
          reason: bulkForm.reason,
        }),
      });
      const json = await res.json();
      setShowBulkConfirm(false);
      if (json.success) {
        setSuccessMsg(json.message);
        await fetchFeeOverview();
        await fetchStudentsForTab('bulk');
      } else {
        setError(json.message || 'Bulk fee assignment failed.');
      }
    } catch (err) {
      console.error('Bulk fee assignment error:', err);
      setError('Network error during bulk fee assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenModifyModal = (record) => {
    setSelectedRecord(record);
    setModifyForm({
      totalTuitionFee: String(record.totalTuitionFee ?? 0),
      scholarshipOrConcession: String(record.scholarshipOrConcession ?? 0),
      scholarshipType: record.scholarshipType || 'None',
      additionalCharges: String(record.additionalCharges ?? 0),
      additionalChargesReason: record.additionalChargesReason || '',
      dueDate: record.dueDate ? new Date(record.dueDate).toISOString().split('T')[0] : '',
      reason: '',
    });
    setError(null);
    setShowModifyModal(true);
  };

  const handleModifyIndividualFee = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/fees/modify/${selectedRecord._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          totalTuitionFee: Number(modifyForm.totalTuitionFee),
          scholarshipOrConcession: Number(modifyForm.scholarshipOrConcession || 0),
          scholarshipType: modifyForm.scholarshipType,
          additionalCharges: Number(modifyForm.additionalCharges || 0),
          additionalChargesReason: modifyForm.additionalChargesReason,
          dueDate: modifyForm.dueDate || undefined,
          reason: modifyForm.reason,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowModifyModal(false);
        fetchFeeOverview();
      } else {
        setError(json.message || 'Failed to modify fee record.');
      }
    } catch (err) {
      console.error('Modify fee error:', err);
      setError('Network error modifying fee record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyScholarship = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setError(null);
    try {
      const res = await fetch('/api/fees/scholarship', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          paymentRecordId: selectedRecord._id,
          scholarshipType: scholarshipForm.scholarshipType,
          concessionAmount: Number(scholarshipForm.concessionAmount),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowScholarshipModal(false);
        fetchFeeOverview();
      } else {
        setError(json.message);
      }
    } catch (err) {
      console.error('Error applying scholarship:', err);
      setError('Network error applying scholarship.');
    }
  };

  const handleRecordOfflinePayment = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setError(null);
    try {
      const res = await fetch('/api/fees/manual-record', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          paymentRecordId: selectedRecord._id,
          amount: Number(offlineForm.amount),
          paymentMethod: offlineForm.paymentMethod,
          ddOrReceiptRef: offlineForm.ddOrReceiptRef,
          notes: offlineForm.notes,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowPaymentModal(false);
        fetchFeeOverview();
      } else {
        setError(json.message);
      }
    } catch (err) {
      console.error('Error recording payment:', err);
      setError('Network error recording offline transaction.');
    }
  };

  const exportCSV = () => {
    const rows = [
      [
        'Receipt No',
        'Student Name',
        'USN',
        'Dept',
        'Sem',
        'Year',
        'Total Fees',
        'Scholarship',
        'Additional Charges',
        'Net Fee',
        'Paid',
        'Outstanding',
        'Status',
      ],
      ...(data.records || []).map((r) => [
        r.receiptNumber,
        r.studentName,
        r.collegeId,
        r.department,
        r.semester,
        r.academicYear,
        r.totalTuitionFee,
        r.scholarshipOrConcession || 0,
        r.additionalCharges || 0,
        r.netPayable,
        r.amountPaid,
        r.balancePending,
        r.paymentStatus,
      ]),
    ];
    const csvContent = rows
      .map((row) =>
        row
          .map((cell) => {
            const raw = cell !== undefined && cell !== null ? String(cell) : '';
            const safeVal = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
            return `"${safeVal.replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `SDIT_Fee_Collection_Report_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const summary = data.summary || {};
  const records = data.records || [];

  const filteredRecords = records.filter((r) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      r.studentName?.toLowerCase().includes(term) ||
      r.collegeId?.toLowerCase().includes(term) ||
      r.receiptNumber?.toLowerCase().includes(term)
    );
  });

  const paginatedLedger = filteredRecords.slice(
    (ledgerPage - 1) * FEE_PAGE_SIZE,
    ledgerPage * FEE_PAGE_SIZE
  );
  const paginatedIndStudents = indStudents.slice(
    (indPage - 1) * FEE_PAGE_SIZE,
    indPage * FEE_PAGE_SIZE
  );
  const paginatedBulkStudents = bulkStudents.slice(
    (bulkPage - 1) * FEE_PAGE_SIZE,
    bulkPage * FEE_PAGE_SIZE
  );

  useEffect(() => {
    setLedgerPage(1);
  }, [search, statusFilter, departmentFilter]);

  useEffect(() => {
    setIndPage(1);
  }, [indStudents.length]);

  useEffect(() => {
    setBulkPage(1);
  }, [bulkStudents.length]);

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Bursar & Financial Operations Hub</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Finance & Fee Management Desk
            </h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Student-wise configurable fees, bulk cohort assignments, concession tracking, and full audit history.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition border border-white/20 shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Ledger CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
          <button
            onClick={() => setActiveTab('ledger')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'ledger'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            <span>Fee Ledger</span>
          </button>

          <button
            onClick={() => setActiveTab('individual')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'individual'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Individual Fee Assignment</span>
          </button>

          <button
            onClick={() => setActiveTab('bulk')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'bulk'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Bulk Fee Assignment</span>
          </button>
        </div>
      )}

      {/* Alerts */}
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
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: FEE LEDGER & ANALYTICS                                        */}
      {/* ==================================================================== */}
      {activeTab === 'ledger' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Total Net Fees
              </span>
              <div className="text-2xl md:text-3xl font-extrabold text-slate-900">
                ₹{(summary.totalTuitionProjected || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Across {summary.totalStudents || 0} fee assignments
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Total Collected
              </span>
              <div className="text-2xl md:text-3xl font-extrabold text-emerald-600">
                ₹{(summary.totalCollected || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-emerald-700 font-semibold mt-2">
                {summary.collectionPercentage || 0}% Realization Rate
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Total Outstanding
              </span>
              <div className="text-2xl md:text-3xl font-extrabold text-amber-600">
                ₹{(summary.totalOutstanding || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                {summary.unpaidCount || 0} unpaid • {summary.partialCount || 0} partial
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Scholarships & Waivers
              </span>
              <div className="text-2xl md:text-3xl font-extrabold text-blue-600">
                ₹{(summary.totalScholarships || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Addl. Charges: ₹{(summary.totalAdditionalCharges || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search by student, USN, receipt #..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="PAID">PAID</option>
                <option value="PARTIALLY PAID">PARTIALLY PAID</option>
                <option value="UNPAID">UNPAID</option>
                <option value="OVERDUE">OVERDUE</option>
              </select>

              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            {loading ? (
              <div className="p-12 text-center">
                <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
                <p className="text-xs text-slate-500">Loading student fee ledger...</p>
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-2">
                <CreditCard className="w-10 h-10 mx-auto opacity-50" />
                <p className="text-xs font-semibold text-slate-600">No fee records available.</p>
                {isAdmin && (
                  <button
                    onClick={() => setActiveTab('individual')}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Assign Student Fee</span>
                  </button>
                )}
              </div>
            ) : (
              <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Student Details</th>
                      <th className="py-3 px-4">Total / Concession / Addl.</th>
                      <th className="py-3 px-4">Net Fee</th>
                      <th className="py-3 px-4">Paid</th>
                      <th className="py-3 px-4">Outstanding</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedLedger.map((r) => (
                      <tr key={r._id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <strong className="text-slate-900">{r.studentName}</strong>
                            {r.isIndividualAssignment && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                Custom
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500 font-mono text-[11px] block">
                            {r.collegeId} • {r.department} Sem {r.semester} ({r.academicYear})
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">#{r.receiptNumber}</span>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-slate-600">
                          <div>Base: <strong className="text-slate-800">₹{(r.totalTuitionFee || 0).toLocaleString('en-IN')}</strong></div>
                          <div>Sch: <span className="text-emerald-700">-₹{(r.scholarshipOrConcession || 0).toLocaleString('en-IN')}</span></div>
                          <div>Addl: <span className="text-blue-700">+₹{(r.additionalCharges || 0).toLocaleString('en-IN')}</span></div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          ₹{(r.netPayable || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-600">
                          ₹{(r.amountPaid || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-bold text-amber-600">
                          ₹{(r.balancePending || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${formatStatusBadge(r.paymentStatus)}`}>
                            {r.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => handleOpenModifyModal(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg transition cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Modify</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedRecord(r);
                                    setScholarshipForm({
                                      scholarshipType: r.scholarshipType || 'SSP Karnataka',
                                      concessionAmount: r.scholarshipOrConcession || 0,
                                    });
                                    setShowScholarshipModal(true);
                                  }}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                                >
                                  Scholarship
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                setSelectedRecord(r);
                                setShowAuditModal(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                              title="View Audit History"
                            >
                              <History className="w-3 h-3" />
                              <span>Audit ({(r.auditHistory || []).length})</span>
                            </button>
                            {isAdmin && r.balancePending > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedRecord(r);
                                  setOfflineForm({
                                    amount: r.balancePending,
                                    paymentMethod: 'CASH',
                                    ddOrReceiptRef: '',
                                    notes: 'Collected at SDIT Accounts Counter',
                                  });
                                  setShowPaymentModal(true);
                                }}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition cursor-pointer"
                              >
                                + Record Pay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={ledgerPage}
                totalItems={filteredRecords.length}
                pageSize={FEE_PAGE_SIZE}
                onPageChange={setLedgerPage}
              />
              </>
            )}
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: ADMIN – INDIVIDUAL STUDENT FEE ASSIGNMENT                     */}
      {/* ==================================================================== */}
      {activeTab === 'individual' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Student Search List */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">1. Select Individual Student</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchStudentsForTab('individual');
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search by USN, name, or email..."
                    value={indSearch}
                    onChange={(e) => setIndSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Search
                </button>
              </form>
            </div>

            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
              {loadingIndStudents ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading students...</div>
              ) : indStudents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No matching students found.</div>
              ) : (
                paginatedIndStudents.map((stu) => {
                  const isSelected = selectedStudent?._id === stu._id;
                  return (
                    <button
                      type="button"
                      key={stu._id}
                      onClick={() => handleSelectIndividualStudent(stu)}
                      className={`w-full text-left p-4 transition cursor-pointer ${
                        isSelected ? 'bg-indigo-50/80 border-l-4 border-indigo-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs text-slate-900">{stu.name}</strong>
                        {stu.existingFee ? (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${formatStatusBadge(stu.existingFee.paymentStatus)}`}>
                            ₹{(stu.existingFee.netPayable || 0).toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                            Not Assigned
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {stu.collegeId || 'N/A'} • {stu.department} Sem {stu.semester} • {stu.email}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            <PaginationControls
              page={indPage}
              totalItems={indStudents.length}
              pageSize={FEE_PAGE_SIZE}
              onPageChange={setIndPage}
              compact
            />
          </div>

          {/* Individual Fee Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
            {!selectedStudent ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                <UserPlus className="w-10 h-10 mx-auto mb-2 opacity-40" />
                Select a student from the left list to view or assign an individual fee structure.
              </div>
            ) : (
              <form onSubmit={handleSaveIndividualAssignment} className="space-y-4 text-xs">
                <div className="border-b border-slate-100 pb-3 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      2. Configure Fee for {selectedStudent.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                      USN: {selectedStudent.collegeId || 'N/A'} • {selectedStudent.department} • Paid to Date: ₹
                      {(selectedStudent.existingFee?.amountPaid || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  {selectedStudent.existingFee && (
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${formatStatusBadge(selectedStudent.existingFee.paymentStatus)}`}>
                      Current: {selectedStudent.existingFee.paymentStatus}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Academic Year *</label>
                    <select
                      value={indForm.academicYear}
                      onChange={(e) => setIndForm({ ...indForm, academicYear: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      {ACADEMIC_YEARS.map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Semester *</label>
                    <select
                      value={indForm.semester}
                      onChange={(e) => setIndForm({ ...indForm, semester: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={String(s)}>Semester {s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Total Academic Fees (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      placeholder="e.g. 196000"
                      value={indForm.totalTuitionFee}
                      onChange={(e) => setIndForm({ ...indForm, totalTuitionFee: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Scholarship / Concession (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={indForm.scholarshipOrConcession}
                      onChange={(e) => setIndForm({ ...indForm, scholarshipOrConcession: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Scholarship Scheme</label>
                    <select
                      value={indForm.scholarshipType}
                      onChange={(e) => setIndForm({ ...indForm, scholarshipType: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      {SCHOLARSHIP_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Additional Approved Charges (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={indForm.additionalCharges}
                      onChange={(e) => setIndForm({ ...indForm, additionalCharges: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Additional Charges Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Hostel / Bus / Special Lab Fee"
                      value={indForm.additionalChargesReason}
                      onChange={(e) => setIndForm({ ...indForm, additionalChargesReason: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={indForm.dueDate}
                      onChange={(e) => setIndForm({ ...indForm, dueDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assignment / Modification Note</label>
                  <input
                    type="text"
                    placeholder="Reason for fee assignment or update..."
                    value={indForm.reason}
                    onChange={(e) => setIndForm({ ...indForm, reason: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                {/* Live Calculation Preview */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Net Fees</span>
                    <strong className="text-sm text-slate-900">₹{indPreview.net.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Paid</span>
                    <strong className="text-sm text-emerald-600">
                      ₹{(selectedStudent.existingFee?.amountPaid || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Outstanding</span>
                    <strong className="text-sm text-amber-600">₹{indPreview.balance.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Status</span>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${formatStatusBadge(indPreview.status)}`}>
                      {indPreview.status}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? 'Saving...' : 'Save Individual Fee Assignment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: BULK FEE ASSIGNMENT                                           */}
      {/* ==================================================================== */}
      {activeTab === 'bulk' && isAdmin && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Department</label>
              <select
                value={bulkFilters.department}
                onChange={(e) => setBulkFilters({ ...bulkFilters, department: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Academic Year</label>
              <select
                value={bulkFilters.academicYear}
                onChange={(e) => setBulkFilters({ ...bulkFilters, academicYear: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                {ACADEMIC_YEARS.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Semester</label>
              <select
                value={bulkFilters.semester}
                onChange={(e) => setBulkFilters({ ...bulkFilters, semester: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="ALL">Student's Current Sem</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={String(s)}>Semester {s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Section</label>
              <select
                value={bulkFilters.section}
                onChange={(e) => setBulkFilters({ ...bulkFilters, section: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="ALL">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Multi-select Students */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between text-xs">
                <strong>Select Students ({selectedBulkIds.length}/{bulkStudents.length})</strong>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedBulkIds(
                      selectedBulkIds.length === bulkStudents.length
                        ? []
                        : bulkStudents.map((s) => s._id)
                    )
                  }
                  className="text-indigo-600 font-bold hover:underline cursor-pointer"
                >
                  {selectedBulkIds.length === bulkStudents.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 text-xs">
                {loadingBulkStudents ? (
                  <div className="p-8 text-center text-slate-500">Loading cohort...</div>
                ) : bulkStudents.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">No students match the selected filters.</div>
                ) : (
                  paginatedBulkStudents.map((stu) => {
                    const checked = selectedBulkIds.includes(stu._id);
                    return (
                      <label
                        key={stu._id}
                        className="flex items-center justify-between gap-3 p-3.5 hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBulkIds((prev) => [...prev, stu._id]);
                              } else {
                                setSelectedBulkIds((prev) => prev.filter((id) => id !== stu._id));
                              }
                            }}
                            className="rounded text-indigo-600"
                          />
                          <div>
                            <strong className="text-slate-900 block">{stu.name}</strong>
                            <span className="text-[11px] font-mono text-slate-500">
                              {stu.collegeId || 'N/A'} • {stu.department} Sem {stu.semester} '{stu.section || 'A'}'
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          {stu.hasIndividualAssignment && (
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                              Individual Assigned
                            </span>
                          )}
                          {stu.existingFee && (
                            <span className="block text-[10px] text-slate-500 mt-0.5">
                              Paid: ₹{(stu.existingFee.amountPaid || 0).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
              <PaginationControls
                page={bulkPage}
                totalItems={bulkStudents.length}
                pageSize={FEE_PAGE_SIZE}
                onPageChange={setBulkPage}
                compact
              />
            </div>

            {/* Common Fee Form */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 text-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Common Fee Structure to Apply
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Academic Fees (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="e.g. 185000"
                    value={bulkForm.totalTuitionFee}
                    onChange={(e) => setBulkForm({ ...bulkForm, totalTuitionFee: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scholarship / Concession (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={bulkForm.scholarshipOrConcession}
                    onChange={(e) => setBulkForm({ ...bulkForm, scholarshipOrConcession: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Additional Charges (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={bulkForm.additionalCharges}
                    onChange={(e) => setBulkForm({ ...bulkForm, additionalCharges: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={bulkForm.dueDate}
                    onChange={(e) => setBulkForm({ ...bulkForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Bulk Assignment Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Annual VTU tuition cycle 2026-2027"
                  value={bulkForm.reason}
                  onChange={(e) => setBulkForm({ ...bulkForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeIndividual}
                  onChange={(e) => setExcludeIndividual(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span className="font-semibold">
                  Exclude students who already have individual fee assignments
                </span>
              </label>

              <button
                type="button"
                disabled={selectedBulkIds.length === 0 || bulkForm.totalTuitionFee === ''}
                onClick={() => setShowBulkConfirm(true)}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
              >
                Review & Apply Bulk Fee ({bulkAffectedStats.affectedCount} Students)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Bulk Confirmation */}
      {showBulkConfirm && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Confirm Bulk Fee Assignment</h3>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <p>Selected Students: <strong>{bulkAffectedStats.selectedCount}</strong></p>
              <p className="text-emerald-700">Students to be Assigned/Updated: <strong>{bulkAffectedStats.affectedCount}</strong></p>
              <p className="text-indigo-700">Skipped (Individual Fee Preserved): <strong>{bulkAffectedStats.skippedCount}</strong></p>
              <p>Net Fee Structure: <strong>₹{computePreview(bulkForm).net.toLocaleString('en-IN')}</strong></p>
            </div>
            <p className="text-slate-600">
              Existing payments and transaction histories will never be overwritten. Outstanding balances will recalculate automatically.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkConfirm(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || bulkAffectedStats.affectedCount === 0}
                onClick={handleConfirmBulkAssignment}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Applying...' : 'Confirm & Apply'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Individual Fee Modification */}
      {showModifyModal && selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Modify Individual Student Fee</h3>
              <button onClick={() => setShowModifyModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModifyIndividualFee} className="space-y-3.5 text-xs">
              <p className="text-slate-600">
                Student: <strong>{selectedRecord.studentName} ({selectedRecord.collegeId})</strong> • Paid: <strong>₹{(selectedRecord.amountPaid || 0).toLocaleString('en-IN')}</strong>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Fees (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={modifyForm.totalTuitionFee}
                    onChange={(e) => setModifyForm({ ...modifyForm, totalTuitionFee: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scholarship (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={modifyForm.scholarshipOrConcession}
                    onChange={(e) => setModifyForm({ ...modifyForm, scholarshipOrConcession: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Additional Charges (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={modifyForm.additionalCharges}
                    onChange={(e) => setModifyForm({ ...modifyForm, additionalCharges: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Charges Reason</label>
                  <input
                    type="text"
                    value={modifyForm.additionalChargesReason}
                    onChange={(e) => setModifyForm({ ...modifyForm, additionalChargesReason: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason for Modification *</label>
                <input
                  type="text"
                  required
                  placeholder="Mandatory audit reason (e.g. Approved fee revision)"
                  value={modifyForm.reason}
                  onChange={(e) => setModifyForm({ ...modifyForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
                <span>Updated Net: <strong>₹{modifyPreview.net.toLocaleString('en-IN')}</strong></span>
                <span>New Balance: <strong>₹{modifyPreview.balance.toLocaleString('en-IN')}</strong></span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${formatStatusBadge(modifyPreview.status)}`}>
                  {modifyPreview.status}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModifyModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Fee Modification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Fee Modification Audit History */}
      {showAuditModal && selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Fee Audit History</h3>
                <p className="text-[11px] text-slate-500">
                  {selectedRecord.studentName} ({selectedRecord.collegeId})
                </p>
              </div>
              <button onClick={() => setShowAuditModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 text-xs flex-1">
              {(selectedRecord.auditHistory || []).length === 0 ? (
                <p className="text-slate-400 text-center py-8">No modification history recorded yet.</p>
              ) : (
                [...selectedRecord.auditHistory].reverse().map((log, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-700">{log.actionType}</span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(log.modifiedAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-slate-700">
                      Net Fee: ₹{(log.previousNetPayable || 0).toLocaleString('en-IN')} &rarr;{' '}
                      <strong>₹{(log.updatedNetPayable || 0).toLocaleString('en-IN')}</strong>{' '}
                      (Base: ₹{(log.previousTotalFee || 0).toLocaleString('en-IN')} &rarr; ₹{(log.updatedTotalFee || 0).toLocaleString('en-IN')})
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Admin: <strong>{log.modifiedBy?.name || log.modifiedByName || 'Admin'}</strong> • Reason: {log.reason}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Apply Scholarship */}
      {showScholarshipModal && selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Apply Scholarship / Fee Concession</h3>
              <button onClick={() => setShowScholarshipModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Student: <strong>{selectedRecord.studentName} ({selectedRecord.collegeId})</strong>
            </p>

            <form onSubmit={handleApplyScholarship} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Scholarship / Scheme</label>
                <select
                  value={scholarshipForm.scholarshipType}
                  onChange={(e) => setScholarshipForm({ ...scholarshipForm, scholarshipType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  {SCHOLARSHIP_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Concession Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  max={(selectedRecord.totalTuitionFee || 0) + (selectedRecord.additionalCharges || 0)}
                  required
                  value={scholarshipForm.concessionAmount}
                  onChange={(e) => setScholarshipForm({ ...scholarshipForm, concessionAmount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowScholarshipModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg cursor-pointer"
                >
                  Apply Waiver
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Offline Payment */}
      {showPaymentModal && selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Record Counter Offline Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Collecting fee from <strong>{selectedRecord.studentName}</strong> • Balance:{' '}
              <strong>₹{(selectedRecord.balancePending || 0).toLocaleString('en-IN')}</strong>
            </p>

            <form onSubmit={handleRecordOfflinePayment} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={offlineForm.paymentMethod}
                  onChange={(e) => setOfflineForm({ ...offlineForm, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  <option value="CASH">Cash Counter Receipt</option>
                  <option value="DEMAND_DRAFT">Bank Demand Draft (DD)</option>
                  <option value="NET_BANKING">NEFT / RTGS Bank Transfer</option>
                  <option value="UPI">Counter QR / UPI Transfer</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount Collected (₹)</label>
                <input
                  type="number"
                  min="1"
                  max={selectedRecord.balancePending}
                  required
                  value={offlineForm.amount}
                  onChange={(e) => setOfflineForm({ ...offlineForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">DD / Bank Ref No.</label>
                <input
                  type="text"
                  placeholder="e.g. DD-847291 or UTR-2947192"
                  value={offlineForm.ddOrReceiptRef}
                  onChange={(e) => setOfflineForm({ ...offlineForm, ddOrReceiptRef: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
