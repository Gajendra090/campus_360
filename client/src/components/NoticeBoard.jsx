import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  Megaphone,
  Pin,
  AlertTriangle,
  FileText,
  Calendar,
  Clock,
  Download,
  Eye,
  Search,
  Filter,
  RefreshCw,
  X,
  Paperclip,
  Award,
  Sparkles,
  Building2,
  ChevronRight,
} from 'lucide-react';

export const NoticeBoard = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [selectedNotice, setSelectedNotice] = useState(null);

  useEffect(() => {
    fetchNotices();
  }, [categoryFilter, priorityFilter]);

  // 1. Fetch audience-targeted notices from backend
  const fetchNotices = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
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
    } finally {
      setLoading(false);
    }
  };

  // 2. Open circular reader modal
  const openNoticeReader = async (notice) => {
    setSelectedNotice(notice);
    // Trigger view tracking API
    try {
      const token = getAuthToken();
      await fetch(`/api/notices/${notice._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (_) {}
  };

  // Filtered notices by search term
  const filteredNotices = useMemo(() => {
    if (!notices) return [];
    if (!searchTerm.trim()) return notices;
    const q = searchTerm.toLowerCase();
    return notices.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.publishedBy?.name?.toLowerCase().includes(q)
    );
  }, [notices, searchTerm]);

  // Pinned and urgent notices list
  const pinnedNotices = useMemo(() => {
    return notices.filter((n) => n.isPinned || n.priority === 'urgent');
  }, [notices]);

  return (
    <div className="space-y-6">
      {/* Welcome & Info Header */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-200 text-xs font-bold uppercase tracking-wider mb-1">
            <Megaphone className="w-4 h-4 text-amber-300" />
            <span>Official Notice Board & College Circulars</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight">
            Campus Announcements & Academic Circulars
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm mt-1 max-w-2xl">
            Stay informed with verified notifications, examination schedules, holiday circulars, campus events, and departmental updates for Shree Devi Institute of Technology.
          </p>
        </div>

        <button
          onClick={fetchNotices}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition cursor-pointer backdrop-blur-xs border border-white/10 self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Notices</span>
        </button>
      </div>

      {/* Pinned & Urgent Alerts Section */}
      {pinnedNotices.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
            <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Urgent & Pinned Circulars</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pinnedNotices.map((notice) => (
              <div
                key={notice._id}
                onClick={() => openNoticeReader(notice)}
                className={`p-4 rounded-2xl border transition cursor-pointer shadow-xs hover:shadow-md ${
                  notice.priority === 'urgent'
                    ? 'bg-rose-50/80 border-rose-300 hover:border-rose-400'
                    : 'bg-amber-50/80 border-amber-300 hover:border-amber-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    {notice.isPinned && (
                      <span className="p-1 rounded bg-amber-200 text-amber-900 text-3xs font-black uppercase flex items-center gap-0.5">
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

                  <span className="text-3xs text-slate-500 font-semibold">
                    {new Date(notice.publishedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{notice.title}</h3>
                <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                  {notice.content}
                </p>

                <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-3xs text-slate-500 font-medium">
                  <span>Published by: {notice.publishedBy?.name}</span>
                  <span className="text-blue-600 font-bold flex items-center gap-0.5">
                    Read Circular &rarr;
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search announcements by keywords..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Priority Quick Filter */}
          <div className="flex items-center gap-1.5 w-full md:w-auto">
            <span className="text-3xs font-bold text-slate-500 uppercase mr-1">Priority:</span>
            {['ALL', 'urgent', 'high', 'normal'].map((pri) => (
              <button
                key={pri}
                onClick={() => setPriorityFilter(pri)}
                className={`px-2.5 py-1 rounded text-3xs font-bold capitalize transition cursor-pointer ${
                  priorityFilter === pri
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pri}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-2 text-xs">
          {[
            { id: 'ALL', label: 'All Notices' },
            { id: 'academic', label: 'Academic' },
            { id: 'examination', label: 'Examinations' },
            { id: 'event', label: 'Events & Fests' },
            { id: 'urgent_alert', label: 'Urgent Alerts' },
            { id: 'administrative', label: 'Administrative' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notices Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
          <h3 className="text-xs font-bold text-slate-600">Loading College Circulars...</h3>
        </div>
      ) : filteredNotices.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotices.map((notice) => (
            <div
              key={notice._id}
              onClick={() => openNoticeReader(notice)}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    {notice.isPinned && (
                      <Pin className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                    )}
                    <span className="px-2 py-0.5 rounded text-3xs font-extrabold uppercase bg-slate-100 text-slate-700">
                      {notice.category.replace('_', ' ')}
                    </span>
                  </div>

                  <span className="text-3xs text-slate-400 font-semibold">
                    {new Date(notice.publishedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                  {notice.title}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-3 mt-2 leading-relaxed font-normal">
                  {notice.content}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-3xs text-slate-400 font-semibold">
                  By: {notice.publishedBy?.name}
                </div>

                {notice.attachments && notice.attachments.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-3xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    <Paperclip className="w-3 h-3" />
                    <span>{notice.attachments.length} PDF</span>
                  </span>
                ) : (
                  <span className="text-3xs font-bold text-blue-600">Open &rarr;</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
          <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-700">No Circulars Found</h3>
          <p className="text-xs text-slate-500 mt-1">
            No active announcements found matching the current search criteria or audience group.
          </p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CIRCULAR READER MODAL */}
      {/* ========================================================================= */}
      {selectedNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            {/* College Circular Official Header */}
            <div className="border-b-2 border-slate-800 pb-3 text-center">
              <div className="text-3xs font-extrabold uppercase tracking-widest text-slate-500">
                SHREE DEVI INSTITUTE OF TECHNOLOGY (SDIT), MANGALORE
              </div>
              <h2 className="text-base font-black text-slate-900 uppercase mt-0.5 tracking-tight">
                OFFICIAL COLLEGE CIRCULAR
              </h2>
              <div className="text-3xs font-semibold text-slate-500 mt-0.5">
                Ref: SDIT/CIR/{new Date(selectedNotice.publishedAt).getFullYear()}/
                {selectedNotice._id.slice(-6).toUpperCase()}
              </div>
            </div>

            {/* Circular Details */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {selectedNotice.isPinned && (
                  <span className="p-1 rounded bg-amber-200 text-amber-900 text-3xs font-bold uppercase flex items-center gap-0.5">
                    <Pin className="w-2.5 h-2.5 fill-current" /> Pinned
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded text-3xs font-extrabold uppercase ${
                    selectedNotice.priority === 'urgent'
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {selectedNotice.priority}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-3xs font-bold uppercase">
                  {selectedNotice.category.replace('_', ' ')}
                </span>
              </div>

              <h1 className="text-lg font-black text-slate-900">{selectedNotice.title}</h1>
              <div className="text-3xs text-slate-500 flex items-center gap-3">
                <span>Published: {new Date(selectedNotice.publishedAt).toLocaleString('en-IN')}</span>
                <span>By: {selectedNotice.publishedBy?.name} ({selectedNotice.publishedBy?.role})</span>
              </div>
            </div>

            {/* Circular Content */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-normal text-slate-800 leading-relaxed whitespace-pre-wrap">
              {selectedNotice.content}
            </div>

            {/* Official Attachments */}
            {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
              <div className="space-y-2">
                <span className="text-3xs font-bold text-slate-500 uppercase tracking-wider block">
                  Official Attachments ({selectedNotice.attachments.length})
                </span>
                <div className="space-y-1.5">
                  {selectedNotice.attachments.map((att, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <div>
                          <div className="text-xs font-bold text-slate-800">{att.originalName}</div>
                          <div className="text-3xs text-slate-400">
                            {(att.fileSize / 1024 / 1024).toFixed(2)} MB • PDF Document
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
                          ).catch(() => {})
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

            {/* Close Button */}
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedNotice(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
