import React, { useRef, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { PaginationControls } from './PaginationControls';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Eye,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileWarning,
  Users,
  IndianRupee,
  RefreshCw,
} from 'lucide-react';

const MAX_CLIENT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const StudentExcelImport = ({ onImportSuccess }) => {
  const { token, user } = useAuth();
  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [stage, setStage] = useState('idle'); // 'idle' | 'previewed' | 'validated' | 'imported'
  const [busyAction, setBusyAction] = useState(''); // '' | 'template' | 'preview' | 'validate' | 'confirm' | 'error-report'

  const [errorBanner, setErrorBanner] = useState('');
  const [infoBanner, setInfoBanner] = useState('');

  const [previewSummary, setPreviewSummary] = useState(null);
  const [validationSummary, setValidationSummary] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [rowFilter, setRowFilter] = useState('ALL'); // 'ALL' | 'VALID' | 'DUPLICATE' | 'INVALID'
  const [previewPage, setPreviewPage] = useState(1);
  const PREVIEW_PAGE_SIZE = 25;

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-xs text-red-700 bg-red-50 rounded-2xl border border-red-200">
        Access restricted: Only Administrators can import student records.
      </div>
    );
  }

  const getAuthToken = () =>
    token || localStorage.getItem('campus360_token') || localStorage.getItem('token');

  const authHeaders = (extra = {}) => ({
    headers: {
      Authorization: `Bearer ${getAuthToken()}`,
      ...extra,
    },
  });

  const downloadBlob = (blobData, fileName) => {
    const url = window.URL.createObjectURL(new Blob([blobData]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  // 1. Download Excel Template
  const handleDownloadTemplate = async () => {
    try {
      setBusyAction('template');
      setErrorBanner('');
      const res = await axios.get('/api/users/import/template', {
        ...authHeaders(),
        responseType: 'blob',
      });
      downloadBlob(res.data, 'Campus360_Student_Import_Template.xlsx');
      setInfoBanner('Official Excel template downloaded. Fill student details and upload below.');
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to download Excel template.');
    } finally {
      setBusyAction('');
    }
  };

  // 2. Select / Upload Excel File
  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    setErrorBanner('');
    setInfoBanner('');
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
      setSelectedFile(null);
      setErrorBanner('Only .xlsx and .csv files are permitted.');
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setSelectedFile(null);
      setErrorBanner('File exceeds maximum allowed size of 5 MB.');
      return;
    }

    setSelectedFile(file);
    setStage('idle');
    setPreviewSummary(null);
    setValidationSummary(null);
    setImportResult(null);
    setRows([]);
    setRowFilter('ALL');
    setInfoBanner(`File "${file.name}" selected (${(file.size / 1024).toFixed(1)} KB). Click "Preview Imported Records" or "Validate Records".`);
  };

  const buildFormData = () => {
    const fd = new FormData();
    fd.append('file', selectedFile);
    return fd;
  };

  // 3. Preview Imported Records
  const handlePreviewRecords = async () => {
    if (!selectedFile) {
      setErrorBanner('Please upload an .xlsx or .csv file first.');
      return;
    }
    try {
      setBusyAction('preview');
      setErrorBanner('');
      setInfoBanner('');
      const res = await axios.post('/api/users/import/preview', buildFormData(), authHeaders());
      if (res.data.success) {
        setRows(res.data.rows || []);
        setPreviewSummary(res.data.summary);
        setValidationSummary(null);
        setImportResult(null);
        setStage('previewed');
        setRowFilter('ALL');
        setInfoBanner(res.data.message);
      }
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to preview Excel records.');
    } finally {
      setBusyAction('');
    }
  };

  // 4. Validate Records
  const handleValidateRecords = async () => {
    if (!selectedFile) {
      setErrorBanner('Please upload an .xlsx or .csv file first.');
      return;
    }
    try {
      setBusyAction('validate');
      setErrorBanner('');
      setInfoBanner('');
      const res = await axios.post('/api/users/import/validate', buildFormData(), authHeaders());
      if (res.data.success) {
        setRows(res.data.rows || []);
        setValidationSummary(res.data.summary);
        setPreviewSummary(null);
        setImportResult(null);
        setStage('validated');
        setRowFilter('ALL');
        setInfoBanner(res.data.message);
      }
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Validation failed for the uploaded file.');
    } finally {
      setBusyAction('');
    }
  };

  // 5. Confirm Import
  const handleConfirmImport = async () => {
    if (!selectedFile) {
      setErrorBanner('Please upload and validate an Excel/CSV file first.');
      return;
    }
    try {
      setBusyAction('confirm');
      setErrorBanner('');
      setInfoBanner('');
      const res = await axios.post('/api/users/import/confirm', buildFormData(), authHeaders());
      if (res.data.success) {
        setImportResult(res.data);
        setStage('imported');
        setInfoBanner(res.data.message);
        if (typeof onImportSuccess === 'function') {
          onImportSuccess();
        }
      }
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to execute bulk student import.');
    } finally {
      setBusyAction('');
    }
  };

  // Collect error rows from validation OR final import result
  const activeErrorRows =
    importResult?.errorRows?.length > 0
      ? importResult.errorRows
      : rows
          .filter((r) => r.rowStatus === 'INVALID' || r.rowStatus === 'DUPLICATE')
          .map((r) => ({
            rowNumber: r.rowNumber,
            usn: r.usn,
            name: r.name,
            email: r.email,
            department: r.department,
            semester: r.semester,
            status: r.rowStatus,
            reason: r.reasonText || (r.errors || []).join('; '),
          }));

  // 6. Download Error Report
  const handleDownloadErrorReport = async () => {
    if (activeErrorRows.length === 0) {
      setErrorBanner('No invalid or duplicate rows to export.');
      return;
    }
    try {
      setBusyAction('error-report');
      setErrorBanner('');
      const res = await axios.post(
        '/api/users/import/error-report',
        { errorRows: activeErrorRows },
        {
          ...authHeaders(),
          responseType: 'blob',
        }
      );
      downloadBlob(res.data, `Campus360_Student_Import_Errors_${Date.now()}.xlsx`);
    } catch (err) {
      setErrorBanner(err.response?.data?.message || 'Failed to download Excel error report.');
    } finally {
      setBusyAction('');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setStage('idle');
    setPreviewSummary(null);
    setValidationSummary(null);
    setImportResult(null);
    setRows([]);
    setRowFilter('ALL');
    setPreviewPage(1);
    setErrorBanner('');
    setInfoBanner('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const displayedRows = rows.filter((r) => {
    if (rowFilter === 'ALL') return true;
    return r.rowStatus === rowFilter;
  });
  const paginatedRows = displayedRows.slice(
    (previewPage - 1) * PREVIEW_PAGE_SIZE,
    previewPage * PREVIEW_PAGE_SIZE
  );

  const renderStatusBadge = (rowStatus) => {
    if (!rowStatus) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
          PARSED
        </span>
      );
    }
    if (rowStatus === 'VALID') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" /> VALID
        </span>
      );
    }
    if (rowStatus === 'DUPLICATE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
          <AlertTriangle className="w-3 h-3" /> DUPLICATE
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
        <XCircle className="w-3 h-3" /> INVALID
      </span>
    );
  };

  return (
    <div className="space-y-6 p-6 bg-slate-50/40">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-300 mb-1">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Student Management • Bulk Onboarding</span>
          </div>
          <h3 className="text-xl font-bold tracking-tight">Import Students (Excel / CSV)</h3>
          <p className="text-xs text-slate-300 mt-1">
            Upload an official workbook to validate, preview, and enroll multiple students alongside individual fee structures. Existing records and payment history are never overwritten.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          disabled={busyAction === 'template'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0 disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{busyAction === 'template' ? 'Generating...' : 'Download Excel Template'}</span>
        </button>
      </div>

      {/* Banners */}
      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}
      {infoBanner && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{infoBanner}</span>
        </div>
      )}

      {/* Upload & Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFileSelected}
              className="hidden"
              id="excel-student-upload"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Excel File</span>
            </button>

            {selectedFile ? (
              <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <strong className="font-mono">{selectedFile.name}</strong>
                <span className="text-slate-500">({(selectedFile.size / 1024).toFixed(1)} KB)</span>
              </div>
            ) : (
              <span className="text-xs text-slate-500">
                Supported formats: <strong>.xlsx</strong>, <strong>.csv</strong> (Max 5 MB, 500 rows)
              </span>
            )}
          </div>

          {selectedFile && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer self-start md:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Workflow Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={!selectedFile || Boolean(busyAction)}
            onClick={handlePreviewRecords}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Eye className="w-4 h-4 text-indigo-600" />
            <span>{busyAction === 'preview' ? 'Parsing...' : 'Preview Imported Records'}</span>
          </button>

          <button
            type="button"
            disabled={!selectedFile || Boolean(busyAction)}
            onClick={handleValidateRecords}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busyAction === 'validate' ? 'Validating...' : 'Validate Records'}</span>
          </button>

          <button
            type="button"
            disabled={
              !selectedFile ||
              Boolean(busyAction) ||
              stage !== 'validated' ||
              (validationSummary?.validCount || 0) === 0
            }
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {busyAction === 'confirm'
                ? 'Importing...'
                : `Confirm Import${validationSummary ? ` (${validationSummary.validCount})` : ''}`}
            </span>
          </button>

          <button
            type="button"
            disabled={activeErrorRows.length === 0 || Boolean(busyAction)}
            onClick={handleDownloadErrorReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition cursor-pointer disabled:opacity-40 ml-auto"
          >
            <FileWarning className="w-4 h-4" />
            <span>
              {busyAction === 'error-report'
                ? 'Generating...'
                : `Download Error Report (${activeErrorRows.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Post-Import Result Summary */}
      {importResult?.summary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Bulk Student Import Summary</span>
            </h4>
            <span className="text-xs font-semibold text-emerald-800">
              Individual Fee Records Created: {importResult.summary.feeAssignedCount}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white rounded-xl p-3.5 border border-emerald-200">
              <span className="text-slate-500 block">Successfully Imported</span>
              <strong className="text-lg font-extrabold text-emerald-700">
                Successfully Imported: {importResult.summary.importedCount}
              </strong>
            </div>
            <div className="bg-white rounded-xl p-3.5 border border-red-200">
              <span className="text-slate-500 block">Validation / Write Errors</span>
              <strong className="text-lg font-extrabold text-red-700">
                Failed Records: {importResult.summary.failedCount}
              </strong>
            </div>
            <div className="bg-white rounded-xl p-3.5 border border-amber-200">
              <span className="text-slate-500 block">Existing / Duplicate Skipped</span>
              <strong className="text-lg font-extrabold text-amber-700">
                Duplicate Records: {importResult.summary.duplicateCount}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Preview / Validation Metrics */}
      {(validationSummary || previewSummary) && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs">
            <span className="text-slate-500 flex items-center gap-1.5 font-semibold">
              <Users className="w-3.5 h-3.5 text-slate-600" /> Total Excel Rows
            </span>
            <strong className="text-xl font-extrabold text-slate-900 mt-1 block">
              {validationSummary ? validationSummary.totalRows : previewSummary.totalRows}
            </strong>
          </div>

          <div className="bg-white rounded-xl p-4 border border-emerald-200 shadow-2xs">
            <span className="text-emerald-700 font-semibold block">Valid Student Records</span>
            <strong className="text-xl font-extrabold text-emerald-700 mt-1 block">
              {validationSummary ? validationSummary.validCount : 'Pending Validate'}
            </strong>
          </div>

          <div className="bg-white rounded-xl p-4 border border-amber-200 shadow-2xs">
            <span className="text-amber-700 font-semibold block">Duplicate Records</span>
            <strong className="text-xl font-extrabold text-amber-700 mt-1 block">
              {validationSummary ? validationSummary.duplicateCount : 'Pending Validate'}
            </strong>
          </div>

          <div className="bg-white rounded-xl p-4 border border-red-200 shadow-2xs">
            <span className="text-red-700 font-semibold block">Invalid Records</span>
            <strong className="text-xl font-extrabold text-red-700 mt-1 block">
              {validationSummary ? validationSummary.invalidCount : 'Pending Validate'}
            </strong>
          </div>

          <div className="bg-white rounded-xl p-4 border border-indigo-200 shadow-2xs">
            <span className="text-indigo-700 flex items-center gap-1 font-semibold">
              <IndianRupee className="w-3.5 h-3.5" /> Students with Fee Info
            </span>
            <strong className="text-xl font-extrabold text-indigo-700 mt-1 block">
              {validationSummary ? validationSummary.withFeeCount : previewSummary.withFeeCount}
            </strong>
          </div>
        </div>
      )}

      {/* Preview / Validation Table */}
      {rows.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <strong className="text-xs text-slate-800">
              Excel Import Preview ({displayedRows.length} shown of {rows.length} rows)
            </strong>

            {validationSummary && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                {['ALL', 'VALID', 'DUPLICATE', 'INVALID'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setRowFilter(f);
                      setPreviewPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      rowFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-x-auto max-h-[480px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="py-3 px-4">Row #</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">USN & Name</th>
                  <th className="py-3 px-4">Email & Phone</th>
                  <th className="py-3 px-4">Dept / Sem / Sec</th>
                  <th className="py-3 px-4">Fee Structure</th>
                  <th className="py-3 px-4">Validation Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.map((r) => (
                  <tr
                    key={r.rowNumber}
                    className={
                      r.rowStatus === 'INVALID'
                        ? 'bg-red-50/40'
                        : r.rowStatus === 'DUPLICATE'
                        ? 'bg-amber-50/40'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td className="py-3 px-4 font-mono font-bold text-slate-600">Row {r.rowNumber}</td>
                    <td className="py-3 px-4">{renderStatusBadge(r.rowStatus)}</td>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-slate-900">{r.usn || '—'}</div>
                      <div className="text-slate-700">{r.name || '—'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{r.email || '—'}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{r.phone || 'No phone'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">
                        {r.department || '—'} • Sem {r.semester || '—'} '{r.section || 'A'}'
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.academicYear} • Adm {r.admissionYear}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {r.hasFeeInfo ? (
                        <div>
                          <div className="font-bold text-indigo-700">
                            Net: ₹{Number(r.netFees ?? (Number(r.totalFees || 0) - Number(r.scholarship || 0) + Number(r.additionalCharges || 0))).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Total {r.totalFees || 0} | Sch {r.scholarship || 0} | Add {r.additionalCharges || 0}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">No fee columns</span>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {r.errors && r.errors.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-red-700 font-medium">
                          {r.errors.map((errText, idx) => (
                            <li key={idx}>{errText}</li>
                          ))}
                        </ul>
                      ) : r.rowStatus === 'VALID' ? (
                        <span className="text-[11px] text-emerald-700 font-semibold">Ready for import</span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Click Validate Records</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            page={previewPage}
            totalItems={displayedRows.length}
            pageSize={PREVIEW_PAGE_SIZE}
            onPageChange={setPreviewPage}
          />
        </div>
      )}
    </div>
  );
};
