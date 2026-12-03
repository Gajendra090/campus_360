import React, { useRef, useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Printer,
  Download,
  X,
  Building,
  GraduationCap,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  RefreshCw,
  FileText,
} from 'lucide-react';

export const AttendancePrintModal = ({
  department = 'CSE',
  semester = '5',
  section = 'A',
  academicYear = '2026-2027',
  threshold = 75,
  onClose,
}) => {
  const printRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchRegisterData();
  }, [department, semester, section, academicYear, threshold]);

  const fetchRegisterData = async () => {
    setLoading(true);
    setError(null);
    try {
      const token =
        localStorage.getItem('campus360_token') ||
        localStorage.getItem('token');
      const params = new URLSearchParams({
        department,
        semester,
        section,
        academicYear,
        threshold,
      });

      const res = await fetch(`/api/attendance/monthly-register?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (result.success) {
        setData(result);
      } else {
        setError(result.message || 'Failed to load monthly attendance register.');
      }
    } catch (err) {
      console.error('Error fetching register:', err);
      setError('Network connection error while preparing attendance register.');
    } finally {
      setLoading(false);
    }
  };

  // 1-Click High Resolution PDF Export
  const handleDownloadPDF = async () => {
    if (!printRef.current) return;
    setDownloading(true);

    try {
      const element = printRef.current;
      const canvas = await html2canvas(element, {
        scale: 2, // High resolution
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const margin = 6;
      const printWidth = pdfWidth - margin * 2;
      const printHeight = (canvas.height * printWidth) / canvas.width;

      pdf.addImage(
        imgData,
        'PNG',
        margin,
        margin,
        printWidth,
        Math.min(printHeight, pdfHeight - margin * 2)
      );

      pdf.save(
        `SDIT_VTU_Attendance_Register_${department}_Sem${semester}_Sec${section}_${academicYear}.pdf`
      );
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF. You can also use the Print button.');
    } finally {
      setDownloading(false);
    }
  };

  // Browser Print trigger
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static">
      {/* Modal Card */}
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl overflow-hidden my-auto print:border-none print:shadow-none print:max-w-none print:w-full">
        {/* Action Header (Hidden during printing) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-900 text-white gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600/30 text-blue-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                Official VTU Monthly Attendance Register & Shortage Notice
              </h3>
              <p className="text-xs text-slate-400">
                SDIT Mangalore • A4 Landscape Official College Record
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPDF}
              disabled={downloading || loading || !data}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition cursor-pointer shadow-sm disabled:opacity-50"
            >
              <Download className={`w-3.5 h-3.5 ${downloading ? 'animate-spin' : ''}`} />
              <span>{downloading ? 'Rendering PDF...' : 'Download PDF'}</span>
            </button>

            <button
              onClick={handlePrint}
              disabled={loading || !data}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-white transition cursor-pointer border border-slate-700 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body / Printable Canvas */}
        <div className="p-6 overflow-y-auto max-h-[85vh] print:p-0 print:max-h-none print:overflow-visible bg-slate-50/50">
          {loading ? (
            <div className="p-16 text-center text-slate-400">
              <RefreshCw className="w-10 h-10 animate-spin mx-auto mb-3 text-blue-600" />
              <p className="text-sm font-semibold text-slate-700">
                Compiling VTU Monthly Attendance Matrix...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Aggregating subject-wise conducted and attended hours
              </p>
            </div>
          ) : error || !data ? (
            <div className="p-12 text-center text-rose-600">
              <ShieldAlert className="w-10 h-10 mx-auto mb-2 text-rose-500" />
              <p className="text-sm font-bold">Failed to load register</p>
              <p className="text-xs text-slate-500 mt-1">{error}</p>
            </div>
          ) : (
            <div
              ref={printRef}
              className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-xs print:border-none print:shadow-none print:p-0 mx-auto max-w-5xl"
            >
              {/* 1. Official SDIT Letterhead */}
              <div className="text-center pb-4 border-b-2 border-slate-800">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <span className="text-xs font-black tracking-widest text-slate-700 uppercase">
                    Shree Devi Educational Trust (R.)
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-wide uppercase">
                  Shree Devi Institute of Technology
                </h1>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  Affiliated to Visvesvaraya Technological University (VTU), Belagavi &
                  Approved by AICTE, New Delhi
                </p>
                <p className="text-[11px] text-slate-500">
                  Airport Road, Kenjar, Mangalore - 574 142, Karnataka, India
                </p>

                {/* Document Banner */}
                <div className="mt-3 inline-block px-4 py-1 bg-slate-900 text-white text-xs font-black uppercase tracking-wider rounded-md">
                  Form B: VTU Monthly Consolidated Attendance Register & Shortage Statement
                </div>

                {/* Metadata Row */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 pt-2 border-t border-slate-200">
                  <div>
                    Department: <strong>{data.meta.department}</strong>
                  </div>
                  <div>
                    Semester: <strong>{data.meta.semester}</strong> • Section:{' '}
                    <strong>{data.meta.section}</strong>
                  </div>
                  <div>
                    Academic Year: <strong>{data.meta.academicYear}</strong>
                  </div>
                  <div>
                    VTU Mandate: <strong>{data.meta.threshold}%</strong>
                  </div>
                  <div>
                    Date of Issue:{' '}
                    <strong>{new Date().toISOString().split('T')[0]}</strong>
                  </div>
                </div>
              </div>

              {/* 2. Executive Statistics Row */}
              <div className="grid grid-cols-4 gap-2 my-4 text-center text-xs">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">
                    Total Enrolled
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {data.meta.totalStudents} Students
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">
                    Class Average
                  </div>
                  <div className="text-base font-bold text-blue-700">
                    {data.meta.averagePercentage}%
                  </div>
                </div>

                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="text-[10px] text-emerald-700 uppercase font-semibold">
                    Eligible (≥ 75%)
                  </div>
                  <div className="text-base font-bold text-emerald-800">
                    {data.meta.eligibleStudents}
                  </div>
                </div>

                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg">
                  <div className="text-[10px] text-rose-700 uppercase font-semibold">
                    Attendance Shortage
                  </div>
                  <div className="text-base font-bold text-rose-800">
                    {data.meta.condonationStudents + data.meta.criticalStudents} Students
                  </div>
                </div>
              </div>

              {/* 3. Master Attendance USN Grid */}
              <div className="border border-slate-300 rounded-lg overflow-x-auto print:overflow-visible my-4">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-800 font-bold border-b-2 border-slate-300 text-[11px]">
                    <tr>
                      <th className="py-2 px-2 border-r border-slate-300 text-center w-8">
                        #
                      </th>
                      <th className="py-2 px-2 border-r border-slate-300 w-28">
                        USN / Roll No.
                      </th>
                      <th className="py-2 px-2 border-r border-slate-300 min-w-36">
                        Student Full Name
                      </th>

                      {/* Course columns */}
                      {data.courses.map((c) => (
                        <th
                          key={c.code}
                          className="py-2 px-1.5 border-r border-slate-300 text-center font-bold"
                        >
                          <div>{c.code}</div>
                          <div className="text-[9px] font-normal text-slate-500">
                            (Att/Tot)
                          </div>
                        </th>
                      ))}

                      <th className="py-2 px-2 border-r border-slate-300 text-center font-bold">
                        Total
                      </th>
                      <th className="py-2 px-2 border-r border-slate-300 text-center font-black">
                        Overall %
                      </th>
                      <th className="py-2 px-2 text-center font-bold w-24">
                        VTU Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[11px]">
                    {data.registers.map((std, idx) => {
                      const isCritical = std.overallPercentage < 60;
                      const isCondonation =
                        std.overallPercentage >= 60 &&
                        std.overallPercentage < data.meta.threshold;

                      return (
                        <tr
                          key={std._id}
                          className={
                            isCritical
                              ? 'bg-rose-50/50 font-medium'
                              : isCondonation
                              ? 'bg-amber-50/40'
                              : 'hover:bg-slate-50/50'
                          }
                        >
                          <td className="py-2 px-2 border-r border-slate-200 text-center text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2 border-r border-slate-200 font-mono font-bold text-slate-800">
                            {std.collegeId}
                          </td>
                          <td className="py-2 px-2 border-r border-slate-200 font-semibold text-slate-900">
                            {std.name}
                          </td>

                          {/* Subject columns */}
                          {data.courses.map((c) => {
                            const sub = std.subjects[c.code] || {
                              total: 0,
                              attended: 0,
                              percentage: 100,
                            };
                            const isSubShort =
                              sub.total > 0 && sub.percentage < data.meta.threshold;

                            return (
                              <td
                                key={c.code}
                                className={`py-2 px-1.5 border-r border-slate-200 text-center font-mono ${
                                  isSubShort ? 'text-rose-700 font-bold bg-rose-50/70' : ''
                                }`}
                              >
                                {sub.total > 0
                                  ? `${sub.attended}/${sub.total} (${sub.percentage}%)`
                                  : '—'}
                              </td>
                            );
                          })}

                          <td className="py-2 px-2 border-r border-slate-200 text-center font-bold font-mono">
                            {std.totalAttended}/{std.totalConducted}
                          </td>

                          <td className="py-2 px-2 border-r border-slate-200 text-center font-black">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                std.overallPercentage >= data.meta.threshold
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isCondonation
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {std.overallPercentage}%
                            </span>
                          </td>

                          <td className="py-2 px-2 text-center text-[10px] font-bold">
                            <span
                              className={
                                std.status === 'Eligible'
                                  ? 'text-emerald-700'
                                  : std.status === 'Condonation Required'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }
                            >
                              {std.status === 'Eligible'
                                ? 'ELIGIBLE'
                                : std.status === 'Condonation Required'
                                ? 'CONDONATION'
                                : 'DETENTION'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 4. Subject Legend & Faculty Mapping Table */}
              <div className="mt-4 pt-3 border-t border-slate-200">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Subject Nomenclature & Faculty Allocation Index:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] text-slate-600">
                  {data.courses.map((c) => (
                    <div
                      key={c.code}
                      className="p-1.5 bg-slate-50 border border-slate-200 rounded"
                    >
                      <strong>{c.code}</strong>: {c.name}
                      <span className="block text-slate-500 italic mt-0.5">
                        Faculty: {c.faculty}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. Statutory Notes */}
              <div className="mt-4 p-2 bg-slate-50 rounded text-[9px] text-slate-500 space-y-0.5 border border-slate-200">
                <div>
                  <strong>VTU Regulation 06OB 9.1:</strong> Students securing less than
                  75% attendance in any theory / laboratory subject shall not be permitted
                  to appear for the University Semester Examinations in that subject.
                </div>
                <div>
                  <strong>Condonation (65% to 74.9%):</strong> Permissible only on genuine
                  medical grounds or official University deputation with prior written
                  sanction of the Principal / Dean.
                </div>
              </div>

              {/* 6. Authorized Official Signature Lines */}
              <div className="mt-12 pt-6 border-t-2 border-slate-400">
                <div className="grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-800">
                  <div>
                    <div className="h-12 border-b border-dashed border-slate-500 mb-2"></div>
                    <div>Signature of Class Coordinator</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      Date: ______________
                    </div>
                  </div>

                  <div>
                    <div className="h-12 border-b border-dashed border-slate-500 mb-2"></div>
                    <div>Signature of Head of Department</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      Department of {data.meta.department}
                    </div>
                  </div>

                  <div>
                    <div className="h-12 border-b border-dashed border-slate-500 mb-2"></div>
                    <div>Principal / Dean Academics</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      Shree Devi Institute of Technology
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
