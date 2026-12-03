import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { TimetablePrintModal } from './TimetablePrintModal';
import {
  Calendar,
  Clock,
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  UserCheck,
  Building2,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  X,
  Layers,
  FlaskConical,
  BookOpen,
  Printer,
} from 'lucide-react';

const DEPARTMENTS = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA'];
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const SECTIONS = ['A', 'B', 'C'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const PERIODS = [
  { num: 1, time: '09:00 - 10:00' },
  { num: 2, time: '10:00 - 11:00' },
  { num: 3, time: '11:15 - 12:15' },
  { num: 4, time: '12:15 - 01:15' },
  { num: 5, time: '02:00 - 03:00' },
  { num: 6, time: '03:00 - 04:00' },
  { num: 7, time: '04:00 - 05:00' },
];

export const TimetableManagement = () => {
  const { token, user: currentUser } = useAuth();
  const isHod = currentUser?.role === 'hod';
  const isAdmin = currentUser?.role === 'admin';

  // Filters
  const [selectedDept, setSelectedDept] = useState(isHod ? currentUser.department : 'CSE');
  const [selectedSem, setSelectedSem] = useState(5);
  const [selectedSec, setSelectedSec] = useState('A');
  const academicYear = '2026-2027';

  // State
  const [timetable, setTimetable] = useState(null);
  const [courses, setCourses] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [autoScheduling, setAutoScheduling] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [formData, setFormData] = useState({
    day: 'Monday',
    period: 1,
    course: '',
    faculty: '',
    classroom: 'LH-204',
    isLab: false,
  });

  // Real-time conflict feedback inside modal
  const [conflictWarning, setConflictWarning] = useState(null);
  const [checkingConflict, setCheckingConflict] = useState(false);
  const [submittingSlot, setSubmittingSlot] = useState(false);

  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  // 1. Fetch available Courses & Faculty for dropdowns
  const fetchMetadata = async () => {
    try {
      const courseRes = await axios.get(
        `/api/courses?department=${selectedDept}&semester=${selectedSem}`,
        authHeaders
      );
      if (courseRes.data.success) {
        setCourses(courseRes.data.data);
      }

      const facultyRes = await axios.get('/api/users?role=faculty', authHeaders);
      const hodRes = await axios.get('/api/users?role=hod', authHeaders);
      let teachers = [];
      if (facultyRes.data.success) teachers = [...facultyRes.data.data];
      if (hodRes.data.success) teachers = [...teachers, ...hodRes.data.data];
      setFacultyList(teachers);
    } catch (err) {
      console.error('Failed to load courses or faculty:', err);
    }
  };

  // 2. Fetch the current section timetable
  const fetchTimetable = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get(
        `/api/timetables/class?department=${selectedDept}&semester=${selectedSem}&section=${selectedSec}&academicYear=${academicYear}`,
        authHeaders
      );

      if (res.data.success) {
        setTimetable(res.data.data);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setTimetable(null);
      } else {
        setError(err.response?.data?.message || 'Failed to load timetable.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetadata();
    fetchTimetable();
  }, [selectedDept, selectedSem, selectedSec]);

  // Real-time conflict detection check when form fields change in modal
  useEffect(() => {
    if (!isModalOpen || !formData.day || !formData.period) return;

    const checkConflict = async () => {
      setCheckingConflict(true);
      try {
        const res = await axios.post(
          '/api/timetables/check-conflict',
          {
            day: formData.day,
            period: formData.period,
            faculty: formData.faculty,
            classroom: formData.classroom,
            timetableId: timetable?._id || null,
            slotId: editingSlotId || null,
          },
          authHeaders
        );

        if (res.data.hasConflict) {
          setConflictWarning(res.data.conflicts[0].message);
        } else {
          setConflictWarning(null);
        }
      } catch (err) {
        console.error('Conflict check error:', err);
      } finally {
        setCheckingConflict(false);
      }
    };

    const timer = setTimeout(checkConflict, 250);
    return () => clearTimeout(timer);
  }, [formData.day, formData.period, formData.faculty, formData.classroom, isModalOpen]);

  // Open modal to Add a new period slot (e.g. clicking on an empty cell)
  const handleOpenAddSlot = (day = 'Monday', period = 1) => {
    setEditingSlotId(null);
    setConflictWarning(null);

    const defaultCourse = courses[0];
    setFormData({
      day,
      period,
      course: defaultCourse?._id || '',
      faculty: defaultCourse?.faculty?._id || '',
      classroom: defaultCourse?.type === 'lab' ? 'LAB-2' : 'LH-204',
      isLab: defaultCourse?.type === 'lab',
    });

    setIsModalOpen(true);
  };

  // Open modal to Edit an existing period slot
  const handleOpenEditSlot = (slot) => {
    setEditingSlotId(slot._id);
    setConflictWarning(null);
    setFormData({
      day: slot.day,
      period: slot.period,
      course: slot.course?._id || '',
      faculty: slot.faculty?._id || '',
      classroom: slot.classroom,
      isLab: slot.isLab || false,
    });
    setIsModalOpen(true);
  };

  // When course dropdown changes in modal, auto-populate assigned faculty & venue
  const handleCourseSelectionChange = (courseId) => {
    const selectedCourse = courses.find((c) => c._id === courseId);
    setFormData((prev) => ({
      ...prev,
      course: courseId,
      faculty: selectedCourse?.faculty?._id || prev.faculty,
      classroom: selectedCourse?.type === 'lab' ? 'LAB-2' : 'LH-204',
      isLab: selectedCourse?.type === 'lab',
    }));
  };

  // Save Slot (Add or Update)
  const handleSubmitSlot = async (e) => {
    e.preventDefault();
    if (conflictWarning) {
      alert('Cannot save: There is a clash with another teacher or room. Please resolve the warning first.');
      return;
    }

    setSubmittingSlot(true);
    setError('');

    try {
      let targetTimetableId = timetable?._id;

      // If timetable doesn't exist yet, create an empty one first
      if (!targetTimetableId) {
        const createRes = await axios.post(
          '/api/timetables',
          {
            department: selectedDept,
            semester: selectedSem,
            section: selectedSec,
            academicYear,
            slots: [],
          },
          authHeaders
        );
        targetTimetableId = createRes.data.data._id;
      }

      // Add/update the slot
      const payload = {
        ...formData,
        slotId: editingSlotId || undefined,
      };

      const res = await axios.post(
        `/api/timetables/${targetTimetableId}/slots`,
        payload,
        authHeaders
      );

      if (res.data.success) {
        setSuccessMsg(res.data.message || 'Slot saved successfully!');
        setIsModalOpen(false);
        fetchTimetable();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save period slot.');
    } finally {
      setSubmittingSlot(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Delete a Slot
  const handleDeleteSlot = async (slotId) => {
    if (!window.confirm('Are you sure you want to remove this class period?')) return;

    try {
      setError('');
      const res = await axios.delete(
        `/api/timetables/${timetable._id}/slots/${slotId}`,
        authHeaders
      );

      if (res.data.success) {
        setSuccessMsg('Slot removed.');
        fetchTimetable();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete slot.');
    } finally {
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // ⚡ 1-Click Smart Auto-Scheduler
  const handleAutoSchedule = async () => {
    const confirmMessage = timetable
      ? `A timetable already exists for ${selectedDept} Sem ${selectedSem} Sec '${selectedSec}'. Overwrite and regenerate a conflict-free schedule?`
      : `Auto-schedule weekly classes for ${selectedDept} Sem ${selectedSem} Sec '${selectedSec}'?`;

    if (!window.confirm(confirmMessage)) return;

    setAutoScheduling(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await axios.post(
        '/api/timetables/auto-generate',
        {
          department: selectedDept,
          semester: selectedSem,
          section: selectedSec,
          academicYear,
          lectureHalls: ['LH-204', 'LH-205', 'LH-301'],
          labVenues: ['LAB-1', 'LAB-2'],
          overwrite: true,
        },
        authHeaders
      );

      if (res.data.success) {
        setSuccessMsg(
          `⚡ ${res.data.message} (${res.data.metrics?.totalSlotsScheduled} slots, 100% verified conflict-free!)`
        );
        setTimetable(res.data.data);
      }
    } catch (err) {
      console.error('Auto-scheduling error:', err);
      setError(err.response?.data?.message || 'Failed to auto-generate timetable.');
    } finally {
      setAutoScheduling(false);
      setTimeout(() => setSuccessMsg(''), 5000);
    }
  };

  // Helper to find slot at (day, period)
  const getSlot = (day, period) => {
    if (!timetable || !timetable.slots) return null;
    return timetable.slots.find((s) => s.day === day && s.period === period);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      
      {/* Header Bar */}
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">Timetable & Schedule Manager</h2>
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100">
              Module 4
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Period allocations, room assignment, and conflict-free automated scheduling for SDIT Mangalore.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={fetchTimetable}
            title="Refresh Schedule"
            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* ⚡ 1-Click Auto-Generate Button */}
          {(isAdmin || isHod) && (
            <button
              onClick={handleAutoSchedule}
              disabled={autoScheduling}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-4 h-4 ${autoScheduling ? 'animate-spin' : ''}`} />
              <span>{autoScheduling ? 'Generating Clash-Free Schedule...' : '⚡ Auto-Generate Timetable'}</span>
            </button>
          )}

          {(isAdmin || isHod) && (
            <button
              onClick={() => handleOpenAddSlot()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Period Slot</span>
            </button>
          )}

          {timetable && timetable.slots?.length > 0 && (
            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF Export</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="m-6 mb-0 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="m-6 mb-0 p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Selectors Bar (Department, Semester, Section) */}
      <div className="p-6 bg-slate-50/60 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Department */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Department
            </label>
            <select
              disabled={isHod}
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 cursor-pointer"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Semester */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Semester
            </label>
            <select
              value={selectedSem}
              onChange={(e) => setSelectedSem(Number(e.target.value))}
              className="pl-3 pr-8 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Section
            </label>
            <select
              value={selectedSec}
              onChange={(e) => setSelectedSec(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  Section '{sec}'
                </option>
              ))}
            </select>
          </div>

        </div>

        {/* Schedule Summary Indicator */}
        <div className="text-right">
          <div className="text-xs font-semibold text-slate-800">
            {selectedDept} • Semester {selectedSem} • Section '{selectedSec}'
          </div>
          <div className="text-[11px] text-slate-500">
            {timetable ? `${timetable.slots?.length || 0} Periods Scheduled` : 'No Schedule Created Yet'}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* TIMETABLE GRID TABLE                                                */}
      {/* ==================================================================== */}
      <div className="overflow-x-auto p-4 sm:p-6">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-medium">Loading weekly grid...</span>
            </div>
          </div>
        ) : !timetable || timetable.slots?.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-800 text-sm">No Timetable Configured</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
              There is currently no weekly schedule for {selectedDept} Sem {selectedSem} Sec '{selectedSec}'.
            </p>
            {(isAdmin || isHod) && (
              <button
                onClick={handleAutoSchedule}
                disabled={autoScheduling}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Auto-Generate Now</span>
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-left border-collapse border border-slate-200 rounded-xl overflow-hidden min-w-[900px]">
            <thead>
              <tr className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4 border-r border-slate-200 w-28 text-center bg-slate-200/60">Day</th>
                {PERIODS.map((p) => (
                  <th key={p.num} className="py-3 px-3 border-r border-slate-200 text-center">
                    <div>Period {p.num}</div>
                    <div className="text-[10px] font-normal text-slate-500 mt-0.5">{p.time}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {DAYS.map((day) => (
                <tr key={day} className="hover:bg-slate-50/50 transition">
                  {/* Day Header */}
                  <td className="py-3 px-4 font-bold text-slate-800 bg-slate-50 border-r border-slate-200 text-center">
                    {day}
                  </td>

                  {/* Period Columns 1 to 7 */}
                  {PERIODS.map((p) => {
                    const slot = getSlot(day, p.num);

                    return (
                      <td
                        key={p.num}
                        className="p-1.5 border-r border-slate-200 align-top h-24 w-36 relative group"
                      >
                        {slot ? (
                          <div
                            className={`h-full rounded-xl p-2.5 flex flex-col justify-between border shadow-2xs transition ${
                              slot.isLab
                                ? 'bg-purple-50/70 border-purple-200 text-purple-900'
                                : 'bg-blue-50/70 border-blue-200 text-blue-900'
                            }`}
                          >
                            <div>
                              {/* Subject Code & Room */}
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="font-mono font-bold text-[11px] tracking-tight">
                                  {slot.course?.code || 'N/A'}
                                </span>
                                <span className="px-1.5 py-0.2 rounded-md bg-white/90 text-slate-700 text-[10px] font-bold border border-slate-200 shadow-2xs">
                                  {slot.classroom}
                                </span>
                              </div>

                              {/* Subject Title */}
                              <p className="text-[11px] font-semibold line-clamp-1 text-slate-900">
                                {slot.course?.name}
                              </p>
                            </div>

                            {/* Faculty Name & Actions */}
                            <div className="mt-2 pt-1.5 border-t border-slate-200/50 flex items-center justify-between">
                              <span className="text-[10px] text-slate-600 font-medium truncate flex items-center gap-1">
                                <UserCheck className="w-3 h-3 text-slate-500 shrink-0" />
                                {slot.faculty?.name ? slot.faculty.name.split(' ')[0] : 'Unassigned'}
                              </span>

                              {/* Edit & Delete hover buttons */}
                              {(isAdmin || isHod) && (
                                <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                                  <button
                                    onClick={() => handleOpenEditSlot(slot)}
                                    title="Edit Slot"
                                    className="p-1 hover:text-indigo-600 rounded cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSlot(slot._id)}
                                    title="Delete Slot"
                                    className="p-1 hover:text-red-600 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          // Empty Slot - Click to Add
                          (isAdmin || isHod) && (
                            <button
                              onClick={() => handleOpenAddSlot(day, p.num)}
                              title={`Schedule Period ${p.num} on ${day}`}
                              className="w-full h-full rounded-xl border border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 flex items-center justify-center text-slate-300 hover:text-indigo-600 transition cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ==================================================================== */}
      {/* ADD / EDIT PERIOD SLOT MODAL                                        */}
      {/* ==================================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg max-h-[90vh] overflow-y-auto animate-in fade-in duration-150 my-auto">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {editingSlotId ? 'Edit Scheduled Period' : 'Schedule New Period'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedDept} Sem {selectedSem} Sec '{selectedSec}'
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* REAL-TIME CLASH WARNING ALERT */}
            {conflictWarning && (
              <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">⚠️ Clash Detected:</strong>
                  <span>{conflictWarning}</span>
                </div>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleSubmitSlot} className="p-6 space-y-4">
              
              {/* Day & Period */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Day of Week *
                  </label>
                  <select
                    value={formData.day}
                    onChange={(e) => setFormData({ ...formData, day: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Period Number *
                  </label>
                  <select
                    value={formData.period}
                    onChange={(e) => setFormData({ ...formData, period: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {PERIODS.map((p) => (
                      <option key={p.num} value={p.num}>
                        Period {p.num} ({p.time})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Course Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Subject / Course *
                </label>
                <select
                  required
                  value={formData.course}
                  onChange={(e) => handleCourseSelectionChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="">Select Curriculum Subject</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.name} ({c.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Faculty & Classroom */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Faculty In-Charge *
                  </label>
                  <select
                    required
                    value={formData.faculty}
                    onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="">Assign Professor</option>
                    {facultyList.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name} ({f.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Classroom / Lab *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LH-204, LAB-2"
                    value={formData.classroom}
                    onChange={(e) => setFormData({ ...formData, classroom: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono"
                  />
                </div>
              </div>

              {/* Lab session checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isLabCheck"
                  checked={formData.isLab}
                  onChange={(e) => setFormData({ ...formData, isLab: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="isLabCheck" className="text-xs font-medium text-slate-700 cursor-pointer">
                  Laboratory / Practical Session
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSlot || Boolean(conflictWarning)}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {submittingSlot
                    ? 'Saving...'
                    : conflictWarning
                    ? 'Resolve Clash to Save'
                    : 'Save Period'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Print / Export PDF Modal */}
      {isPrintModalOpen && (
        <TimetablePrintModal
          timetable={timetable}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}

    </div>
  );
};
