import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Plus,
  Edit3,
  Trash2,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Clock,
  X,
  BookOpen,
} from 'lucide-react';

const DEPARTMENTS = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC'];
const SESSION_TIMES = [
  'Morning (9:30 AM - 12:30 PM)',
  'Afternoon (2:00 PM - 5:00 PM)',
];

const emptySlot = () => ({
  course: '',
  examDate: '',
  sessionTime: 'Morning (9:30 AM - 12:30 PM)',
  maxMarks: 100,
  examBlock: 'Main Engineering Block - 3rd Floor',
});

export const ExamScheduleManagement = () => {
  const { token, user } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [filterDept, setFilterDept] = useState('ALL');
  const [filterSem, setFilterSem] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [formData, setFormData] = useState({
    department: 'CSE',
    semester: 5,
    examSession: 'Dec 2026 / Jan 2027',
    academicYear: '2026-2027',
    status: 'published',
    slots: [emptySlot()],
  });

  const authConfig = { headers: { Authorization: `Bearer ${token}` } };

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (filterDept !== 'ALL') params.append('department', filterDept);
      if (filterSem !== 'ALL') params.append('semester', filterSem);
      if (filterStatus !== 'ALL') params.append('status', filterStatus);
      const res = await axios.get(`/api/exams/schedules?${params.toString()}`, authConfig);
      if (res.data.success) {
        setSchedules(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load examination timetables.');
    } finally {
      setLoading(false);
    }
  };

  const fetchCoursesForOffering = async (dept, sem) => {
    try {
      const res = await axios.get(
        `/api/courses?department=${encodeURIComponent(dept)}&semester=${encodeURIComponent(sem)}`,
        authConfig
      );
      if (res.data.success) {
        setCourses(res.data.data || []);
      }
    } catch {
      setCourses([]);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchSchedules();
    }
  }, [filterDept, filterSem, filterStatus, user?.role]);

  useEffect(() => {
    if (user?.role === 'admin' && modalOpen) {
      fetchCoursesForOffering(formData.department, formData.semester);
    }
  }, [modalOpen, formData.department, formData.semester, user?.role]);

  if (user?.role !== 'admin') return null;

  const openCreateModal = () => {
    setEditingId(null);
    setError('');
    setFormData({
      department: 'CSE',
      semester: 5,
      examSession: 'Dec 2026 / Jan 2027',
      academicYear: '2026-2027',
      status: 'published',
      slots: [emptySlot()],
    });
    setModalOpen(true);
  };

  const openEditModal = (sched) => {
    setEditingId(sched._id);
    setError('');
    setFormData({
      department: sched.department,
      semester: sched.semester,
      examSession: sched.examSession,
      academicYear: sched.academicYear || '2026-2027',
      status: sched.status || 'published',
      slots:
        Array.isArray(sched.slots) && sched.slots.length > 0
          ? sched.slots.map((s) => ({
              course: s.course?._id || s.course || '',
              examDate: s.examDate ? new Date(s.examDate).toISOString().slice(0, 10) : '',
              sessionTime: s.sessionTime || SESSION_TIMES[0],
              maxMarks: s.maxMarks ?? 100,
              examBlock: s.examBlock || 'Main Engineering Block - 3rd Floor',
            }))
          : [emptySlot()],
    });
    setModalOpen(true);
  };

  const updateSlot = (idx, field, value) => {
    setFormData((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, i) => (i === idx ? { ...slot, [field]: value } : slot)),
    }));
  };

  const addSlotRow = () => {
    setFormData((prev) => ({ ...prev, slots: [...prev.slots, emptySlot()] }));
  };

  const removeSlotRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      slots: prev.slots.length > 1 ? prev.slots.filter((_, i) => i !== idx) : prev.slots,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!formData.examSession.trim() || !formData.academicYear.trim()) {
      setError('Exam session and academic year are required.');
      return;
    }
    if (formData.slots.some((s) => !s.course || !s.examDate)) {
      setError('Every examination slot requires a valid subject and date.');
      return;
    }

    try {
      setSaving(true);
      if (editingId) {
        const res = await axios.put(`/api/exams/schedule/${editingId}`, formData, authConfig);
        if (res.data.success) {
          setSuccessMsg('Examination timetable updated successfully.');
        }
      } else {
        const res = await axios.post('/api/exams/schedule', formData, authConfig);
        if (res.data.success) {
          setSuccessMsg('Examination timetable created successfully.');
        }
      }
      setModalOpen(false);
      await fetchSchedules();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save examination timetable.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setError('');
      setSuccessMsg('');
      const res = await axios.delete(`/api/exams/schedule/${id}`, authConfig);
      if (res.data.success) {
        setSuccessMsg('Examination timetable deleted.');
        setConfirmDeleteId(null);
        await fetchSchedules();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete examination timetable.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <span>VTU Exam Timetable Management</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Create, update, publish, or archive official semester-end examination timetables by department and semester.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Exam Timetable</span>
        </button>
      </div>

      {/* Feedback */}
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
          <button type="button" onClick={() => setSuccessMsg('')} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <select
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          className="text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
        >
          <option value="ALL">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={filterSem}
          onChange={(e) => setFilterSem(e.target.value)}
          className="text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
        >
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>Semester {s}</option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-800"
        >
          <option value="ALL">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>

        <button
          type="button"
          onClick={fetchSchedules}
          className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Schedules List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading examination schedules...
        </div>
      ) : schedules.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          <Calendar className="w-9 h-9 mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-bold text-slate-700">No exam timetables found</p>
          <p className="text-xs text-slate-400 mt-1">Click &ldquo;Create Exam Timetable&rdquo; to publish a semester exam schedule.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {schedules.map((sched) => (
            <div key={sched._id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {sched.department} • Semester {sched.semester}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        sched.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800'
                          : sched.status === 'draft'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {sched.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {sched.examSession} • AY {sched.academicYear} • {sched.slots?.length || 0} Paper(s)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(sched)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {confirmDeleteId === sched._id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(sched._id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sched._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50/60 text-slate-500 font-bold uppercase border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Session Time</th>
                      <th className="py-2.5 px-4">Subject</th>
                      <th className="py-2.5 px-4">Max Marks</th>
                      <th className="py-2.5 px-4">Exam Block</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(sched.slots || []).map((slot, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                          {slot.examDate ? new Date(slot.examDate).toLocaleDateString('en-IN') : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {slot.sessionTime}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <strong className="font-mono text-slate-900 mr-1.5">
                            {slot.course?.code || 'COURSE'}
                          </strong>
                          <span className="text-slate-600">{slot.course?.name || ''}</span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{slot.maxMarks}</td>
                        <td className="py-2.5 px-4 text-slate-600">{slot.examBlock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Examination Timetable' : 'Create Examination Timetable'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Department</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value, slots: [emptySlot()] })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Semester</label>
                  <select
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value), slots: [emptySlot()] })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Exam Session</label>
                  <input
                    type="text"
                    value={formData.examSession}
                    onChange={(e) => setFormData({ ...formData, examSession: e.target.value })}
                    placeholder="Dec 2026 / Jan 2027"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={formData.academicYear}
                    onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                    placeholder="2026-2027"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* Slots */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <span>Subject Examination Slots ({courses.length} active courses found for {formData.department} Sem {formData.semester})</span>
                  </span>
                  <button
                    type="button"
                    onClick={addSlotRow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Paper Slot</span>
                  </button>
                </div>

                {formData.slots.map((slot, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Course / Subject</label>
                      <select
                        value={slot.course}
                        onChange={(e) => updateSlot(idx, 'course', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        required
                      >
                        <option value="">Select course...</option>
                        {courses.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.code} - {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Exam Date</label>
                      <input
                        type="date"
                        value={slot.examDate}
                        onChange={(e) => updateSlot(idx, 'examDate', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        required
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Session Time</label>
                      <select
                        value={slot.sessionTime}
                        onChange={(e) => updateSlot(idx, 'sessionTime', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                      >
                        {SESSION_TIMES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Exam Block</label>
                      <input
                        type="text"
                        value={slot.examBlock}
                        onChange={(e) => updateSlot(idx, 'examBlock', e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeSlotRow(idx)}
                        disabled={formData.slots.length === 1}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                        title="Remove slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Exam Timetable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
