import React, { useState, useEffect, useRef, useMemo } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { useAuth } from '../context/AuthContext';
import {
  FileText,
  Printer,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  BookOpen,
  Calendar,
  Building,
  GraduationCap,
  RefreshCw,
  Search,
  Sliders,
  ShieldCheck,
  Award,
  ChevronRight,
  Eye,
} from 'lucide-react';

export const MarksReport = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const isAdmin = user?.role === 'admin';
  const isHod = user?.role === 'hod';
  const isFaculty = user?.role === 'faculty';

  // Filters State
  const [department, setDepartment] = useState(() =>
    (isHod || isFaculty) && user?.department ? user.department : 'CSE'
  );
  const [semester, setSemester] = useState('5');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [reportMode, setReportMode] = useState('form-a'); // 'form-a' (Single Subject) or 'consolidated' (All Subjects Matrix)
  const [searchQuery, setSearchQuery] = useState('');

  // Data State
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [error, setError] = useState(null);

  const printRef = useRef(null);

  // Fetch Consolidated Marks & Form-A Data
  useEffect(() => {
    fetchRegisterData();
  }, [department, semester, section, academicYear, selectedCourseId]);

  const fetchRegisterData = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department,
        semester,
        section,
        academicYear,
        ...(selectedCourseId !== 'ALL' ? { courseId: selectedCourseId } : {}),
      });

      const res = await fetch(`/api/marks/consolidated-register?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (result.success) {
        setReportData(result);
        // If single course was loaded, auto-select it or keep track
        if (selectedCourseId === 'ALL' && result.courses && result.courses.length > 0 && reportMode === 'form-a') {
          // Keep as is or pick first course for single form-a view
        }
      } else {
        setError(result.message || 'Failed to generate VTU IA Marks Register.');
      }
    } catch (err) {
      console.error('Error generating marks report:', err);
      setError('Network connection error while compiling official VTU IA marks report.');
    } finally {
      setLoading(false);
    }
  };

  // High Resolution PDF Export
  const handleDownloadPDF = async () => {
    if (!printRef.current) return;
    setExportingPdf(true);

    try {
      const element = printRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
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

      const margin = 8;
      const printWidth = pdfWidth - margin * 2;
      const printHeight = (canvas.height * printWidth) / canvas.width;

      let position = margin;
      let heightLeft = printHeight;

      // First page
      pdf.addImage(imgData, 'PNG', margin, position, printWidth, Math.min(printHeight, pdfHeight - margin * 2));
      heightLeft -= (pdfHeight - margin * 2);

      // Subsequent pages if long document
      while (heightLeft > 0) {
        pdf.addPage();
        position = margin - (printHeight - heightLeft);
        pdf.addImage(imgData, 'PNG', margin, position, printWidth, printHeight);
        heightLeft -= (pdfHeight - margin * 2);
      }

      const filename = reportMode === 'form-a'
        ? `VTU_CIE_FormA_${department}_Sem${semester}_Sec${section}_${academicYear}.pdf`
        : `Consolidated_VTU_CIE_Register_${department}_Sem${semester}_Sec${section}_${academicYear}.pdf`;

      pdf.save(filename);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Could not export PDF directly. You can use the Print / Save as PDF option.');
    } finally {
      setExportingPdf(false);
    }
  };

  // Browser Native Print
  const handlePrint = () => {
    window.print();
  };

  // Filter students based on search query
  const filteredStudents = useMemo(() => {
    if (!reportData?.students) return [];
    if (!searchQuery.trim()) return reportData.students;
    const q = searchQuery.toLowerCase();
    return reportData.students.filter(
      (s) =>
        (s.student?.name || '').toLowerCase().includes(q) ||
        (s.student?.collegeId || '').toLowerCase().includes(q)
    );
  }, [reportData, searchQuery]);

  const activeCourse = reportData?.singleCourse || (reportData?.courses && reportData.courses[0]);

  return (
    <div className="space-y-6">
      {/* Action Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 print:hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-800">
                  Consolidated VTU IA Marks Register & Official Reports
                </h2>
                <span className="px-2 py-0.5 text-2xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  VTU Form-A Compliant
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Generate student-wise CIE marks registers, VTU Form-A rosters, and combined attendance exam clearance sheets.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <button
              onClick={handlePrint}
              disabled={loading || !reportData}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer border border-slate-300 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>Print Register</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              disabled={loading || !reportData || exportingPdf}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              {exportingPdf ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download VTU PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* View Mode Switcher & Filters */}
        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 md:grid-cols-6 gap-3.5">
          {/* Mode Switcher */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Register Format
            </label>
            <select
              value={reportMode}
              onChange={(e) => {
                const mode = e.target.value;
                setReportMode(mode);
                if (mode === 'consolidated') {
                  setSelectedCourseId('ALL');
                }
              }}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="form-a">VTU Form-A (Subject-Specific)</option>
              <option value="consolidated">Consolidated Semester Register</option>
            </select>
          </div>

          {/* Department */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Department
            </label>
            <select
              value={department}
              disabled={isHod || isFaculty}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:cursor-not-allowed cursor-pointer"
            >
              <option value="CSE">Computer Science (CSE)</option>
              <option value="ISE">Information Science (ISE)</option>
              <option value="AIML">AI & Machine Learning (AIML)</option>
              <option value="ECE">Electronics (ECE)</option>
              <option value="ME">Mechanical (ME)</option>
              <option value="CIVIL">Civil Engg (CIVIL)</option>
              <option value="MBA">MBA</option>
              <option value="MCA">MCA</option>
              <option value="BASIC">Basic Sciences (BASIC)</option>
            </select>
          </div>

          {/* Semester */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Semester
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
              <option value="3">Semester 3</option>
              <option value="4">Semester 4</option>
              <option value="5">Semester 5</option>
              <option value="6">Semester 6</option>
              <option value="7">Semester 7</option>
              <option value="8">Semester 8</option>
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
              <option value="ALL">All Sections</option>
            </select>
          </div>

          {/* Course Selection (Form-A Mode) */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Subject
            </label>
            <select
              value={selectedCourseId}
              disabled={reportMode === 'consolidated'}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:cursor-not-allowed cursor-pointer"
            >
              {reportMode === 'consolidated' ? (
                <option value="ALL">All Subjects Consolidated</option>
              ) : (
                <>
                  <option value="ALL">Select Subject...</option>
                  {reportData?.courses?.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          {/* Academic Year */}
          <div>
            <label className="block text-2xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="2026-2027">2026-2027 (Current)</option>
              <option value="2025-2026">2025-2026</option>
            </select>
          </div>
        </div>

        {/* Quick Search & Summary KPI Pills */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by student name or USN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400"
            />
          </div>

          {reportData?.summary && (
            <div className="flex flex-wrap items-center gap-2 text-2xs font-bold">
              <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
                Total Enrolled: {reportData.summary.totalStudents}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                Eligible: {reportData.summary.eligibleStudentsCount}
              </span>
              {reportData.summary.condonationStudentsCount > 0 && (
                <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                  Condonation Needed: {reportData.summary.condonationStudentsCount}
                </span>
              )}
              {reportData.summary.ineligibleStudentsCount > 0 && (
                <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                  Not Eligible: {reportData.summary.ineligibleStudentsCount}
                </span>
              )}
              {reportData.summary.pendingStudentsCount > 0 && (
                <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                  Pending Verification: {reportData.summary.pendingStudentsCount}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center">
          <RefreshCw className="w-9 h-9 animate-spin text-indigo-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            Compiling VTU IA Marks Register...
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Aggregating internal assessments, assignments, and live attendance metrics for {department} Sem {semester}
          </p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">Unable to Generate Register</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{error}</p>
          <button
            onClick={fetchRegisterData}
            className="mt-4 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Printable Paper Canvas */}
      {!loading && !error && reportData && (
        <div className="w-full overflow-x-auto rounded-2xl print:overflow-visible">
        <div
          ref={printRef}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 print:p-0 print:border-none print:shadow-none print:rounded-none text-slate-900"
          style={{ minWidth: '950px' }}
        >
          {/* Institutional Header (Official SDIT Mangalore & VTU Format) */}
          <div className="text-center pb-5 border-b-2 border-slate-800 mb-6">
            <div className="flex items-center justify-between mb-2">
              <div className="text-left text-2xs font-semibold text-slate-500">
                <div>COLLEGE CODE: 4SD</div>
                <div>SDIT MANGALORE</div>
              </div>
              <div>
                <h1 className="text-xl font-black uppercase tracking-wide text-slate-900">
                  SHREE DEVI INSTITUTE OF TECHNOLOGY
                </h1>
                <p className="text-2xs font-medium text-slate-600 mt-0.5">
                  Airport Road, Kenjar, Mangaluru, Karnataka - 574225
                </p>
                <p className="text-2xs font-bold text-slate-700 mt-0.5">
                  (Affiliated to Visvesvaraya Technological University, Belagavi & Approved by AICTE, New Delhi)
                </p>
              </div>
              <div className="text-right text-2xs font-semibold text-slate-500">
                <div>VTU REGULATION</div>
                <div>2021 / 2022 SCHEME</div>
              </div>
            </div>

            <div className="mt-4 inline-block px-4 py-1.5 rounded-sm bg-slate-900 text-white font-extrabold text-xs uppercase tracking-wider">
              {reportMode === 'form-a'
                ? 'CONTINUOUS INTERNAL EVALUATION (CIE) MARKS REGISTER — FORM-A'
                : 'CONSOLIDATED CIE MARKS & VTU EXAM ELIGIBILITY REGISTER'}
            </div>

            <div className="grid grid-cols-4 gap-2 text-2xs font-bold text-slate-800 mt-4 text-left bg-slate-50 p-2.5 border border-slate-300 rounded">
              <div>
                <span className="text-slate-500">DEPARTMENT: </span>
                <span>{reportData.metadata.department}</span>
              </div>
              <div>
                <span className="text-slate-500">SEMESTER & SEC: </span>
                <span>
                  SEM {reportData.metadata.semester} - SEC {reportData.metadata.section}
                </span>
              </div>
              <div>
                <span className="text-slate-500">ACADEMIC YEAR: </span>
                <span>{reportData.metadata.academicYear}</span>
              </div>
              <div>
                <span className="text-slate-500">DATE: </span>
                <span>{new Date(reportData.metadata.generatedAt).toLocaleDateString('en-IN')}</span>
              </div>

              {reportMode === 'form-a' && activeCourse && (
                <>
                  <div className="col-span-2">
                    <span className="text-slate-500">COURSE: </span>
                    <span>
                      {activeCourse.code} — {activeCourse.name} ({activeCourse.type?.toUpperCase() || 'THEORY'})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">FACULTY IN CHARGE: </span>
                    <span>
                      {(typeof activeCourse.faculty === 'object'
                        ? activeCourse.faculty?.name
                        : activeCourse.faculty) || 'Assigned Faculty'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">MAX / MIN CIE: </span>
                    <span>50 / 20 MARKS (40%)</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* TABLE VIEW 1: VTU FORM-A (Single Subject Detailed Breakdown) */}
          {reportMode === 'form-a' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-slate-400 text-2xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-extrabold text-center border-b border-slate-400">
                    <th className="border border-slate-400 p-1.5 w-8" rowSpan="2">
                      SL NO
                    </th>
                    <th className="border border-slate-400 p-1.5 w-24" rowSpan="2">
                      USN
                    </th>
                    <th className="border border-slate-400 p-1.5 text-left pl-3" rowSpan="2">
                      STUDENT NAME
                    </th>
                    {activeCourse?.type === 'lab' ? (
                      <>
                        <th className="border border-slate-400 p-1.5" colSpan="2">
                          LAB EVALUATION COMPONENTS
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="border border-slate-400 p-1.5" colSpan="4">
                          INTERNAL ASSESSMENTS (MAX 30)
                        </th>
                        <th className="border border-slate-400 p-1.5" colSpan="3">
                          ASSIGNMENTS / ACTIVITIES (MAX 20)
                        </th>
                      </>
                    )}
                    <th className="border border-slate-400 p-1.5 w-16" rowSpan="2">
                      TOTAL CIE
                      <div className="text-3xs font-normal">(MAX 50)</div>
                    </th>
                    <th className="border border-slate-400 p-1.5 w-12" rowSpan="2">
                      GRADE
                    </th>
                    <th className="border border-slate-400 p-1.5 w-16" rowSpan="2">
                      ATTD %
                    </th>
                    <th className="border border-slate-400 p-1.5 w-24" rowSpan="2">
                      VTU EXAM CLEARANCE
                    </th>
                    <th className="border border-slate-400 p-1.5 w-20" rowSpan="2">
                      SIGNATURE
                    </th>
                  </tr>

                  {/* Sub-Headers */}
                  <tr className="bg-slate-50 text-slate-700 font-bold text-center border-b border-slate-400 text-3xs">
                    {activeCourse?.type === 'lab' ? (
                      <>
                        <th className="border border-slate-400 p-1">CONT. EVAL (30)</th>
                        <th className="border border-slate-400 p-1">TEST (20)</th>
                      </>
                    ) : (
                      <>
                        <th className="border border-slate-400 p-1">IA-1 (30)</th>
                        <th className="border border-slate-400 p-1">IA-2 (30)</th>
                        <th className="border border-slate-400 p-1">IA-3 (30)</th>
                        <th className="border border-slate-400 p-1 bg-indigo-50/70 text-indigo-900">
                          BEST-OF-TWO (30)
                        </th>
                        <th className="border border-slate-400 p-1">A-1 (10)</th>
                        <th className="border border-slate-400 p-1">A-2 (10)</th>
                        <th className="border border-slate-400 p-1 bg-indigo-50/70 text-indigo-900">
                          TOTAL (20)
                        </th>
                      </>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan="14" className="text-center py-6 text-slate-500 font-semibold">
                        No student records match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((std, idx) => {
                      const subject = std.subjects.find(
                        (s) => s.courseId?.toString() === activeCourse?._id?.toString()
                      ) || std.subjects[0];

                      const totalCie = subject ? subject.totalCieMarks : 0;
                      const isPassing = totalCie >= 20;
                      const attPct = subject?.attendance?.percentage ?? 100;
                      const isShortage = attPct < 75;

                      return (
                        <tr
                          key={std.student._id}
                          className={`border-b border-slate-300 text-center hover:bg-slate-50/60 ${
                            !isPassing || isShortage ? 'bg-rose-50/20' : ''
                          }`}
                        >
                          <td className="border border-slate-300 p-1.5 font-mono">{idx + 1}</td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold text-slate-800">
                            {std.student.collegeId}
                          </td>
                          <td className="border border-slate-300 p-1.5 text-left pl-3 font-semibold text-slate-900 whitespace-nowrap">
                            {std.student.name}
                          </td>

                          {activeCourse?.type === 'lab' ? (
                            <>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.labContinuous?.isAbsent
                                  ? 'AB'
                                  : subject?.labContinuous?.marks ?? '—'}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.labInternalTest?.isAbsent
                                  ? 'AB'
                                  : subject?.labInternalTest?.marks ?? '—'}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.ia1?.isAbsent ? (
                                  <span className="text-rose-600 font-bold">AB</span>
                                ) : (
                                  subject?.ia1?.marks ?? '—'
                                )}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.ia2?.isAbsent ? (
                                  <span className="text-rose-600 font-bold">AB</span>
                                ) : (
                                  subject?.ia2?.marks ?? '—'
                                )}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.ia3?.isAbsent ? (
                                  <span className="text-rose-600 font-bold">AB</span>
                                ) : (
                                  subject?.ia3?.marks ?? '—'
                                )}
                              </td>
                              <td className="border border-slate-300 p-1.5 font-bold bg-indigo-50/40 text-indigo-950">
                                {subject?.iaAverage ?? '—'}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.assignment1?.isAbsent
                                  ? 'AB'
                                  : subject?.assignment1?.marks ?? '—'}
                              </td>
                              <td className="border border-slate-300 p-1.5">
                                {subject?.assignment2?.isAbsent
                                  ? 'AB'
                                  : subject?.assignment2?.marks ?? '—'}
                              </td>
                              <td className="border border-slate-300 p-1.5 font-bold bg-indigo-50/40 text-indigo-950">
                                {subject?.assignmentTotal ?? '—'}
                              </td>
                            </>
                          )}

                          <td className="border border-slate-300 p-1.5 font-mono font-black text-slate-900 bg-slate-50/60">
                            {totalCie}
                          </td>
                          <td className="border border-slate-300 p-1.5 font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded text-3xs ${
                                subject?.gradeLetter === 'F'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {subject?.gradeLetter || '—'}
                            </span>
                          </td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold">
                            <span
                              className={
                                attPct < 65
                                  ? 'text-rose-600 font-black'
                                  : attPct < 75
                                  ? 'text-amber-600'
                                  : 'text-slate-800'
                              }
                            >
                              {attPct}%
                            </span>
                          </td>
                          <td className="border border-slate-300 p-1.5 font-bold">
                            {subject?.subjectEligibility === 'Eligible' ? (
                              <span className="text-emerald-700 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded text-3xs">
                                Eligible
                              </span>
                            ) : subject?.subjectEligibility === 'Condonation Required' ? (
                              <span className="text-amber-700 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded text-3xs">
                                Condonation
                              </span>
                            ) : subject?.subjectEligibility === 'Not Eligible' ? (
                              <span className="text-rose-700 bg-rose-50 border border-rose-300 px-1.5 py-0.5 rounded text-3xs">
                                Not Eligible
                              </span>
                            ) : (
                              <span className="text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded text-3xs">
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="border border-slate-300 p-1.5 text-center text-3xs text-slate-300">
                            ________________
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TABLE VIEW 2: CONSOLIDATED SEMESTER MARKS MATRIX (All Subjects Cross-Roster) */}
          {reportMode === 'consolidated' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-slate-400 text-2xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-extrabold text-center border-b border-slate-400">
                    <th className="border border-slate-400 p-1.5 w-8">SL</th>
                    <th className="border border-slate-400 p-1.5 w-24">USN</th>
                    <th className="border border-slate-400 p-1.5 text-left pl-3">STUDENT NAME</th>
                    {reportData.courses.map((c) => (
                      <th key={c._id} className="border border-slate-400 p-1.5 text-center" colSpan="2">
                        {c.code}
                        <div className="text-3xs font-medium text-slate-500">
                          {c.type === 'lab' ? 'LAB' : 'THEORY'} (CR:{c.credits})
                        </div>
                      </th>
                    ))}
                    <th className="border border-slate-400 p-1.5 w-16">TOTAL CIE</th>
                    <th className="border border-slate-400 p-1.5 w-14">CIE %</th>
                    <th className="border border-slate-400 p-1.5 w-14">ATTD %</th>
                    <th className="border border-slate-400 p-1.5 w-28">EXAM STATUS</th>
                  </tr>

                  {/* Sub-header row for CIE & Attd per course */}
                  <tr className="bg-slate-50 text-slate-700 font-bold text-center border-b border-slate-400 text-3xs">
                    <th className="border border-slate-400" colSpan="3"></th>
                    {reportData.courses.map((c) => (
                      <React.Fragment key={`sub_${c._id}`}>
                        <th className="border border-slate-400 p-1 text-slate-900 bg-indigo-50/50">CIE (50)</th>
                        <th className="border border-slate-400 p-1 text-slate-600">ATT %</th>
                      </React.Fragment>
                    ))}
                    <th className="border border-slate-400" colSpan="4"></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7 + reportData.courses.length * 2} className="text-center py-6 text-slate-500 font-semibold">
                        No students enrolled in this section.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((std, idx) => {
                      return (
                        <tr
                          key={std.student._id}
                          className={`border-b border-slate-300 text-center hover:bg-slate-50/60 ${
                            std.overallEligibility === 'Not Eligible' ? 'bg-rose-50/20' : ''
                          }`}
                        >
                          <td className="border border-slate-300 p-1.5 font-mono">{idx + 1}</td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold text-slate-800">
                            {std.student.collegeId}
                          </td>
                          <td className="border border-slate-300 p-1.5 text-left pl-3 font-semibold text-slate-900 whitespace-nowrap">
                            {std.student.name}
                          </td>

                          {reportData.courses.map((c) => {
                            const sub = std.subjects.find((s) => s.courseId?.toString() === c._id.toString());
                            const cie = sub ? sub.totalCieMarks : '—';
                            const att = sub?.attendance?.percentage ?? '—';
                            const isFail = typeof cie === 'number' && cie < 20;
                            const isShort = typeof att === 'number' && att < 75;

                            return (
                              <React.Fragment key={`cell_${std.student._id}_${c._id}`}>
                                <td
                                  className={`border border-slate-300 p-1.5 font-mono font-bold ${
                                    isFail ? 'text-rose-600 bg-rose-50/60 font-black' : 'text-slate-800'
                                  }`}
                                >
                                  {cie}
                                </td>
                                <td
                                  className={`border border-slate-300 p-1.5 font-mono text-3xs ${
                                    isShort ? 'text-amber-600 font-bold' : 'text-slate-500'
                                  }`}
                                >
                                  {att}%
                                </td>
                              </React.Fragment>
                            );
                          })}

                          <td className="border border-slate-300 p-1.5 font-mono font-black text-slate-900 bg-slate-50/60">
                            {std.totalCieEarned}
                          </td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold">
                            {std.overallPercentage}%
                          </td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold">
                            <span
                              className={
                                std.overallAttendance?.percentage < 75 ? 'text-rose-600' : 'text-slate-800'
                              }
                            >
                              {std.overallAttendance?.percentage}%
                            </span>
                          </td>
                          <td className="border border-slate-300 p-1.5 font-bold">
                            {std.overallEligibility === 'Eligible' ? (
                              <span className="text-emerald-700 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded text-3xs">
                                Eligible
                              </span>
                            ) : std.overallEligibility === 'Condonation Required' ? (
                              <span className="text-amber-700 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded text-3xs">
                                Condonation Req.
                              </span>
                            ) : std.overallEligibility === 'Not Eligible' ? (
                              <span className="text-rose-700 bg-rose-50 border border-rose-300 px-2 py-0.5 rounded text-3xs">
                                Not Eligible
                              </span>
                            ) : (
                              <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded text-3xs">
                                Pending
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Statutory Verification Notes & Rules */}
          <div className="mt-6 p-3 bg-slate-50 border border-slate-200 rounded text-3xs text-slate-600 space-y-1">
            <div className="font-bold text-slate-800 uppercase">
              VTU Academic Regulations & Form-A Compliance Declarations:
            </div>
            <div>
              1. <strong>CIE Passing Requirement:</strong> A student must secure a minimum of 40% (20 marks out of 50) in Continuous Internal Evaluation (CIE) to be eligible to appear for the VTU Semester End Examination (SEE) in the respective subject.
            </div>
            <div>
              2. <strong>Attendance Requirement:</strong> Minimum 75% attendance is mandatory in each subject. Students having 65% to 74% attendance are eligible only upon obtaining authorized condonation from the Principal on valid medical/co-curricular grounds.
            </div>
            <div>
              3. <strong>Best-of-Two IA Rule:</strong> For theory subjects, internal assessment test marks are computed as the average of the best two test performances out of three officially conducted internal tests.
            </div>
          </div>

          {/* Official Signatures & Seal Placeholders */}
          <div className="mt-12 pt-6 grid grid-cols-4 gap-6 text-center text-2xs font-bold text-slate-800">
            <div>
              <div className="h-12 border-b border-dashed border-slate-400 mb-1"></div>
              <div>Faculty In-Charge</div>
              <div className="text-3xs text-slate-500 font-normal">Signature & Date</div>
            </div>

            <div>
              <div className="h-12 border-b border-dashed border-slate-400 mb-1"></div>
              <div>IA Coordinator</div>
              <div className="text-3xs text-slate-500 font-normal">Scrutiny Verification</div>
            </div>

            <div>
              <div className="h-12 border-b border-dashed border-slate-400 mb-1"></div>
              <div>Head of Department (HOD)</div>
              <div className="text-3xs text-slate-500 font-normal">Department Seal & Signature</div>
            </div>

            <div>
              <div className="h-12 border-b border-dashed border-slate-400 mb-1"></div>
              <div>Principal / Dean</div>
              <div className="text-3xs text-slate-500 font-normal">Institutional Seal & Approval</div>
            </div>
          </div>

          {/* Report Footer */}
          <div className="mt-8 pt-3 border-t border-slate-200 flex items-center justify-between text-3xs text-slate-400">
            <div>
              Generated via Campus360 Integrated Academic ERP • Shree Devi Institute of Technology
            </div>
            <div>
              System Record Timestamp: {new Date(reportData.metadata.generatedAt).toLocaleString('en-IN')}
            </div>
            <div>Page 1 of 1</div>
          </div>
        </div>
        </div>
      )}
    </div>
  );
};
