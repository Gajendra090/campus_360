import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { AttendancePrintModal } from './AttendancePrintModal';
import {
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  Download,
  Printer,
  Search,
  RefreshCw,
  BookOpen,
  ChevronRight,
  Eye,
  Sliders,
  ShieldAlert,
  Building,
  GraduationCap,
  Calendar,
  Layers,
  FileText,
} from 'lucide-react';

export const AttendanceMonitoring = () => {
  const { user, token: authToken } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isHod = user?.role === 'hod';

  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Filters State
  const [department, setDepartment] = useState(() => (isHod ? user?.department : 'CSE'));
  const [semester, setSemester] = useState('5');
  const [section, setSection] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [courseId, setCourseId] = useState('ALL');
  const [threshold, setThreshold] = useState(75);
  const [activeTab, setActiveTab] = useState('shortage'); // 'shortage' or 'all-students'

  // Available subjects for the current department & semester filter
  const [availableCourses, setAvailableCourses] = useState([]);

  // Data States
  const [overview, setOverview] = useState(null);
  const [deptBreakdown, setDeptBreakdown] = useState([]);
  const [semBreakdown, setSemBreakdown] = useState([]);
  const [shortageList, setShortageList] = useState([]);
  const [classList, setClassList] = useState([]);

  // Search & Loading
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Student Details Modal State
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentDetails, setStudentDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Lock department for HOD
  useEffect(() => {
    if (isHod && user?.department) {
      setDepartment(user.department);
    }
  }, [user, isHod]);

  // Load courses when department or semester changes
  useEffect(() => {
    fetchAvailableCourses();
  }, [department, semester]);

  const fetchAvailableCourses = async () => {
    if (!department || department === 'ALL') {
      setAvailableCourses([]);
      return;
    }
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({ department });
      if (semester && semester !== 'ALL') params.append('semester', semester);

      const res = await fetch(`/api/courses?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAvailableCourses(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching courses:', err);
    }
  };

  // Fetch monitoring data whenever filters change
  useEffect(() => {
    loadMonitoringData();
  }, [department, semester, section, courseId, threshold, academicYear]);

  const loadMonitoringData = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAuthToken();

      // 1. Fetch Executive Overview KPIs
      const overviewParams = new URLSearchParams({
        department: department === 'ALL' ? '' : department,
        academicYear,
        threshold,
      });

      const overviewRes = await fetch(`/api/attendance/overview?${overviewParams}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const overviewData = await overviewRes.json();

      if (overviewData.success) {
        setOverview(overviewData.overview);
        setDeptBreakdown(overviewData.departmentBreakdown || []);
        setSemBreakdown(overviewData.semesterBreakdown || []);
      }

      // 2. Fetch Shortage Register (< 75%)
      const shortageParams = new URLSearchParams({
        department: department === 'ALL' ? '' : department,
        semester: semester === 'ALL' ? '' : semester,
        section: section === 'ALL' ? '' : section,
        courseId: courseId === 'ALL' ? '' : courseId,
        threshold,
      });

      const shortageRes = await fetch(`/api/attendance/shortage?${shortageParams}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const shortageData = await shortageRes.json();
      if (shortageData.success) {
        setShortageList(shortageData.data || []);
      }

      // 3. Fetch Full Class Summary Register
      if (department !== 'ALL' && semester !== 'ALL') {
        const classParams = new URLSearchParams({
          department,
          semester,
          section,
          courseId: courseId === 'ALL' ? '' : courseId,
        });

        const classRes = await fetch(`/api/attendance/class-summary?${classParams}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const classData = await classRes.json();
        if (classData.success) {
          setClassList(classData.data || []);
        }
      } else {
        setClassList([]);
      }
    } catch (err) {
      console.error('Error loading monitoring data:', err);
      setError('Failed to fetch attendance monitoring data from server.');
    } finally {
      setLoading(false);
    }
  };

  // Open individual student detailed attendance breakdown
  const handleOpenStudentDetails = async (stdId) => {
    setSelectedStudentId(stdId);
    setLoadingDetails(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/attendance/my-attendance?studentId=${stdId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setStudentDetails(data);
      } else {
        alert(data.message || 'Unable to retrieve student details.');
      }
    } catch (err) {
      console.error('Error fetching student details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Export Shortage Register to CSV
  const handleExportCSV = () => {
    const recordsToExport = activeTab === 'shortage' ? shortageList : classList;
    if (recordsToExport.length === 0) {
      alert('No attendance records available to export.');
      return;
    }

    const headers = [
      'Student Name',
      'USN/CollegeId',
      'Department',
      'Semester',
      'Section',
      'Total Classes',
      'Attended Classes',
      'Absent Classes',
      'Percentage',
      'Status',
      'Recovery Needed (Classes)',
    ];

    const rows = recordsToExport.map((s) => [
      `"${s.name}"`,
      `"${s.collegeId || 'N/A'}"`,
      `"${s.department || department}"`,
      s.semester || semester,
      `"${s.section || section}"`,
      s.totalClasses,
      s.attendedClasses,
      s.absentClasses || s.totalClasses - s.attendedClasses,
      `${s.percentage}%`,
      `"${s.status}"`,
      s.classesNeeded || 0,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `SDIT_Attendance_Report_${department}_Sem${semester}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print friendly view
  const handlePrint = () => {
    window.print();
  };

  // Filter list by search query
  const currentList = activeTab === 'shortage' ? shortageList : classList;
  const filteredList = currentList.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.collegeId && s.collegeId.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. Header & Actions Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold uppercase tracking-wider mb-2">
              <Building className="w-3.5 h-3.5" />
              <span>
                {isAdmin ? 'Central Administration' : `HOD Department Monitoring (${user?.department})`}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Attendance Monitoring & Shortage Register
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              SDIT Mangalore • Official VTU 75% Mandatory Attendance Compliance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowPrintModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition cursor-pointer shadow-xs"
              title="Official VTU Monthly Attendance Register & PDF Export"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Official VTU PDF Register</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              title="Download CSV Spreadsheet"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              title="Print Current View"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>Quick Print</span>
            </button>

            <button
              onClick={loadMonitoringData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 mt-5">
          {/* 1. Department */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Department
            </label>
            {isHod ? (
              <div className="h-9 px-3 text-xs font-bold rounded-lg bg-slate-100 text-slate-700 flex items-center border border-slate-200">
                {user?.department} (Locked)
              </div>
            ) : (
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
              >
                <option value="ALL">All Departments</option>
                <option value="CSE">CSE</option>
                <option value="ECE">ECE</option>
                <option value="AIML">AIML</option>
                <option value="ISE">ISE</option>
                <option value="ME">ME</option>
                <option value="CIVIL">CIVIL</option>
                <option value="MBA">MBA</option>
                <option value="MCA">MCA</option>
              </select>
            )}
          </div>

          {/* 2. Semester */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Semester
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
            >
              <option value="ALL">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Section */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
            >
              <option value="ALL">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          {/* 4. Subject */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Subject Filter
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition truncate"
            >
              <option value="ALL">All Subjects</option>
              {availableCourses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Threshold */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Cutoff Threshold
            </label>
            <select
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
            >
              <option value="75">75% (VTU Standard)</option>
              <option value="80">80% (Strict)</option>
              <option value="65">65% (Condonation Limit)</option>
              <option value="60">60% (Critical Alert)</option>
            </select>
          </div>

          {/* 6. Academic Year */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
            >
              <option value="2026-2027">2026-2027</option>
              <option value="2025-2026">2025-2026</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Executive KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Enrolled
            </span>
            <span className="p-2 rounded-xl bg-slate-100 text-slate-600">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {overview?.totalStudents || 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Department: {department} • Sem {semester}
          </p>
        </div>

        {/* Average Attendance % */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Average Attendance
            </span>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <GraduationCap className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-blue-700 mt-2">
            {overview?.averageAttendance || 0}%
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Across conducted academic lectures
          </p>
        </div>

        {/* Above 75% (Eligible) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Above {threshold}% (Eligible)
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-2">
            {overview?.aboveThresholdCount || 0}
          </div>
          <p className="text-[11px] text-emerald-600 mt-1">
            Eligible for VTU semester examinations
          </p>
        </div>

        {/* Below 75% (Shortage) */}
        <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-xs bg-rose-50/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">
              Below {threshold}% (Shortage)
            </span>
            <span className="p-2 rounded-xl bg-rose-100 text-rose-700">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-rose-700 mt-2">
            {overview?.belowThresholdCount || 0}
          </div>
          <p className="text-[11px] text-rose-600 mt-1">
            {overview?.criticalCount || 0} Critical (&lt;60%) •{' '}
            {overview?.condonationCount || 0} Condonation (60-74%)
          </p>
        </div>
      </div>

      {/* 3. Departmental Breakdown (Admin View) */}
      {isAdmin && department === 'ALL' && deptBreakdown.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5" />
            <span>Department-Wise Attendance Performance</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {deptBreakdown.map((d) => (
              <div
                key={d.department}
                onClick={() => setDepartment(d.department)}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-purple-400 hover:bg-purple-50/30 transition cursor-pointer"
              >
                <div className="font-bold text-sm text-slate-900">{d.department}</div>
                <div className="text-lg font-black text-slate-800 mt-0.5">
                  {d.avgAttendance}%
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  {d.totalStudents} Students •{' '}
                  <span className="text-rose-600 font-bold">{d.belowThreshold} Low</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Register View Toggle & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Tab & Search Bar */}
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* View Toggles */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('shortage')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'shortage'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Shortage Register ({shortageList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('all-students')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'all-students'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>All Students Register ({classList.length})</span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Name or USN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition"
            />
          </div>
        </div>

        {/* Printable Official SDIT Letterhead (visible during window.print) */}
        <div className="hidden print:block p-6 text-center border-b-2 border-slate-800 mb-4">
          <div className="text-xl font-bold uppercase tracking-wider">
            Shree Devi Institute of Technology
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            Airport Road, Kenjar, Mangalore - 574142 • VTU Affiliated
          </div>
          <div className="text-sm font-bold uppercase tracking-wide mt-2">
            {activeTab === 'shortage'
              ? `Official VTU Attendance Shortage Register (< ${threshold}%)`
              : 'Class Consolidated Attendance Register'}
          </div>
          <div className="text-xs text-slate-700 mt-1">
            Department: {department} • Semester: {semester} • Section: {section} • Academic
            Year: {academicYear}
          </div>
        </div>

        {/* Register Table */}
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-purple-600" />
            <p className="text-sm font-medium">Loading attendance register...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <CheckCircle className="w-10 h-10 mx-auto mb-2 text-emerald-500" />
            <h4 className="text-base font-bold text-slate-800">
              {activeTab === 'shortage'
                ? `Zero Students in Attendance Shortage (< ${threshold}%)`
                : 'No student attendance records found'}
            </h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {activeTab === 'shortage'
                ? `All students in this filter meet or exceed the ${threshold}% VTU attendance threshold.`
                : 'Try adjusting your Department, Semester, or Section filters above.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">Student Details</th>
                  <th className="py-3 px-4 text-center">Class / Section</th>
                  <th className="py-3 px-4 text-center">Conducted</th>
                  <th className="py-3 px-4 text-center">Attended</th>
                  <th className="py-3 px-4 text-center">Missed</th>
                  <th className="py-3 px-4 text-center">Attendance %</th>
                  <th className="py-3 px-4 text-center">VTU Status</th>
                  <th className="py-3 px-4 text-center">Classes Needed</th>
                  <th className="py-3 px-4 text-center print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((std, idx) => {
                  const isCritical = std.percentage < 60;
                  const isCondonation = std.percentage >= 60 && std.percentage < threshold;

                  return (
                    <tr
                      key={std._id}
                      className={`hover:bg-slate-50/80 transition ${
                        isCritical
                          ? 'bg-rose-50/30'
                          : isCondonation
                          ? 'bg-amber-50/25'
                          : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-center text-xs font-semibold text-slate-400">
                        {idx + 1}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{std.name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {std.collegeId || 'USN Pending'}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                        {std.department || department} Sem {std.semester || semester} '
                        {std.section || section}'
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-slate-800">
                        {std.totalClasses}
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-emerald-700">
                        {std.attendedClasses}
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-rose-600">
                        {std.absentClasses !== undefined
                          ? std.absentClasses
                          : std.totalClasses - std.attendedClasses}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-black ${
                            std.percentage >= threshold
                              ? 'bg-emerald-100 text-emerald-800'
                              : isCondonation
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {std.percentage}%
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center text-xs font-bold">
                        <span
                          className={`${
                            std.status === 'Eligible'
                              ? 'text-emerald-700'
                              : std.status === 'Condonation Required'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {std.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center text-xs font-semibold">
                        {std.classesNeeded > 0 ? (
                          <span className="text-rose-700 font-bold">
                            Attend next {std.classesNeeded}
                          </span>
                        ) : (
                          <span className="text-emerald-700">0 (Safe)</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => handleOpenStudentDetails(std._id)}
                          className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-600" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Printable Official Signature Space */}
        <div className="hidden print:block p-8 mt-12 border-t border-slate-300">
          <div className="grid grid-cols-3 gap-8 text-center text-xs font-bold text-slate-800">
            <div>
              <div className="h-14 border-b border-slate-400 mb-2"></div>
              <span>Class Coordinator / Faculty</span>
            </div>
            <div>
              <div className="h-14 border-b border-slate-400 mb-2"></div>
              <span>Head of Department ({department})</span>
            </div>
            <div>
              <div className="h-14 border-b border-slate-400 mb-2"></div>
              <span>Principal / Dean Academics</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Student Details Modal */}
      {selectedStudentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Individual Attendance Dossier
                </h3>
                <p className="text-xs text-slate-500">
                  Detailed subject-wise breakdown & verified lecture logs
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedStudentId(null);
                  setStudentDetails(null);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {loadingDetails || !studentDetails ? (
              <div className="p-12 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-purple-600" />
                <p className="text-xs font-semibold">Retrieving student records...</p>
              </div>
            ) : (
              <div className="space-y-5 mt-4">
                {/* Student Bio Pill */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {studentDetails.student.name}
                    </div>
                    <div className="font-mono text-slate-500 mt-0.5">
                      USN: {studentDetails.student.collegeId || 'N/A'} •{' '}
                      {studentDetails.student.department} Sem {studentDetails.student.semester}{' '}
                      '{studentDetails.student.section}'
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-slate-500 block">Overall Aggregate</span>
                    <span
                      className={`text-lg font-black ${
                        studentDetails.overallStats.percentage >= threshold
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {studentDetails.overallStats.percentage}% (
                      {studentDetails.overallStats.status})
                    </span>
                  </div>
                </div>

                {/* Subject Breakdown Table */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Subject-Wise Attendance Breakdown</span>
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Subject</th>
                          <th className="py-2.5 px-3 text-center">Conducted</th>
                          <th className="py-2.5 px-3 text-center">Attended</th>
                          <th className="py-2.5 px-3 text-center">Missed</th>
                          <th className="py-2.5 px-3 text-center">%</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentDetails.subjectsSummary.map((sub) => (
                          <tr key={sub.course._id}>
                            <td className="py-2.5 px-3">
                              <span className="font-bold text-slate-900">
                                {sub.course.code}
                              </span>{' '}
                              - {sub.course.name}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">
                              {sub.totalClasses}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-emerald-700">
                              {sub.attendedClasses}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-rose-600">
                              {sub.absentClasses}
                            </td>
                            <td className="py-2.5 px-3 text-center font-black">
                              {sub.totalClasses > 0 ? `${sub.stats.percentage}%` : 'N/A'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  sub.stats.isEligible
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {sub.stats.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Lecture History */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Recent Session Logs</span>
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Period</th>
                          <th className="py-2 px-3">Subject</th>
                          <th className="py-2 px-3">Topic</th>
                          <th className="py-2 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentDetails.recentHistory.map((h) => (
                          <tr key={h._id}>
                            <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                              {new Date(h.date).toISOString().split('T')[0]}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-500">
                              P{h.period}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-800">
                              {h.course?.code || 'Subject'}
                            </td>
                            <td className="py-2 px-3 text-slate-600 truncate max-w-xs">
                              {h.topicCovered || 'Regular Class'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  h.status === 'Present'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : h.status === 'Absent'
                                    ? 'bg-rose-100 text-rose-800'
                                    : h.status === 'Late'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {h.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* 6. Official VTU Form B PDF Export Modal */}
      {showPrintModal && (
        <AttendancePrintModal
          department={department === 'ALL' ? 'CSE' : department}
          semester={semester === 'ALL' ? '5' : semester}
          section={section === 'ALL' ? 'A' : section}
          academicYear={academicYear}
          threshold={threshold}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </div>
  );
};
