import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  BookOpen,
  FileText,
  Upload,
  Plus,
  Trash2,
  Edit3,
  Download,
  Calendar,
  Clock,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Eye,
  Search,
  Filter,
  RefreshCw,
  FolderPlus,
  Send,
  Layers,
  Award,
  ChevronRight,
  X,
  FileCheck,
  AlertCircle,
  UserCheck,
  Tag,
  Paperclip,
} from 'lucide-react';

export const MaterialManagement = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Active top-level sub-tab: 'materials' | 'assignments' | 'scrutiny'
  const [activeTab, setActiveTab] = useState('materials');

  // Shared state: Faculty's assigned courses
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [notification, setNotification] = useState(null);

  // -------------------------------------------------------------
  // Tab 1: Materials State
  // -------------------------------------------------------------
  const [materials, setMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [materialSearch, setMaterialSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Material Upload Modal
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [matForm, setMatForm] = useState({
    title: '',
    description: '',
    courseId: '',
    vtuModule: 1,
    category: 'lecture_notes',
    section: 'ALL',
    visibility: 'published',
  });
  const [matFile, setMatFile] = useState(null);
  const [uploadingMaterial, setUploadingMaterial] = useState(false);

  // -------------------------------------------------------------
  // Tab 2: Assignments State
  // -------------------------------------------------------------
  const [assignments, setAssignments] = useState([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Assignment Create/Edit Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [assignForm, setAssignForm] = useState({
    title: '',
    description: '',
    courseId: '',
    dueDate: '',
    dueTime: '23:59',
    maxMarks: 10,
    allowLateSubmission: true,
    category: 'cie_assignment_1',
    section: 'ALL',
    status: 'published',
  });
  const [assignFiles, setAssignFiles] = useState([]);
  const [savingAssignment, setSavingAssignment] = useState(false);

  // -------------------------------------------------------------
  // Tab 3: Submissions Scrutiny Panel State
  // -------------------------------------------------------------
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [statusSubFilter, setStatusSubFilter] = useState('ALL'); // 'ALL' | 'graded' | 'submitted' | 'late'

  // Grading Modal / Inline state
  const [gradingSubId, setGradingSubId] = useState(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);

  // Auto-dismiss notification after 5 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Load faculty assigned courses on mount
  useEffect(() => {
    fetchAssignedCourses();
  }, []);

  // Fetch materials whenever filters change
  useEffect(() => {
    if (activeTab === 'materials') {
      fetchMaterials();
    } else if (activeTab === 'assignments') {
      fetchAssignments();
    }
  }, [activeTab, selectedCourseId, moduleFilter, categoryFilter, statusFilter]);

  // 1. Fetch assigned courses for faculty
  const fetchAssignedCourses = async () => {
    setLoadingCourses(true);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/marks/assigned-courses', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && (data.courses || data.data)) {
        const list = data.courses || data.data || [];
        setCourses(list);
        if (list.length > 0 && selectedCourseId === 'ALL') {
          // Pre-populate default course in modals
          setMatForm((prev) => ({ ...prev, courseId: list[0]._id }));
          setAssignForm((prev) => ({ ...prev, courseId: list[0]._id }));
        }
      }
    } catch (err) {
      console.error('Error fetching assigned courses:', err);
    } finally {
      setLoadingCourses(false);
    }
  };

  // 2. Fetch Study Materials
  const fetchMaterials = async () => {
    setLoadingMaterials(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department: user?.department || 'CSE',
        ...(selectedCourseId !== 'ALL' ? { courseId: selectedCourseId } : {}),
        ...(moduleFilter !== 'ALL' ? { vtuModule: moduleFilter } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
      });

      const res = await fetch(`/api/materials?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success) {
        setMaterials(result.data || []);
      }
    } catch (err) {
      console.error('Error fetching materials:', err);
      setNotification({ type: 'error', message: 'Failed to retrieve study materials.' });
    } finally {
      setLoadingMaterials(false);
    }
  };

  // 3. Fetch Assignments
  const fetchAssignments = async () => {
    setLoadingAssignments(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        department: user?.department || 'CSE',
        ...(selectedCourseId !== 'ALL' ? { courseId: selectedCourseId } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      });

      const res = await fetch(`/api/assignments?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success) {
        setAssignments(result.data || []);
      }
    } catch (err) {
      console.error('Error fetching assignments:', err);
      setNotification({ type: 'error', message: 'Failed to retrieve assignments.' });
    } finally {
      setLoadingAssignments(false);
    }
  };

  // 4. Open Submission Scrutiny for an Assignment
  const openSubmissionsScrutiny = async (assignment) => {
    setSelectedAssignment(assignment);
    setActiveTab('scrutiny');
    setLoadingSubmissions(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/submissions/assignment/${assignment._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success) {
        setSubmissions(result.data || []);
      } else {
        setNotification({ type: 'error', message: result.message || 'Could not load submissions.' });
      }
    } catch (err) {
      console.error('Error loading submissions:', err);
      setNotification({ type: 'error', message: 'Network error retrieving student submissions.' });
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // 5. Submit Material Upload (Create or Update)
  const handleMaterialSubmit = async (e) => {
    e.preventDefault();
    if (!matForm.title.trim()) {
      alert('Please enter a material title.');
      return;
    }
    if (!editingMaterial && !matFile) {
      alert('Please choose a file to upload.');
      return;
    }

    setUploadingMaterial(true);
    try {
      const token = getAuthToken();
      const formData = new FormData();
      formData.append('title', matForm.title);
      formData.append('description', matForm.description);
      formData.append('courseId', matForm.courseId);
      formData.append('vtuModule', matForm.vtuModule);
      formData.append('category', matForm.category);
      formData.append('section', matForm.section);
      formData.append('visibility', matForm.visibility);
      if (matFile) formData.append('file', matFile);

      const endpoint = editingMaterial ? `/api/materials/${editingMaterial._id}` : '/api/materials';
      const method = editingMaterial ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = await res.json();

      if (result.success) {
        setNotification({
          type: 'success',
          message: editingMaterial ? 'Study material updated successfully!' : 'Study material uploaded successfully!',
        });
        setShowMaterialModal(false);
        setEditingMaterial(null);
        setMatFile(null);
        await fetchMaterials();
      } else {
        alert(result.message || 'Failed to upload material.');
      }
    } catch (err) {
      console.error('Error submitting material:', err);
      alert('Network error while saving study material.');
    } finally {
      setUploadingMaterial(false);
    }
  };

  // 6. Delete Material
  const handleDeleteMaterial = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/materials/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success) {
        setNotification({ type: 'success', message: 'Study material deleted.' });
        fetchMaterials();
      } else {
        alert(result.message || 'Could not delete material.');
      }
    } catch (err) {
      console.error('Error deleting material:', err);
    }
  };

  // 7. Submit Assignment (Create or Update)
  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.title.trim() || !assignForm.description.trim() || !assignForm.dueDate) {
      alert('Please fill in title, description, and due date.');
      return;
    }

    setSavingAssignment(true);
    try {
      const token = getAuthToken();
      const fullDueDate = new Date(`${assignForm.dueDate}T${assignForm.dueTime || '23:59'}:00`);

      const formData = new FormData();
      formData.append('title', assignForm.title);
      formData.append('description', assignForm.description);
      formData.append('courseId', assignForm.courseId);
      formData.append('dueDate', fullDueDate.toISOString());
      formData.append('maxMarks', assignForm.maxMarks);
      formData.append('allowLateSubmission', assignForm.allowLateSubmission);
      formData.append('category', assignForm.category);
      formData.append('section', assignForm.section);
      formData.append('status', assignForm.status);

      if (assignFiles && assignFiles.length > 0) {
        for (let i = 0; i < assignFiles.length; i++) {
          formData.append('attachments', assignFiles[i]);
        }
      }

      const endpoint = editingAssignment ? `/api/assignments/${editingAssignment._id}` : '/api/assignments';
      const method = editingAssignment ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = await res.json();

      if (result.success) {
        setNotification({
          type: 'success',
          message: editingAssignment ? 'Assignment updated!' : 'Assignment published successfully!',
        });
        setShowAssignModal(false);
        setEditingAssignment(null);
        setAssignFiles([]);
        await fetchAssignments();
      } else {
        alert(result.message || 'Failed to save assignment.');
      }
    } catch (err) {
      console.error('Error saving assignment:', err);
      alert('Network error while saving assignment.');
    } finally {
      setSavingAssignment(false);
    }
  };

  // 8. Delete Assignment
  const handleDeleteAssignment = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete assignment "${title}"?`)) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/assignments/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await res.json();
      if (result.success) {
        setNotification({ type: 'success', message: 'Assignment deleted.' });
        fetchAssignments();
      } else {
        alert(result.message || 'Could not delete assignment.');
      }
    } catch (err) {
      console.error('Error deleting assignment:', err);
    }
  };

  // 9. Save Student Grade & Feedback
  const handleGradeSubmission = async (submissionId) => {
    const marks = Number(gradeInput);
    const max = selectedAssignment?.maxMarks || 10;

    if (isNaN(marks) || marks < 0 || marks > max) {
      alert(`Please enter a valid mark between 0 and ${max}.`);
      return;
    }

    setSavingGrade(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/submissions/grade/${submissionId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          marksObtained: marks,
          feedback: feedbackInput,
        }),
      });
      const result = await res.json();

      if (result.success) {
        setNotification({ type: 'success', message: 'Grade and feedback saved successfully!' });
        setGradingSubId(null);
        setGradeInput('');
        setFeedbackInput('');
        // Refresh submissions roster
        if (selectedAssignment) openSubmissionsScrutiny(selectedAssignment);
      } else {
        alert(result.message || 'Failed to save grade.');
      }
    } catch (err) {
      console.error('Error grading submission:', err);
      alert('Network error while grading submission.');
    } finally {
      setSavingGrade(false);
    }
  };

  // Filtered Materials list
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];
    if (!materialSearch.trim()) return materials;
    const q = materialSearch.toLowerCase();
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.course?.code?.toLowerCase().includes(q) ||
        m.course?.name?.toLowerCase().includes(q) ||
        m.description?.toLowerCase().includes(q)
    );
  }, [materials, materialSearch]);

  // Filtered Assignments list
  const filteredAssignments = useMemo(() => {
    if (!assignments) return [];
    if (!assignmentSearch.trim()) return assignments;
    const q = assignmentSearch.toLowerCase();
    return assignments.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.course?.code?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q)
    );
  }, [assignments, assignmentSearch]);

  // Filtered Submissions list
  const filteredSubmissions = useMemo(() => {
    if (!submissions) return [];
    return submissions.filter((sub) => {
      const matchesSearch =
        !submissionSearch.trim() ||
        sub.student?.name?.toLowerCase().includes(submissionSearch.toLowerCase()) ||
        sub.student?.collegeId?.toLowerCase().includes(submissionSearch.toLowerCase());

      if (!matchesSearch) return false;

      if (statusSubFilter === 'graded') return sub.status === 'graded';
      if (statusSubFilter === 'submitted') return sub.status === 'submitted';
      if (statusSubFilter === 'late') return sub.isLate === true;

      return true;
    });
  }, [submissions, submissionSearch, statusSubFilter]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl text-xs font-semibold shadow-xs transition ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Header & Sub-Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-800">
                  Course Materials & Assignment Manager
                </h2>
                <span className="px-2.5 py-0.5 text-2xs font-bold rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  Module 7 Active
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Distribute VTU syllabus notes (Modules 1–5), post coursework assignments, and evaluate student submissions.
              </p>
            </div>
          </div>

          {/* Action Buttons based on active tab */}
          <div className="flex items-center gap-2.5 w-full md:w-auto">
            {activeTab === 'materials' && (
              <button
                onClick={() => {
                  setEditingMaterial(null);
                  setMatForm({
                    title: '',
                    description: '',
                    courseId: courses[0]?._id || '',
                    vtuModule: 1,
                    category: 'lecture_notes',
                    section: 'ALL',
                    visibility: 'published',
                  });
                  setMatFile(null);
                  setShowMaterialModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition cursor-pointer shadow-xs"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Study Material</span>
              </button>
            )}

            {activeTab === 'assignments' && (
              <button
                onClick={() => {
                  setEditingAssignment(null);
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 5);
                  setAssignForm({
                    title: '',
                    description: '',
                    courseId: courses[0]?._id || '',
                    dueDate: tomorrow.toISOString().split('T')[0],
                    dueTime: '23:59',
                    maxMarks: 10,
                    allowLateSubmission: true,
                    category: 'cie_assignment_1',
                    section: 'ALL',
                    status: 'published',
                  });
                  setAssignFiles([]);
                  setShowAssignModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create Assignment</span>
              </button>
            )}

            {activeTab === 'scrutiny' && (
              <button
                onClick={() => setActiveTab('assignments')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer border border-slate-300"
              >
                <span>&larr; Back to Assignments</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tab Navigation Bar */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab('materials')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'materials'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Study Materials Repository ({materials.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('assignments')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'assignments'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Assignments & Deadlines ({assignments.length})</span>
          </button>

          {selectedAssignment && (
            <button
              onClick={() => setActiveTab('scrutiny')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                activeTab === 'scrutiny'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Review Submissions: {selectedAssignment.title.substring(0, 25)}...</span>
            </button>
          )}
        </div>

        {/* Global Assigned Course Filter */}
        <div className="mt-4 pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="font-bold text-slate-500 uppercase text-2xs">Subject Filter:</span>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer bg-white"
            >
              <option value="ALL">All Assigned Subjects</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-2xs text-slate-400 font-semibold">
            Department: {user?.department || 'CSE'} • Showing active curriculum records
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: STUDY MATERIALS REPOSITORY */}
      {/* ========================================================================= */}
      {activeTab === 'materials' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search notes by title, topic, or code..."
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              {/* VTU Module filter */}
              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Modules (1 to 5)</option>
                <option value="1">VTU Module 1</option>
                <option value="2">VTU Module 2</option>
                <option value="3">VTU Module 3</option>
                <option value="4">VTU Module 4</option>
                <option value="5">VTU Module 5</option>
                <option value="0">General / Full Syllabus</option>
              </select>

              {/* Category filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="lecture_notes">Lecture Notes</option>
                <option value="lab_manual">Lab Manuals</option>
                <option value="question_bank">Question Banks</option>
                <option value="model_paper">Model Papers</option>
              </select>
            </div>
          </div>

          {/* Materials Grid / List */}
          {loadingMaterials ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-teal-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Loading Study Materials...</h3>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Study Materials Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload syllabus notes, question banks, or lab manuals for your students.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMaterials.map((mat) => (
                <div
                  key={mat._id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-700">
                        {mat.course?.code || 'Course'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {mat.vtuModule > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            VTU Module {mat.vtuModule}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            General
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-slate-100 text-slate-600">
                          {mat.category?.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                      {mat.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {mat.description || 'No description provided.'}
                    </p>
                  </div>

                  {/* File Metadata & Actions */}
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between text-3xs text-slate-400 mb-3 font-semibold">
                      <span>{mat.file?.originalName}</span>
                      <span>{(mat.file?.fileSize / 1024 / 1024).toFixed(2)} MB</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="text-2xs font-semibold text-slate-400 flex items-center gap-1">
                        <Download className="w-3.5 h-3.5" />
                        <span>{mat.downloadCount || 0} downloads</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            downloadAuthenticatedFile(
                              `/api/materials/download/${mat.file?.fileName}`,
                              mat.file?.originalName || mat.file?.fileName || 'material',
                              getAuthToken()
                            ).catch((e) => setError(e.message))
                          }
                          className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 transition cursor-pointer"
                          title="Download File"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setEditingMaterial(mat);
                            setMatForm({
                              title: mat.title,
                              description: mat.description,
                              courseId: mat.course?._id || mat.course,
                              vtuModule: mat.vtuModule,
                              category: mat.category,
                              section: mat.section,
                              visibility: mat.visibility,
                            });
                            setShowMaterialModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteMaterial(mat._id, mat.title)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: ASSIGNMENTS & DEADLINES */}
      {/* ========================================================================= */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search assignments by title or code..."
                value={assignmentSearch}
                onChange={(e) => setAssignmentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="published">Published / Active</option>
                <option value="closed">Closed / Past Deadline</option>
                <option value="draft">Drafts</option>
              </select>
            </div>
          </div>

          {/* Assignments List */}
          {loadingAssignments ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Loading Assignments...</h3>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Assignments Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                Create and publish assignments to collect student homework and evaluate CIE marks.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAssignments.map((assign) => {
                const isPast = new Date() > new Date(assign.dueDate);
                const stats = assign.stats || { totalSubmitted: 0, gradedCount: 0, lateCount: 0 };

                return (
                  <div
                    key={assign._id}
                    className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:shadow-sm transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-800">
                          {assign.course?.code}
                        </span>
                        <span className="text-2xs text-slate-500 font-semibold">
                          {assign.course?.name}
                        </span>
                        {isPast ? (
                          <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            Deadline Closed
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-indigo-50 text-indigo-700">
                          Max Marks: {assign.maxMarks}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{assign.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                        {assign.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 mt-3 text-2xs text-slate-500 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Due: {new Date(assign.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>

                        {assign.attachments && assign.attachments.length > 0 && (
                          <div className="flex items-center gap-1 text-slate-600">
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>{assign.attachments.length} attachment(s)</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Submission Analytics Pill & Action Controls */}
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-3 shrink-0">
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center min-w-[130px]">
                        <div className="text-base font-black text-slate-900">
                          {stats.totalSubmitted}
                        </div>
                        <div className="text-3xs font-bold text-slate-500 uppercase mt-0.5">
                          Submissions ({stats.gradedCount} Graded)
                        </div>
                        {stats.lateCount > 0 && (
                          <div className="text-3xs font-bold text-amber-600 mt-0.5">
                            {stats.lateCount} Late
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <button
                          onClick={() => openSubmissionsScrutiny(assign)}
                          className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Review Submissions</span>
                        </button>

                        <button
                          onClick={() => handleDeleteAssignment(assign._id, assign.title)}
                          className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                          title="Delete Assignment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SUBMISSION SCRUTINY & INLINE GRADING PANEL */}
      {/* ========================================================================= */}
      {activeTab === 'scrutiny' && selectedAssignment && (
        <div className="space-y-4">
          {/* Assignment Header Card */}
          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-6 text-white shadow-md">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 text-2xs font-extrabold uppercase rounded-full bg-white/10 text-white">
                {selectedAssignment.course?.code} — Submission Evaluation
              </span>
              <button
                onClick={() => setActiveTab('assignments')}
                className="text-white/80 hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                &larr; Back to List
              </button>
            </div>

            <h3 className="text-lg font-bold mt-2">{selectedAssignment.title}</h3>
            <p className="text-xs text-slate-300 mt-1">{selectedAssignment.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-white/10 text-xs">
              <div>
                <span className="text-slate-400 text-2xs block uppercase">Max Marks</span>
                <span className="font-bold text-white">{selectedAssignment.maxMarks} Marks</span>
              </div>
              <div>
                <span className="text-slate-400 text-2xs block uppercase">Due Date</span>
                <span className="font-bold text-white">
                  {new Date(selectedAssignment.dueDate).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-2xs block uppercase">Total Submissions</span>
                <span className="font-bold text-white">{submissions.length}</span>
              </div>
              <div>
                <span className="text-slate-400 text-2xs block uppercase">Evaluated</span>
                <span className="font-bold text-emerald-400">
                  {submissions.filter((s) => s.status === 'graded').length} / {submissions.length}
                </span>
              </div>
            </div>
          </div>

          {/* Submissions Filter & Search */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search student by name or USN..."
                value={submissionSearch}
                onChange={(e) => setSubmissionSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusSubFilter}
                onChange={(e) => setStatusSubFilter(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Submissions</option>
                <option value="submitted">Pending Evaluation</option>
                <option value="graded">Graded</option>
                <option value="late">Late Submissions</option>
              </select>
            </div>
          </div>

          {/* Submissions Table */}
          {loadingSubmissions ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Loading Student Submissions...</h3>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <UserCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Student Submissions Yet</h3>
              <p className="text-xs text-slate-500 mt-1">
                Students enrolled in this section have not submitted solutions yet.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-2xs tracking-wider">
                      <th className="py-3 px-4">Student Name & USN</th>
                      <th className="py-3 px-4">Submission Date</th>
                      <th className="py-3 px-4">Status & Timing</th>
                      <th className="py-3 px-4">Attached Solution</th>
                      <th className="py-3 px-4 text-center">Marks (/{selectedAssignment.maxMarks})</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredSubmissions.map((sub) => {
                      const isGradingCurrent = gradingSubId === sub._id;

                      return (
                        <React.Fragment key={sub._id}>
                          <tr className="hover:bg-slate-50/60 transition">
                            <td className="py-3.5 px-4 font-semibold text-slate-900">
                              <div>{sub.student?.name}</div>
                              <div className="text-3xs font-mono text-slate-500">
                                {sub.student?.collegeId}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-slate-600">
                              {new Date(sub.submittedAt).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5">
                                {sub.status === 'graded' ? (
                                  <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Graded
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    Pending Evaluation
                                  </span>
                                )}

                                {sub.isLate ? (
                                  <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                    Late
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    On-Time
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              {sub.files && sub.files.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadAuthenticatedFile(
                                      `/api/submissions/download/${sub.files[0].fileName}`,
                                      sub.files[0].originalName || sub.files[0].fileName || 'submission',
                                      getAuthToken()
                                    ).catch((e) => setError(e.message))
                                  }
                                  className="inline-flex items-center gap-1 text-2xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                  <span>{sub.files[0].originalName}</span>
                                </button>
                              ) : sub.textContent ? (
                                <span className="text-2xs text-slate-500 line-clamp-1 italic">
                                  Text response only
                                </span>
                              ) : (
                                <span className="text-slate-400 text-3xs">No files</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">
                              {sub.marksObtained !== null && sub.marksObtained !== undefined ? (
                                <span className="text-sm font-black text-emerald-600">
                                  {sub.marksObtained}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <button
                                onClick={() => {
                                  if (isGradingCurrent) {
                                    setGradingSubId(null);
                                  } else {
                                    setGradingSubId(sub._id);
                                    setGradeInput(sub.marksObtained !== null ? sub.marksObtained : '');
                                    setFeedbackInput(sub.feedback || '');
                                  }
                                }}
                                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition cursor-pointer"
                              >
                                {sub.status === 'graded' ? 'Edit Grade' : 'Grade'}
                              </button>
                            </td>
                          </tr>

                          {/* Inline Grading Drawer Row */}
                          {isGradingCurrent && (
                            <tr className="bg-indigo-50/40 border-b border-indigo-100">
                              <td colSpan="6" className="p-4">
                                <div className="bg-white rounded-xl p-4 border border-indigo-200 shadow-xs space-y-3">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h5 className="font-bold text-slate-800 text-xs">
                                      Evaluate: {sub.student?.name} ({sub.student?.collegeId})
                                    </h5>
                                    <span className="text-3xs font-semibold text-slate-500">
                                      Max Allowed: {selectedAssignment.maxMarks} Marks
                                    </span>
                                  </div>

                                  {sub.textContent && (
                                    <div className="p-2.5 bg-slate-50 rounded text-xs text-slate-700 border border-slate-200">
                                      <strong className="text-2xs uppercase text-slate-500 block mb-1">
                                        Student Notes:
                                      </strong>
                                      {sub.textContent}
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    <div>
                                      <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                                        Marks Obtained (0 - {selectedAssignment.maxMarks})
                                      </label>
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max={selectedAssignment.maxMarks}
                                        value={gradeInput}
                                        onChange={(e) => setGradeInput(e.target.value)}
                                        placeholder={`e.g. 9.5`}
                                        className="w-full px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                      />
                                    </div>

                                    <div className="md:col-span-2">
                                      <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                                        Feedback & Remarks for Student
                                      </label>
                                      <input
                                        type="text"
                                        value={feedbackInput}
                                        onChange={(e) => setFeedbackInput(e.target.value)}
                                        placeholder="e.g. Excellent 3NF decomposition and neat ER model."
                                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                      />
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => handleGradeSubmission(sub._id)}
                                        disabled={savingGrade}
                                        className="flex-1 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer shadow-xs disabled:opacity-50"
                                      >
                                        {savingGrade ? 'Saving...' : 'Save Grade'}
                                      </button>
                                      <button
                                        onClick={() => setGradingSubId(null)}
                                        className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 transition cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: UPLOAD / EDIT STUDY MATERIAL */}
      {/* ========================================================================= */}
      {showMaterialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingMaterial ? 'Edit Study Material' : 'Upload Study Material'}
              </h3>
              <button
                onClick={() => setShowMaterialModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleMaterialSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Material Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VTU Module 1 Notes: ER Modeling & Relational Algebra"
                  value={matForm.title}
                  onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Subject / Course *
                </label>
                <select
                  value={matForm.courseId}
                  onChange={(e) => setMatForm({ ...matForm, courseId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    VTU Module (1 to 5)
                  </label>
                  <select
                    value={matForm.vtuModule}
                    onChange={(e) => setMatForm({ ...matForm, vtuModule: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 cursor-pointer"
                  >
                    <option value="1">Module 1</option>
                    <option value="2">Module 2</option>
                    <option value="3">Module 3</option>
                    <option value="4">Module 4</option>
                    <option value="5">Module 5</option>
                    <option value="0">General / Full Syllabus</option>
                  </select>
                </div>

                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    Resource Category
                  </label>
                  <select
                    value={matForm.category}
                    onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 cursor-pointer"
                  >
                    <option value="lecture_notes">Lecture Notes</option>
                    <option value="lab_manual">Lab Manual</option>
                    <option value="question_bank">Question Bank</option>
                    <option value="model_paper">Model Paper</option>
                    <option value="syllabus">Syllabus Copy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Description / Topics Covered
                </label>
                <textarea
                  rows="2"
                  placeholder="Outline key topics and chapters covered in this material..."
                  value={matForm.description}
                  onChange={(e) => setMatForm({ ...matForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                ></textarea>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Attach Document (PDF, DOCX, PPTX, ZIP, Max 25 MB) {editingMaterial ? '(Optional to replace)' : '*'}
                </label>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.zip,.png,.jpg,.jpeg"
                  onChange={(e) => setMatFile(e.target.files[0] || null)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowMaterialModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingMaterial}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {uploadingMaterial ? 'Uploading...' : editingMaterial ? 'Save Changes' : 'Upload Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CREATE / EDIT ASSIGNMENT */}
      {/* ========================================================================= */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingAssignment ? 'Edit Assignment' : 'Create New Course Assignment'}
              </h3>
              <button
                onClick={() => setShowAssignModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignmentSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Assignment Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CIE Assignment 1: 3NF Relational Schema Design"
                  value={assignForm.title}
                  onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Course *
                </label>
                <select
                  value={assignForm.courseId}
                  onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={assignForm.dueDate}
                    onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    Due Time
                  </label>
                  <input
                    type="time"
                    value={assignForm.dueTime}
                    onChange={(e) => setAssignForm({ ...assignForm, dueTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    Maximum Marks (VTU CIE)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={assignForm.maxMarks}
                    onChange={(e) => setAssignForm({ ...assignForm, maxMarks: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={assignForm.category}
                    onChange={(e) => setAssignForm({ ...assignForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 cursor-pointer"
                  >
                    <option value="cie_assignment_1">CIE Assignment 1</option>
                    <option value="cie_assignment_2">CIE Assignment 2</option>
                    <option value="homework">Homework</option>
                    <option value="mini_project">Mini Project</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Instructions & Problem Statement *
                </label>
                <textarea
                  rows="3"
                  required
                  placeholder="Detail the questions, formatting guidelines, and evaluation rubrics..."
                  value={assignForm.description}
                  onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Attach Problem Sheet / Reference Files (Optional, Max 25 MB)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,.zip,.png,.jpg"
                  onChange={(e) => setAssignFiles(e.target.files)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="lateToggle"
                  checked={assignForm.allowLateSubmission}
                  onChange={(e) => setAssignForm({ ...assignForm, allowLateSubmission: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                />
                <label htmlFor="lateToggle" className="text-xs text-slate-700 font-semibold cursor-pointer">
                  Accept Late Submissions (Automatically flagged for grading penalty)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAssignment}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {savingAssignment ? 'Publishing...' : editingAssignment ? 'Save Changes' : 'Publish Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
