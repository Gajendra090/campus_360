import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Award,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  BookOpen,
  Calendar,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  TrendingUp,
  Info,
  Check,
  FileText,
  Printer,
  Sparkles,
  HelpCircle,
} from 'lucide-react';

export const StudentMarksView = () => {
  const { user, token: authToken, logout } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [filterType, setFilterType] = useState('ALL'); // 'ALL', 'PUBLISHED', 'THEORY', 'LAB'
  const [showGradingScheme, setShowGradingScheme] = useState(false);

  useEffect(() => {
    fetchStudentMarks();
  }, []);

  const fetchStudentMarks = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/marks/my-results', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();

      if (result.success && result.data) {
        setData(result.data);
      } else {
        setError(result.message || 'Unable to retrieve marks records.');
      }
    } catch (err) {
      console.error('Error fetching student marks:', err);
      setError('Network connection error while retrieving academic marks records.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center">
        <RefreshCw className="w-9 h-9 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">
          Loading Your Academic Scorecard...
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Retrieving official CIE marks and VTU examination eligibility status
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">
          Unable to Load Academic Records
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{error}</p>

        {error && (error.toLowerCase().includes('authorized') || error.toLowerCase().includes('expired')) ? (
          <button
            onClick={() => {
              logout();
              window.location.href = '/login';
            }}
            className="mt-4 px-5 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer shadow-xs"
          >
            Log In Again
          </button>
        ) : (
          <button
            onClick={fetchStudentMarks}
            className="mt-4 px-5 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer shadow-xs"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  const student = data?.student || user || {};
  const summary = data?.summary || {};
  const results = Array.isArray(data?.results) ? data.results : [];
  const overallEligibility = summary?.overallEligibilityState || 'Pending Verification';

  // Filter subjects based on active tab
  const filteredSubjects = (results || []).filter((sub) => {
    if (filterType === 'PUBLISHED') return sub.status === 'published';
    if (filterType === 'THEORY') return sub.course?.type === 'theory';
    if (filterType === 'LAB') return sub.course?.type === 'lab';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Student Profile */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl text-white p-6 md:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Visvesvaraya Technological University (VTU) CIE Scorecard</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              {student?.name || user?.name || 'Student Name'}
            </h1>
            <p className="text-sm text-slate-300 mt-1 font-mono">
              USN: <span className="font-bold text-white">{student?.collegeId || user?.collegeId || 'N/A'}</span> • Dept:{' '}
              <span className="font-bold text-white">{student?.department || user?.department || 'CSE'}</span> • Semester:{' '}
              <span className="font-bold text-white">{student?.semester || user?.semester || 5} '{student?.section || user?.section || 'A'}'</span> • Academic Year:{' '}
              <span className="font-bold text-white">2026-2027</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowGradingScheme(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-xs transition cursor-pointer border border-white/10"
            >
              <HelpCircle className="w-4 h-4 text-blue-300" />
              <span>VTU Grading Scheme</span>
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Scorecard</span>
            </button>
          </div>
        </div>

        {/* Overall Academic Performance Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/5">
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
              Overall CIE Marks
            </span>
            <div className="text-2xl font-black mt-1 text-white">
              {summary?.totalCieEarned || 0}{' '}
              <span className="text-xs font-normal text-slate-400">/ {summary?.totalCieMax || 0}</span>
            </div>
            <span className="text-[11px] text-blue-300 font-medium">
              {summary?.overallPercentage || 0}% overall score
            </span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/5">
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
              VTU Grade & Points
            </span>
            <div className="text-2xl font-black mt-1 text-amber-300 flex items-center gap-2">
              <span>{summary?.vtuGradeLetter || 'N/A'}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                {summary?.vtuGradePoint || 0} pts
              </span>
            </div>
            <span className="text-[11px] text-slate-300 font-medium">10-Point Scale</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/5">
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
              Calculated SGPA
            </span>
            <div className="text-2xl font-black mt-1 text-emerald-300">
              {summary?.sgpa !== null && summary?.sgpa !== undefined ? summary.sgpa : '--'}
            </div>
            <span className="text-[11px] text-emerald-200/80 font-medium">
              Credit-weighted index
            </span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/5">
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
              Evaluated Subjects
            </span>
            <div className="text-2xl font-black mt-1 text-white">
              {summary?.totalCoursesEvaluated || 0}{' '}
              <span className="text-xs font-normal text-slate-400">/ {summary?.totalCourses || 0}</span>
            </div>
            <span className="text-[11px] text-blue-300 font-medium">
              {summary?.passingCoursesCount || 0} passed (≥ 20/50)
            </span>
          </div>
        </div>
      </div>

      {/* 2. Combined VTU Exam Eligibility Callout Card */}
      <div
        className={`rounded-2xl p-5 border shadow-xs transition ${
          overallEligibility === 'Eligible'
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            : overallEligibility === 'Not Eligible'
            ? 'bg-rose-50/80 border-rose-200 text-rose-950'
            : 'bg-amber-50/70 border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-2xs ${
                overallEligibility === 'Eligible'
                  ? 'bg-emerald-600 text-white'
                  : overallEligibility === 'Not Eligible'
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {overallEligibility === 'Eligible' && <ShieldCheck className="w-6 h-6" />}
              {overallEligibility === 'Not Eligible' && <ShieldAlert className="w-6 h-6" />}
              {overallEligibility === 'Pending Verification' && <Clock className="w-6 h-6" />}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  VTU Semester End Exam Clearance
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider shadow-2xs ${
                    overallEligibility === 'Eligible'
                      ? 'bg-emerald-700 text-white'
                      : overallEligibility === 'Not Eligible'
                      ? 'bg-rose-700 text-white'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {overallEligibility}
                </span>
              </div>
              <p className="text-xs mt-1.5 leading-relaxed font-medium">
                {summary?.eligibilityExplanation || ''}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">
              Mandatory VTU Criteria
            </span>
            <span className="text-xs font-bold text-slate-800 mt-0.5 block">
              Attendance ≥ 75% • CIE Marks ≥ 20/50 (40%)
            </span>
          </div>
        </div>
      </div>

      {/* 3. Toolbar & Subject Filter Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 overflow-x-auto gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterType('ALL')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              filterType === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            All Registered Subjects ({(results || []).length})
          </button>

          <button
            onClick={() => setFilterType('PUBLISHED')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              filterType === 'PUBLISHED'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            Published Only ({(results || []).filter((r) => r.status === 'published').length})
          </button>

          <button
            onClick={() => setFilterType('THEORY')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              filterType === 'THEORY'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            Theory Courses
          </button>

          <button
            onClick={() => setFilterType('LAB')}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              filterType === 'LAB'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            Laboratory Courses
          </button>
        </div>

        <span className="text-xs text-slate-500 font-medium hidden sm:inline">
          Showing {filteredSubjects.length} of {(results || []).length} subjects
        </span>
      </div>

      {/* 4. Subject-Wise Scorecards Grid */}
      <div className="space-y-4">
        {filteredSubjects.map((sub, idx) => {
          const course = sub.course || {};
          const isPublished = sub.status === 'published';
          const scores = sub.scores;
          const att = sub.attendance || { percentage: 100, isEligible: true };
          const isLab = course.type === 'lab';
          const isPass = scores?.isPassing;
          const isExamClear = sub.isExamEligible;

          return (
            <div
              key={course._id || idx}
              className={`bg-white rounded-2xl border transition shadow-xs overflow-hidden ${
                isPublished
                  ? !isExamClear
                    ? 'border-rose-300 ring-1 ring-rose-200'
                    : 'border-slate-200 hover:border-blue-300'
                  : 'border-dashed border-slate-300 bg-slate-50/50'
              }`}
            >
              {/* Card Header */}
              <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/40">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5 shadow-2xs ${
                      isLab ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {isLab ? 'LAB' : 'TH'}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {course.code}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        Credits: {course.credits || 3}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-800 mt-1">
                      {course.name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Instructor: <span className="font-semibold text-slate-700">{sub.faculty}</span>
                    </p>
                  </div>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap items-center gap-2.5 md:justify-end">
                  {/* Attendance Pill */}
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      att.percentage >= 75
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : att.percentage >= 65
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    <span>Attendance: {att.percentage}%</span>
                    {att.percentage < 75 && (
                      <span className="text-[10px] uppercase font-black tracking-wider text-rose-700">
                        (SHORTAGE)
                      </span>
                    )}
                  </div>

                  {/* Assessment Status Pill */}
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      isPublished
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {isPublished ? <CheckCircle className="w-3.5 h-3.5 text-blue-600" /> : <Clock className="w-3.5 h-3.5 text-amber-600" />}
                    <span>{sub.statusLabel}</span>
                  </span>

                  {/* Exam Eligibility Pill */}
                  {isPublished && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                        isExamClear
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-rose-600 text-white shadow-2xs'
                      }`}
                    >
                      {isExamClear ? <Check className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      <span>{isExamClear ? 'Eligible' : 'Not Eligible'}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body: Published Assessment Breakdown */}
              {isPublished && scores ? (
                <div className="p-5 space-y-4">
                  {isLab ? (
                    /* Lab Breakdown */
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Continuous Journal
                        </span>
                        <div className="text-lg font-black text-slate-800 mt-0.5">
                          {scores.labContinuous?.isAbsent ? (
                            <span className="text-rose-600">ABSENT</span>
                          ) : (
                            `${scores.labContinuous?.marks ?? 0} / 30`
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400">Regular write-ups</span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Internal Model Test
                        </span>
                        <div className="text-lg font-black text-slate-800 mt-0.5">
                          {scores.labInternalTest?.isAbsent ? (
                            <span className="text-rose-600">ABSENT</span>
                          ) : (
                            `${scores.labInternalTest?.marks ?? 0} / 20`
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400">Practical test</span>
                      </div>

                      <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                        <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                          Total CIE (/50)
                        </span>
                        <div className="text-2xl font-black text-emerald-900 mt-0.5">
                          {scores.totalCieMarks}{' '}
                          <span className="text-xs font-normal text-emerald-700">
                            ({scores.percentage}%)
                          </span>
                        </div>
                        <span className="text-[10px] text-emerald-700 font-semibold">
                          Min passing: 20/50
                        </span>
                      </div>

                      <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                        <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">
                          Grade & Points
                        </span>
                        <div className="text-2xl font-black text-blue-900 mt-0.5 flex items-center gap-1.5">
                          <span>{scores.gradeLetter}</span>
                          <span className="text-xs font-bold text-blue-700">
                            ({scores.gradePoint} pts)
                          </span>
                        </div>
                        <span className="text-[10px] text-blue-700 font-semibold">
                          VTU 10-Point Scale
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Theory Breakdown */
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {/* IA-1 */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            IA Test 1
                          </span>
                          <div className="text-lg font-black text-slate-800 mt-0.5">
                            {scores.ia1?.isAbsent ? (
                              <span className="text-rose-600 font-bold">ABS</span>
                            ) : (
                              `${scores.ia1?.marks ?? 0} / 30`
                            )}
                          </div>
                        </div>

                        {/* IA-2 */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            IA Test 2
                          </span>
                          <div className="text-lg font-black text-slate-800 mt-0.5">
                            {scores.ia2?.isAbsent ? (
                              <span className="text-rose-600 font-bold">ABS</span>
                            ) : (
                              `${scores.ia2?.marks ?? 0} / 30`
                            )}
                          </div>
                        </div>

                        {/* IA-3 */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            IA Test 3
                          </span>
                          <div className="text-lg font-black text-slate-800 mt-0.5">
                            {scores.ia3?.isAbsent ? (
                              <span className="text-rose-600 font-bold">ABS</span>
                            ) : (
                              `${scores.ia3?.marks ?? 0} / 30`
                            )}
                          </div>
                        </div>

                        {/* Best of Two Avg */}
                        <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-200 text-center">
                          <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">
                            Best of Two
                          </span>
                          <div className="text-xl font-black text-blue-900 mt-0.5">
                            {scores.iaAverage}{' '}
                            <span className="text-xs font-normal text-blue-600">/ 30</span>
                          </div>
                        </div>

                        {/* Continuous Assignments */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            Assignments
                          </span>
                          <div className="text-lg font-black text-slate-800 mt-0.5">
                            {scores.assignmentTotal}{' '}
                            <span className="text-xs font-normal text-slate-400">/ 20</span>
                          </div>
                          <span className="text-[10px] text-slate-400">
                            A1: {scores.assignment1?.marks ?? 0} | A2: {scores.assignment2?.marks ?? 0}
                          </span>
                        </div>

                        {/* Total CIE & Grade */}
                        <div className="p-3 bg-emerald-50/80 rounded-xl border border-emerald-200 text-center">
                          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                            Total CIE (/50)
                          </span>
                          <div className="text-xl font-black text-emerald-900 mt-0.5 flex items-center justify-center gap-1">
                            <span>{scores.totalCieMarks}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded font-black bg-emerald-200 text-emerald-900">
                              {scores.gradeLetter}
                            </span>
                          </div>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            {scores.isPassing ? 'Passing (≥ 20)' : 'CIE Shortage'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Attendance Shortage Warning or Condonation Notice */}
                  {att.percentage < 75 && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-900 text-xs">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>VTU Attendance Shortage Warning:</strong> You have attended{' '}
                        <strong>{att.attended} of {att.total}</strong> conducted classes ({att.percentage}%).{' '}
                        {att.percentage >= 65 ? (
                          <span>
                            Attendance is in the condonation bracket (65%–74%). You must submit official medical or institutional duty documentation to the Dean / Principal for exam clearance.
                          </span>
                        ) : (
                          <span>
                            Attendance is below 65%. Under VTU Section 21OB 1.4, students with &lt;65% attendance cannot appear for the Semester End Examination in this course.
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* CIE Shortage Warning */}
                  {!isPass && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-900 text-xs">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>VTU CIE Minimum Passing Shortage:</strong> Obtained CIE score ({scores.totalCieMarks}/50) is below the VTU minimum passing mark of 20. Remedial improvement test or makeup assignments are required.
                      </div>
                    </div>
                  )}

                  {/* Faculty Remarks */}
                  {scores.remarks && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2">
                      <FileText className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-800">Faculty Feedback:</span>{' '}
                        <span className="italic">"{scores.remarks}"</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Pending Verification State */
                <div className="p-6 text-center bg-slate-50/50">
                  <Clock className="w-8 h-8 text-amber-500 mx-auto mb-2 animate-pulse" />
                  <h4 className="text-xs font-bold text-slate-700">
                    CIE Assessment Records In Progress
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
                    {sub.remarks ||
                      'Marks for this course have not been published by faculty yet. Official scores and grade points will appear here once published.'}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-white rounded-lg border border-slate-200 text-xs font-medium text-slate-600">
                    <span>Current Class Attendance:</span>
                    <strong
                      className={att.percentage >= 75 ? 'text-emerald-600' : 'text-rose-600'}
                    >
                      {att.percentage}% ({att.attended}/{att.total} classes)
                    </strong>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 5. VTU Grading Scheme Information Modal */}
      {showGradingScheme && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="p-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                  <Award className="w-5 h-5" />
                  <span>VTU 10-Point Scale Grading System</span>
                </div>
                <button
                  onClick={() => setShowGradingScheme(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
                >
                  &times;
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 uppercase tracking-wider font-bold text-[10px]">
                      <th className="p-2">Score Range</th>
                      <th className="p-2">Letter Grade</th>
                      <th className="p-2">Grade Point</th>
                      <th className="p-2">Performance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">90% – 100%</td>
                      <td className="p-2 font-bold text-emerald-700">O</td>
                      <td className="p-2 font-mono">10</td>
                      <td className="p-2 text-slate-600">Outstanding</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">80% – 89%</td>
                      <td className="p-2 font-bold text-emerald-600">A+</td>
                      <td className="p-2 font-mono">9</td>
                      <td className="p-2 text-slate-600">Excellent</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">70% – 79%</td>
                      <td className="p-2 font-bold text-blue-600">A</td>
                      <td className="p-2 font-mono">8</td>
                      <td className="p-2 text-slate-600">Very Good</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">60% – 69%</td>
                      <td className="p-2 font-bold text-cyan-600">B+</td>
                      <td className="p-2 font-mono">7</td>
                      <td className="p-2 text-slate-600">Good</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">50% – 59%</td>
                      <td className="p-2 font-bold text-amber-600">B</td>
                      <td className="p-2 font-mono">6</td>
                      <td className="p-2 text-slate-600">Above Average</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">45% – 49%</td>
                      <td className="p-2 font-bold text-orange-600">C</td>
                      <td className="p-2 font-mono">5</td>
                      <td className="p-2 text-slate-600">Average</td>
                    </tr>
                    <tr className="hover:bg-slate-50 font-medium">
                      <td className="p-2">40% – 44%</td>
                      <td className="p-2 font-bold text-purple-600">P</td>
                      <td className="p-2 font-mono">4</td>
                      <td className="p-2 text-slate-600">Pass</td>
                    </tr>
                    <tr className="hover:bg-rose-50/50 font-medium bg-rose-50/20">
                      <td className="p-2">&lt; 40% (Below 20/50)</td>
                      <td className="p-2 font-bold text-rose-600">F</td>
                      <td className="p-2 font-mono">0</td>
                      <td className="p-2 text-rose-700">Fail / Shortage</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 p-3 bg-blue-50 rounded-xl text-blue-900 text-[11px] leading-relaxed">
                <strong>VTU CIE Minimum Requirement:</strong> A student must obtain a minimum of 40% in Continuous Internal Evaluation (20 out of 50 marks) and attend a minimum of 75% classes in each subject to be eligible to appear for the Semester End Examination.
              </div>

              <button
                onClick={() => setShowGradingScheme(false)}
                className="w-full mt-4 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Close Reference
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
