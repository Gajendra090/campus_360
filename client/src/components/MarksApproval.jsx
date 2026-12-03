import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Filter,
  Download,
  Printer,
  Search,
  RefreshCw,
  Eye,
  Lock,
  Unlock,
  ChevronRight,
  TrendingUp,
  FileCheck,
  Send,
  AlertCircle,
  Check,
  FileText,
  Sliders,
  History,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const MarksApproval = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const isAdmin = user?.role === 'admin';
  const isHod = user?.role === 'hod';

  // Filters state
  const [department, setDepartment] = useState(() =>
    isAdmin || !user?.department || user.department === 'ADMIN' ? 'CSE' : user.department
  );
  const [semester, setSemester] = useState('5');
  const [section, setSection] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL', 'submitted', 'approved', 'published', 'draft'

  // Analytics & Course Breakdown state
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [courses, setCourses] = useState([]);
  const [notification, setNotification] = useState(null);

  // Detailed Sheet Scrutiny Modal state
  const [scrutinySheetId, setScrutinySheetId] = useState(null);
  const [scrutinySheet, setScrutinySheet] = useState(null);
  const [loadingSheet, setLoadingSheet] = useState(false);

  // 1. Fetch Department CIE Analytics & Course Overview
  useEffect(() => {
    fetchDepartmentAnalytics();
  }, [department, semester, section, academicYear]);

  const fetchDepartmentAnalytics = async () => {
    setLoading(true);
    setNotification(null);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department,
        semester,
        section,
        academicYear,
      });

      const res = await fetch(`/api/marks/department-analytics?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (result.success) {
        setAnalytics(result.summary || result.metrics || null);
        setCourses(result.courses || []);
      } else {
        setNotification({
          type: 'error',
          message: result.message || 'Failed to load department CIE analytics.',
        });
      }
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setNotification({
        type: 'error',
        message: 'Network error while retrieving CIE scrutiny register.',
      });
    } finally {
      setLoading(false);
    }
  };

  // 2. Open Sheet for Detailed Scrutiny
  const openScrutinySheet = async (sheetId) => {
    setScrutinySheetId(sheetId);
    setLoadingSheet(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/marks/sheet?sheetId=${sheetId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (result.success && result.data) {
        setScrutinySheet(result.data);
      } else {
        setNotification({
          type: 'error',
          message: result.message || 'Unable to open assessment sheet.',
        });
        setScrutinySheetId(null);
      }
    } catch (err) {
      console.error('Error opening scrutiny sheet:', err);
      setNotification({
        type: 'error',
        message: 'Network error while opening assessment sheet.',
      });
      setScrutinySheetId(null);
    } finally {
      setLoadingSheet(false);
    }
  };

  // 3. CSV Export of Department CIE Register
  const handleExportCSV = () => {
    if (!courses.length) {
      alert('No marksheet records available to export.');
      return;
    }

    const headers = [
      'Course Code',
      'Course Name',
      'Faculty',
      'Semester',
      'Section',
      'Status',
      'Total Enrolled',
      'Passed (>=20)',
      'Failed (<20)',
      'Pass %',
      'Class Average CIE',
      'Highest Score',
      'Lowest Score',
    ];

    const rows = courses.map((c) => [
      `"${c.courseCode}"`,
      `"${c.courseName}"`,
      `"${c.faculty}"`,
      c.semester || semester,
      c.section || section,
      c.status.toUpperCase(),
      c.totalEnrolled,
      c.passed,
      c.failed,
      `${c.passPercentage}%`,
      c.averageScore,
      c.highestScore,
      c.lowestScore,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `SDIT_${department}_Sem${semester}_CIE_Marks_Register_${academicYear}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Courses based on Status selection
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (statusFilter === 'ALL') return true;
      return c.status === statusFilter;
    });
  }, [courses, statusFilter]);

  // Scrutiny Sheet Anomalies Detector
  const sheetAnomalies = useMemo(() => {
    if (!scrutinySheet || !Array.isArray(scrutinySheet.entries)) return [];
    const list = [];
    scrutinySheet.entries.forEach((e) => {
      const studentName = e.student?.name || 'Student';
      const usn = e.student?.collegeId || 'N/A';

      // Check CIE Shortage (< 20)
      if (Number(e.totalCieMarks || 0) < (scrutinySheet.config?.passingMin || 20)) {
        list.push({
          type: 'shortage',
          student: `${studentName} (${usn})`,
          detail: `CIE score is ${e.totalCieMarks}/50 (Below VTU passing min 20). Detention alert.`,
        });
      }

      // Check High Scores (>= 48)
      if (Number(e.totalCieMarks || 0) >= 48) {
        list.push({
          type: 'high_score',
          student: `${studentName} (${usn})`,
          detail: `Outstanding score of ${e.totalCieMarks}/50 (Grade O). Bluebook rubrics verified.`,
        });
      }

      // Check Absences
      if (scrutinySheet.assessmentType === 'theory') {
        if (e.ia1?.isAbsent) list.push({ type: 'absent', student: `${studentName} (${usn})`, detail: 'Marked Absent on IA-1' });
        if (e.ia2?.isAbsent) list.push({ type: 'absent', student: `${studentName} (${usn})`, detail: 'Marked Absent on IA-2' });
        if (e.ia3?.isAbsent) list.push({ type: 'absent', student: `${studentName} (${usn})`, detail: 'Marked Absent on IA-3' });
      }
    });

    return list;
  }, [scrutinySheet]);

  const publishedCount = courses.filter((c) => c.status === 'published').length;

  return (
    <div className="space-y-6">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-purple-600 mb-1">
              <Award className="w-4 h-4" />
              <span>Department CIE Overview (Read-Only)</span>
            </div>
            <h2 className="text-xl font-bold text-slate-800">
              Internal Assessment (CIE) Marks Analytics & Register
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Read-only department analytics & marks register (marks are added, edited, deleted, and published exclusively by Faculty)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              disabled={loading || !courses.length}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-purple-600" />
              <span>Export CSV Register</span>
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Report</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mt-5">
          {/* Department */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Department
            </label>
            <select
              value={department}
              disabled={!isAdmin}
              onChange={(e) => setDepartment(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-medium rounded-lg border ${
                isAdmin ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 text-slate-600 cursor-not-allowed'
              }`}
            >
              <option value="CSE">Computer Science (CSE)</option>
              <option value="ECE">Electronics (ECE)</option>
              <option value="ISE">Information Science (ISE)</option>
              <option value="AIML">AI & Machine Learning (AIML)</option>
              <option value="ME">Mechanical Engineering (ME)</option>
              <option value="CIVIL">Civil Engineering (CIVIL)</option>
              <option value="MBA">MBA</option>
              <option value="MCA">MCA</option>
              <option value="BASIC">Basic Sciences (BASIC)</option>
            </select>
          </div>

          {/* Semester */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Semester
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">All Semesters</option>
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
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          {/* Academic Year */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="2026-2027">2026-2027</option>
              <option value="2025-2026">2025-2026</option>
            </select>
          </div>

          {/* Lifecycle Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Lifecycle Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="published">Published (Live to Students)</option>
              <option value="draft">Draft (In Progress)</option>
              <option value="submitted">Submitted (Legacy)</option>
              <option value="approved">Approved (Legacy)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Notification Alert */}
      {notification && (
        <div
          className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : notification.type === 'warning'
              ? 'bg-amber-50 text-amber-800 border border-amber-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' && <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />}
            {notification.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />}
            {notification.type === 'error' && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold hover:underline cursor-pointer ml-3 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3. Department Analytics Summary Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Sheets
          </span>
          <p className="text-xl font-bold text-slate-800 mt-0.5">
            {analytics?.totalAssessmentSheets || courses.length}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Published Sheets
          </span>
          <p className="text-xl font-bold text-emerald-700 mt-0.5 flex items-center gap-1.5">
            <span>{publishedCount}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase font-bold">
              Faculty Live
            </span>
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Students Evaluated
          </span>
          <p className="text-xl font-bold text-slate-800 mt-0.5">
            {analytics?.totalStudentsEvaluated || 0}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Dept Average CIE
          </span>
          <p className="text-xl font-bold text-purple-700 mt-0.5">
            {analytics?.averageCie || 0} <span className="text-xs text-slate-400 font-normal">/ 50</span>
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Overall Pass %
          </span>
          <p className="text-xl font-bold text-emerald-700 mt-0.5">
            {analytics?.overallPassPercentage ?? 0}%
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            CIE Shortage (&lt; 20)
          </span>
          <p className="text-xl font-bold text-rose-600 mt-0.5">
            {analytics?.totalFailing || 0}
          </p>
        </div>
      </div>

      {/* 4. Assessment Sheets Overview Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Department CIE Courses & Publication Register
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filteredCourses.length} course assessment offerings for {department} Semester {semester}
            </p>
          </div>

          <span className="text-xs font-medium text-slate-500">
            {publishedCount} of {courses.length} published by faculty
          </span>
        </div>

        {loading ? (
          <div className="p-16 text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-700">Loading Scrutiny Register...</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <FileCheck className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-bold text-slate-600">No assessment sheets found</p>
            <p className="text-[11px] text-slate-400 mt-1">
              No faculty has initiated marks entry for the selected filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-bold text-[11px]">
                  <th className="py-3 px-3 w-10 text-center">#</th>
                  <th className="py-3 px-3 min-w-[200px]">Course Code & Title</th>
                  <th className="py-3 px-3 min-w-[130px]">Faculty</th>
                  <th className="py-3 px-2 text-center min-w-[70px]">Sec</th>
                  <th className="py-3 px-2 text-center min-w-[80px]">Enrolled</th>
                  <th className="py-3 px-2 text-center min-w-[70px]">Pass</th>
                  <th className="py-3 px-2 text-center min-w-[70px]">Fail</th>
                  <th className="py-3 px-3 text-center min-w-[90px]">Avg CIE</th>
                  <th className="py-3 px-2 text-center min-w-[80px]">High / Low</th>
                  <th className="py-3 px-3 text-center min-w-[120px]">Status</th>
                  <th className="py-3 px-3 text-right min-w-[180px]">Scrutiny Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCourses.map((c, idx) => {
                  const isSubmitted = c.status === 'submitted';
                  const isApproved = c.status === 'approved';
                  const isPublished = c.status === 'published';
                  const isDraft = c.status === 'draft';

                  return (
                    <tr
                      key={c.sheetId || idx}
                      className={`hover:bg-slate-50/80 transition ${
                        isSubmitted ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      <td className="py-3 px-3 text-center text-slate-400 font-medium">
                        {idx + 1}
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800">{c.courseCode}</div>
                        <div className="text-[11px] text-slate-500">{c.courseName}</div>
                      </td>

                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {c.faculty || 'Unassigned'}
                      </td>

                      <td className="py-3 px-2 text-center font-bold text-slate-700">
                        {c.section || 'A'}
                      </td>

                      <td className="py-3 px-2 text-center text-slate-700 font-medium">
                        {c.totalEnrolled}
                      </td>

                      <td className="py-3 px-2 text-center text-emerald-700 font-bold">
                        {c.passed}
                      </td>

                      <td className="py-3 px-2 text-center text-rose-600 font-bold">
                        {c.failed}
                      </td>

                      <td className="py-3 px-3 text-center font-extrabold text-purple-700">
                        {c.averageScore} <span className="text-[10px] text-slate-400 font-normal">/50</span>
                      </td>

                      <td className="py-3 px-2 text-center text-slate-600 font-mono text-[11px]">
                        {c.highestScore} / {c.lowestScore}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                            isSubmitted
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : isApproved
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : isPublished
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {isSubmitted && <Clock className="w-3 h-3 text-amber-700" />}
                          {isApproved && <Lock className="w-3 h-3 text-blue-700" />}
                          {isPublished && <CheckCircle className="w-3 h-3 text-emerald-700" />}
                          {isDraft && <Unlock className="w-3 h-3 text-slate-500" />}
                          <span>
                            {isSubmitted
                              ? 'Submitted (Legacy)'
                              : isApproved
                              ? 'Approved (Legacy)'
                              : isPublished
                              ? 'Published'
                              : 'Draft'}
                          </span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openScrutinySheet(c.sheetId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5 text-purple-600" />
                            <span>View Marks</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Detailed Sheet Scrutiny Modal */}
      {scrutinySheetId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded border border-purple-200">
                    {scrutinySheet?.courseCode || scrutinySheet?.course?.code}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {scrutinySheet?.department} • Sem {scrutinySheet?.semester} (Sec {scrutinySheet?.section})
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-800 mt-1">
                  {scrutinySheet?.courseTitle || scrutinySheet?.course?.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Evaluated by: <span className="font-semibold text-slate-700">{scrutinySheet?.faculty?.name || 'Faculty'}</span> • Status:{' '}
                  <span className="font-bold uppercase text-purple-700">{scrutinySheet?.status}</span>
                </p>
              </div>

              <button
                onClick={() => {
                  setScrutinySheetId(null);
                  setScrutinySheet(null);
                }}
                className="text-slate-400 hover:text-slate-600 text-2xl font-bold p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {loadingSheet ? (
                <div className="p-16 text-center">
                  <RefreshCw className="w-8 h-8 animate-spin text-purple-600 mx-auto mb-3" />
                  <p className="text-xs font-bold text-slate-700">Loading student answer book records...</p>
                </div>
              ) : (
                <>
                  {/* Automated Anomalies Callout */}
                  {sheetAnomalies.length > 0 && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                      <div className="flex items-center gap-2 font-bold text-amber-900 mb-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Automated Marks Scrutiny & Anomaly Highlights ({sheetAnomalies.length}):</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-amber-800">
                        {sheetAnomalies.map((anom, aIdx) => (
                          <div key={aIdx} className="bg-white/80 p-2 rounded-lg border border-amber-100">
                            <strong>{anom.student}:</strong> {anom.detail}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Student Marks Roster */}
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100/80 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
                          <th className="p-2.5 text-center w-10">#</th>
                          <th className="p-2.5">Student</th>
                          {scrutinySheet?.assessmentType === 'lab' ? (
                            <>
                              <th className="p-2.5 text-center">Journal (30)</th>
                              <th className="p-2.5 text-center">Model Test (20)</th>
                            </>
                          ) : (
                            <>
                              <th className="p-2.5 text-center">IA-1 (30)</th>
                              <th className="p-2.5 text-center">IA-2 (30)</th>
                              <th className="p-2.5 text-center">IA-3 (30)</th>
                              <th className="p-2.5 text-center bg-blue-50/70 text-blue-900">Best 2 (30)</th>
                              <th className="p-2.5 text-center">Assg 1</th>
                              <th className="p-2.5 text-center">Assg 2</th>
                              <th className="p-2.5 text-center">Total Assg</th>
                            </>
                          )}
                          <th className="p-2.5 text-center bg-emerald-50 text-emerald-900 font-extrabold">Total CIE (50)</th>
                          <th className="p-2.5 text-center">Grade</th>
                          <th className="p-2.5 text-center">Status</th>
                          <th className="p-2.5">Faculty Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(scrutinySheet?.entries || []).map((entry, eIdx) => {
                          const isFailing = !entry.isPassing;
                          return (
                            <tr key={eIdx} className={`hover:bg-slate-50 ${isFailing ? 'bg-rose-50/30' : ''}`}>
                              <td className="p-2.5 text-center text-slate-400 font-medium">{eIdx + 1}</td>
                              <td className="p-2.5">
                                <div className="font-bold text-slate-800">{entry.student?.name || 'Student'}</div>
                                <div className="text-[10px] text-slate-500 font-mono">{entry.student?.collegeId || 'N/A'}</div>
                              </td>

                              {scrutinySheet?.assessmentType === 'lab' ? (
                                <>
                                  <td className="p-2.5 text-center font-bold">
                                    {entry.labContinuous?.isAbsent ? <span className="text-rose-600">ABS</span> : entry.labContinuous?.marks}
                                  </td>
                                  <td className="p-2.5 text-center font-bold">
                                    {entry.labInternalTest?.isAbsent ? <span className="text-rose-600">ABS</span> : entry.labInternalTest?.marks}
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td className="p-2.5 text-center">
                                    {entry.ia1?.isAbsent ? <span className="text-rose-600 font-bold">ABS</span> : entry.ia1?.marks}
                                  </td>
                                  <td className="p-2.5 text-center">
                                    {entry.ia2?.isAbsent ? <span className="text-rose-600 font-bold">ABS</span> : entry.ia2?.marks}
                                  </td>
                                  <td className="p-2.5 text-center">
                                    {entry.ia3?.isAbsent ? <span className="text-rose-600 font-bold">ABS</span> : entry.ia3?.marks}
                                  </td>
                                  <td className="p-2.5 text-center font-extrabold bg-blue-50/50 text-blue-900">
                                    {entry.iaAverage}
                                  </td>
                                  <td className="p-2.5 text-center">{entry.assignment1?.marks}</td>
                                  <td className="p-2.5 text-center">{entry.assignment2?.marks}</td>
                                  <td className="p-2.5 text-center font-bold text-slate-600">{entry.assignmentTotal}</td>
                                </>
                              )}

                              <td className="p-2.5 text-center font-black text-sm bg-emerald-50/60 text-emerald-900">
                                {entry.totalCieMarks}
                              </td>

                              <td className="p-2.5 text-center">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  entry.gradeLetter === 'F' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                                }`}>
                                  {entry.gradeLetter}
                                </span>
                              </td>

                              <td className="p-2.5 text-center">
                                {entry.isPassing ? (
                                  <span className="text-[10px] font-bold text-emerald-700">PASS</span>
                                ) : (
                                  <span className="text-[10px] font-bold text-rose-700">SHORTAGE</span>
                                )}
                              </td>

                              <td className="p-2.5 text-slate-500 italic text-[11px]">
                                {entry.remarks || '--'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Audit Trail Log */}
                  {Array.isArray(scrutinySheet?.auditLog) && scrutinySheet.auditLog.length > 0 && (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2.5">
                        <History className="w-4 h-4 text-purple-600" />
                        <span>Audit Trail & Lifecycle History:</span>
                      </div>
                      <div className="space-y-2">
                        {scrutinySheet.auditLog.map((log, lIdx) => (
                          <div key={lIdx} className="text-xs flex items-start gap-2.5 text-slate-600">
                            <span className="font-mono text-[10px] text-slate-400 mt-0.5">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                            <span className="px-1.5 py-0.5 bg-slate-200 rounded text-[10px] font-bold text-slate-800">
                              {log.action}
                            </span>
                            <span className="text-slate-700">
                              By {log.performedBy?.name || 'Staff'}: {log.comments}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Actions Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <span className="text-xs text-slate-500">
                Read-only view — Marks editing, deletion & publishing are managed exclusively by Faculty.
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setScrutinySheetId(null);
                    setScrutinySheet(null);
                  }}
                  className="px-4 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
