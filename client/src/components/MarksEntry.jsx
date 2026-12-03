import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Award,
  BookOpen,
  Calendar,
  Save,
  Send,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Lock,
  Unlock,
  ChevronDown,
  Info,
  TrendingUp,
  FileCheck,
  AlertCircle,
  Check,
  Sliders,
  Trash2,
  Globe,
  EyeOff,
} from 'lucide-react';

export const MarksEntry = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Course & offering selection
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026-2027');

  // Sheet state
  const [sheet, setSheet] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filters & UI controls
  const [searchQuery, setSearchQuery] = useState('');
  const [filterResult, setFilterResult] = useState('ALL'); // 'ALL', 'PASS', 'FAIL'
  const [notification, setNotification] = useState(null);

  // 1. Fetch faculty's assigned courses
  useEffect(() => {
    fetchAssignedCourses();
  }, []);

  const fetchAssignedCourses = async () => {
    setLoadingCourses(true);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/marks/assigned-courses', {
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
            'No assigned courses found for marks entry. Please verify course allocation with your HOD.',
        });
      }
    } catch (err) {
      console.error('Error fetching assigned courses:', err);
      setNotification({
        type: 'error',
        message: 'Network error while loading assigned courses.',
      });
    } finally {
      setLoadingCourses(false);
    }
  };

  // 2. Fetch assessment sheet whenever selected course, section or year changes
  useEffect(() => {
    if (selectedCourseId) {
      fetchAssessmentSheet(selectedCourseId, section, academicYear);
    }
  }, [selectedCourseId, section, academicYear]);

  const fetchAssessmentSheet = async (courseId, sec, year) => {
    setLoadingSheet(true);
    setNotification(null);
    try {
      const token = getAuthToken();
      const res = await fetch(
        `/api/marks/sheet?courseId=${courseId}&section=${sec}&academicYear=${year}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const result = await res.json();

      if (result.success && result.data) {
        setSheet(result.data);
        setEntries(result.data.entries || []);
      } else {
        setSheet(null);
        setEntries([]);
        setNotification({
          type: 'error',
          message: result.message || 'Failed to initialize assessment sheet.',
        });
      }
    } catch (err) {
      console.error('Error fetching assessment sheet:', err);
      setNotification({
        type: 'error',
        message: 'Network error while retrieving marksheet.',
      });
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleCourseChange = (courseId) => {
    setSelectedCourseId(courseId);
    const found = courses.find((c) => c._id === courseId);
    setSelectedCourse(found || null);
  };

  // 3. Mathematical Engine (Client-side live preview)
  const computeLiveRow = (entry, isLab, config) => {
    const maxIA = config?.maxMarksIA || (isLab ? 20 : 30);
    const maxAssign = config?.maxMarksAssignment || (isLab ? 30 : 20);
    const maxTotal = config?.totalCieMax || 50;
    const passMin = config?.passingMin || 20;

    if (isLab) {
      const cont = entry.labContinuous?.isAbsent ? 0 : Number(entry.labContinuous?.marks || 0);
      const test = entry.labInternalTest?.isAbsent ? 0 : Number(entry.labInternalTest?.marks || 0);
      const totalCie = Math.min(maxTotal, Math.round((cont + test) * 100) / 100);
      const pct = Math.round((totalCie / maxTotal) * 10000) / 100;
      return {
        iaAverage: test,
        assignmentTotal: cont,
        totalCieMarks: totalCie,
        isPassing: totalCie >= passMin,
        gradeLetter: calculateGradeLetter(pct),
      };
    }

    const s1 = entry.ia1?.isAbsent ? 0 : Math.max(0, Math.min(maxIA, Number(entry.ia1?.marks || 0)));
    const s2 = entry.ia2?.isAbsent ? 0 : Math.max(0, Math.min(maxIA, Number(entry.ia2?.marks || 0)));
    const s3 = entry.ia3?.isAbsent ? 0 : Math.max(0, Math.min(maxIA, Number(entry.ia3?.marks || 0)));

    // Best-of-two
    const sorted = [s1, s2, s3].sort((a, b) => b - a);
    const iaAverage = Math.round(((sorted[0] + sorted[1]) / 2) * 100) / 100;

    const a1 = entry.assignment1?.isAbsent ? 0 : Math.max(0, Number(entry.assignment1?.marks || 0));
    const a2 = entry.assignment2?.isAbsent ? 0 : Math.max(0, Number(entry.assignment2?.marks || 0));
    const assignmentTotal = Math.min(maxAssign, Math.round((a1 + a2) * 100) / 100);

    const totalCieMarks = Math.min(maxTotal, Math.round((iaAverage + assignmentTotal) * 100) / 100);
    const pct = Math.round((totalCieMarks / maxTotal) * 10000) / 100;

    return {
      iaAverage,
      assignmentTotal,
      totalCieMarks,
      isPassing: totalCieMarks >= passMin,
      gradeLetter: calculateGradeLetter(pct),
    };
  };

  const calculateGradeLetter = (pct) => {
    if (pct >= 90) return 'O';
    if (pct >= 80) return 'A+';
    if (pct >= 70) return 'A';
    if (pct >= 60) return 'B+';
    if (pct >= 50) return 'B';
    if (pct >= 45) return 'C';
    if (pct >= 40) return 'P';
    return 'F';
  };

  // 4. Update entry in local state (matched by studentId so filtering never mismatches)
  const getEntryStudentId = (entry) => entry?.student?._id || entry?.student;

  const handleScoreChange = (studentId, componentKey, field, value) => {
    setEntries((prev) =>
      prev.map((item) => {
        if (getEntryStudentId(item) !== studentId) return item;
        const entry = { ...item };
        const currentComp = entry[componentKey] ? { ...entry[componentKey] } : { marks: 0, isAbsent: false };

        if (field === 'marks') {
          const numVal = value === '' ? '' : Math.max(0, Number(value));
          currentComp.marks = numVal;
        } else if (field === 'isAbsent') {
          currentComp.isAbsent = Boolean(value);
          if (value) currentComp.marks = 0;
        }

        entry[componentKey] = currentComp;

        // Recalculate derived preview
        const isLab = sheet?.assessmentType === 'lab';
        const live = computeLiveRow(entry, isLab, sheet?.config);
        entry.iaAverage = live.iaAverage;
        entry.assignmentTotal = live.assignmentTotal;
        entry.totalCieMarks = live.totalCieMarks;
        entry.isPassing = live.isPassing;
        entry.gradeLetter = live.gradeLetter;

        return entry;
      })
    );
  };

  const handleRemarksChange = (studentId, remarks) => {
    setEntries((prev) =>
      prev.map((item) =>
        getEntryStudentId(item) === studentId ? { ...item, remarks } : item
      )
    );
  };

  // 5. Validation Check: Ensure no scores exceed maximum allowable marks
  const validationErrors = useMemo(() => {
    if (!sheet) return [];
    const isLab = sheet.assessmentType === 'lab';
    const maxIA = sheet.config?.maxMarksIA || (isLab ? 20 : 30);
    const maxAssign = sheet.config?.maxMarksAssignment || (isLab ? 30 : 20);
    const errs = [];

    entries.forEach((e, idx) => {
      const studentName = e.student?.name || `Student #${idx + 1}`;
      if (isLab) {
        if (Number(e.labContinuous?.marks) > 30) {
          errs.push(`${studentName}: Continuous write-up exceeds max 30.`);
        }
        if (Number(e.labInternalTest?.marks) > 20) {
          errs.push(`${studentName}: Lab internal test exceeds max 20.`);
        }
      } else {
        if (Number(e.ia1?.marks) > maxIA) errs.push(`${studentName}: IA-1 exceeds max ${maxIA}.`);
        if (Number(e.ia2?.marks) > maxIA) errs.push(`${studentName}: IA-2 exceeds max ${maxIA}.`);
        if (Number(e.ia3?.marks) > maxIA) errs.push(`${studentName}: IA-3 exceeds max ${maxIA}.`);
        if (Number(e.assignment1?.marks) > maxAssign / 2) {
          errs.push(`${studentName}: Assignment 1 exceeds max ${maxAssign / 2}.`);
        }
        if (Number(e.assignment2?.marks) > maxAssign / 2) {
          errs.push(`${studentName}: Assignment 2 exceeds max ${maxAssign / 2}.`);
        }
      }
    });

    return errs;
  }, [entries, sheet]);

  const saveEntriesToServer = async (entriesToSave) => {
    const token = getAuthToken();
    const res = await fetch('/api/marks/save-draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        sheetId: sheet._id,
        entries: entriesToSave,
      }),
    });
    return res.json();
  };

  // 6. Save Marks (works in both draft and published status)
  const handleSaveDraft = async () => {
    if (!sheet) return;
    if (validationErrors.length > 0) {
      setNotification({
        type: 'error',
        message: `Validation Error: ${validationErrors[0]} Please correct all marks before saving.`,
      });
      return;
    }

    setSaving(true);
    setNotification(null);
    try {
      const data = await saveEntriesToServer(entries);
      if (data.success && data.data) {
        setSheet(data.data);
        setEntries(data.data.entries || []);
        setNotification({
          type: 'success',
          message: data.message || 'Marks saved and VTU Best-of-Two scores recalculated successfully.',
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to save marks.',
        });
      }
    } catch (err) {
      console.error('Error saving marks:', err);
      setNotification({
        type: 'error',
        message: 'Network error while saving marks.',
      });
    } finally {
      setSaving(false);
    }
  };

  // 7. Publish Marks Directly to Student Portal (no HOD/Admin approval needed)
  const handlePublishMarks = async () => {
    if (!sheet) return;
    if (validationErrors.length > 0) {
      setNotification({
        type: 'error',
        message: `Cannot publish with validation errors: ${validationErrors[0]}`,
      });
      return;
    }

    setSubmitting(true);
    setNotification(null);
    try {
      const saveData = await saveEntriesToServer(entries);
      if (!saveData.success) {
        setNotification({
          type: 'error',
          message: saveData.message || 'Failed to save marks before publishing.',
        });
        return;
      }

      const token = getAuthToken();
      const res = await fetch('/api/marks/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sheetId: sheet._id }),
      });
      const data = await res.json();

      if (data.success && data.data) {
        setSheet(data.data);
        setEntries(data.data.entries || []);
        setNotification({
          type: 'success',
          message: 'Marks published directly to Student Portal! You can still edit or delete marks anytime.',
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to publish marks.',
        });
      }
    } catch (err) {
      console.error('Error publishing marks:', err);
      setNotification({
        type: 'error',
        message: 'Network error while publishing marks.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // 7b. Unpublish Marks back to Draft
  const handleUnpublishMarks = async () => {
    if (!sheet) return;
    setSubmitting(true);
    setNotification(null);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/marks/unpublish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sheetId: sheet._id }),
      });
      const data = await res.json();

      if (data.success && data.data) {
        setSheet(data.data);
        setEntries(data.data.entries || []);
        setNotification({
          type: 'success',
          message: 'Marksheet reverted to Draft mode.',
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to unpublish marksheet.',
        });
      }
    } catch (err) {
      console.error('Error unpublishing marksheet:', err);
      setNotification({
        type: 'error',
        message: 'Network error while unpublishing marksheet.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // 7c. Clear / Delete a single student's marks
  const handleClearStudentMarks = async (studentId, studentName) => {
    if (!sheet) return;
    const confirmed = window.confirm(
      `Delete/clear all entered marks and remarks for ${studentName || 'this student'}?`
    );
    if (!confirmed) return;

    const resetEntry = (item) => ({
      ...item,
      ia1: { marks: 0, isAbsent: false },
      ia2: { marks: 0, isAbsent: false },
      ia3: { marks: 0, isAbsent: false },
      assignment1: { marks: 0, isAbsent: false },
      assignment2: { marks: 0, isAbsent: false },
      labContinuous: { marks: 0, isAbsent: false },
      labInternalTest: { marks: 0, isAbsent: false },
      iaAverage: 0,
      assignmentTotal: 0,
      totalCieMarks: 0,
      isPassing: false,
      gradeLetter: 'F',
      remarks: '',
    });

    const updatedEntries = entries.map((item) =>
      getEntryStudentId(item) === studentId ? resetEntry(item) : item
    );
    setEntries(updatedEntries);

    setSaving(true);
    setNotification(null);
    try {
      const data = await saveEntriesToServer(updatedEntries);
      if (data.success && data.data) {
        setSheet(data.data);
        setEntries(data.data.entries || []);
        setNotification({
          type: 'success',
          message: `Marks deleted/cleared for ${studentName || 'student'}.`,
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Cleared locally, but failed to save to server.',
        });
      }
    } catch (err) {
      console.error('Error clearing student marks:', err);
      setNotification({
        type: 'error',
        message: 'Network error while deleting student marks.',
      });
    } finally {
      setSaving(false);
    }
  };

  // 7d. Delete entire marksheet
  const handleDeleteSheet = async () => {
    if (!sheet) return;
    const confirmed = window.confirm(
      `Delete the entire marksheet for ${selectedCourse?.code || 'this course'} (Section ${section})? All entered marks will be removed.`
    );
    if (!confirmed) return;

    setSubmitting(true);
    setNotification(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/marks/sheet/${sheet._id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();

      if (data.success) {
        await fetchAssessmentSheet(selectedCourseId, section, academicYear);
        setNotification({
          type: 'success',
          message: 'Marksheet deleted and reset to a fresh draft.',
        });
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Failed to delete marksheet.',
        });
      }
    } catch (err) {
      console.error('Error deleting marksheet:', err);
      setNotification({
        type: 'error',
        message: 'Network error while deleting marksheet.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // 8. Filtered Entries
  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      const studentName = (e.student?.name || '').toLowerCase();
      const usn = (e.student?.collegeId || e.student?.email || '').toLowerCase();
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || studentName.includes(q) || usn.includes(q);

      if (!matchesSearch) return false;

      if (filterResult === 'PASS') return e.isPassing;
      if (filterResult === 'FAIL') return !e.isPassing;
      return true;
    });
  }, [entries, searchQuery, filterResult]);

  // 9. Class Summary Statistics
  const classSummary = useMemo(() => {
    if (!entries.length) {
      return { total: 0, pass: 0, fail: 0, averageCie: 0, highestCie: 0 };
    }
    let totalScore = 0;
    let highest = 0;
    let pass = 0;
    let fail = 0;

    entries.forEach((e) => {
      const s = Number(e.totalCieMarks || 0);
      totalScore += s;
      if (s > highest) highest = s;
      if (e.isPassing) pass++;
      else fail++;
    });

    return {
      total: entries.length,
      pass,
      fail,
      averageCie: Math.round((totalScore / entries.length) * 10) / 10,
      highestCie: highest,
    };
  }, [entries]);

  // Faculty has full control to add, edit, delete, and publish marks anytime without HOD/Admin approval
  const isLocked = false;
  const isPublished = sheet?.status === 'published';
  const isLab = sheet?.assessmentType === 'lab';

  return (
    <div className="space-y-6">
      {/* 1. Header & Subject Selector Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 mb-1">
              <Award className="w-4 h-4" />
              <span>VTU Continuous Internal Evaluation (CIE)</span>
            </div>
            <h2 className="text-xl font-bold text-slate-800">
              Faculty Marks Entry & Evaluation Register
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Add, edit, delete, and publish IA test marks & assignment scores directly (Faculty-managed)
            </p>
          </div>

          {/* Status Badge */}
          {sheet && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Status:</span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isPublished
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                {isPublished ? 'Published (Faculty Editable)' : 'Draft (Faculty Editable)'}
              </span>
            </div>
          )}
        </div>

        {/* Filters & Offering Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {/* Assigned Course */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Subject / Course
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              disabled={loadingCourses}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} - {c.name} ({c.type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          {/* Department & Semester */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Department & Semester
            </label>
            <input
              type="text"
              readOnly
              value={`${selectedCourse?.department || user?.department || 'CSE'} • Sem ${selectedCourse?.semester || 5}`}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-600 cursor-not-allowed"
            />
          </div>

          {/* Section */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Section
            </label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          {/* Academic Year */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="2026-2027">2026-2027 (Current)</option>
              <option value="2025-2026">2025-2026</option>
            </select>
          </div>
        </div>

        {/* Published Status Banner */}
        {isPublished && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Published to Student Portal:</strong> Students can view these marks. You can still edit, delete, or unpublish marks anytime without HOD/Admin approval.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2. Notification Banner */}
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

      {/* 3. Class Summary Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Students
          </span>
          <p className="text-xl font-bold text-slate-800 mt-0.5">{classSummary.total}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Class Average CIE
          </span>
          <p className="text-xl font-bold text-blue-600 mt-0.5">
            {classSummary.averageCie} <span className="text-xs text-slate-400 font-normal">/ 50</span>
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Highest Score
          </span>
          <p className="text-xl font-bold text-emerald-600 mt-0.5">
            {classSummary.highestCie} <span className="text-xs text-slate-400 font-normal">/ 50</span>
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Passing (CIE ≥ 20)
          </span>
          <p className="text-xl font-bold text-emerald-700 mt-0.5">{classSummary.pass}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Shortage / At Risk (&lt; 20)
          </span>
          <p className="text-xl font-bold text-rose-600 mt-0.5">{classSummary.fail}</p>
        </div>
      </div>

      {/* 4. Student Roster & Marks Entry Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search USN or student name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Filter by Result */}
            <select
              value={filterResult}
              onChange={(e) => setFilterResult(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Results ({entries.length})</option>
              <option value="PASS">Passing (≥ 20)</option>
              <option value="FAIL">CIE Shortage (&lt; 20)</option>
            </select>
          </div>

          {/* Action Buttons: Save, Publish / Unpublish, Delete Sheet */}
          {sheet && (
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                onClick={handleSaveDraft}
                disabled={saving || submitting || loadingSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50 shadow-2xs"
              >
                {saving ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isPublished ? 'Save Changes' : 'Save Marks'}</span>
              </button>

              {!isPublished ? (
                <button
                  onClick={handlePublishMarks}
                  disabled={saving || submitting || loadingSheet || validationErrors.length > 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {submitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>Publish to Students</span>
                </button>
              ) : (
                <button
                  onClick={handleUnpublishMarks}
                  disabled={saving || submitting || loadingSheet}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition cursor-pointer disabled:opacity-50"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Unpublish</span>
                </button>
              )}

              <button
                onClick={handleDeleteSheet}
                disabled={saving || submitting || loadingSheet}
                title="Delete entire marksheet"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Sheet</span>
              </button>
            </div>
          )}
        </div>

        {/* Loading Spinner */}
        {loadingSheet ? (
          <div className="p-16 text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-700">Loading Assessment Register...</p>
            <p className="text-[11px] text-slate-400 mt-1">Retrieving official CIE bluebook records</p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <FileCheck className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-bold text-slate-600">No student records found</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Ensure students are enrolled in {selectedCourse?.department || 'CSE'} Semester {selectedCourse?.semester || 5} Section {section}.
            </p>
          </div>
        ) : (
          /* Marks Roster Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-bold text-[11px]">
                  <th className="py-3 px-3 w-10 text-center">#</th>
                  <th className="py-3 px-3 min-w-[160px]">Student Details</th>

                  {isLab ? (
                    <>
                      <th className="py-3 px-3 text-center min-w-[130px]">
                        Continuous Journal (Max 30)
                      </th>
                      <th className="py-3 px-3 text-center min-w-[130px]">
                        Internal Test (Max 20)
                      </th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-2 text-center min-w-[105px]">IA-1 (30)</th>
                      <th className="py-3 px-2 text-center min-w-[105px]">IA-2 (30)</th>
                      <th className="py-3 px-2 text-center min-w-[105px]">IA-3 (30)</th>
                      <th className="py-3 px-2 text-center bg-blue-50/60 text-blue-800 min-w-[95px]">
                        Best 2 (30)
                      </th>
                      <th className="py-3 px-2 text-center min-w-[95px]">Assg 1 (10)</th>
                      <th className="py-3 px-2 text-center min-w-[95px]">Assg 2 (10)</th>
                      <th className="py-3 px-2 text-center bg-slate-50 min-w-[85px]">Total Assg</th>
                    </>
                  )}

                  <th className="py-3 px-3 text-center bg-emerald-50/70 text-emerald-900 font-extrabold min-w-[90px]">
                    Total CIE (50)
                  </th>
                  <th className="py-3 px-2 text-center min-w-[65px]">Grade</th>
                  <th className="py-3 px-2 text-center min-w-[85px]">Status</th>
                  <th className="py-3 px-3 min-w-[150px]">Feedback / Remarks</th>
                  <th className="py-3 px-3 text-center min-w-[75px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((entry, index) => {
                  const student = entry.student || {};
                  const studentId = getEntryStudentId(entry);
                  const isPassing = entry.isPassing;
                  const isFailing = !isPassing && Number(entry.totalCieMarks || 0) < 20;

                  return (
                    <tr
                      key={studentId || index}
                      className={`hover:bg-slate-50/80 transition ${
                        isFailing ? 'bg-rose-50/20' : ''
                      }`}
                    >
                      {/* Row Index */}
                      <td className="py-3 px-3 text-center text-slate-400 font-medium">
                        {index + 1}
                      </td>

                      {/* Student Details */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800 text-xs">
                          {student.name || 'Student Name'}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {student.collegeId || student.email || 'N/A'}
                        </div>
                      </td>

                      {isLab ? (
                        <>
                          {/* Continuous Evaluation (Max 30) */}
                          <td className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1.5 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="30"
                                step="0.5"
                                disabled={isLocked || entry.labContinuous?.isAbsent}
                                value={entry.labContinuous?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'labContinuous', 'marks', e.target.value)
                                }
                                className={`w-14 px-2 py-1 text-center font-bold text-xs rounded border ${
                                  entry.labContinuous?.isAbsent
                                    ? 'bg-slate-100 text-slate-400 line-through'
                                    : Number(entry.labContinuous?.marks) > 30
                                    ? 'border-rose-500 text-rose-600 bg-rose-50'
                                    : 'border-slate-200 text-slate-800 bg-white'
                                }`}
                              />
                              <label className="flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.labContinuous?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'labContinuous', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* Lab Internal Test (Max 20) */}
                          <td className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1.5 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="20"
                                step="0.5"
                                disabled={isLocked || entry.labInternalTest?.isAbsent}
                                value={entry.labInternalTest?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'labInternalTest', 'marks', e.target.value)
                                }
                                className={`w-14 px-2 py-1 text-center font-bold text-xs rounded border ${
                                  entry.labInternalTest?.isAbsent
                                    ? 'bg-slate-100 text-slate-400 line-through'
                                    : Number(entry.labInternalTest?.marks) > 20
                                    ? 'border-rose-500 text-rose-600 bg-rose-50'
                                    : 'border-slate-200 text-slate-800 bg-white'
                                }`}
                              />
                              <label className="flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.labInternalTest?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'labInternalTest', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          {/* IA-1 (Max 30) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="30"
                                step="0.5"
                                disabled={isLocked || entry.ia1?.isAbsent}
                                value={entry.ia1?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'ia1', 'marks', e.target.value)
                                }
                                className={`w-12 px-1 py-1 text-center font-bold text-xs rounded border ${
                                  entry.ia1?.isAbsent
                                    ? 'bg-slate-100 text-slate-400 line-through'
                                    : Number(entry.ia1?.marks) > 30
                                    ? 'border-rose-500 text-rose-600 bg-rose-50'
                                    : 'border-slate-200 text-slate-800 bg-white'
                                }`}
                              />
                              <label className="flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.ia1?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'ia1', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* IA-2 (Max 30) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="30"
                                step="0.5"
                                disabled={isLocked || entry.ia2?.isAbsent}
                                value={entry.ia2?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'ia2', 'marks', e.target.value)
                                }
                                className={`w-12 px-1 py-1 text-center font-bold text-xs rounded border ${
                                  entry.ia2?.isAbsent
                                    ? 'bg-slate-100 text-slate-400 line-through'
                                    : Number(entry.ia2?.marks) > 30
                                    ? 'border-rose-500 text-rose-600 bg-rose-50'
                                    : 'border-slate-200 text-slate-800 bg-white'
                                }`}
                              />
                              <label className="flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.ia2?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'ia2', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* IA-3 (Max 30) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="30"
                                step="0.5"
                                disabled={isLocked || entry.ia3?.isAbsent}
                                value={entry.ia3?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'ia3', 'marks', e.target.value)
                                }
                                className={`w-12 px-1 py-1 text-center font-bold text-xs rounded border ${
                                  entry.ia3?.isAbsent
                                    ? 'bg-slate-100 text-slate-400 line-through'
                                    : Number(entry.ia3?.marks) > 30
                                    ? 'border-rose-500 text-rose-600 bg-rose-50'
                                    : 'border-slate-200 text-slate-800 bg-white'
                                }`}
                              />
                              <label className="flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.ia3?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'ia3', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* Best of Two Avg */}
                          <td className="py-2.5 px-2 text-center bg-blue-50/50 font-bold text-blue-800">
                            {Number(entry.iaAverage || 0).toFixed(1)}
                          </td>

                          {/* Assignment 1 (Max 10) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                disabled={isLocked || entry.assignment1?.isAbsent}
                                value={entry.assignment1?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'assignment1', 'marks', e.target.value)
                                }
                                className="w-12 px-1 py-1 text-center font-bold text-xs rounded border border-slate-200 text-slate-800 bg-white"
                              />
                              <label className="flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.assignment1?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'assignment1', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* Assignment 2 (Max 10) */}
                          <td className="py-2.5 px-2 text-center">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                disabled={isLocked || entry.assignment2?.isAbsent}
                                value={entry.assignment2?.marks ?? 0}
                                onChange={(e) =>
                                  handleScoreChange(studentId, 'assignment2', 'marks', e.target.value)
                                }
                                className="w-12 px-1 py-1 text-center font-bold text-xs rounded border border-slate-200 text-slate-800 bg-white"
                              />
                              <label className="flex items-center gap-0.5 text-[10px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={Boolean(entry.assignment2?.isAbsent)}
                                  onChange={(e) =>
                                    handleScoreChange(studentId, 'assignment2', 'isAbsent', e.target.checked)
                                  }
                                  className="w-3 h-3 rounded text-rose-600"
                                />
                                <span>Abs</span>
                              </label>
                            </div>
                          </td>

                          {/* Total Assignments */}
                          <td className="py-2.5 px-2 text-center text-slate-600 font-bold bg-slate-50/50">
                            {Number(entry.assignmentTotal || 0).toFixed(1)}
                          </td>
                        </>
                      )}

                      {/* Total CIE (/50) */}
                      <td className="py-2.5 px-3 text-center bg-emerald-50/50 font-extrabold text-sm text-emerald-800">
                        {Number(entry.totalCieMarks || 0).toFixed(1)}
                      </td>

                      {/* VTU Grade Letter */}
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            entry.gradeLetter === 'F'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {entry.gradeLetter || 'F'}
                        </span>
                      </td>

                      {/* Pass / Shortage Status */}
                      <td className="py-2.5 px-2 text-center">
                        {isPassing ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <Check className="w-3 h-3" /> PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            <AlertCircle className="w-3 h-3" /> SHORTAGE
                          </span>
                        )}
                      </td>

                      {/* Faculty Remarks */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          placeholder="Optional feedback..."
                          disabled={isLocked}
                          value={entry.remarks || ''}
                          onChange={(e) => handleRemarksChange(studentId, e.target.value)}
                          className="w-full px-2 py-1 text-xs rounded border border-slate-200 text-slate-700 bg-white placeholder-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </td>

                      {/* Delete / Clear Student Marks */}
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleClearStudentMarks(studentId, student.name)}
                          disabled={saving || submitting}
                          title={`Delete/clear marks for ${student.name || 'student'}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
