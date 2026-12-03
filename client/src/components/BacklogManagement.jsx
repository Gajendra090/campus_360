import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Layers,
  AlertTriangle,
  CheckCircle,
  Plus,
  Search,
  Filter,
  RefreshCw,
  BookOpen,
  User,
  Calendar,
  X,
  Save,
  Check,
} from 'lucide-react';

export const BacklogManagement = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({ totalRecords: 0, totalActive: 0, totalCleared: 0 });
  const [courseStats, setCourseStats] = useState([]);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAttemptModal, setShowAttemptModal] = useState(false);
  const [selectedBacklog, setSelectedBacklog] = useState(null);

  // Students & Courses lists for dropdown
  const [studentsList, setStudentsList] = useState([]);
  const [coursesList, setCoursesList] = useState([]);

  // Form State: Add Backlog
  const [addForm, setAddForm] = useState({
    studentId: '',
    courseId: '',
    semesterFailed: 1,
    academicYear: '2024-2025',
    initialMarks: 25,
    remarks: 'Failed in Regular VTU Semester End Exam',
  });

  // Form State: Attempt
  const [attemptForm, setAttemptForm] = useState({
    examMonthYear: 'Supple-Dec-2025',
    externalMarksSecured: 35,
    grade: 'F',
    status: 'failed',
    remarks: '',
  });

  useEffect(() => {
    fetchBacklogs();
    fetchOptions();
  }, [statusFilter, semesterFilter]);

  const fetchBacklogs = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/backlogs/overview?status=${statusFilter}&semester=${semesterFilter}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setRecords(json.data.backlogs || []);
        setStats({
          totalRecords: json.data.totalRecords || 0,
          totalActive: json.data.totalActive || 0,
          totalCleared: json.data.totalCleared || 0,
        });
        setCourseStats(json.data.courseFailureBreakdown || []);
      } else {
        setError(json.message || 'Failed to retrieve backlog registers.');
      }
    } catch (err) {
      console.error('Error fetching backlogs:', err);
      setError('Network error while retrieving backlog overview.');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [uRes, cRes] = await Promise.all([
        fetch('/api/users?role=student', { headers: { Authorization: `Bearer ${getAuthToken()}` } }),
        fetch('/api/courses', { headers: { Authorization: `Bearer ${getAuthToken()}` } }),
      ]);
      const [uJson, cJson] = await Promise.all([uRes.json(), cRes.json()]);
      if (uJson.success) setStudentsList(uJson.data || []);
      if (cJson.success) setCoursesList(cJson.data || []);
    } catch (err) {
      console.error('Error fetching dropdown options:', err);
    }
  };

  const handleCreateBacklog = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/backlogs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify(addForm),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowAddModal(false);
        fetchBacklogs();
      } else {
        setError(json.message);
      }
    } catch (err) {
      console.error('Error creating backlog:', err);
      setError('Network error creating backlog.');
    }
  };

  const handleRecordAttempt = async (e) => {
    e.preventDefault();
    if (!selectedBacklog) return;
    setError(null);
    try {
      const res = await fetch(`/api/backlogs/${selectedBacklog._id}/attempt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify(attemptForm),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        setShowAttemptModal(false);
        fetchBacklogs();
      } else {
        setError(json.message);
      }
    } catch (err) {
      console.error('Error logging attempt:', err);
      setError('Network error recording attempt.');
    }
  };

  const handleClearBacklog = async (backlog) => {
    if (!window.confirm(`Mark ${backlog.course?.code} as CLEARED for ${backlog.student?.name}?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/backlogs/${backlog._id}/clear`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          clearedInSemester: backlog.student?.semester || 5,
          finalMarks: 45,
          grade: 'E',
          remarks: 'Cleared via Supplementary Examination',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message);
        fetchBacklogs();
      } else {
        setError(json.message);
      }
    } catch (err) {
      console.error('Error clearing backlog:', err);
      setError('Network error clearing backlog.');
    }
  };

  const filteredRecords = records.filter((r) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      r.student?.name?.toLowerCase().includes(term) ||
      r.student?.collegeId?.toLowerCase().includes(term) ||
      r.course?.code?.toLowerCase().includes(term) ||
      r.course?.name?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Examination Control & Progression Oversight</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Academic Backlog Management</h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Official institutional registry of student course arrears, supplementary examinations, and VTU clearance.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Arrear / Backlog</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Total Backlog Records
          </span>
          <div className="text-3xl font-extrabold text-slate-900">{stats.totalRecords}</div>
          <p className="text-[11px] text-slate-500 mt-2">Cumulative registered examination failures</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Active Arrears
          </span>
          <div className="text-3xl font-extrabold text-amber-600">{stats.totalActive}</div>
          <p className="text-[11px] text-slate-500 mt-2">Currently pending supplementary clearing</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Cleared Arrears
          </span>
          <div className="text-3xl font-extrabold text-emerald-600">{stats.totalCleared}</div>
          <p className="text-[11px] text-slate-500 mt-2">Successfully passed in supplementary exam</p>
        </div>
      </div>

      {/* 3. Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by student, USN, course code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="active">Active Arrears</option>
            <option value="cleared">Cleared Arrears</option>
          </select>

          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700"
          >
            <option value="ALL">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Backlog Registry Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading backlog registry...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Layers className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-xs font-semibold">No backlog records match the criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Sem Failed</th>
                  <th className="py-3 px-4">Attempts Taken</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4">
                      <strong className="text-slate-900 block">{b.student?.name}</strong>
                      <span className="text-slate-500 font-mono text-[11px]">{b.student?.collegeId}</span>
                    </td>
                    <td className="py-3 px-4">
                      <strong className="text-slate-800 block">{b.course?.code}</strong>
                      <span className="text-slate-500">{b.course?.name}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">Sem {b.semesterFailed}</td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-800">{b.attemptsCount}</span>
                      <span className="text-[10px] text-slate-400 ml-1">attempt(s)</span>
                    </td>
                    <td className="py-3 px-4">
                      {b.status === 'active' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Active Arrear
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Cleared
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {b.status === 'active' && (
                        <>
                          <button
                            onClick={() => {
                              setSelectedBacklog(b);
                              setShowAttemptModal(true);
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition"
                          >
                            + Attempt
                          </button>
                          <button
                            onClick={() => handleClearBacklog(b)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition"
                          >
                            Mark Cleared
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Add Backlog */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl border border-slate-200 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Record Academic Course Arrear</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBacklog} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Student *</label>
                <select
                  required
                  value={addForm.studentId}
                  onChange={(e) => setAddForm({ ...addForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  <option value="">-- Choose Student --</option>
                  {studentsList.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.collegeId}) - Sem {s.semester}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Course / Subject *</label>
                <select
                  required
                  value={addForm.courseId}
                  onChange={(e) => setAddForm({ ...addForm, courseId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  <option value="">-- Choose Course --</option>
                  {coursesList.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Semester Failed *</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    required
                    value={addForm.semesterFailed}
                    onChange={(e) => setAddForm({ ...addForm, semesterFailed: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Initial Marks</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={addForm.initialMarks}
                    onChange={(e) => setAddForm({ ...addForm, initialMarks: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Attempt */}
      {showAttemptModal && selectedBacklog && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl border border-slate-200 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">
                Log Supplementary Attempt #{selectedBacklog.attemptsCount + 1}
              </h3>
              <button onClick={() => setShowAttemptModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mb-4">
              Recording attempt for <strong>{selectedBacklog.student?.name}</strong> in{' '}
              <strong>{selectedBacklog.course?.code}</strong>.
            </p>

            <form onSubmit={handleRecordAttempt} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Session (Month/Year)</label>
                <input
                  type="text"
                  value={attemptForm.examMonthYear}
                  onChange={(e) => setAttemptForm({ ...attemptForm, examMonthYear: e.target.value })}
                  placeholder="e.g. Supple-Dec-2025"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Marks Secured</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={attemptForm.externalMarksSecured}
                    onChange={(e) => setAttemptForm({ ...attemptForm, externalMarksSecured: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Attempt Status</label>
                  <select
                    value={attemptForm.status}
                    onChange={(e) => {
                      const st = e.target.value;
                      setAttemptForm({
                        ...attemptForm,
                        status: st,
                        grade: st === 'cleared' ? 'E' : 'F',
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="failed">Failed</option>
                    <option value="cleared">Cleared (Pass)</option>
                    <option value="absent">Absent</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAttemptModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg"
                >
                  Record Attempt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
