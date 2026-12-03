import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  BookOpen,
  FileText,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock,
  Download,
  Printer,
  Search,
  Filter,
  RefreshCw,
  Users,
  Award,
  ShieldCheck,
  Eye,
  BarChart3,
  Layers,
  FileSpreadsheet,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

export const RepositoryOversight = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const isHod = user?.role === 'hod';
  const isAdmin = user?.role === 'admin';

  // Active view: 'kpi' | 'materials' | 'compliance' | 'register'
  const [activeTab, setActiveTab] = useState('kpi');

  // Filters State
  const [selectedDept, setSelectedDept] = useState(isHod ? user?.department : 'CSE');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [selectedSection, setSelectedSection] = useState('ALL');
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [searchTerm, setSearchTerm] = useState('');

  // Loaded Data
  const [courses, setCourses] = useState([]);
  const [kpiStats, setKpiStats] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [complianceList, setComplianceList] = useState([]);
  const [complianceSummary, setComplianceSummary] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [registerData, setRegisterData] = useState(null);

  // Loading States
  const [loading, setLoading] = useState(false);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    if (isHod && user?.department) {
      setSelectedDept(user.department);
    }
  }, [user, isHod]);

  // Auto-dismiss notification
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Load Course Catalog on mount or dept change
  useEffect(() => {
    fetchCourses();
  }, [selectedDept]);

  // Fetch data on tab or filter change
  useEffect(() => {
    if (activeTab === 'kpi') {
      fetchKpiStats();
    } else if (activeTab === 'materials') {
      fetchMaterials();
    } else if (activeTab === 'compliance') {
      fetchCompliance();
    }
  }, [activeTab, selectedDept, selectedSemester, selectedSection, selectedCourseId, academicYear]);

  // Fetch register when selectedAssignmentId changes in register tab
  useEffect(() => {
    if (activeTab === 'register' && selectedAssignmentId) {
      fetchSubmissionRegister(selectedAssignmentId);
    }
  }, [activeTab, selectedAssignmentId]);

  // 1. Fetch Courses for Department
  const fetchCourses = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/courses?department=${selectedDept}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.data) {
        setCourses(data.data);
      }
    } catch (err) {
      console.error('Error fetching courses:', err);
    }
  };

  // 2. Fetch KPI Stats
  const fetchKpiStats = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        ...(selectedDept !== 'ALL' ? { department: selectedDept } : {}),
      });
      const res = await fetch(`/api/repository-oversight/stats?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setKpiStats(data.data);
      }
    } catch (err) {
      console.error('Error loading KPI stats:', err);
      setNotification({ type: 'error', message: 'Failed to load repository KPI stats.' });
    } finally {
      setLoading(false);
    }
  };

  // 3. Fetch Study Materials
  const fetchMaterials = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department: selectedDept,
        ...(selectedSemester !== 'ALL' ? { semester: selectedSemester } : {}),
        ...(selectedSection !== 'ALL' ? { section: selectedSection } : {}),
        ...(selectedCourseId !== 'ALL' ? { courseId: selectedCourseId } : {}),
      });
      const res = await fetch(`/api/materials?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMaterials(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching materials:', err);
      setNotification({ type: 'error', message: 'Failed to load study materials.' });
    } finally {
      setLoading(false);
    }
  };

  // 4. Fetch Assignment Compliance
  const fetchCompliance = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department: selectedDept,
        ...(selectedSemester !== 'ALL' ? { semester: selectedSemester } : {}),
        ...(selectedSection !== 'ALL' ? { section: selectedSection } : {}),
        ...(selectedCourseId !== 'ALL' ? { courseId: selectedCourseId } : {}),
        academicYear,
      });
      const res = await fetch(`/api/repository-oversight/compliance?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setComplianceList(data.data || []);
        setComplianceSummary(data.summary || null);
        if (data.data?.length > 0 && !selectedAssignmentId) {
          setSelectedAssignmentId(data.data[0]._id);
        }
      }
    } catch (err) {
      console.error('Error loading compliance:', err);
      setNotification({ type: 'error', message: 'Failed to load assignment compliance tracking.' });
    } finally {
      setLoading(false);
    }
  };

  // 5. Fetch Submission Register for Selected Assignment
  const fetchSubmissionRegister = async (assignmentId) => {
    if (!assignmentId) return;
    setLoadingRegister(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/repository-oversight/register/${assignmentId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setRegisterData(data);
      } else {
        setNotification({ type: 'error', message: data.message || 'Failed to generate register.' });
      }
    } catch (err) {
      console.error('Error loading submission register:', err);
      setNotification({ type: 'error', message: 'Failed to generate submission completion register.' });
    } finally {
      setLoadingRegister(false);
    }
  };

  // Filtered Materials for View
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];
    if (!searchTerm.trim()) return materials;
    const q = searchTerm.toLowerCase();
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.course?.code?.toLowerCase().includes(q) ||
        m.course?.name?.toLowerCase().includes(q) ||
        m.uploadedBy?.name?.toLowerCase().includes(q)
    );
  }, [materials, searchTerm]);

  // Filtered Compliance Records
  const filteredCompliance = useMemo(() => {
    if (!complianceList) return [];
    if (!searchTerm.trim()) return complianceList;
    const q = searchTerm.toLowerCase();
    return complianceList.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.course?.code?.toLowerCase().includes(q) ||
        c.course?.name?.toLowerCase().includes(q) ||
        c.faculty?.name?.toLowerCase().includes(q)
    );
  }, [complianceList, searchTerm]);

  // CSV Export for Submission Register
  const exportToCSV = () => {
    if (!registerData || !registerData.register || registerData.register.length === 0) {
      alert('No submission register data available to export.');
      return;
    }

    const { assignment, register } = registerData;
    const headers = [
      'Sl No',
      'USN',
      'Student Name',
      'Department',
      'Semester',
      'Section',
      'Subject Code',
      'Assignment Title',
      'Status',
      'Submission Date',
      'Is Late',
      'Marks Scored',
      'Max Marks',
      'Evaluator',
      'Faculty Feedback',
    ];

    const rows = register.map((r) => [
      r.slNo,
      `"${r.usn}"`,
      `"${r.name}"`,
      `"${assignment.department}"`,
      assignment.semester,
      `"${r.section || 'A'}"`,
      `"${assignment.courseCode}"`,
      `"${assignment.title.replace(/"/g, '""')}"`,
      `"${r.status.toUpperCase()}"`,
      r.submittedAt ? `"${new Date(r.submittedAt).toLocaleString('en-IN')}"` : '"NOT SUBMITTED"',
      r.isLate ? 'YES' : 'NO',
      r.marksObtained !== null ? r.marksObtained : 'N/A',
      r.maxMarks,
      `"${r.gradedBy || 'N/A'}"`,
      `"${(r.feedback || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Submission_Register_${assignment.courseCode}_${assignment.title.replace(/[^a-zA-Z0-9]/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Print Register Handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between ${
            notification.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            ) : (
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Module 7: Repository Oversight & Compliance Audit</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            Study Materials & Assignment Compliance Control
          </h1>
          <p className="text-indigo-200 text-xs sm:text-sm mt-1 max-w-2xl">
            {isAdmin
              ? 'Institution-wide repository oversight, assignment submission auditing, and faculty grading verification for SDIT Mangalore.'
              : `Departmental oversight and assignment compliance monitoring for Department of ${user?.department}.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (activeTab === 'kpi') fetchKpiStats();
              if (activeTab === 'materials') fetchMaterials();
              if (activeTab === 'compliance') fetchCompliance();
              if (activeTab === 'register' && selectedAssignmentId) fetchSubmissionRegister(selectedAssignmentId);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition cursor-pointer backdrop-blur-xs border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-center">
          {/* Department Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Department
            </label>
            {isAdmin ? (
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                <option value="ALL">All Departments (College-Wide)</option>
                <option value="CSE">Computer Science (CSE)</option>
                <option value="ISE">Info Science (ISE)</option>
                <option value="AIML">AI & ML (AIML)</option>
                <option value="ECE">Electronics (ECE)</option>
                <option value="ME">Mechanical (ME)</option>
                <option value="CIVIL">Civil (CIVIL)</option>
                <option value="MBA">Management (MBA)</option>
                <option value="MCA">Applications (MCA)</option>
              </select>
            ) : (
              <div className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
                {user?.department} (Locked)
              </div>
            )}
          </div>

          {/* Semester Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Semester
            </label>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              <option value="ALL">All Semesters (1-8)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          {/* Section Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Section
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              <option value="ALL">All Sections (A/B/C)</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          {/* Course / Subject Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Subject
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              <option value="ALL">All Subjects</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Academic Year */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              <option value="2026-2027">2026-2027 (Current)</option>
              <option value="2025-2026">2025-2026</option>
            </select>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('kpi')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeTab === 'kpi'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Repository KPI & Breakdown</span>
        </button>

        <button
          onClick={() => setActiveTab('compliance')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeTab === 'compliance'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Assignment Compliance Tracking</span>
        </button>

        <button
          onClick={() => setActiveTab('register')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeTab === 'register'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Submission Completion Register</span>
        </button>

        <button
          onClick={() => setActiveTab('materials')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
            activeTab === 'materials'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Study Materials Oversight</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: KPI ANALYTICS & DEPARTMENT BREAKDOWN */}
      {/* ========================================================================= */}
      {activeTab === 'kpi' && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Study Materials</span>
              <div className="text-2xl font-black text-slate-800 mt-1">
                {kpiStats ? kpiStats.totalMaterials : '-'}
              </div>
              <p className="text-3xs text-slate-500 mt-1">Uploaded Notes & Manuals</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Total Assignments</span>
              <div className="text-2xl font-black text-slate-800 mt-1">
                {kpiStats ? kpiStats.totalAssignments : '-'}
              </div>
              <p className="text-3xs text-emerald-600 font-semibold mt-1">
                {kpiStats ? `${kpiStats.activeAssignments} Active` : '-'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Student Submissions</span>
              <div className="text-2xl font-black text-blue-600 mt-1">
                {kpiStats ? kpiStats.totalSubmissions : '-'}
              </div>
              <p className="text-3xs text-slate-500 mt-1">Total Handed-In</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Graded Submissions</span>
              <div className="text-2xl font-black text-emerald-600 mt-1">
                {kpiStats ? kpiStats.gradedSubmissions : '-'}
              </div>
              <p className="text-3xs text-slate-500 mt-1">Evaluated by Faculty</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Pending Evaluation</span>
              <div className="text-2xl font-black text-amber-600 mt-1">
                {kpiStats ? kpiStats.pendingEvaluations : '-'}
              </div>
              <p className="text-3xs text-amber-700 font-semibold mt-1">Awaiting Marks</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
              <span className="text-3xs font-bold uppercase text-slate-400">Late Submissions</span>
              <div className="text-2xl font-black text-rose-600 mt-1">
                {kpiStats ? kpiStats.lateSubmissions : '-'}
              </div>
              <p className="text-3xs text-rose-600 font-semibold mt-1">Submitted Past Due</p>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {isAdmin ? 'Department-Wise Repository Oversight Matrix' : `Semester-Wise Activity for ${user?.department}`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Aggregate resource publication, assignment volume, and submission scrutiny metrics.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-3xs font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">{isAdmin ? 'Department' : 'Semester'}</th>
                    <th className="py-2.5 px-4">Materials</th>
                    <th className="py-2.5 px-4">Assignments</th>
                    <th className="py-2.5 px-4">Submissions</th>
                    <th className="py-2.5 px-4">Graded</th>
                    <th className="py-2.5 px-4">Pending Evaluation</th>
                    <th className="py-2.5 px-4">Scrutiny Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kpiStats?.breakdown && kpiStats.breakdown.length > 0 ? (
                    kpiStats.breakdown.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {row.department ? (isAdmin ? row.department : row.semester) : row.semester}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">{row.totalMaterials}</td>
                        <td className="py-3 px-4 font-semibold text-slate-800">{row.totalAssignments}</td>
                        <td className="py-3 px-4 font-semibold text-blue-600">{row.totalSubmissions}</td>
                        <td className="py-3 px-4 font-semibold text-emerald-600">{row.gradedSubmissions}</td>
                        <td className="py-3 px-4 font-semibold text-amber-600">{row.pendingEvaluations}</td>
                        <td className="py-3 px-4">
                          {row.pendingEvaluations === 0 && row.totalSubmissions > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle className="w-3 h-3" /> Fully Evaluated
                            </span>
                          ) : row.pendingEvaluations > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-amber-100 text-amber-800">
                              <Clock className="w-3 h-3" /> Pending Review
                            </span>
                          ) : (
                            <span className="text-3xs text-slate-400 font-semibold">No Submissions</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400 font-medium">
                        No repository activity recorded for the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: ASSIGNMENT COMPLIANCE TRACKING */}
      {/* ========================================================================= */}
      {activeTab === 'compliance' && (
        <div className="space-y-4">
          {/* Summary KPIs Banner */}
          {complianceSummary && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <span className="text-3xs font-bold uppercase text-blue-600">Assigned Cohort</span>
                <div className="text-xl font-black text-blue-900 mt-0.5">
                  {complianceSummary.totalAssignedSum} Students
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <span className="text-3xs font-bold uppercase text-emerald-600">Total Submitted</span>
                <div className="text-xl font-black text-emerald-900 mt-0.5">
                  {complianceSummary.totalSubmittedSum} Submissions
                </div>
              </div>

              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
                <span className="text-3xs font-bold uppercase text-indigo-600">Graded Submissions</span>
                <div className="text-xl font-black text-indigo-900 mt-0.5">
                  {complianceSummary.totalGradedSum} Evaluated
                </div>
              </div>

              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
                <span className="text-3xs font-bold uppercase text-rose-600">Late Submissions</span>
                <div className="text-xl font-black text-rose-900 mt-0.5">
                  {complianceSummary.totalLateSum} Flagged Late
                </div>
              </div>

              <div className="bg-slate-900 text-white rounded-xl p-3">
                <span className="text-3xs font-bold uppercase text-indigo-300">Overall Compliance</span>
                <div className="text-xl font-black text-emerald-400 mt-0.5">
                  {complianceSummary.overallCompletionRate}%
                </div>
              </div>
            </div>
          )}

          {/* Search Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs flex items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search assignments by title, code, or faculty..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-xs text-slate-500 font-semibold">
              Showing {filteredCompliance.length} assignment(s)
            </span>
          </div>

          {/* Compliance Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-3xs font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Subject & Assignment</th>
                    <th className="py-2.5 px-4">Cohort</th>
                    <th className="py-2.5 px-4">Faculty In-Charge</th>
                    <th className="py-2.5 px-4">Due Date</th>
                    <th className="py-2.5 px-4">Compliance Dial</th>
                    <th className="py-2.5 px-4">Submitted / Assigned</th>
                    <th className="py-2.5 px-4">Graded / Pending</th>
                    <th className="py-2.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCompliance.length > 0 ? (
                    filteredCompliance.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{item.title}</div>
                          <div className="text-3xs text-blue-600 font-semibold mt-0.5">
                            {item.course?.code} - {item.course?.name}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {item.department} Sem {item.semester} '{item.section}'
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{item.faculty?.name || 'Assigned Faculty'}</div>
                          <div className="text-3xs text-slate-400">{item.faculty?.collegeId || 'SDIT-FAC'}</div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">
                            {new Date(item.dueDate).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                          {item.isPastDue ? (
                            <span className="text-3xs text-rose-600 font-bold uppercase">Closed</span>
                          ) : (
                            <span className="text-3xs text-emerald-600 font-bold uppercase">Active</span>
                          )}
                        </td>

                        {/* Compliance Rate Dial */}
                        <td className="py-3 px-4 min-w-[140px]">
                          <div className="flex items-center justify-between text-3xs font-bold mb-1">
                            <span className="text-slate-600">Completion</span>
                            <span
                              className={
                                item.completionPercentage >= 75
                                  ? 'text-emerald-600'
                                  : item.completionPercentage >= 50
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                              }
                            >
                              {item.completionPercentage}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                item.completionPercentage >= 75
                                  ? 'bg-emerald-500'
                                  : item.completionPercentage >= 50
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(100, item.completionPercentage)}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900">{item.totalSubmitted}</span>
                          <span className="text-slate-400 font-medium"> / {item.totalAssigned}</span>
                          {item.lateCount > 0 && (
                            <span className="block text-3xs text-rose-600 font-semibold">
                              ({item.lateCount} late)
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-bold text-emerald-600">{item.gradedCount} graded</span>
                          {item.pendingGrading > 0 && (
                            <span className="block text-3xs text-amber-600 font-semibold">
                              ({item.pendingGrading} pending evaluation)
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => {
                              setSelectedAssignmentId(item._id);
                              setActiveTab('register');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition cursor-pointer border border-blue-200"
                          >
                            <span>Open Register</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400 font-medium">
                        No assignments found matching the filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SUBMISSION COMPLETION REGISTER */}
      {/* ========================================================================= */}
      {activeTab === 'register' && (
        <div className="space-y-4">
          {/* Assignment Selector & Actions */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1 max-w-xl">
              <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                Select Assignment to Audit
              </label>
              <select
                value={selectedAssignmentId}
                onChange={(e) => setSelectedAssignmentId(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                {complianceList.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.course?.code}: {a.title} ({a.department} Sem {a.semester} '{a.section}')
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={exportToCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official Register</span>
              </button>
            </div>
          </div>

          {/* Register Card / Print Sheet */}
          {loadingRegister ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Compiling Consolidated Submission Register...</h3>
            </div>
          ) : registerData ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm print:border-none print:shadow-none space-y-6">
              
              {/* College & Department Header */}
              <div className="border-b-2 border-slate-800 pb-4 text-center">
                <div className="text-3xs font-extrabold uppercase tracking-widest text-slate-500">
                  SHREE DEVI INSTITUTE OF TECHNOLOGY (SDIT), MANGALORE - 574225
                </div>
                <h2 className="text-lg font-black text-slate-900 uppercase mt-0.5 tracking-tight">
                  DEPARTMENT OF {registerData.assignment.department} • SUBMISSION COMPLETION REGISTER
                </h2>
                <div className="text-xs font-semibold text-slate-600 mt-1 flex flex-wrap items-center justify-center gap-x-4">
                  <span>Academic Year: {registerData.assignment.academicYear}</span>
                  <span>Semester: {registerData.assignment.semester} '{registerData.assignment.section}'</span>
                  <span>Subject: {registerData.assignment.courseCode} - {registerData.assignment.courseName}</span>
                </div>
                <div className="text-xs text-blue-700 font-bold mt-1">
                  Assignment: {registerData.assignment.title} (Max Marks: {registerData.assignment.maxMarks})
                </div>
              </div>

              {/* Register Summary KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 print:grid-cols-6 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-3xs font-bold text-slate-500 uppercase">Total Students</div>
                  <div className="text-lg font-black text-slate-800 mt-0.5">
                    {registerData.summary.totalStudents}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                  <div className="text-3xs font-bold text-blue-600 uppercase">Submitted</div>
                  <div className="text-lg font-black text-blue-800 mt-0.5">
                    {registerData.summary.submittedCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                  <div className="text-3xs font-bold text-rose-600 uppercase">Missing</div>
                  <div className="text-lg font-black text-rose-800 mt-0.5">
                    {registerData.summary.missingCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                  <div className="text-3xs font-bold text-amber-600 uppercase">Late Submitted</div>
                  <div className="text-lg font-black text-amber-800 mt-0.5">
                    {registerData.summary.lateCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-3xs font-bold text-emerald-600 uppercase">Graded</div>
                  <div className="text-lg font-black text-emerald-800 mt-0.5">
                    {registerData.summary.gradedCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200">
                  <div className="text-3xs font-bold text-indigo-600 uppercase">Class Average</div>
                  <div className="text-lg font-black text-indigo-800 mt-0.5">
                    {registerData.summary.averageMarks} / {registerData.assignment.maxMarks}
                  </div>
                </div>
              </div>

              {/* Roster Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-3xs font-bold text-slate-700 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 border-r border-slate-200 text-center w-12">Sl No</th>
                      <th className="py-2 px-3 border-r border-slate-200">USN</th>
                      <th className="py-2 px-3 border-r border-slate-200">Student Name</th>
                      <th className="py-2 px-3 border-r border-slate-200 text-center">Section</th>
                      <th className="py-2 px-3 border-r border-slate-200">Submission Timestamp</th>
                      <th className="py-2 px-3 border-r border-slate-200 text-center">Status</th>
                      <th className="py-2 px-3 border-r border-slate-200 text-center">Marks ({registerData.assignment.maxMarks})</th>
                      <th className="py-2 px-3 border-r border-slate-200">Evaluator</th>
                      <th className="py-2 px-3">Faculty Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {registerData.register.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 border-r border-slate-200 text-center font-bold text-slate-500">
                          {row.slNo}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-slate-800">
                          {row.usn}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-900">
                          {row.name}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 text-center font-semibold text-slate-700">
                          {row.section || 'A'}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 text-slate-600 text-3xs">
                          {row.submittedAt ? (
                            <span>{new Date(row.submittedAt).toLocaleString('en-IN')}</span>
                          ) : (
                            <span className="text-slate-400 font-bold">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 text-center">
                          {row.status === 'graded' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle className="w-3 h-3" /> Graded
                            </span>
                          ) : row.status === 'late' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-rose-100 text-rose-800">
                              <Clock className="w-3 h-3" /> Late
                            </span>
                          ) : row.status === 'submitted' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-blue-100 text-blue-800">
                              <CheckCircle className="w-3 h-3" /> Submitted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-3xs font-bold bg-slate-100 text-slate-600">
                              <XCircle className="w-3 h-3 text-rose-500" /> Missing
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 text-center font-bold">
                          {row.marksObtained !== null ? (
                            <span className="text-slate-900">{row.marksObtained}</span>
                          ) : (
                            <span className="text-slate-300 font-medium">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 text-slate-700 font-medium text-3xs">
                          {row.gradedBy || '—'}
                        </td>

                        <td className="py-2.5 px-3 text-slate-600 italic text-3xs">
                          {row.feedback || (row.hasSubmitted ? 'Awaiting Evaluation' : 'No Submission')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Signatures & Certification Block (Print Friendly) */}
              <div className="pt-12 grid grid-cols-3 gap-6 text-center text-xs font-bold text-slate-800 border-t border-slate-300">
                <div>
                  <div className="border-b border-slate-400 pb-1 mb-1 mx-auto w-48">
                    {registerData.assignment.facultyName || 'Faculty Signature'}
                  </div>
                  <span className="text-3xs text-slate-500 font-normal">Course Faculty In-Charge</span>
                </div>

                <div>
                  <div className="border-b border-slate-400 pb-1 mb-1 mx-auto w-48 text-transparent select-none">
                    Verified
                  </div>
                  <span className="text-3xs text-slate-500 font-normal">Department CIE Coordinator</span>
                </div>

                <div>
                  <div className="border-b border-slate-400 pb-1 mb-1 mx-auto w-48 text-transparent select-none">
                    Approved
                  </div>
                  <span className="text-3xs text-slate-500 font-normal">Head of Department (HOD)</span>
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400">
              Please select an assignment above to generate the submission register.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: STUDY MATERIALS OVERSIGHT */}
      {/* ========================================================================= */}
      {activeTab === 'materials' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs flex items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search materials by title, course, or uploader..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-xs text-slate-500 font-semibold">
              Total {filteredMaterials.length} file(s) published
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 text-3xs font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Title & Subject</th>
                    <th className="py-2.5 px-4">VTU Module</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Uploaded By</th>
                    <th className="py-2.5 px-4">Upload Date</th>
                    <th className="py-2.5 px-4">File Size</th>
                    <th className="py-2.5 px-4">Downloads</th>
                    <th className="py-2.5 px-4 text-center">Review File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMaterials.length > 0 ? (
                    filteredMaterials.map((mat) => (
                      <tr key={mat._id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{mat.title}</div>
                          <div className="text-3xs text-blue-600 font-semibold mt-0.5">
                            {mat.course?.code} - {mat.course?.name} ({mat.department} Sem {mat.semester})
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-3xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {mat.vtuModule > 0 ? `Module ${mat.vtuModule}` : 'General / Syllabus'}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-medium text-slate-700 capitalize">
                          {mat.category.replace('_', ' ')}
                        </td>

                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {mat.uploadedBy?.name || 'Faculty Member'}
                        </td>

                        <td className="py-3 px-4 text-slate-600 text-3xs">
                          {new Date(mat.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="py-3 px-4 text-slate-600 font-mono text-3xs">
                          {(mat.file?.fileSize / 1024 / 1024).toFixed(2)} MB
                        </td>

                        <td className="py-3 px-4 font-bold text-slate-800">
                          {mat.downloadCount || 0}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthenticatedFile(
                                `/api/materials/download/${mat.file?.fileName}`,
                                mat.file?.originalName || mat.file?.fileName || 'material',
                                getAuthToken()
                              ).catch(() => {})
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400 font-medium">
                        No study materials found for the selected department and filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
