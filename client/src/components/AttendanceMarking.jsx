import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  CheckCircle,
  XCircle,
  Clock,
  Award,
  Users,
  BookOpen,
  Calendar,
  Save,
  Search,
  RefreshCw,
  AlertCircle,
  Check,
  Filter,
  FileText,
  UserCheck,
} from 'lucide-react';

const PERIOD_LABELS = {
  1: 'Period 1 (09:00 - 10:00)',
  2: 'Period 2 (10:00 - 11:00)',
  3: 'Period 3 (11:15 - 12:15)',
  4: 'Period 4 (12:15 - 13:15)',
  5: 'Period 5 (14:00 - 15:00)',
  6: 'Period 6 (15:00 - 16:00)',
  7: 'Period 7 (16:00 - 17:00)',
};

export const AttendanceMarking = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Assigned courses state
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);

  // Class & Slot selection state
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [period, setPeriod] = useState(1);
  const [section, setSection] = useState('A');
  const [topicCovered, setTopicCovered] = useState('');

  // Student list & Attendance state
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // { [studentId]: { status, remarks } }
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL', 'Present', 'Absent', 'Late', 'On Duty'

  // Metadata & UI states
  const [sessionMeta, setSessionMeta] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState(null);

  // 1. Fetch authorized courses for this faculty
  useEffect(() => {
    fetchAssignedCourses();
  }, []);

  const fetchAssignedCourses = async () => {
    setLoadingCourses(true);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/attendance/assigned-courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success && data.data.length > 0) {
        setCourses(data.data);
        setSelectedCourseId(data.data[0]._id);
        setSelectedCourse(data.data[0]);
      } else {
        setCourses([]);
        setNotification({
          type: 'warning',
          message:
            'No assigned subjects found for your profile. Please contact your HOD or Admin for course allocation.',
        });
      }
    } catch (err) {
      console.error('Error fetching courses:', err);
      setNotification({
        type: 'error',
        message: 'Unable to load assigned courses. Please try again.',
      });
    } finally {
      setLoadingCourses(false);
    }
  };

  // 2. When course selector changes, update selectedCourse object
  const handleCourseChange = (courseId) => {
    setSelectedCourseId(courseId);
    const found = courses.find((c) => c._id === courseId);
    setSelectedCourse(found || null);
  };

  // 3. Load students for marking whenever course, section, date, or period changes
  useEffect(() => {
    if (selectedCourse) {
      loadStudentsForSession();
    }
  }, [selectedCourseId, section, date, period]);

  const loadStudentsForSession = async () => {
    if (!selectedCourse) return;

    setLoadingStudents(true);
    setNotification(null);

    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department: selectedCourse.department,
        semester: selectedCourse.semester,
        section: section,
        courseId: selectedCourse._id,
        date: date,
        period: period,
      });

      const res = await fetch(`/api/attendance/students-for-marking?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success) {
        setStudents(data.data);
        setSessionMeta(data.sessionMeta);

        // Build initial map from data
        const initialMap = {};
        data.data.forEach((std) => {
          initialMap[std._id] = {
            status: std.status || 'Present',
            remarks: std.remarks || '',
          };
        });
        setAttendanceMap(initialMap);

        // Pre-fill topic covered if already recorded
        if (data.sessionMeta?.alreadyMarked && data.sessionMeta?.topicCovered) {
          setTopicCovered(data.sessionMeta.topicCovered);
        }
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to load students.',
        });
      }
    } catch (err) {
      console.error('Error loading students:', err);
      setNotification({
        type: 'error',
        message: 'Network error while loading student roster.',
      });
    } finally {
      setLoadingStudents(false);
    }
  };

  // Status update helpers
  const handleStatusChange = (studentId, newStatus) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status: newStatus,
      },
    }));
  };

  const handleRemarksChange = (studentId, remarks) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks,
      },
    }));
  };

  // Fast batch toggles
  const markAllAs = (targetStatus) => {
    setAttendanceMap((prev) => {
      const updated = { ...prev };
      students.forEach((std) => {
        updated[std._id] = {
          ...updated[std._id],
          status: targetStatus,
        };
      });
      return updated;
    });
  };

  // Metrics computation for current view
  const presentCount = Object.values(attendanceMap).filter(
    (a) => a.status === 'Present'
  ).length;
  const absentCount = Object.values(attendanceMap).filter(
    (a) => a.status === 'Absent'
  ).length;
  const lateCount = Object.values(attendanceMap).filter(
    (a) => a.status === 'Late'
  ).length;
  const onDutyCount = Object.values(attendanceMap).filter(
    (a) => a.status === 'On Duty'
  ).length;
  const totalCount = students.length;
  const attendanceRate = totalCount
    ? Math.round(((presentCount + lateCount + onDutyCount) / totalCount) * 100)
    : 0;

  // Filtered student list based on search and status
  const filteredStudents = students.filter((std) => {
    const studentState = attendanceMap[std._id] || { status: 'Present' };
    const matchesSearch =
      std.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (std.collegeId &&
        std.collegeId.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus =
      statusFilter === 'ALL' || studentState.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Submit attendance to backend
  const handleSubmitAttendance = async (e) => {
    e.preventDefault();
    if (!selectedCourse) {
      setNotification({
        type: 'error',
        message: 'Please select a course to record attendance.',
      });
      return;
    }

    if (students.length === 0) {
      setNotification({
        type: 'warning',
        message: 'No students found in this class section to record attendance.',
      });
      return;
    }

    setSubmitting(true);
    setNotification(null);

    try {
      const token = getAuthToken();
      const records = students.map((std) => {
        const entry = attendanceMap[std._id] || { status: 'Present', remarks: '' };
        return {
          studentId: std._id,
          status: entry.status,
          remarks: entry.remarks,
        };
      });

      const payload = {
        courseId: selectedCourse._id,
        department: selectedCourse.department,
        semester: selectedCourse.semester,
        section,
        date,
        period: Number(period),
        topicCovered,
        records,
      };

      const res = await fetch('/api/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        setNotification({
          type: 'success',
          message: `Attendance submitted successfully for ${records.length} students in Period ${period} (${selectedCourse.code}).`,
        });
        // Refresh session metadata
        setSessionMeta({
          alreadyMarked: true,
          markedBy: user?.name || 'Faculty',
          markedAt: new Date().toISOString(),
          topicCovered,
          totalMarked: records.length,
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to submit attendance.',
        });
      }
    } catch (err) {
      console.error('Error submitting attendance:', err);
      setNotification({
        type: 'error',
        message: 'Network error occurred while saving attendance.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / SDIT Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold uppercase tracking-wider mb-2">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Campus360 • Module 5 Attendance Engine</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Lecture Attendance Register
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              SDIT Mangalore • Visvesvaraya Technological University (VTU) Norms
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadStudentsForSession}
              disabled={loadingStudents || !selectedCourse}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer disabled:opacity-50"
              title="Refresh roster"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingStudents ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Notifications */}
        {notification && (
          <div
            className={`mt-4 p-4 rounded-xl text-sm flex items-start gap-3 ${
              notification.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : notification.type === 'warning'
                ? 'bg-amber-50 border border-amber-200 text-amber-800'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}
          >
            {notification.type === 'success' ? (
              <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : notification.type === 'warning' ? (
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 font-medium">{notification.message}</div>
            <button
              onClick={() => setNotification(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Session Selector Form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {/* 1. Subject Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Assigned Subject *
            </label>
            {loadingCourses ? (
              <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            ) : courses.length === 0 ? (
              <div className="text-xs text-rose-600 p-2 bg-rose-50 rounded-lg border border-rose-200">
                No subjects assigned
              </div>
            ) : (
              <select
                value={selectedCourseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full h-10 px-3 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
              >
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} - {c.name} ({c.department} Sem {c.semester})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Date Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Attendance Date *
            </label>
            <div className="relative">
              <input
                type="date"
                value={date}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
              />
            </div>
          </div>

          {/* 3. Timetable Period Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Timetable Period *
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                <option key={p} value={p}>
                  {PERIOD_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Section Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Section *
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full h-10 px-3 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>
        </div>

        {/* Topic Covered Input (VTU Lesson Plan Tracking) */}
        <div className="mt-4">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Lesson Topic Covered (VTU Syllabus Tracking)
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="e.g. Relational Algebra, BCNF Decomposition, 2PL Protocol..."
              value={topicCovered}
              onChange={(e) => setTopicCovered(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
            />
          </div>
        </div>

        {/* Existing Session Alert Pill */}
        {sessionMeta?.alreadyMarked && (
          <div className="mt-4 p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center gap-3 text-xs text-blue-900">
            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <strong>Previously Recorded Session:</strong> Attendance for this slot
              was saved by <strong>{sessionMeta.markedBy}</strong>. Any changes you
              make below will update the register atomically.
            </div>
          </div>
        )}
      </div>

      {/* Metrics Counter Bar & Action Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1">
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Total Enrolled
              </div>
              <div className="text-xl font-bold text-slate-900 mt-0.5">
                {totalCount}
              </div>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-xl">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                Present (P)
              </div>
              <div className="text-xl font-bold text-emerald-700 mt-0.5">
                {presentCount}
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl">
              <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">
                Absent (A)
              </div>
              <div className="text-xl font-bold text-rose-700 mt-0.5">
                {absentCount}
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl">
              <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">
                Late (L)
              </div>
              <div className="text-xl font-bold text-amber-700 mt-0.5">
                {lateCount}
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200/80 rounded-xl col-span-2 sm:col-span-1">
              <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                On Duty (OD)
              </div>
              <div className="text-xl font-bold text-blue-700 mt-0.5">
                {onDutyCount}
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-2 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
            <button
              type="button"
              onClick={() => markAllAs('Present')}
              className="px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer shadow-xs inline-flex items-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Mark All Present</span>
            </button>

            <button
              type="button"
              onClick={() => markAllAs('Absent')}
              className="px-3 py-2 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Reset to Absent
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mt-5 pt-4 border-t border-slate-100">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search student by Name or USN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent transition"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
            {['ALL', 'Present', 'Absent', 'Late', 'On Duty'].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer ${
                  statusFilter === filter
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Student Attendance Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loadingStudents ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
            <p className="text-sm font-medium">Loading class attendance register...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">
              No students found matching your criteria.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Verify Department ({selectedCourse?.department}), Semester (
              {selectedCourse?.semester}), and Section ({section}).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 w-12 text-center">#</th>
                  <th className="py-3.5 px-4">Student Details</th>
                  <th className="py-3.5 px-4 text-center">Attendance Status</th>
                  <th className="py-3.5 px-4">Remarks / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((std, idx) => {
                  const currentStatus =
                    attendanceMap[std._id]?.status || 'Present';
                  const currentRemarks =
                    attendanceMap[std._id]?.remarks || '';

                  return (
                    <tr
                      key={std._id}
                      className={`hover:bg-slate-50/80 transition ${
                        currentStatus === 'Absent'
                          ? 'bg-rose-50/30'
                          : currentStatus === 'Late'
                          ? 'bg-amber-50/30'
                          : currentStatus === 'On Duty'
                          ? 'bg-blue-50/30'
                          : ''
                      }`}
                    >
                      {/* Row index */}
                      <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-400">
                        {idx + 1}
                      </td>

                      {/* Student info */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{std.name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                          {std.collegeId || 'USN Pending'}
                        </div>
                      </td>

                      {/* 4 Status Toggle Pills */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Present Button */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(std._id, 'Present')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                              currentStatus === 'Present'
                                ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </button>

                          {/* Absent Button */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(std._id, 'Absent')}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                              currentStatus === 'Absent'
                                ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Absent</span>
                          </button>

                          {/* Late Button */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(std._id, 'Late')}
                            className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                              currentStatus === 'Late'
                                ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Late</span>
                          </button>

                          {/* On Duty Button */}
                          <button
                            type="button"
                            onClick={() => handleStatusChange(std._id, 'On Duty')}
                            className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                              currentStatus === 'On Duty'
                                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                            }`}
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>OD</span>
                          </button>
                        </div>
                      </td>

                      {/* Remarks input */}
                      <td className="py-3.5 px-4">
                        <input
                          type="text"
                          placeholder="Optional remarks..."
                          value={currentRemarks}
                          onChange={(e) =>
                            handleRemarksChange(std._id, e.target.value)
                          }
                          className="w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-blue-600 focus:border-transparent transition"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer Submit Button Bar */}
        {students.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-500 font-medium">
              Ready to submit Period {period} attendance ({presentCount} Present,{' '}
              {absentCount} Absent, {lateCount} Late, {onDutyCount} OD)
            </div>

            <button
              type="button"
              onClick={handleSubmitAttendance}
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 text-xs font-bold rounded-xl bg-blue-700 text-white hover:bg-blue-800 transition shadow-sm cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
              <span>{submitting ? 'Saving Register...' : 'Save & Finalize Attendance'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
