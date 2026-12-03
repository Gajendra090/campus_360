import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  Megaphone,
  Pin,
  AlertTriangle,
  FileText,
  CheckCircle,
  Calendar,
  Clock,
  Download,
  Eye,
  Edit2,
  Trash2,
  Plus,
  Search,
  Filter,
  X,
  Upload,
  Users,
  Building2,
  ShieldAlert,
  Paperclip,
  Archive,
  RefreshCw,
  Send,
  AlertCircle,
  Tag,
  ShieldCheck,
  History,
} from 'lucide-react';

export const NoticeManagement = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const isAdmin = user?.role === 'admin';
  const isHod = user?.role === 'hod';

  // Notices List State
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState(isHod ? user?.department : 'ALL');

  // Modal States
  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentNoticeId, setCurrentNoticeId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Preview Modal State
  const [previewNotice, setPreviewNotice] = useState(null);

  // Delete Confirmation Modal State
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Publisher Audit Trail Modal State
  const [auditModalNotice, setAuditModalNotice] = useState(null);
  const [auditTrailData, setAuditTrailData] = useState(null);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const openAuditModal = async (notice) => {
    setAuditModalNotice(notice);
    setLoadingAudit(true);
    setAuditTrailData(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/notices/${notice._id}/audit-trail`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAuditTrailData(data.data);
      }
    } catch (err) {
      console.error('Error fetching audit trail:', err);
    } finally {
      setLoadingAudit(false);
    }
  };

  // Form State
  const initialFormState = {
    title: '',
    content: '',
    category: 'general',
    priority: 'normal',
    isPinned: false,
    targetRoles: ['all'],
    targetDepartments: isHod ? [user?.department] : ['ALL'],
    targetSemesters: [],
    targetSections: ['ALL'],
    effectiveDate: new Date().toISOString().split('T')[0],
    expiresAt: '',
    status: 'published',
  };
  const [formData, setFormData] = useState(initialFormState);
  const [selectedFiles, setSelectedFiles] = useState([]);

  // Auto-dismiss notification banner
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Initial fetch and reload on filter changes
  useEffect(() => {
    fetchNotices();
  }, [statusFilter, categoryFilter, priorityFilter, deptFilter]);

  // 1. Fetch Notices from Backend
  const fetchNotices = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
        ...(deptFilter !== 'ALL' ? { department: deptFilter } : {}),
      });

      const res = await fetch(`/api/notices?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotices(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching notices:', err);
      setNotification({ type: 'error', message: 'Failed to retrieve notices repository.' });
    } finally {
      setLoading(false);
    }
  };

  // 2. Open Create Notice Modal
  const openCreateModal = () => {
    setIsEditing(false);
    setCurrentNoticeId(null);
    setFormData({
      ...initialFormState,
      targetDepartments: isHod ? [user?.department] : ['ALL'],
    });
    setSelectedFiles([]);
    setShowFormModal(true);
  };

  // 3. Open Edit Notice Modal
  const openEditModal = (notice) => {
    setIsEditing(true);
    setCurrentNoticeId(notice._id);
    setFormData({
      title: notice.title || '',
      content: notice.content || '',
      category: notice.category || 'general',
      priority: notice.priority || 'normal',
      isPinned: notice.isPinned || false,
      targetRoles: notice.targetRoles || ['all'],
      targetDepartments: notice.targetDepartments || ['ALL'],
      targetSemesters: notice.targetSemesters || [],
      targetSections: notice.targetSections || ['ALL'],
      effectiveDate: notice.effectiveDate
        ? new Date(notice.effectiveDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      expiresAt: notice.expiresAt
        ? new Date(notice.expiresAt).toISOString().split('T')[0]
        : '',
      status: notice.status || 'published',
    });
    setSelectedFiles([]);
    setShowFormModal(true);
  };

  // 4. Handle Form Submit (Create or Update)
  const handleFormSubmit = async (statusOverride = null) => {
    if (!formData.title.trim() || !formData.content.trim()) {
      alert('Please provide both a notice title and announcement content.');
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const payload = new FormData();
      payload.append('title', formData.title.trim());
      payload.append('content', formData.content.trim());
      payload.append('category', formData.category);
      payload.append('priority', formData.priority);
      payload.append('isPinned', formData.isPinned);
      payload.append('status', statusOverride || formData.status);
      payload.append('effectiveDate', formData.effectiveDate);
      if (formData.expiresAt) {
        payload.append('expiresAt', formData.expiresAt);
      }

      // Arrays formatting
      payload.append('targetRoles', formData.targetRoles.join(','));
      payload.append('targetDepartments', formData.targetDepartments.join(','));
      if (formData.targetSemesters.length > 0) {
        payload.append('targetSemesters', formData.targetSemesters.join(','));
      }
      payload.append('targetSections', formData.targetSections.join(','));

      // Attachments
      if (selectedFiles && selectedFiles.length > 0) {
        for (let i = 0; i < selectedFiles.length; i++) {
          payload.append('files', selectedFiles[i]);
        }
      }

      const url = isEditing ? `/api/notices/${currentNoticeId}` : '/api/notices';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: payload,
      });

      const data = await res.json();
      if (data.success) {
        setNotification({
          type: 'success',
          message: isEditing
            ? 'Notice updated successfully.'
            : statusOverride === 'published' || formData.status === 'published'
            ? 'Circular published and in-app alerts broadcast to targeted audience.'
            : 'Circular saved as draft.',
        });
        setShowFormModal(false);
        fetchNotices();
      } else {
        alert(data.message || 'Failed to save notice.');
      }
    } catch (err) {
      console.error('Error saving notice:', err);
      alert('Network error while saving notice.');
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Handle Archive Action
  const handleArchive = async (noticeId) => {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/notices/${noticeId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'archived' }),
      });
      const data = await res.json();
      if (data.success) {
        setNotification({ type: 'success', message: 'Notice moved to archives.' });
        fetchNotices();
      }
    } catch (err) {
      console.error('Error archiving notice:', err);
    }
  };

  // 6. Handle Delete Notice
  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/notices/${deleteConfirmId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotification({ type: 'success', message: 'Notice and attached circulars deleted.' });
        setDeleteConfirmId(null);
        fetchNotices();
      } else {
        alert(data.message || 'Failed to delete notice.');
      }
    } catch (err) {
      console.error('Error deleting notice:', err);
    }
  };

  // Filtered notices for display
  const filteredNotices = useMemo(() => {
    if (!notices) return [];
    if (!searchTerm.trim()) return notices;
    const q = searchTerm.toLowerCase();
    return notices.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.publishedBy?.name?.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [notices, searchTerm]);

  // Urgent and Pinned Banners
  const urgentPinnedNotices = useMemo(() => {
    return notices.filter((n) => n.status === 'published' && (n.isPinned || n.priority === 'urgent'));
  }, [notices]);

  // Semester toggle handler
  const toggleSemester = (sem) => {
    setFormData((prev) => {
      const exists = prev.targetSemesters.includes(sem);
      const updated = exists
        ? prev.targetSemesters.filter((s) => s !== sem)
        : [...prev.targetSemesters, sem];
      return { ...prev, targetSemesters: updated.sort() };
    });
  };

  // Department toggle handler (Admin only)
  const toggleDepartment = (dept) => {
    setFormData((prev) => {
      if (dept === 'ALL') {
        return { ...prev, targetDepartments: ['ALL'] };
      }
      let current = prev.targetDepartments.filter((d) => d !== 'ALL');
      if (current.includes(dept)) {
        current = current.filter((d) => d !== dept);
      } else {
        current = [...current, dept];
      }
      return { ...prev, targetDepartments: current.length === 0 ? ['ALL'] : current };
    });
  };

  return (
    <div className="space-y-6">
      {/* Notification Toast */}
      {notification && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between ${
            notification.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            ) : (
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-wider mb-1">
            <Megaphone className="w-4 h-4 text-emerald-400" />
            <span>Module 8: Notice Board & College Communication System</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            Official Circulars & Notification Control
          </h1>
          <p className="text-indigo-200 text-xs sm:text-sm mt-1 max-w-2xl">
            {isAdmin
              ? 'Publish college-wide circulars, manage audience targeting, broadcast emergency notifications, and inspect publication lifecycle for SDIT Mangalore.'
              : `Publish departmental circulars, lab notifications, and review student announcements for Department of ${user?.department}.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchNotices}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition cursor-pointer backdrop-blur-xs border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>New Circular</span>
          </button>
        </div>
      </div>

      {/* Urgent Alert Banner Carousel (If any urgent/pinned active notices exist) */}
      {urgentPinnedNotices.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
            <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Pinned & Urgent Circulars ({urgentPinnedNotices.length})</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {urgentPinnedNotices.slice(0, 2).map((notice) => (
              <div
                key={notice._id}
                onClick={() => setPreviewNotice(notice)}
                className={`p-4 rounded-xl border transition cursor-pointer shadow-2xs hover:shadow-xs ${
                  notice.priority === 'urgent'
                    ? 'bg-rose-50/90 border-rose-300 hover:border-rose-400'
                    : 'bg-amber-50/90 border-amber-300 hover:border-amber-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    {notice.isPinned && (
                      <span className="p-1 rounded bg-amber-200 text-amber-800 text-3xs font-black uppercase flex items-center gap-0.5">
                        <Pin className="w-2.5 h-2.5 fill-current" /> Pinned
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-3xs font-extrabold uppercase ${
                        notice.priority === 'urgent'
                          ? 'bg-rose-200 text-rose-900'
                          : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {notice.priority}
                    </span>
                    <span className="text-3xs font-bold text-slate-600 uppercase">
                      {notice.category.replace('_', ' ')}
                    </span>
                  </div>

                  <span className="text-3xs text-slate-500 font-medium">
                    {new Date(notice.publishedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{notice.title}</h3>
                <p className="text-xs text-slate-600 line-clamp-2 mt-1">{notice.content}</p>

                <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-3xs text-slate-500 font-semibold">
                  <span>By: {notice.publishedBy?.name}</span>
                  <span className="text-blue-600 font-bold hover:underline">Read Full Circular &rarr;</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-center">
          {/* Search Input */}
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search circulars by headline, body, publisher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              <option value="academic">Academic</option>
              <option value="examination">Examination</option>
              <option value="event">Event & Fest</option>
              <option value="urgent_alert">Urgent Alerts</option>
              <option value="administrative">Administrative</option>
              <option value="general">General</option>
            </select>
          </div>

          {/* Department Filter (Admin) or Locked Badge (HOD) */}
          <div>
            <label className="block text-3xs font-bold text-slate-500 uppercase tracking-wider mb-1">
              Department
            </label>
            {isAdmin ? (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 cursor-pointer"
              >
                <option value="ALL">College-Wide (ALL)</option>
                <option value="CSE">Computer Science (CSE)</option>
                <option value="ISE">Info Science (ISE)</option>
                <option value="AIML">AI & ML (AIML)</option>
                <option value="ECE">Electronics (ECE)</option>
                <option value="ME">Mechanical (ME)</option>
                <option value="CIVIL">Civil (CIVIL)</option>
              </select>
            ) : (
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
                {user?.department} (Locked)
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notices Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="text-xs font-bold text-slate-700">
            Total {filteredNotices.length} Notice(s) Found
          </div>
          <div className="flex items-center gap-2 text-3xs font-semibold text-slate-500">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span> Published
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 ml-2"></span> Draft
            <span className="inline-block w-2 h-2 rounded-full bg-slate-400 ml-2"></span> Archived
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
            <h3 className="text-xs font-bold text-slate-600">Loading Official Circulars...</h3>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 text-3xs font-bold text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Headline & Category</th>
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Target Audience</th>
                  <th className="py-2.5 px-4">Publisher</th>
                  <th className="py-2.5 px-4">Date & Status</th>
                  <th className="py-2.5 px-4 text-center">Attachments</th>
                  <th className="py-2.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNotices.length > 0 ? (
                  filteredNotices.map((notice) => (
                    <tr key={notice._id} className="hover:bg-slate-50/80 transition">
                      {/* Title & Category */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          {notice.isPinned && (
                            <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                          <span
                            onClick={() => setPreviewNotice(notice)}
                            className="font-bold text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-1"
                          >
                            {notice.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-3xs">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-slate-600 uppercase">
                            {notice.category.replace('_', ' ')}
                          </span>
                          <span className="text-slate-400">
                            {notice.viewsCount || 0} view(s)
                          </span>
                        </div>
                      </td>

                      {/* Priority Tag */}
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-3xs font-extrabold uppercase ${
                            notice.priority === 'urgent'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : notice.priority === 'high'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {notice.priority}
                        </span>
                      </td>

                      {/* Audience Scoping */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 text-3xs">
                          Roles: {notice.targetRoles?.join(', ').toUpperCase()}
                        </div>
                        <div className="text-3xs text-slate-500 mt-0.5">
                          Depts: {notice.targetDepartments?.join(', ')}
                          {notice.targetSemesters?.length > 0 && ` • Sem ${notice.targetSemesters.join(', ')}`}
                        </div>
                      </td>

                      {/* Publisher */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{notice.publishedBy?.name}</div>
                        <div className="text-3xs text-slate-400 capitalize">
                          {notice.publishedBy?.role} • {notice.publishedBy?.department}
                        </div>
                      </td>

                      {/* Dates & Status */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">
                          {new Date(notice.publishedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="mt-0.5">
                          {notice.status === 'published' ? (
                            <span className="inline-flex items-center gap-1 text-3xs font-bold text-emerald-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Published
                            </span>
                          ) : notice.status === 'draft' ? (
                            <span className="inline-flex items-center gap-1 text-3xs font-bold text-amber-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Draft
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-3xs font-bold text-slate-500">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span> Archived
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Attachments */}
                      <td className="py-3 px-4 text-center">
                        {notice.attachments && notice.attachments.length > 0 ? (
                          <div className="inline-flex items-center gap-1 text-3xs font-bold px-2 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            <Paperclip className="w-3 h-3" />
                            <span>{notice.attachments.length} file(s)</span>
                          </div>
                        ) : (
                          <span className="text-3xs text-slate-400 font-medium">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            title="Preview Notice"
                            onClick={() => setPreviewNotice(notice)}
                            className="p-1.5 rounded hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {(isAdmin || isHod) && (
                            <button
                              title="Audit Trail & Scrutiny"
                              onClick={() => openAuditModal(notice)}
                              className="p-1.5 rounded hover:bg-purple-100 text-purple-700 transition cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {(isAdmin || notice.publishedBy?._id === user?._id) && (
                            <>
                              <button
                                title="Edit Notice"
                                onClick={() => openEditModal(notice)}
                                className="p-1.5 rounded hover:bg-slate-200 text-blue-600 transition cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {notice.status === 'published' && (
                                <button
                                  title="Archive Notice"
                                  onClick={() => handleArchive(notice._id)}
                                  className="p-1.5 rounded hover:bg-slate-200 text-amber-600 transition cursor-pointer"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                title="Delete Notice"
                                onClick={() => setDeleteConfirmId(notice._id)}
                                className="p-1.5 rounded hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-slate-400 font-medium">
                      No notices found matching the selected filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* CREATE / EDIT NOTICE MODAL */}
      {/* ========================================================================= */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isEditing ? 'Edit Official Circular' : 'Compose New College Circular'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Publish announcement with audience scoping, attachment upload, and in-app bell broadcasting.
                </p>
              </div>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleFormSubmit();
              }}
              className="space-y-4"
            >
              {/* Title Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Circular Headline / Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VTU Belagavi Odd Semester Theory Examination Schedule"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Category, Priority & Pinning Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="academic">Academic</option>
                    <option value="examination">Examination</option>
                    <option value="event">Event & Fest</option>
                    <option value="urgent_alert">Urgent Alert</option>
                    <option value="administrative">Administrative</option>
                    <option value="general">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Priority Level
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="flex items-center pt-6">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isPinned}
                      onChange={(e) => setFormData({ ...formData, isPinned: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                    />
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                      <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      Pin to Top of Boards
                    </span>
                  </label>
                </div>
              </div>

              {/* Announcement Body */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Circular Content / Announcement Body *
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="Enter detailed notification instructions, schedules, eligibility, or guidelines..."
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full text-xs font-normal p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans"
                />
              </div>

              {/* Audience Targeting Matrix */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Audience Targeting Matrix</span>
                </div>

                {/* Target Roles */}
                <div>
                  <label className="block text-3xs font-bold text-slate-500 uppercase mb-1">
                    Target Roles
                  </label>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {['all', 'student', 'faculty', 'hod'].map((role) => (
                      <label key={role} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.targetRoles.includes(role)}
                          onChange={() => {
                            if (role === 'all') {
                              setFormData({ ...formData, targetRoles: ['all'] });
                            } else {
                              let next = formData.targetRoles.filter((r) => r !== 'all');
                              if (next.includes(role)) {
                                next = next.filter((r) => r !== role);
                              } else {
                                next.push(role);
                              }
                              setFormData({
                                ...formData,
                                targetRoles: next.length === 0 ? ['all'] : next,
                              });
                            }
                          }}
                          className="w-3.5 h-3.5 text-blue-600 rounded border-slate-300"
                        />
                        <span className="font-semibold text-slate-700 capitalize">{role}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Target Departments */}
                <div>
                  <label className="block text-3xs font-bold text-slate-500 uppercase mb-1">
                    Target Departments
                  </label>
                  {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {['ALL', 'CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA'].map(
                        (dept) => (
                          <button
                            type="button"
                            key={dept}
                            onClick={() => toggleDepartment(dept)}
                            className={`px-2.5 py-1 rounded text-3xs font-bold transition cursor-pointer ${
                              formData.targetDepartments.includes(dept)
                                ? 'bg-blue-600 text-white'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {dept}
                          </button>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="text-xs font-bold text-slate-700 px-3 py-1.5 rounded bg-slate-200/70 inline-block">
                      {user?.department} (HOD Scoped)
                    </div>
                  )}
                </div>

                {/* Target Semesters (1-8) */}
                <div>
                  <label className="block text-3xs font-bold text-slate-500 uppercase mb-1">
                    Target Semesters (Leave unselected for all semesters)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <button
                        type="button"
                        key={sem}
                        onClick={() => toggleSemester(sem)}
                        className={`w-7 h-7 rounded text-xs font-bold transition cursor-pointer ${
                          formData.targetSemesters.includes(sem)
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {sem}
                      </button>
                    ))}
                    {formData.targetSemesters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, targetSemesters: [] })}
                        className="text-3xs font-bold text-rose-600 hover:underline ml-2"
                      >
                        Reset to All
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Dates & Expiration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Effective Date
                  </label>
                  <input
                    type="date"
                    value={formData.effectiveDate}
                    onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Expiration Date (Auto-Archival)
                  </label>
                  <input
                    type="date"
                    value={formData.expiresAt}
                    onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>

              {/* File Attachment Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Upload Official Signed PDF Circular / Event Poster (≤ 25 MB)
                </label>
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center hover:border-blue-400 transition bg-slate-50/50">
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.docx"
                    onChange={(e) => setSelectedFiles(Array.from(e.target.files))}
                    className="hidden"
                    id="notice-file-input"
                  />
                  <label htmlFor="notice-file-input" className="cursor-pointer block">
                    <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                    <span className="text-xs font-bold text-blue-600 hover:underline">
                      Click to choose files
                    </span>{' '}
                    <span className="text-xs text-slate-500">or drag & drop</span>
                    <p className="text-3xs text-slate-400 mt-0.5">
                      PDF, DOCX, PNG, JPG supported up to 25 MB
                    </p>
                  </label>
                </div>

                {selectedFiles.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {selectedFiles.map((f, i) => (
                      <div
                        key={i}
                        className="text-3xs font-semibold text-slate-700 bg-blue-50 px-2.5 py-1 rounded flex items-center justify-between"
                      >
                        <span className="truncate">{f.name} ({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFiles(selectedFiles.filter((_, idx) => idx !== i))
                          }
                          className="text-rose-600 hover:text-rose-800 ml-2"
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFormSubmit('draft')}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Save as Draft
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFormSubmit('published')}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Broadcasting...' : 'Publish & Broadcast Alert'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* NOTICE PREVIEW MODAL */}
      {/* ========================================================================= */}
      {previewNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
            {/* College Circular Header */}
            <div className="border-b-2 border-slate-800 pb-3 text-center">
              <div className="text-3xs font-extrabold uppercase tracking-widest text-slate-500">
                SHREE DEVI INSTITUTE OF TECHNOLOGY (SDIT), MANGALORE
              </div>
              <h2 className="text-base font-black text-slate-900 uppercase mt-0.5 tracking-tight">
                OFFICIAL COLLEGE CIRCULAR
              </h2>
              <div className="text-3xs font-semibold text-slate-500 mt-0.5">
                Ref: SDIT/CIR/{new Date(previewNotice.publishedAt).getFullYear()}/
                {previewNotice._id.slice(-6).toUpperCase()}
              </div>
            </div>

            {/* Circular Title & Meta */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {previewNotice.isPinned && (
                  <span className="p-1 rounded bg-amber-200 text-amber-900 text-3xs font-bold uppercase flex items-center gap-0.5">
                    <Pin className="w-2.5 h-2.5 fill-current" /> Pinned
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded text-3xs font-extrabold uppercase ${
                    previewNotice.priority === 'urgent'
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {previewNotice.priority}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-3xs font-bold uppercase">
                  {previewNotice.category.replace('_', ' ')}
                </span>
              </div>

              <h1 className="text-lg font-black text-slate-900">{previewNotice.title}</h1>
              <div className="text-3xs text-slate-500 flex items-center gap-3">
                <span>Published: {new Date(previewNotice.publishedAt).toLocaleString('en-IN')}</span>
                <span>By: {previewNotice.publishedBy?.name} ({previewNotice.publishedBy?.role})</span>
              </div>
            </div>

            {/* Circular Body */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-normal text-slate-800 leading-relaxed whitespace-pre-wrap">
              {previewNotice.content}
            </div>

            {/* Attachments Section */}
            {previewNotice.attachments && previewNotice.attachments.length > 0 && (
              <div className="space-y-2">
                <span className="text-3xs font-bold text-slate-500 uppercase tracking-wider block">
                  Official Attachments ({previewNotice.attachments.length})
                </span>
                <div className="space-y-1.5">
                  {previewNotice.attachments.map((att, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <div>
                          <div className="text-xs font-bold text-slate-800">{att.originalName}</div>
                          <div className="text-3xs text-slate-400">
                            {(att.fileSize / 1024 / 1024).toFixed(2)} MB • PDF
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          downloadAuthenticatedFile(
                            `/api/notices/download/${att.fileName}`,
                            att.originalName || att.fileName || 'notice-attachment',
                            getAuthToken()
                          ).catch((e) => setError(e.message))
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setPreviewNotice(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION DIALOG */}
      {/* ========================================================================= */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Delete College Circular?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to permanently delete this notice? Attached documents on disk and associated alerts will also be cleaned up.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Yes, Delete Notice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PUBLISHER AUDIT TRAIL & SCRUTINY MODAL */}
      {/* ========================================================================= */}
      {auditModalNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[85vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1 rounded bg-purple-100 text-purple-700">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-black uppercase tracking-wider text-purple-800">
                    Publisher Audit Trail & Scrutiny
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2">
                  {auditModalNotice.title}
                </h3>
              </div>
              <button
                onClick={() => {
                  setAuditModalNotice(null);
                  setAuditTrailData(null);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Audit Content */}
            {loadingAudit ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-purple-600" />
                <p className="text-xs font-medium">Fetching verified audit log...</p>
              </div>
            ) : auditTrailData && auditTrailData.auditLog && auditTrailData.auditLog.length > 0 ? (
              <div className="space-y-4">
                <div className="text-xs text-slate-500 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span>
                    Initial Publisher:{' '}
                    <strong className="text-slate-800">
                      {auditTrailData.publishedBy?.name || 'SDIT Staff'}
                    </strong>{' '}
                    ({auditTrailData.publishedBy?.role?.toUpperCase() || 'OFFICE'})
                  </span>
                  <span className="capitalize px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-3xs">
                    Current: {auditTrailData.status}
                  </span>
                </div>

                {/* Audit Timeline */}
                <div className="relative border-l-2 border-purple-200 ml-3 pl-4 space-y-4 py-1">
                  {auditTrailData.auditLog.map((entry, index) => {
                    const actionColors = {
                      created: 'bg-blue-100 text-blue-700 border-blue-300',
                      published: 'bg-emerald-100 text-emerald-700 border-emerald-300',
                      updated: 'bg-amber-100 text-amber-700 border-amber-300',
                      pinned: 'bg-purple-100 text-purple-700 border-purple-300',
                      unpinned: 'bg-slate-100 text-slate-700 border-slate-300',
                      archived: 'bg-rose-100 text-rose-700 border-rose-300',
                    };

                    return (
                      <div key={index} className="relative group">
                        {/* Timeline Node Dot */}
                        <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-purple-600 border-2 border-white shadow-xs"></div>

                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5 hover:border-purple-300 transition">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] uppercase font-black px-2 py-0.5 rounded border ${
                                actionColors[entry.action] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {entry.action}
                            </span>
                            <span className="text-3xs text-slate-400 font-semibold flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(entry.performedAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          <p className="text-xs text-slate-800 font-medium">{entry.details}</p>

                          <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 flex items-center justify-between">
                            <span>
                              By:{' '}
                              <strong className="text-slate-700">
                                {entry.performedBy?.name || 'Authorized Staff'}
                              </strong>{' '}
                              ({entry.performedBy?.role?.toUpperCase() || 'HOD/ADMIN'})
                            </span>
                            {entry.performedBy?.department && (
                              <span className="text-3xs text-slate-400">
                                Dept: {entry.performedBy.department}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-500 space-y-1">
                <History className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-xs font-semibold">No audit trail records found for this circular.</p>
                <p className="text-3xs text-slate-400">
                  Audit events are recorded whenever a notice is created, edited, pinned, or published.
                </p>
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => {
                  setAuditModalNotice(null);
                  setAuditTrailData(null);
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
              >
                Close Audit Trail
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
