import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Award,
  BookOpen,
  Calendar,
  RefreshCw,
  Calculator,
  ShieldCheck,
  ShieldAlert,
  ChevronRight,
  TrendingUp,
  Sliders,
  Info,
} from 'lucide-react';

export const StudentAttendanceView = () => {
  const { user, token: authToken, logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  // Configurable threshold (Default 75% VTU mandate, user can toggle 75%, 80%, 85%)
  const [targetThreshold, setTargetThreshold] = useState(75);

  // Interactive What-If Calculator state
  const [simulatedSubjectId, setSimulatedSubjectId] = useState('ALL');
  const [simulatedUpcoming, setSimulatedUpcoming] = useState(5);

  useEffect(() => {
    fetchMyAttendance();
  }, []);

  const fetchMyAttendance = async () => {
    setLoading(true);
    setError(null);
    try {
      const activeToken =
        authToken ||
        localStorage.getItem('campus360_token') ||
        localStorage.getItem('token');

      const res = await fetch('/api/attendance/my-attendance', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      const result = await res.json();

      if (result.success) {
        setData(result);
      } else {
        setError(result.message || 'Failed to load attendance records.');
      }
    } catch (err) {
      console.error('Error fetching attendance:', err);
      setError('Network connection error while retrieving attendance data.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-12 text-center">
        <RefreshCw className="w-9 h-9 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">
          Loading Your Attendance Profile...
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Fetching subject records from SDIT Attendance Register
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">
          Unable to Load Attendance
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
            onClick={fetchMyAttendance}
            className="mt-4 px-5 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer shadow-xs"
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  const student = data?.student || {};
  const overallStats = data?.overallStats || {
    total: 0,
    attended: 0,
    absent: 0,
    percentage: 100,
    status: 'Eligible',
    isEligible: true,
  };
  const subjectsSummary = data?.subjectsSummary || [];
  const recentHistory = data?.recentHistory || [];

  // Re-calculate overall stats based on dynamic threshold if changed
  const recalculateWithThreshold = (total, attended, thresh) => {
    if (!total || total === 0) {
      return {
        total: 0,
        attended: 0,
        absent: 0,
        percentage: 100,
        status: 'Eligible',
        isEligible: true,
        classesNeeded: 0,
        classesCanMiss: 0,
      };
    }
    const absent = total - attended;
    const percentage = Math.round((attended / total) * 10000) / 100;
    const isEligible = percentage >= thresh;

    let status = 'Eligible';
    if (percentage < 60) status = 'Critical Shortage';
    else if (percentage < thresh) status = 'Condonation Required';

    let classesNeeded = 0;
    let classesCanMiss = 0;

    if (!isEligible) {
      classesNeeded = Math.max(
        0,
        Math.ceil((thresh * total - 100 * attended) / (100 - thresh))
      );
    } else {
      classesCanMiss = Math.max(
        0,
        Math.floor((100 * attended - thresh * total) / thresh)
      );
    }

    return {
      total,
      attended,
      absent,
      percentage,
      status,
      isEligible,
      classesNeeded,
      classesCanMiss,
    };
  };

  const dynamicOverall = recalculateWithThreshold(
    overallStats.total,
    overallStats.attended,
    targetThreshold
  );

  // SVG Circular Gauge calculations
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (Math.min(100, dynamicOverall.percentage) / 100) * circumference;

  const dialColor =
    dynamicOverall.percentage >= targetThreshold
      ? '#10b981' // emerald-500
      : dynamicOverall.percentage >= 65
      ? '#f59e0b' // amber-500
      : '#f43f5e'; // rose-500

  // What-If Simulator Math
  let simCurrentTotal = dynamicOverall.total;
  let simCurrentAttended = dynamicOverall.attended;
  let simSubjectTitle = 'Overall College Attendance';

  if (simulatedSubjectId !== 'ALL') {
    const selectedSub = subjectsSummary.find(
      (s) => s.course._id === simulatedSubjectId
    );
    if (selectedSub) {
      simCurrentTotal = selectedSub.totalClasses;
      simCurrentAttended = selectedSub.attendedClasses;
      simSubjectTitle = `${selectedSub.course.code} - ${selectedSub.course.name}`;
    }
  }

  const simulatedTotal = simCurrentTotal + Number(simulatedUpcoming);
  const simulatedAttended = simCurrentAttended + Number(simulatedUpcoming);
  const simulatedPercentage =
    simulatedTotal > 0
      ? Math.round((simulatedAttended / simulatedTotal) * 10000) / 100
      : 100;

  // Shortage courses list (< 75%)
  const shortageCourses = subjectsSummary.filter(
    (s) => s.stats.percentage < targetThreshold && s.totalClasses > 0
  );

  return (
    <div className="space-y-6">
      {/* 1. Header Information Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>VTU Attendance Portal (75% Norms)</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              My Academic Attendance Dashboard
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Shree Devi Institute of Technology • Department of{' '}
              {student.department} • Semester {student.semester} '{student.section}'
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Configurable Threshold Toggle */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <span className="text-slate-500 px-2 flex items-center gap-1">
                <Sliders className="w-3 h-3" /> Target:
              </span>
              {[75, 80, 85].map((thresh) => (
                <button
                  key={thresh}
                  type="button"
                  onClick={() => setTargetThreshold(thresh)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    targetThreshold === thresh
                      ? 'bg-slate-900 text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {thresh}% {thresh === 75 && '(VTU)'}
                </button>
              ))}
            </div>

            <button
              onClick={fetchMyAttendance}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Hero Section: Circular 75% Dial & Key Metrics */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Circular SVG Gauge (5 cols) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 bg-slate-50/70 rounded-2xl border border-slate-100">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
                {/* Background Ring */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#e2e8f0"
                  strokeWidth="14"
                  fill="transparent"
                />
                {/* 75% Reference Guideline Marker */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#cbd5e1"
                  strokeWidth="14"
                  strokeDasharray={`${(targetThreshold / 100) * circumference} ${circumference}`}
                  fill="transparent"
                  className="opacity-40"
                />
                {/* Animated Progress Ring */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke={dialColor}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  fill="transparent"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>

              {/* Inner Dial Metrics */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {dynamicOverall.percentage}%
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
                  Aggregate
                </span>
                <span
                  className={`mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    dynamicOverall.isEligible
                      ? 'bg-emerald-100 text-emerald-800'
                      : dynamicOverall.percentage >= 65
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {dynamicOverall.status}
                </span>
              </div>
            </div>

            <div className="text-center mt-3">
              <div className="text-xs font-semibold text-slate-600">
                Target Threshold: <strong>{targetThreshold}%</strong>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {dynamicOverall.isEligible ? (
                  <span className="text-emerald-700 font-bold flex items-center justify-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    +{(dynamicOverall.percentage - targetThreshold).toFixed(1)}% safe margin
                  </span>
                ) : (
                  <span className="text-rose-600 font-bold flex items-center justify-center gap-1">
                    <XCircle className="w-3.5 h-3.5" />
                    {(targetThreshold - dynamicOverall.percentage).toFixed(1)}% below requirement
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats Grid (7 cols) */}
          <div className="lg:col-span-7 grid grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Conducted
              </div>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {dynamicOverall.total} <span className="text-xs font-normal text-slate-400">Lectures</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Across all registered subjects</p>
            </div>

            <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl">
              <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                Classes Attended
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-1">
                {dynamicOverall.attended} <span className="text-xs font-normal text-emerald-600">Present</span>
              </div>
              <p className="text-[11px] text-emerald-600 mt-1">Includes Present, Late & On Duty</p>
            </div>

            <div className="p-4 bg-rose-50 border border-rose-200/80 rounded-2xl">
              <div className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
                Classes Missed
              </div>
              <div className="text-2xl font-black text-rose-700 mt-1">
                {dynamicOverall.absent} <span className="text-xs font-normal text-rose-500">Absent</span>
              </div>
              <p className="text-[11px] text-rose-600 mt-1">Unexcused / medical leaves</p>
            </div>

            <div className="p-4 bg-blue-50 border border-blue-200/80 rounded-2xl">
              <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
                VTU Exam Status
              </div>
              <div className="text-base font-black text-blue-900 mt-1 flex items-center gap-1.5">
                {dynamicOverall.isEligible ? (
                  <>
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Eligible for Exams</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>Attendance Alert</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-blue-700 mt-1">
                {dynamicOverall.isEligible
                  ? `Buffer: Can miss ${dynamicOverall.classesCanMiss} more classes`
                  : `Needs ${dynamicOverall.classesNeeded} consecutive classes`}
              </p>
            </div>
          </div>
        </div>

        {/* Shortage Warning Banner */}
        {shortageCourses.length > 0 && (
          <div className="mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-sm text-rose-800">
                ⚠️ VTU Attendance Shortage Detected ({shortageCourses.length} Subjects Below {targetThreshold}%)
              </div>
              <p className="mt-1 text-rose-700">
                Visvesvaraya Technological University mandates minimum {targetThreshold}%
                attendance in each course to be eligible for end-semester exams. You are
                currently lagging in:{' '}
                <strong>
                  {shortageCourses
                    .map((c) => `${c.course.code} (${c.stats.percentage}%)`)
                    .join(', ')}
                </strong>
                . Please review recovery requirements below.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 3. Subject-Wise Detailed Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>Subject-Wise Attendance Breakdown</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live semester lecture tracking for Semester {student.semester}
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {subjectsSummary.length} Courses
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjectsSummary.map((item) => {
            const hasClasses = item.totalClasses > 0;
            const subStats = recalculateWithThreshold(
              item.totalClasses,
              item.attendedClasses,
              targetThreshold
            );

            const isShortage = hasClasses && !subStats.isEligible;
            const isCritical = hasClasses && subStats.status === 'Critical Shortage';

            return (
              <div
                key={item.course._id}
                className={`p-5 rounded-2xl border transition ${
                  isCritical
                    ? 'border-rose-300 bg-rose-50/20'
                    : isShortage
                    ? 'border-amber-300 bg-amber-50/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {/* Course Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-bold">
                      {item.course.code}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-1.5 line-clamp-1">
                      {item.course.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Faculty: {item.course.faculty || 'SDIT Faculty'}
                    </p>
                  </div>

                  {/* Percentage Pill */}
                  <span
                    className={`px-2.5 py-1 rounded-xl text-xs font-black ${
                      !hasClasses
                        ? 'bg-slate-100 text-slate-500'
                        : subStats.isEligible
                        ? 'bg-emerald-100 text-emerald-800'
                        : subStats.percentage >= 65
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {hasClasses ? `${subStats.percentage}%` : 'N/A'}
                  </span>
                </div>

                {/* Progress Bar with 75% Marker Line */}
                <div className="mt-4">
                  <div className="relative w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        !hasClasses
                          ? 'bg-slate-200'
                          : subStats.isEligible
                          ? 'bg-emerald-500'
                          : subStats.percentage >= 65
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, subStats.percentage)}%` }}
                    />
                  </div>
                  {/* Target 75% tick mark label */}
                  <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1">
                    <span>0%</span>
                    <span className="font-bold text-slate-600">
                      Target: {targetThreshold}%
                    </span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Stats Breakdown Grid */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center text-xs">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-slate-400">
                      Total
                    </div>
                    <div className="font-bold text-slate-800 mt-0.5">
                      {item.totalClasses}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-emerald-600">
                      Attended
                    </div>
                    <div className="font-bold text-emerald-700 mt-0.5">
                      {item.attendedClasses}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-rose-500">
                      Missed
                    </div>
                    <div className="font-bold text-rose-700 mt-0.5">
                      {item.absentClasses}
                    </div>
                  </div>
                </div>

                {/* Recovery / Safety Advice Pill */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  {!hasClasses ? (
                    <div className="text-[11px] text-slate-400 italic text-center">
                      No classes conducted yet
                    </div>
                  ) : subStats.isEligible ? (
                    <div className="text-[11px] font-semibold text-emerald-700 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        Safe Margin
                      </span>
                      <span>Can miss {subStats.classesCanMiss} classes</span>
                    </div>
                  ) : (
                    <div className="text-[11px] font-semibold text-rose-700 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        Recovery Needed
                      </span>
                      <span>Attend next {subStats.classesNeeded} classes</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Interactive Attendance Recovery & "What-If" Simulation Tool */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-700">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <Calculator className="w-3.5 h-3.5" />
              <span>Smart Recovery Engine</span>
            </div>
            <h3 className="text-lg font-bold">Interactive Attendance Simulator</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulate your future percentage before skipping or making up lectures
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-5 items-center">
          {/* Simulator Inputs */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Target Subject
              </label>
              <select
                value={simulatedSubjectId}
                onChange={(e) => setSimulatedSubjectId(e.target.value)}
                className="w-full h-10 px-3 text-xs font-semibold rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">Overall College Aggregate</option>
                {subjectsSummary.map((s) => (
                  <option key={s.course._id} value={s.course._id}>
                    {s.course.code} - {s.course.name} ({s.stats.percentage}%)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                If I attend the next N consecutive classes:
              </label>
              <div className="flex items-center gap-2">
                {[1, 3, 5, 8, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSimulatedUpcoming(num)}
                    className={`flex-1 h-9 rounded-lg text-xs font-bold transition cursor-pointer ${
                      simulatedUpcoming === num
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    +{num}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Simulator Visual Outcome */}
          <div className="md:col-span-2 p-5 bg-slate-800/80 rounded-xl border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="text-xs text-blue-400 font-semibold uppercase tracking-wider">
                Simulation for: {simSubjectTitle}
              </span>
              <div className="text-sm text-slate-300 mt-1">
                Attending next <strong>{simulatedUpcoming} classes</strong> without
                absence:
              </div>
              <div className="flex items-center gap-3 mt-2">
                <div>
                  <span className="text-[11px] text-slate-400 block">Current</span>
                  <span className="text-xl font-black text-slate-200">
                    {simCurrentTotal > 0
                      ? `${Math.round((simCurrentAttended / simCurrentTotal) * 10000) / 100}%`
                      : 'N/A'}
                  </span>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-500" />
                <div>
                  <span className="text-[11px] text-emerald-400 block">Simulated</span>
                  <span className="text-2xl font-black text-emerald-400">
                    {simulatedPercentage}%
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right sm:border-l sm:border-slate-700 sm:pl-6 w-full sm:w-auto">
              <span className="text-xs text-slate-400 block">Eligibility Outcome</span>
              <span
                className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  simulatedPercentage >= targetThreshold
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                {simulatedPercentage >= targetThreshold
                  ? 'Eligible for VTU Exam'
                  : 'Still in Shortage'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Recent Attendance Log & History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>Recent Lecture Attendance Log</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified records marked by SDIT faculty
            </p>
          </div>
        </div>

        {recentHistory.length === 0 ? (
          <div className="p-8 text-center text-slate-400">
            <Info className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-medium">No recent lecture records logged yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Period</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Topic Covered</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentHistory.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                      {new Date(rec.date).toISOString().split('T')[0]}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-500">
                      P{rec.period}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">
                        {rec.course ? rec.course.code : 'Subject'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {rec.course ? rec.course.name : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                      {rec.topicCovered || 'Regular Syllabus Lecture'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                          rec.status === 'Present'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.status === 'Absent'
                            ? 'bg-rose-100 text-rose-800'
                            : rec.status === 'Late'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 italic max-w-xs truncate">
                      {rec.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
