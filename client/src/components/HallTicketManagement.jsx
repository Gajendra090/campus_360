import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Ticket,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Send,
  Trash2,
  Edit3,
  X,
  Calendar,
  BookOpen,
  Users,
} from 'lucide-react';

const DEPARTMENTS = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC'];

export const HallTicketManagement = () => {
  const { token, user } = useAuth();
  const [department, setDepartment] = useState('CSE');
  const [semester, setSemester] = useState(5);
  const [examSession, setExamSession] = useState('Dec 2026 / Jan 2027');
  const [registrationType, setRegistrationType] = useState('regular');
  const [filterIssued, setFilterIssued] = useState('ALL');

  const [candidates, setCandidates] = useState({
    students: [],
    courses: [],
    activeBacklogs: [],
    schedule: null,
    arrearSchedules: [],
    existingRegistrations: [],
  });
  const [registrations, setRegistrations] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
  const [selectedRegIds, setSelectedRegIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Edit Registration Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingReg, setEditingReg] = useState(null);
  const [editRegType, setEditRegType] = useState('regular');
  const [editCourseIds, setEditCourseIds] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const authConfig = { headers: { Authorization: `Bearer ${token}` } };

  const loadWorkspace = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams({
        department,
        semester: String(semester),
        examSession: examSession.trim() || 'Dec 2026 / Jan 2027',
      });
      if (filterIssued !== 'ALL') {
        params.append('hallTicketIssued', filterIssued);
      }

      const [candRes, regRes] = await Promise.all([
        axios.get(
          `/api/exams/registrations/candidates?department=${encodeURIComponent(department)}&semester=${encodeURIComponent(semester)}&examSession=${encodeURIComponent(examSession.trim() || 'Dec 2026 / Jan 2027')}`,
          authConfig
        ),
        axios.get(`/api/exams/registrations?${params.toString()}`, authConfig),
      ]);

      if (candRes.data.success) {
        const data = candRes.data.data;
        setCandidates(data);
        setSelectedSubjectIds((data.courses || []).map((c) => String(c._id)));
        const existingSet = new Set((data.existingRegistrations || []).map((r) => String(r.student)));
        setSelectedStudentIds(
          (data.students || []).filter((s) => !existingSet.has(String(s._id))).map((s) => String(s._id))
        );
      }
      if (regRes.data.success) {
        setRegistrations(regRes.data.data || []);
        setSelectedRegIds([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load exam registration workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadWorkspace();
    }
  }, [department, semester, filterIssued, user?.role]);

  if (user?.role !== 'admin') return null;

  const existingByStudentId = new Map(
    (candidates.existingRegistrations || []).map((r) => [String(r.student), r])
  );

  const eligibleUnregistered = (candidates.students || []).filter(
    (s) => !existingByStudentId.has(String(s._id))
  );

  // Merge regular cohort courses + any active backlogs if registrationType allows supplementary
  const availableSubjectPool = (() => {
    const map = new Map();
    (candidates.courses || []).forEach((c) => {
      map.set(String(c._id), { ...c, isBacklog: false });
    });
    if (registrationType === 'supplementary' || registrationType === 'both') {
      (candidates.activeBacklogs || []).forEach((b) => {
        const c = b.course;
        if (c && !map.has(String(c._id))) {
          map.set(String(c._id), { ...c, isBacklog: true });
        }
      });
    }
    return Array.from(map.values());
  })();

  const toggleStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSubject = (id) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleRegCheckbox = (id) => {
    setSelectedRegIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchCreate = async (issueNow) => {
    setError('');
    setSuccessMsg('');
    if (!examSession.trim()) {
      setError('Exam session name is required.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      setError('Select at least one eligible unregistered student.');
      return;
    }
    if (selectedSubjectIds.length === 0) {
      setError('Select at least one active subject for registration.');
      return;
    }

    try {
      setSubmitting(true);
      const poolMap = new Map(availableSubjectPool.map((c) => [String(c._id), c]));
      const subjectsPayload = selectedSubjectIds
        .map((cid) => poolMap.get(cid))
        .filter(Boolean)
        .map((c) => ({ course: c._id, isBacklog: Boolean(c.isBacklog) }));

      const res = await axios.post(
        '/api/exams/registrations',
        {
          studentIds: selectedStudentIds,
          department,
          semester,
          examSession: examSession.trim(),
          registrationType,
          hallTicketIssued: issueNow,
          subjects: subjectsPayload,
        },
        authConfig
      );

      if (res.data.success) {
        setSuccessMsg(res.data.message);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate exam registrations.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleIssueToggle = async (regId, nextIssued) => {
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.patch(
        `/api/exams/registrations/${regId}/issue`,
        { hallTicketIssued: nextIssued },
        authConfig
      );
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update hall ticket status.');
    }
  };

  const handleBatchIssue = async (nextIssued) => {
    if (selectedRegIds.length === 0) return;
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.patch(
        '/api/exams/registrations/batch-issue',
        { registrationIds: selectedRegIds, hallTicketIssued: nextIssued },
        authConfig
      );
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to batch update hall tickets.');
    }
  };

  const handleDeleteReg = async (regId) => {
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.delete(`/api/exams/registrations/${regId}`, authConfig);
      if (res.data.success) {
        setSuccessMsg('Exam registration deleted.');
        setConfirmDeleteId(null);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete exam registration.');
    }
  };

  const openEditModal = (reg) => {
    setEditingReg(reg);
    setEditRegType(reg.registrationType || 'regular');
    setEditCourseIds((reg.subjects || []).map((s) => String(s.course?._id || s.course)));
    setError('');
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingReg || editCourseIds.length === 0) {
      setError('At least one subject is required.');
      return;
    }
    try {
      setSavingEdit(true);
      const poolMap = new Map(availableSubjectPool.map((c) => [String(c._id), c]));
      const res = await axios.put(
        `/api/exams/registrations/${editingReg._id}`,
        {
          registrationType: editRegType,
          subjects: editCourseIds.map((cid) => ({
            course: cid,
            isBacklog: Boolean(poolMap.get(cid)?.isBacklog),
          })),
        },
        authConfig
      );
      if (res.data.success) {
        setSuccessMsg('Exam registration updated.');
        setEditModalOpen(false);
        await loadWorkspace();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update registration.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Session Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Ticket className="w-5 h-5 text-blue-600" />
              <span>Exam Registration &amp; Hall Ticket Issuance</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Register eligible students for VTU exams, review draft registrations, link exam timetable slots, and publish official hall tickets.
            </p>
          </div>
          <button
            type="button"
            onClick={loadWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Load Eligible Roster</span>
          </button>
        </div>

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
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Registration Type</label>
            <select
              value={registrationType}
              onChange={(e) => setRegistrationType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-slate-50"
            >
              <option value="regular">Regular</option>
              <option value="supplementary">Supplementary / Arrear</option>
              <option value="both">Regular + Arrear</option>
            </select>
          </div>
        </div>

        {/* Linked Schedule Indicator */}
        <div className="mt-4 p-3 rounded-xl border text-xs flex items-center gap-2 bg-slate-50 border-slate-200 text-slate-700">
          <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
          {candidates.schedule ? (
            <span>
              Linked Published Exam Timetable found for <strong>{department} Sem {semester} ({examSession})</strong> —{' '}
              {candidates.schedule.slots?.length || 0} slot date(s) will automatically attach to generated hall tickets
              {(candidates.arrearSchedules || []).length > 0 &&
                ` (plus ${candidates.arrearSchedules.length} arrear semester schedule(s) linked)`}
              .
            </span>
          ) : (
            <span className="text-amber-800">
              No Exam Timetable found yet for <strong>{department} Sem {semester} ({examSession})</strong>. Hall tickets can still be drafted/generated and dates updated later.
            </span>
          )}
        </div>
      </div>

      {error && !editModalOpen && (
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

      {/* Batch Registration Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Eligible Students Selector */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Eligible Students ({candidates.students.length})</span>
            </h3>
            {eligibleUnregistered.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedStudentIds(
                    selectedStudentIds.length === eligibleUnregistered.length
                      ? []
                      : eligibleUnregistered.map((s) => String(s._id))
                  )
                }
                className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
              >
                {selectedStudentIds.length === eligibleUnregistered.length
                  ? 'Deselect Unregistered'
                  : `Select All Unregistered (${eligibleUnregistered.length})`}
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading students...</div>
          ) : candidates.students.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No active students found in {department} Semester {semester}.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-500 font-bold uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 w-10">Pick</th>
                    <th className="py-2.5 px-3">USN</th>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3 text-right">Session Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {candidates.students.map((stu) => {
                    const existing = existingByStudentId.get(String(stu._id));
                    return (
                      <tr key={stu._id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            disabled={Boolean(existing)}
                            checked={selectedStudentIds.includes(String(stu._id))}
                            onChange={() => toggleStudent(String(stu._id))}
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {stu.collegeId || '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{stu.name}</div>
                          <div className="text-[11px] text-slate-400">{stu.email}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {existing ? (
                            <span
                              className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                existing.hallTicketIssued
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {existing.hallTicketIssued ? 'ISSUED' : 'DRAFT'}
                            </span>
                          ) : (
                            <span className="inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                              ELIGIBLE
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Eligible Subjects & Batch Actions */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between shadow-2xs space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-3">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Eligible Subjects ({availableSubjectPool.length})</span>
            </h3>

            {availableSubjectPool.length === 0 ? (
              <p className="text-xs text-slate-500">No active courses found for {department} Sem {semester}.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {availableSubjectPool.map((c) => (
                  <label
                    key={c._id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedSubjectIds.includes(String(c._id))}
                        onChange={() => toggleSubject(String(c._id))}
                        className="rounded border-slate-300"
                      />
                      <div>
                        <span className="font-mono font-bold text-slate-900 mr-1.5">{c.code}</span>
                        <span className="text-slate-700">{c.name}</span>
                      </div>
                    </div>
                    {c.isBacklog && (
                      <span className="whitespace-nowrap px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        Arrear
                      </span>
                    )}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <button
              type="button"
              disabled={submitting || selectedStudentIds.length === 0 || selectedSubjectIds.length === 0}
              onClick={() => handleBatchCreate(false)}
              className="w-full px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Processing...'
                : `Create Draft Registrations (${selectedStudentIds.length} Student${selectedStudentIds.length === 1 ? '' : 's'})`}
            </button>
            <button
              type="button"
              disabled={submitting || selectedStudentIds.length === 0 || selectedSubjectIds.length === 0}
              onClick={() => handleBatchCreate(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                Generate &amp; Issue Hall Tickets ({selectedStudentIds.length} Student{selectedStudentIds.length === 1 ? '' : 's'})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Existing Registrations & Issuance Review Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Registered Candidates &amp; Hall Tickets ({registrations.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterIssued}
              onChange={(e) => setFilterIssued(e.target.value)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="false">Draft (Pending Review)</option>
              <option value="true">Issued Hall Tickets</option>
            </select>

            {selectedRegIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleBatchIssue(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Issue Selected ({selectedRegIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleBatchIssue(false)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Revoke to Draft
                </button>
              </>
            )}
          </div>
        </div>

        {registrations.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No exam registrations found for {department} Semester {semester} ({examSession}).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-500 font-bold uppercase border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      checked={selectedRegIds.length > 0 && selectedRegIds.length === registrations.length}
                      onChange={() =>
                        setSelectedRegIds(
                          selectedRegIds.length === registrations.length
                            ? []
                            : registrations.map((r) => String(r._id))
                        )
                      }
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="py-3 px-3">Hall Ticket No</th>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Subjects</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registrations.map((reg) => (
                  <tr key={reg._id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={selectedRegIds.includes(String(reg._id))}
                        onChange={() => toggleRegCheckbox(String(reg._id))}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {reg.hallTicketNumber}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{reg.student?.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{reg.student?.collegeId}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {reg.subjects?.length || 0} paper(s) ({reg.registrationType})
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          reg.hallTicketIssued
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {reg.hallTicketIssued ? 'ISSUED' : 'DRAFT'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(reg)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Review / Edit Subjects"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {reg.hallTicketIssued ? (
                          <button
                            type="button"
                            onClick={() => handleSingleIssueToggle(reg._id, false)}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Revoke
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSingleIssueToggle(reg._id, true)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Issue Ticket
                          </button>
                        )}

                        {reg.hallTicketIssued ? (
                          <button
                            type="button"
                            disabled
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-300 cursor-not-allowed"
                            title="Revoke issued hall ticket to draft before deleting"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : confirmDeleteId === reg._id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteReg(reg._id)}
                              className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(reg._id)}
                            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete Draft Registration"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review & Edit Modal */}
      {editModalOpen && editingReg && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Review Registration — {editingReg.student?.name} ({editingReg.student?.collegeId})
                </h3>
                <p className="text-[11px] font-mono text-slate-500">{editingReg.hallTicketNumber}</p>
              </div>
              <button type="button" onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Registration Type</label>
                <select
                  value={editRegType}
                  onChange={(e) => setEditRegType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                >
                  <option value="regular">Regular</option>
                  <option value="supplementary">Supplementary</option>
                  <option value="both">Regular + Arrear</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-2">Registered Subjects</label>
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {availableSubjectPool.map((c) => (
                    <label
                      key={c._id}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={editCourseIds.includes(String(c._id))}
                        onChange={() =>
                          setEditCourseIds((prev) =>
                            prev.includes(String(c._id))
                              ? prev.filter((x) => x !== String(c._id))
                              : [...prev, String(c._id)]
                          )
                        }
                        className="rounded border-slate-300"
                      />
                      <span className="font-mono font-bold">{c.code}</span>
                      <span className="text-slate-600">{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Review Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
