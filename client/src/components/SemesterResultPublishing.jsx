import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Award,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  FileText,
  Trash2,
  Edit3,
  Send,
  X,
  BookOpen,
} from 'lucide-react';

const DEPARTMENTS = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC'];
const GRADES = ['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F'];
const CLASS_OPTIONS = [
  'FIRST CLASS WITH DISTINCTION',
  'FIRST CLASS',
  'SECOND CLASS',
  'PASS CLASS',
  'FAIL',
];

// Matches existing server/models/InternalAssessment.js 10-point scale
const suggestGradeFromTotal = (total) => {
  if (total >= 90) return { grade: 'O', gradePoints: 10 };
  if (total >= 80) return { grade: 'A+', gradePoints: 9 };
  if (total >= 70) return { grade: 'A', gradePoints: 8 };
  if (total >= 60) return { grade: 'B+', gradePoints: 7 };
  if (total >= 50) return { grade: 'B', gradePoints: 6 };
  if (total >= 45) return { grade: 'C', gradePoints: 5 };
  if (total >= 40) return { grade: 'P', gradePoints: 4 };
  return { grade: 'F', gradePoints: 0 };
};

export const SemesterResultPublishing = () => {
  const { token, user } = useAuth();
  const [department, setDepartment] = useState('CSE');
  const [semester, setSemester] = useState(5);
  const [examSession, setExamSession] = useState('Dec 2026 / Jan 2027');
  const [academicYear, setAcademicYear] = useState('2026-2027');

  const [candidates, setCandidates] = useState({
    students: [],
    courses: [],
    existingResults: [],
    publishedCieMap: {},
  });
  const [allResults, setAllResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Entry / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResultId, setEditingResultId] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [subjectRows, setSubjectRows] = useState([]);
  const [summaryFields, setSummaryFields] = useState({
    sgpa: '0',
    cgpa: '0',
    totalCreditsRegistered: '0',
    totalCreditsEarned: '0',
    classAwarded: 'FIRST CLASS',
  });
  const [confirmPublishStep, setConfirmPublishStep] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const authConfig = { headers: { Authorization: `Bearer ${token}` } };

  const loadWorkspace = async () => {
    try {
      setLoading(true);
      setError('');
      const [candRes, resList] = await Promise.all([
        axios.get(
          `/api/exams/results/candidates?department=${encodeURIComponent(department)}&semester=${encodeURIComponent(semester)}`,
          authConfig
        ),
        axios.get(
          `/api/exams/results?department=${encodeURIComponent(department)}&semester=${encodeURIComponent(semester)}`,
          authConfig
        ),
      ]);
      if (candRes.data.success) setCandidates(candRes.data.data);
      if (resList.data.success) setAllResults(resList.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load semester result workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadWorkspace();
    }
  }, [department, semester, user?.role]);

  if (user?.role !== 'admin') return null;

  const openEntryForStudent = (student, existingRecord = null) => {
    setError('');
    setConfirmPublishStep(false);
    setSelectedStudent(student);
    setEditingResultId(existingRecord?._id || null);

    const courses = candidates.courses || [];
    const existingByCourse = new Map(
      (existingRecord?.subjects || []).map((s) => [String(s.course?._id || s.course), s])
    );

    const rows = courses.map((course) => {
      const prev = existingByCourse.get(String(course._id));
      if (prev) {
        return {
          course: course._id,
          code: course.code,
          name: course.name,
          credits: prev.credits ?? course.credits ?? 3,
          internalMarks: String(prev.internalMarks ?? ''),
          externalMarks: String(prev.externalMarks ?? ''),
          grade: prev.grade || 'P',
          gradePoints: String(prev.gradePoints ?? 4),
          result: prev.result || '',
        };
      }
      return {
        course: course._id,
        code: course.code,
        name: course.name,
        credits: course.credits ?? 3,
        internalMarks: '',
        externalMarks: '',
        grade: 'P',
        gradePoints: '4',
        result: '',
      };
    });

    const totalCredits = rows.reduce((sum, r) => sum + Number(r.credits || 0), 0);
    setSubjectRows(rows);
    setSummaryFields({
      sgpa: existingRecord ? String(existingRecord.sgpa) : '0',
      cgpa: existingRecord ? String(existingRecord.cgpa) : '0',
      totalCreditsRegistered: existingRecord
        ? String(existingRecord.totalCreditsRegistered)
        : String(totalCredits),
      totalCreditsEarned: existingRecord
        ? String(existingRecord.totalCreditsEarned)
        : String(totalCredits),
      classAwarded: existingRecord?.classAwarded || 'FIRST CLASS',
    });
    setModalOpen(true);
  };

  const prefillPublishedCie = () => {
    if (!selectedStudent) return;
    setSubjectRows((prev) =>
      prev.map((row) => {
        const key = `${String(selectedStudent._id)}:${String(row.course)}`;
        const cieVal = candidates.publishedCieMap?.[key];
        if (cieVal === undefined) return row;
        return { ...row, internalMarks: String(cieVal) };
      })
    );
  };

  const updateSubjectField = (idx, field, value) => {
    setSubjectRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: value };
        if (field === 'internalMarks' || field === 'externalMarks') {
          const cie = Number(next.internalMarks);
          const see = Number(next.externalMarks);
          if (Number.isFinite(cie) && Number.isFinite(see)) {
            const suggested = suggestGradeFromTotal(cie + see);
            next.grade = suggested.grade;
            next.gradePoints = String(suggested.gradePoints);
          }
        }
        return next;
      })
    );
  };

  const validateModalForm = () => {
    if (!examSession.trim()) return 'Exam session is required.';
    if (subjectRows.length === 0) return 'No active courses found for this department & semester.';

    for (const row of subjectRows) {
      const cie = Number(row.internalMarks);
      const see = Number(row.externalMarks);
      if (row.internalMarks === '' || !Number.isFinite(cie) || cie < 0 || cie > 50) {
        return `${row.code}: Valid CIE marks (0-50) are required.`;
      }
      if (row.externalMarks === '' || !Number.isFinite(see) || see < 0 || see > 50) {
        return `${row.code}: Valid SEE marks (0-50) are required.`;
      }
      if (!row.result) {
        return `${row.code}: Explicitly select Result (PASS, FAIL, or ABSENT).`;
      }
    }

    const sgpa = Number(summaryFields.sgpa);
    const cgpa = Number(summaryFields.cgpa);
    if (!Number.isFinite(sgpa) || sgpa < 0 || sgpa > 10) return 'SGPA must be between 0 and 10.';
    if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) return 'CGPA must be between 0 and 10.';
    return null;
  };

  const submitResult = async (publishNow) => {
    const valErr = validateModalForm();
    if (valErr) {
      setError(valErr);
      setConfirmPublishStep(false);
      return;
    }

    const payload = {
      studentId: selectedStudent._id,
      department,
      semester,
      examSession: examSession.trim(),
      academicYear: academicYear.trim(),
      subjects: subjectRows.map((r) => ({
        course: r.course,
        credits: Number(r.credits),
        internalMarks: Number(r.internalMarks),
        externalMarks: Number(r.externalMarks),
        grade: r.grade,
        gradePoints: Number(r.gradePoints),
        result: r.result,
      })),
      totalCreditsRegistered: Number(summaryFields.totalCreditsRegistered),
      totalCreditsEarned: Number(summaryFields.totalCreditsEarned),
      sgpa: Number(summaryFields.sgpa),
      cgpa: Number(summaryFields.cgpa),
      classAwarded: summaryFields.classAwarded,
      published: publishNow,
    };

    try {
      setSaving(true);
      setError('');
      setSuccessMsg('');
      if (editingResultId) {
        const res = await axios.put(`/api/exams/results/${editingResultId}`, payload, authConfig);
        if (res.data.success) {
          setSuccessMsg(
            publishNow
              ? `Published semester result for ${selectedStudent.name}.`
              : `Updated draft result for ${selectedStudent.name}.`
          );
        }
      } else {
        const res = await axios.post('/api/exams/results', payload, authConfig);
        if (res.data.success) {
          setSuccessMsg(
            publishNow
              ? `Published semester result for ${selectedStudent.name}.`
              : `Saved draft result for ${selectedStudent.name}.`
          );
        }
      }
      setModalOpen(false);
      setConfirmPublishStep(false);
      await loadWorkspace();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save semester result.');
      setConfirmPublishStep(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPublish = async (resultId, nextPublished) => {
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.patch(
        `/api/exams/results/${resultId}/publish`,
        { published: nextPublished },
        authConfig
      );
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update publish state.');
    }
  };

  const handleDeleteResult = async (resultId) => {
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.delete(`/api/exams/results/${resultId}`, authConfig);
      if (res.data.success) {
        setSuccessMsg('Semester result deleted.');
        setConfirmDeleteId(null);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete semester result.');
    }
  };

  const resultByStudentId = new Map(allResults.map((r) => [String(r.student?._id || r.student), r]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              <span>Semester Result Entry & Publishing</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter SEE marks alongside CIE marks, save drafts securely, and publish verified VTU grade cards to students. Drafts remain hidden from students.
            </p>
          </div>
          <button
            type="button"
            onClick={loadWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Cohort</span>
          </button>
        </div>

        {/* Cohort Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-slate-50"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-slate-50"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Exam Session</label>
            <input
              type="text"
              value={examSession}
              onChange={(e) => setExamSession(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Academic Year</label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        </div>
      </div>

      {error && !modalOpen && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Cohort Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>Eligible Students ({candidates.students.length}) • {department} Sem {semester}</span>
          </h3>
          <span className="text-[11px] text-slate-500">{candidates.courses.length} active course(s)</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading students and results...</div>
        ) : candidates.students.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No active students found in {department} Semester {semester}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-500 font-bold uppercase border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">USN</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">SGPA / CGPA</th>
                  <th className="py-3 px-4 text-center">Class Awarded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidates.students.map((stu) => {
                  const rec = resultByStudentId.get(String(stu._id));
                  return (
                    <tr key={stu._id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{stu.collegeId || '—'}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="text-[11px] text-slate-400">{stu.email}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {rec ? (
                          rec.published ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              PUBLISHED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                              DRAFT
                            </span>
                          )
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            NOT ENTERED
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-slate-700">
                        {rec ? `${rec.sgpa} / ${rec.cgpa}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-600">{rec ? rec.classAwarded : '—'}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEntryForStudent(stu, rec || null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{rec ? 'Edit Result' : 'Enter Result'}</span>
                          </button>

                          {rec && !rec.published && (
                            <button
                              type="button"
                              onClick={() => handleQuickPublish(rec._id, true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Publish</span>
                            </button>
                          )}

                          {rec &&
                            (confirmDeleteId === rec._id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteResult(rec._id)}
                                  className="px-2 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rec._id)}
                                className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete result"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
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

      {/* Entry & Review Modal */}
      {modalOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingResultId ? 'Edit Semester Result' : 'Enter Semester Result'} — {selectedStudent.name} ({selectedStudent.collegeId})
                </h3>
                <p className="text-xs text-slate-500">
                  {department} • Semester {semester} • Session: {examSession}
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-xs text-slate-600">
                  Enter verified <strong>CIE (0-50)</strong> &amp; <strong>SEE (0-50)</strong> marks and confirm PASS/FAIL status for each subject.
                </span>
                <button
                  type="button"
                  onClick={prefillPublishedCie}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-800 text-xs font-bold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Pre-fill Published CIE Marks</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Course</th>
                      <th className="py-2.5 px-3 text-center">Credits</th>
                      <th className="py-2.5 px-3 text-center">CIE (50)</th>
                      <th className="py-2.5 px-3 text-center">SEE (50)</th>
                      <th className="py-2.5 px-3 text-center">Total</th>
                      <th className="py-2.5 px-3 text-center">Grade</th>
                      <th className="py-2.5 px-3 text-center">GP</th>
                      <th className="py-2.5 px-3 text-center">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjectRows.map((row, idx) => {
                      const total =
                        row.internalMarks !== '' && row.externalMarks !== ''
                          ? Number(row.internalMarks) + Number(row.externalMarks)
                          : '—';
                      return (
                        <tr key={row.course}>
                          <td className="py-2.5 px-3">
                            <strong className="font-mono text-slate-900 block">{row.code}</strong>
                            <span className="text-slate-500">{row.name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold">{row.credits}</td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max="50"
                              value={row.internalMarks}
                              onChange={(e) => updateSubjectField(idx, 'internalMarks', e.target.value)}
                              className="w-16 px-2 py-1 rounded border border-slate-300 text-center"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max="50"
                              value={row.externalMarks}
                              onChange={(e) => updateSubjectField(idx, 'externalMarks', e.target.value)}
                              className="w-16 px-2 py-1 rounded border border-slate-300 text-center"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-900">{total}</td>
                          <td className="py-2.5 px-3 text-center">
                            <select
                              value={row.grade}
                              onChange={(e) => updateSubjectField(idx, 'grade', e.target.value)}
                              className="px-2 py-1 rounded border border-slate-300 bg-white font-bold"
                            >
                              {GRADES.map((g) => (
                                <option key={g} value={g}>{g}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max="10"
                              step="0.5"
                              value={row.gradePoints}
                              onChange={(e) => updateSubjectField(idx, 'gradePoints', e.target.value)}
                              className="w-14 px-2 py-1 rounded border border-slate-300 text-center"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <select
                              value={row.result}
                              onChange={(e) => updateSubjectField(idx, 'result', e.target.value)}
                              className="px-2 py-1 rounded border border-slate-300 bg-white font-bold"
                            >
                              <option value="">Select...</option>
                              <option value="PASS">PASS</option>
                              <option value="FAIL">FAIL</option>
                              <option value="ABSENT">ABSENT</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Overall Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Credits Registered</label>
                  <input
                    type="number"
                    min="0"
                    value={summaryFields.totalCreditsRegistered}
                    onChange={(e) => setSummaryFields({ ...summaryFields, totalCreditsRegistered: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Credits Earned</label>
                  <input
                    type="number"
                    min="0"
                    value={summaryFields.totalCreditsEarned}
                    onChange={(e) => setSummaryFields({ ...summaryFields, totalCreditsEarned: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">SGPA (0 - 10)</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    value={summaryFields.sgpa}
                    onChange={(e) => setSummaryFields({ ...summaryFields, sgpa: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">CGPA (0 - 10)</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    value={summaryFields.cgpa}
                    onChange={(e) => setSummaryFields({ ...summaryFields, cgpa: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Class Awarded</label>
                  <select
                    value={summaryFields.classAwarded}
                    onChange={(e) => setSummaryFields({ ...summaryFields, classAwarded: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                  >
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Review Confirmation Banner */}
              {confirmPublishStep && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                  <p className="font-bold">
                    Review Confirmation: Publishing makes this grade card immediately visible to {selectedStudent.name} ({selectedStudent.collegeId}).
                  </p>
                  <p>
                    Summary: {subjectRows.length} subject(s) • Credits {summaryFields.totalCreditsEarned}/{summaryFields.totalCreditsRegistered} • SGPA {summaryFields.sgpa} • CGPA {summaryFields.cgpa} • {summaryFields.classAwarded}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitResult(false)}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save as Draft'}
                </button>
                {!confirmPublishStep ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const v = validateModalForm();
                      if (v) { setError(v); return; }
                      setError('');
                      setConfirmPublishStep(true);
                    }}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Review &amp; Publish Result
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitResult(true)}
                    className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Publishing...' : 'Confirm & Publish Now'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
