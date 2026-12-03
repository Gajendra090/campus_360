import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  Search,
  Plus,
  Trash2,
  Edit3,
  UserCheck,
  Filter,
  X,
  RefreshCw,
  Award,
  Layers,
  CheckCircle,
  AlertCircle,
  FlaskConical,
  GraduationCap,
} from 'lucide-react';

const DEPARTMENTS = [
  'ALL',
  'CSE',
  'ISE',
  'AIML',
  'ECE',
  'ME',
  'CIVIL',
  'MBA',
  'MCA',
  'BASIC',
];

const SEMESTERS = [
  { value: 'ALL', label: 'All Semesters' },
  { value: '1', label: '1st Sem' },
  { value: '2', label: '2nd Sem' },
  { value: '3', label: '3rd Sem' },
  { value: '4', label: '4th Sem' },
  { value: '5', label: '5th Sem' },
  { value: '6', label: '6th Sem' },
  { value: '7', label: '7th Sem' },
  { value: '8', label: '8th Sem' },
];

export const CourseManagement = () => {
  const { token, user: currentUser } = useAuth();
  const isHod = currentUser?.role === 'hod';
  const isAdmin = currentUser?.role === 'admin';

  const [courses, setCourses] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState(isHod ? currentUser.department : 'ALL');
  const [selectedSem, setSelectedSem] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [editingCourseId, setEditingCourseId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    department: isHod ? currentUser.department : 'CSE',
    semester: 5,
    credits: 3,
    type: 'theory',
    faculty: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  // 1. Fetch available Faculty & HODs for the assignment dropdown
  const fetchFaculty = async () => {
    try {
      const res = await axios.get('/api/users?role=faculty', authHeaders);
      const hodRes = await axios.get('/api/users?role=hod', authHeaders);

      let allTeachers = [];
      if (res.data.success) allTeachers = [...res.data.data];
      if (hodRes.data.success) allTeachers = [...allTeachers, ...hodRes.data.data];

      setFacultyList(allTeachers);
    } catch (err) {
      console.error('Failed to load faculty list:', err);
    }
  };

  // 2. Fetch courses with filters
  const fetchCourses = async () => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams();
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      if (selectedDept !== 'ALL') params.append('department', selectedDept);
      if (selectedSem !== 'ALL') params.append('semester', selectedSem);
      if (selectedType !== 'ALL') params.append('type', selectedType);

      const res = await axios.get(`/api/courses?${params.toString()}`, authHeaders);

      if (res.data.success) {
        setCourses(res.data.data);
      }
    } catch (err) {
      console.error('Fetch courses error:', err);
      setError(err.response?.data?.message || 'Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFaculty();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCourses();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm, selectedDept, selectedSem, selectedType]);

  // Handle open modal for create
  const handleOpenCreateModal = () => {
    setModalMode('create');
    setEditingCourseId(null);
    setFormData({
      name: '',
      code: '',
      department: isHod ? currentUser.department : 'CSE',
      semester: 5,
      credits: 3,
      type: 'theory',
      faculty: '',
      description: '',
    });
    setError('');
    setIsModalOpen(true);
  };

  // Handle open modal for edit
  const handleOpenEditModal = (course) => {
    setModalMode('edit');
    setEditingCourseId(course._id);
    setFormData({
      name: course.name,
      code: course.code,
      department: course.department,
      semester: course.semester,
      credits: course.credits,
      type: course.type || 'theory',
      faculty: course.faculty?._id || '',
      description: course.description || '',
    });
    setError('');
    setIsModalOpen(true);
  };

  // Submit Course (Create or Edit)
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = { ...formData };
      if (!payload.faculty) delete payload.faculty;

      if (modalMode === 'create') {
        const res = await axios.post('/api/courses', payload, authHeaders);
        if (res.data.success) {
          setSuccessMsg(res.data.message || 'Course added successfully!');
          setIsModalOpen(false);
          fetchCourses();
        }
      } else {
        const res = await axios.put(`/api/courses/${editingCourseId}`, payload, authHeaders);
        if (res.data.success) {
          setSuccessMsg('Course details updated successfully!');
          setIsModalOpen(false);
          fetchCourses();
        }
      }
    } catch (err) {
      console.error('Course save error:', err);
      setError(err.response?.data?.message || 'Failed to save course.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // 1-Click Faculty Allocation from the Table Dropdown
  const handleInlineFacultyAssign = async (courseId, facultyId) => {
    try {
      setError('');
      const res = await axios.put(
        `/api/courses/${courseId}`,
        { faculty: facultyId === 'unassigned' ? '' : facultyId },
        authHeaders
      );

      if (res.data.success) {
        setSuccessMsg(res.data.message || 'Faculty allocated successfully!');
        // Update local state immediately
        setCourses((prev) =>
          prev.map((c) => (c._id === courseId ? res.data.data : c))
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to allocate faculty.');
    } finally {
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Delete Course
  const handleDeleteCourse = async (courseId, courseCode) => {
    if (!window.confirm(`Are you sure you want to delete course ${courseCode}?`)) {
      return;
    }

    try {
      setError('');
      const res = await axios.delete(`/api/courses/${courseId}`, authHeaders);
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        setCourses((prev) => prev.filter((c) => c._id !== courseId));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete course.');
    } finally {
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Type badge styling
  const getTypeBadge = (type) => {
    switch (type) {
      case 'lab':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <FlaskConical className="w-3 h-3" /> Lab
          </span>
        );
      case 'project':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            Project
          </span>
        );
      case 'theory':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <BookOpen className="w-3 h-3" /> Theory
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      
      {/* Header Bar */}
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">Department & Course Catalog</h2>
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100">
              {courses.length} Subjects
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Curriculum schemes, syllabus credits, and faculty allocations for Shree Devi Institute of Technology.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={fetchCourses}
            title="Refresh List"
            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {(isAdmin || isHod) && (
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Subject</span>
            </button>
          )}
        </div>
      </div>

      {/* Notification Banners */}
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

      {/* Filters Bar */}
      <div className="p-6 bg-slate-50/60 border-b border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Course Code (21CS53) or Subject Name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 placeholder:text-slate-400"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Department Filter (Admin can choose all, HOD locked to own) */}
          <div className="relative">
            <select
              disabled={isHod}
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 cursor-pointer"
            >
              {!isHod && <option value="ALL">All Departments</option>}
              {DEPARTMENTS.filter((d) => d !== 'ALL').map((dept) => (
                <option key={dept} value={dept}>
                  Dept: {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Semester Filter */}
          <div className="relative">
            <select
              value={selectedSem}
              onChange={(e) => setSelectedSem(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {SEMESTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div className="relative">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Types</option>
              <option value="theory">Theory Only</option>
              <option value="lab">Labs Only</option>
            </select>
          </div>

        </div>
      </div>

      {/* Courses Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <th className="py-3 px-6">Code & Type</th>
              <th className="py-3 px-6">Subject Title</th>
              <th className="py-3 px-6">Branch & Sem</th>
              <th className="py-3 px-6">Credits</th>
              <th className="py-3 px-6">Assigned Faculty</th>
              <th className="py-3 px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                    <span>Loading courses...</span>
                  </div>
                </td>
              </tr>
            ) : courses.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-1">
                    <Layers className="w-8 h-8 text-slate-300" />
                    <p className="font-semibold text-slate-700 mt-2">No subjects found</p>
                    <p className="text-xs text-slate-400">
                      Try selecting another department or semester filter.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              courses.map((course) => (
                <tr key={course._id} className="hover:bg-slate-50/80 transition">
                  
                  {/* Code & Type */}
                  <td className="py-3.5 px-6">
                    <div className="font-mono font-bold text-slate-900 tracking-wide text-xs">
                      {course.code}
                    </div>
                    <div className="mt-1">{getTypeBadge(course.type)}</div>
                  </td>

                  {/* Subject Name & Description */}
                  <td className="py-3.5 px-6 max-w-xs">
                    <div className="font-semibold text-slate-900">{course.name}</div>
                    {course.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {course.description}
                      </p>
                    )}
                  </td>

                  {/* Department & Semester */}
                  <td className="py-3.5 px-6">
                    <span className="font-bold text-slate-800">{course.department}</span>
                    <span className="text-slate-400 mx-1">•</span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-medium text-[11px]">
                      Sem {course.semester}
                    </span>
                  </td>

                  {/* Credits */}
                  <td className="py-3.5 px-6">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      <span>{course.credits} Credits</span>
                    </span>
                  </td>

                  {/* Faculty Assignment (Live Dropdown for Quick Allocation) */}
                  <td className="py-3.5 px-6">
                    {isAdmin || isHod ? (
                      <select
                        value={course.faculty?._id || 'unassigned'}
                        onChange={(e) => handleInlineFacultyAssign(course._id, e.target.value)}
                        className={`text-xs py-1.5 px-2.5 rounded-lg border font-medium transition cursor-pointer focus:ring-2 focus:ring-indigo-500 focus:outline-none ${
                          course.faculty
                            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50/50 border-amber-200 text-amber-800'
                        }`}
                      >
                        <option value="unassigned">⚠️ Unassigned (Select Faculty)</option>
                        {facultyList.map((f) => (
                          <option key={f._id} value={f._id}>
                            {f.name} ({f.department})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div>
                        {course.faculty ? (
                          <span className="text-slate-800 font-medium flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            {course.faculty.name}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-600 italic">Not Assigned</span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {(isAdmin || isHod) && (
                        <button
                          onClick={() => handleOpenEditModal(course)}
                          title="Edit Course"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteCourse(course._id, course.code)}
                          title="Delete Course"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>

                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ==================================================================== */}
      {/* ADD / EDIT SUBJECT MODAL                                            */}
      {/* ==================================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg max-h-[90vh] overflow-y-auto animate-in fade-in duration-150">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {modalMode === 'create' ? 'Add New Subject to Curriculum' : 'Edit Subject Details'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure syllabus scheme, credits, and faculty assignment.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
              
              {/* Subject Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Database Management Systems"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Code & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Course Code *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'edit'}
                    placeholder="e.g. 21CS53"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Department *
                  </label>
                  <select
                    disabled={isHod}
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100"
                  >
                    {DEPARTMENTS.filter((d) => d !== 'ALL').map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Semester, Credits & Type */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Semester *
                  </label>
                  <select
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Credits *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={formData.credits}
                    onChange={(e) => setFormData({ ...formData, credits: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Type *
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="theory">Theory</option>
                    <option value="lab">Laboratory</option>
                    <option value="project">Project</option>
                    <option value="elective">Elective</option>
                  </select>
                </div>
              </div>

              {/* Assigned Faculty */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Assign Faculty Member (Optional)
                </label>
                <select
                  value={formData.faculty}
                  onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="">Leave Unassigned for now</option>
                  {facultyList.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name} — Dept: {f.department} ({f.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Syllabus Overview / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Key topics, textbook references, or course objectives..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'create'
                    ? 'Add Course'
                    : 'Save Changes'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
