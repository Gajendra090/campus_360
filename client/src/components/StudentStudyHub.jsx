import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  BookOpen,
  FileText,
  Upload,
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
  Award,
  ChevronRight,
  X,
  FileCheck,
  Paperclip,
  Check,
  Send,
  AlertCircle,
  Tag,
  Sparkles,
} from 'lucide-react';

export const StudentStudyHub = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Sub-tabs: 'materials' | 'assignments' | 'submissions'
  const [activeTab, setActiveTab] = useState('materials');

  // Shared Data: Enrolled Courses
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [notification, setNotification] = useState(null);

  // -------------------------------------------------------------
  // Tab 1: Materials State
  // -------------------------------------------------------------
  const [materials, setMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [materialSearch, setMaterialSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // -------------------------------------------------------------
  // Tab 2: Assignments State
  // -------------------------------------------------------------
  const [assignments, setAssignments] = useState([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // -------------------------------------------------------------
  // Submission Modal State
  // -------------------------------------------------------------
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [textContent, setTextContent] = useState('');
  const [submissionFiles, setSubmissionFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Auto-dismiss notification after 5 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Initial load
  useEffect(() => {
    fetchEnrolledCourses();
  }, []);

  useEffect(() => {
    if (activeTab === 'materials') {
      fetchMaterials();
    } else {
      fetchAssignments();
    }
  }, [activeTab, selectedCourseId, moduleFilter, categoryFilter, statusFilter]);

  // 1. Fetch Student Enrolled Courses
  const fetchEnrolledCourses = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/courses?department=${user?.department || 'CSE'}&semester=${user?.semester || 5}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.data) {
        setCourses(data.data);
      }
    } catch (err) {
      console.error('Error fetching enrolled courses:', err);
    }
  };

  // 2. Fetch Study Materials
  const fetchMaterials = async () => {
    setLoadingMaterials(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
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

  // 3. Fetch Assignments (Backend enriches student submission details)
  const fetchAssignments = async () => {
    setLoadingAssignments(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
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

  // 4. Open Submit Modal
  const openSubmissionDialog = (assignment) => {
    setSelectedAssignment(assignment);
    const existing = assignment.mySubmission;
    setTextContent(existing ? existing.textContent || '' : '');
    setSubmissionFiles([]);
    setShowSubmitModal(true);
  };

  // 5. Submit Assignment Solution
  const handleSubmissionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAssignment) return;

    if (!textContent.trim() && submissionFiles.length === 0) {
      alert('Please provide written answer text or attach a solution file.');
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const formData = new FormData();
      formData.append('textContent', textContent.trim());

      if (submissionFiles && submissionFiles.length > 0) {
        for (let i = 0; i < submissionFiles.length; i++) {
          formData.append('files', submissionFiles[i]);
        }
      }

      const res = await fetch(`/api/submissions/${selectedAssignment._id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = await res.json();

      if (result.success) {
        setNotification({
          type: 'success',
          message: selectedAssignment.hasSubmitted
            ? 'Assignment solution updated successfully!'
            : 'Assignment submitted successfully!',
        });
        setShowSubmitModal(false);
        setSelectedAssignment(null);
        await fetchAssignments();
      } else {
        alert(result.message || 'Failed to submit assignment.');
      }
    } catch (err) {
      console.error('Error submitting assignment:', err);
      alert('Network error while uploading submission.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Materials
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

  // Filtered Assignments
  const filteredAssignments = useMemo(() => {
    if (!assignments) return [];
    return assignments.filter((a) => {
      const matchesSearch =
        !assignmentSearch.trim() ||
        a.title.toLowerCase().includes(assignmentSearch.toLowerCase()) ||
        a.course?.code?.toLowerCase().includes(assignmentSearch.toLowerCase());

      if (!matchesSearch) return false;

      if (statusFilter === 'pending') return !a.hasSubmitted;
      if (statusFilter === 'submitted') return a.hasSubmitted && !a.isGraded;
      if (statusFilter === 'graded') return a.isGraded;

      return true;
    });
  }, [assignments, assignmentSearch, statusFilter]);

  // Submissions list (Assignments where student has submitted)
  const submittedAssignments = useMemo(() => {
    return assignments.filter((a) => a.hasSubmitted && a.mySubmission);
  }, [assignments]);

  // Helper: Format Countdown / Deadline Status
  const getDeadlineBadge = (dueDateStr, hasSubmitted) => {
    const due = new Date(dueDateStr);
    const now = new Date();
    const diffMs = due - now;

    if (diffMs < 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
          Deadline Closed
        </span>
      );
    }

    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 24) {
      return (
        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
          Due in {diffHours} hours
        </span>
      );
    }

    if (diffDays <= 2) {
      return (
        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
          Due in {diffDays} {diffDays === 1 ? 'day' : 'days'}
        </span>
      );
    }

    return (
      <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
        Due in {diffDays} days
      </span>
    );
  };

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
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-800">
                  Student Academic Hub & Coursework
                </h2>
                <span className="px-2.5 py-0.5 text-2xs font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Semester {user?.semester || 5} '{user?.section || 'A'}'
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Access official VTU lecture notes (Modules 1–5), track assignment deadlines, and view graded coursework.
              </p>
            </div>
          </div>

          {/* Quick Enrolled Subject Filter */}
          <div className="flex items-center gap-2 w-full md:w-auto text-xs">
            <span className="font-bold text-slate-500 uppercase text-2xs">Subject:</span>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer bg-white"
            >
              <option value="ALL">All Enrolled Subjects</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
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
            <span>Study Materials & Notes ({materials.length})</span>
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
            <span>My Assignments & Deadlines ({assignments.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'submissions'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>My Submissions & Grades ({submittedAssignments.length})</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: STUDY MATERIALS HUB */}
      {/* ========================================================================= */}
      {activeTab === 'materials' && (
        <div className="space-y-4">
          {/* Search & Module Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search notes by title, topic, or subject..."
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All VTU Modules (1 to 5)</option>
                <option value="1">VTU Module 1</option>
                <option value="2">VTU Module 2</option>
                <option value="3">VTU Module 3</option>
                <option value="4">VTU Module 4</option>
                <option value="5">VTU Module 5</option>
                <option value="0">General / Question Bank</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Formats</option>
                <option value="lecture_notes">Lecture Notes</option>
                <option value="lab_manual">Lab Manuals</option>
                <option value="question_bank">Question Banks</option>
              </select>
            </div>
          </div>

          {/* Materials Grid */}
          {loadingMaterials ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Loading Study Materials...</h3>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Study Materials Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                Faculty has not published notes matching this filter yet.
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
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-700">
                        {mat.course?.code}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {mat.vtuModule > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Module {mat.vtuModule}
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
                      {mat.description || 'Verified VTU course notes and question bank.'}
                    </p>

                    <div className="mt-3 text-3xs text-slate-400 font-semibold flex items-center gap-1">
                      <span>Uploaded by:</span>
                      <span className="text-slate-600 font-bold">{mat.uploadedBy?.name || 'Faculty'}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-3xs text-slate-400 font-semibold">
                      {(mat.file?.fileSize / 1024 / 1024).toFixed(2)} MB • PDF
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        downloadAuthenticatedFile(
                          `/api/materials/download/${mat.file?.fileName}`,
                          mat.file?.originalName || mat.file?.fileName || 'material',
                          getAuthToken()
                        ).catch((e) => setError(e.message))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MY ASSIGNMENTS & DEADLINES */}
      {/* ========================================================================= */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {/* Search & Status Filter */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search assignments..."
                value={assignmentSearch}
                onChange={(e) => setAssignmentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Assignments</option>
                <option value="pending">Pending Submission</option>
                <option value="submitted">Submitted (Awaiting Grade)</option>
                <option value="graded">Graded / Scored</option>
              </select>
            </div>
          </div>

          {/* Assignments List */}
          {loadingAssignments ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Loading Assignments...</h3>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <FileCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Assignments Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                You are all caught up on your coursework assignments!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAssignments.map((assign) => {
                const isPast = new Date() > new Date(assign.dueDate);
                const hasSub = assign.hasSubmitted;
                const isGraded = assign.isGraded;
                const sub = assign.mySubmission;

                return (
                  <div
                    key={assign._id}
                    className={`bg-white rounded-xl border p-5 shadow-2xs hover:shadow-sm transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isGraded
                        ? 'border-emerald-200 bg-emerald-50/10'
                        : hasSub
                        ? 'border-blue-200'
                        : isPast
                        ? 'border-rose-200 bg-rose-50/10'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-800">
                          {assign.course?.code}
                        </span>

                        {getDeadlineBadge(assign.dueDate, hasSub)}

                        <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-indigo-50 text-indigo-700">
                          Max: {assign.maxMarks} Marks
                        </span>

                        {/* Submission status badge */}
                        {isGraded ? (
                          <span className="px-2.5 py-0.5 rounded-full text-3xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                            Graded: {sub?.marksObtained} / {assign.maxMarks}
                          </span>
                        ) : hasSub ? (
                          <span className="px-2.5 py-0.5 rounded-full text-3xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
                            Submitted ({sub?.isLate ? 'Late' : 'On-Time'})
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-3xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            Pending Submission
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{assign.title}</h4>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                        {assign.description}
                      </p>

                      {/* Attachments / Due details */}
                      <div className="flex flex-wrap items-center gap-4 mt-3 text-2xs text-slate-500 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          <span>
                            Due: {new Date(assign.dueDate).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        {assign.attachments && assign.attachments.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthenticatedFile(
                                `/api/assignments/download/${assign.attachments[0].fileName}`,
                                assign.attachments[0].originalName || assign.attachments[0].fileName || 'assignment',
                                getAuthToken()
                              ).catch((e) => setError(e.message))
                            }
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>Download Questions Sheet</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="shrink-0 flex items-center gap-2">
                      {isGraded ? (
                        <button
                          onClick={() => setActiveTab('submissions')}
                          className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer shadow-xs"
                        >
                          View Feedback & Score &rarr;
                        </button>
                      ) : hasSub ? (
                        <button
                          onClick={() => openSubmissionDialog(assign)}
                          className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition cursor-pointer"
                        >
                          Update Submission
                        </button>
                      ) : isPast && !assign.allowLateSubmission ? (
                        <button
                          disabled
                          className="px-4 py-2 text-xs font-bold rounded-lg bg-slate-100 text-slate-400 cursor-not-allowed"
                        >
                          Submissions Closed
                        </button>
                      ) : (
                        <button
                          onClick={() => openSubmissionDialog(assign)}
                          className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition cursor-pointer shadow-xs"
                        >
                          Submit Solution &rarr;
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: MY SUBMISSIONS, GRADES & FEEDBACK */}
      {/* ========================================================================= */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-800">
              Evaluated Homework & CIE Assignment Submissions
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review your submitted files, marks awarded by faculty, and qualitative feedback.
            </p>
          </div>

          {submittedAssignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">No Submissions Recorded</h3>
              <p className="text-xs text-slate-500 mt-1">
                You have not submitted any assignments yet. Switch to the "Assignments" tab to submit your coursework.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {submittedAssignments.map((assign) => {
                const sub = assign.mySubmission;
                const isGraded = sub?.status === 'graded';

                return (
                  <div
                    key={assign._id}
                    className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between"
                  >
                    <div>
                      {/* Course & Status Header */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-800">
                          {assign.course?.code}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {isGraded ? (
                            <span className="px-2.5 py-0.5 rounded-full text-3xs font-black bg-emerald-50 text-emerald-800 border border-emerald-200">
                              Graded
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-3xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              Pending Evaluation
                            </span>
                          )}

                          {sub?.isLate && (
                            <span className="px-2 py-0.5 rounded-full text-3xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              Late Submission
                            </span>
                          )}
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{assign.title}</h4>

                      {/* Marks Scorecard Display */}
                      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <div>
                          <div className="text-3xs font-bold text-slate-500 uppercase">
                            Marks Awarded
                          </div>
                          {isGraded ? (
                            <div className="text-xl font-black text-emerald-600">
                              {sub.marksObtained}
                              <span className="text-xs text-slate-500 font-semibold">
                                {' '}/ {assign.maxMarks}
                              </span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-400 font-semibold italic mt-0.5">
                              Awaiting Faculty Review
                            </div>
                          )}
                        </div>

                        {isGraded && (
                          <div className="text-right text-3xs text-slate-400 font-semibold">
                            <div>Evaluated by: {sub.gradedBy?.name || 'Course Instructor'}</div>
                            <div>
                              {new Date(sub.gradedAt).toLocaleDateString('en-IN')}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Faculty Feedback Section */}
                      {sub.feedback && (
                        <div className="mt-3 p-3 rounded-xl bg-indigo-50/50 border border-indigo-100">
                          <div className="text-2xs font-bold text-indigo-900 uppercase flex items-center gap-1 mb-1">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Faculty Feedback & Guidance</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed italic">
                            "{sub.feedback}"
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Submitted Files & Timestamp */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-2xs text-slate-500">
                      <div>
                        Submitted on{' '}
                        {new Date(sub.submittedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>

                      {sub.files && sub.files.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadAuthenticatedFile(
                              `/api/submissions/download/${sub.files[0].fileName}`,
                              sub.files[0].originalName || sub.files[0].fileName || 'submission',
                              getAuthToken()
                            ).catch((e) => setError(e.message))
                          }
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>Download My File</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: SUBMIT ASSIGNMENT */}
      {/* ========================================================================= */}
      {showSubmitModal && selectedAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-3xs font-extrabold uppercase text-slate-500">
                  {selectedAssignment.course?.code}
                </span>
                <h3 className="text-base font-bold text-slate-800">
                  {selectedAssignment.hasSubmitted ? 'Update Assignment Submission' : 'Submit Assignment Solution'}
                </h3>
              </div>
              <button
                onClick={() => setShowSubmitModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Assignment Summary Box */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <div className="font-bold text-slate-900">{selectedAssignment.title}</div>
              <div className="text-slate-500 text-2xs line-clamp-2">{selectedAssignment.description}</div>
              <div className="flex items-center justify-between pt-1 font-semibold text-2xs text-slate-600">
                <span>Maximum Marks: {selectedAssignment.maxMarks}</span>
                <span>Due: {new Date(selectedAssignment.dueDate).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Late Submission Warning Notice */}
            {new Date() > new Date(selectedAssignment.dueDate) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <strong>Late Submission Notice:</strong> The official deadline has passed. This submission will be marked as late.
                </div>
              </div>
            )}

            <form onSubmit={handleSubmissionSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Upload Solution Document (PDF, DOCX, ZIP, PNG, Max 25 MB)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,.zip,.png,.jpg"
                  onChange={(e) => setSubmissionFiles(e.target.files)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-600 uppercase mb-1">
                  Written Response / Explanation / Remarks
                </label>
                <textarea
                  rows="4"
                  placeholder="Enter your written answer, SQL code snippets, or notes for the instructor..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>{selectedAssignment.hasSubmitted ? 'Update Solution' : 'Submit Homework'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
