import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Edit2,
  Trash2,
  QrCode,
  FileSpreadsheet,
  RefreshCw,
  Send,
  Eye,
  CheckSquare,
  Sparkles,
  Award,
  Layers,
  ChevronRight,
  X
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'technical', label: 'Technical' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'sports', label: 'Sports' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'seminar', label: 'Seminar' },
  { id: 'hackathon', label: 'Hackathon' },
  { id: 'guest_lecture', label: 'Guest Lecture' },
  { id: 'webinar', label: 'Webinar' },
  { id: 'other', label: 'Other' },
];

const STATUSES = [
  { id: 'ALL', label: 'All Statuses' },
  { id: 'published', label: 'Published / Active' },
  { id: 'draft', label: 'Draft' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const DEPARTMENTS = ['ALL', 'CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA'];

// Convert a Date/ISO timestamp to local YYYY-MM-DDTHH:mm for <input type="datetime-local"> (preserves IST local wall-clock time)
const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const EventManagement = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const isAdmin = user?.role === 'admin';
  const isHod = user?.role === 'hod';
  const isFaculty = user?.role === 'faculty';

  // Events List State
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState(isHod ? user?.department : 'ALL');
  const [upcomingOnly, setUpcomingOnly] = useState(false);

  // Modal States
  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentEventId, setCurrentEventId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Attendee Roster Modal State
  const [rosterEvent, setRosterEvent] = useState(null);
  const [rosterList, setRosterList] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterFilter, setRosterFilter] = useState('ALL');

  // Check-In Terminal Modal State
  const [checkInEvent, setCheckInEvent] = useState(null);
  const [ticketInput, setTicketInput] = useState('');
  const [checkInResult, setCheckInResult] = useState(null);
  const [checkInSubmitting, setCheckInSubmitting] = useState(false);

  // Delete Confirmation Modal
  const [deleteConfirmEvent, setDeleteConfirmEvent] = useState(null);

  // Form State
  const initialFormState = {
    title: '',
    description: '',
    category: 'technical',
    eventType: 'individual',
    venue: '',
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    maxCapacity: 0,
    targetDepartments: isHod ? [user?.department] : ['ALL'],
    targetSemesters: [],
    organizingDepartment: isHod ? user?.department : 'CENTRAL',
    status: 'published',
    bannerUrl: '',
    isFeatured: false,
  };

  const [formData, setFormData] = useState(initialFormState);

  // Notification helper
  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  // Fetch Events
  const fetchEvents = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      let url = `/api/events?limit=100`;
      if (categoryFilter !== 'ALL') url += `&category=${categoryFilter}`;
      if (statusFilter !== 'ALL') url += `&status=${statusFilter}`;
      if (deptFilter !== 'ALL') url += `&department=${deptFilter}`;
      if (upcomingOnly) url += `&upcomingOnly=true`;
      if (searchTerm.trim()) url += `&search=${encodeURIComponent(searchTerm.trim())}`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setEvents(data.data || []);
      } else {
        showNotification('error', data.message || 'Failed to fetch events');
      }
    } catch (err) {
      console.error('Error fetching events:', err);
      showNotification('error', 'Network error connecting to Campus360 events API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [categoryFilter, statusFilter, deptFilter, upcomingOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents();
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setIsEditing(false);
    setCurrentEventId(null);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);

    const tomorrowEnd = new Date(tomorrow);
    tomorrowEnd.setHours(17, 0, 0, 0);

    const deadline = new Date(tomorrow);
    deadline.setHours(8, 0, 0, 0);

    setFormData({
      ...initialFormState,
      startDate: toLocalDateTimeInput(tomorrow),
      endDate: toLocalDateTimeInput(tomorrowEnd),
      registrationDeadline: toLocalDateTimeInput(deadline),
    });
    setShowFormModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (evt) => {
    setIsEditing(true);
    setCurrentEventId(evt._id);
    setFormData({
      title: evt.title || '',
      description: evt.description || '',
      category: evt.category || 'technical',
      eventType: evt.eventType || 'individual',
      venue: evt.venue || '',
      startDate: toLocalDateTimeInput(evt.startDate),
      endDate: toLocalDateTimeInput(evt.endDate),
      registrationDeadline: toLocalDateTimeInput(evt.registrationDeadline),
      maxCapacity: evt.maxCapacity || 0,
      targetDepartments: evt.targetDepartments || ['ALL'],
      targetSemesters: evt.targetSemesters || [],
      organizingDepartment: evt.organizingDepartment || 'CENTRAL',
      status: evt.status || 'published',
      bannerUrl: evt.bannerUrl || '',
      isFeatured: !!evt.isFeatured,
    });
    setShowFormModal(true);
  };

  // Handle Form Submit (Create or Update)
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.venue || !formData.startDate || !formData.endDate || !formData.registrationDeadline) {
      showNotification('error', 'Please fill in all mandatory fields.');
      return;
    }

    setSubmitting(true);
    try {
      const token = getAuthToken();
      const method = isEditing ? 'PUT' : 'POST';
      const url = isEditing ? `/api/events/${currentEventId}` : '/api/events';

      const payload = {
        ...formData,
        maxCapacity: Number(formData.maxCapacity) || 0,
        targetDepartments: formData.targetDepartments.length > 0 ? formData.targetDepartments : ['ALL'],
        targetSemesters: formData.targetSemesters.map(Number),
      };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        showNotification('success', isEditing ? 'Event updated successfully!' : 'Event created & published successfully!');
        setShowFormModal(false);
        fetchEvents();
      } else {
        showNotification('error', data.message || 'Operation failed');
      }
    } catch (err) {
      console.error('Error submitting event:', err);
      showNotification('error', 'Server error saving event');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Event
  const handleDeleteEvent = async () => {
    if (!deleteConfirmEvent) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${deleteConfirmEvent._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        showNotification('success', 'Event deleted successfully.');
        setDeleteConfirmEvent(null);
        fetchEvents();
      } else {
        showNotification('error', data.message || 'Failed to delete event');
      }
    } catch (err) {
      console.error('Error deleting event:', err);
      showNotification('error', 'Error deleting event');
    }
  };

  // Fetch Participant Roster
  const openRosterModal = async (evt) => {
    setRosterEvent(evt);
    setRosterLoading(true);
    setRosterSearch('');
    setRosterFilter('ALL');
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${evt._id}/participants`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setRosterList(data.data || []);
      } else {
        showNotification('error', data.message || 'Could not load participant roster');
      }
    } catch (err) {
      console.error('Error loading roster:', err);
      showNotification('error', 'Error loading roster');
    } finally {
      setRosterLoading(false);
    }
  };

  // Mark Check-in Attendance for a specific participant in Roster
  const handleMarkRosterCheckIn = async (ticketCode) => {
    if (!rosterEvent || !ticketCode) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${rosterEvent._id}/attendance`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ticketCode }),
      });
      const data = await res.json();
      if (data.success) {
        // Update local roster list state
        setRosterList((prev) =>
          prev.map((p) =>
            p.ticketCode === ticketCode
              ? { ...p, status: 'attended', attendedAt: data.data.attendedAt }
              : p
          )
        );
        showNotification('success', `Check-in recorded for ${ticketCode}!`);
        // Refresh events list count in background
        fetchEvents();
      } else {
        showNotification('error', data.message || 'Check-in failed');
      }
    } catch (err) {
      console.error('Error checking in:', err);
      showNotification('error', 'Server error marking attendance');
    }
  };

  // Open Check-In Terminal Modal
  const openCheckInTerminal = (evt) => {
    setCheckInEvent(evt);
    setTicketInput('');
    setCheckInResult(null);
  };

  // Submit Terminal Ticket Code Check-In
  const handleTerminalSubmit = async (e) => {
    e.preventDefault();
    const code = ticketInput.trim();
    if (!code || !checkInEvent) return;

    setCheckInSubmitting(true);
    setCheckInResult(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${checkInEvent._id}/attendance`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ticketCode: code }),
      });
      const data = await res.json();
      if (data.success) {
        setCheckInResult({
          type: 'success',
          message: 'Attendance Verified Successfully!',
          ticketCode: data.data.ticketCode,
          attendedAt: data.data.attendedAt,
        });
        setTicketInput('');
        fetchEvents();
      } else {
        setCheckInResult({
          type: 'error',
          message: data.message || 'Invalid or unregistered ticket code.',
        });
      }
    } catch (err) {
      console.error('Error in check-in terminal:', err);
      setCheckInResult({
        type: 'error',
        message: 'Network error communicating with check-in service.',
      });
    } finally {
      setCheckInSubmitting(false);
    }
  };

  // Export Attendees to CSV
  const handleExportRosterCsv = () => {
    if (!rosterList || rosterList.length === 0) {
      showNotification('info', 'No participants available to export.');
      return;
    }

    const headers = ['Ticket Code', 'USN', 'Student Name', 'Department', 'Semester', 'Section', 'Team Name', 'Registered At', 'Status', 'Check-In Time'];
    const rows = rosterList.map((p) => [
      p.ticketCode,
      p.student?.collegeId || 'N/A',
      `"${p.student?.name || ''}"`,
      p.student?.department || '',
      p.student?.semester || '',
      p.student?.section || '',
      `"${p.teamName || ''}"`,
      new Date(p.registeredAt).toLocaleString('en-IN'),
      p.status,
      p.attendedAt ? new Date(p.attendedAt).toLocaleString('en-IN') : 'N/A',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${rosterEvent?.title?.replace(/[^a-zA-Z0-9]/g, '_')}_Attendees.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Roster
  const filteredRoster = useMemo(() => {
    return rosterList.filter((p) => {
      const matchSearch =
        !rosterSearch.trim() ||
        p.ticketCode?.toLowerCase().includes(rosterSearch.toLowerCase()) ||
        p.student?.name?.toLowerCase().includes(rosterSearch.toLowerCase()) ||
        p.student?.collegeId?.toLowerCase().includes(rosterSearch.toLowerCase()) ||
        p.teamName?.toLowerCase().includes(rosterSearch.toLowerCase());

      const matchFilter =
        rosterFilter === 'ALL' ||
        (rosterFilter === 'attended' && p.status === 'attended') ||
        (rosterFilter === 'registered' && p.status === 'registered');

      return matchSearch && matchFilter;
    });
  }, [rosterList, rosterSearch, rosterFilter]);

  // Overall Statistics Cards
  const stats = useMemo(() => {
    const total = events.length;
    const active = events.filter((e) => e.status === 'published').length;
    const totalRegs = events.reduce((acc, e) => acc + (e.registrationsCount || 0), 0);
    const totalAttended = events.reduce((acc, e) => acc + (e.attendedCount || 0), 0);
    const avgAttendance = totalRegs > 0 ? Math.round((totalAttended / totalRegs) * 100) : 0;
    return { total, active, totalRegs, totalAttended, avgAttendance };
  }, [events]);

  return (
    <div className="space-y-6">
      
      {/* Alert Notification Toast */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-sm font-medium shadow-md transition ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : notification.type === 'error'
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : 'bg-blue-50 text-blue-800 border border-blue-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Module Title & Hero Action Bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Campus Event Management (Module 9)</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Event Operations & Attendance Center</h2>
          <p className="text-slate-500 text-xs mt-1">
            Coordinate campus symposiums, hackathons, guest lectures, sports events, and physical QR check-ins.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchEvents}
            disabled={loading}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
            title="Refresh Events"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {(isAdmin || isHod || isFaculty) && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Campus Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Analytics KPI Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Total Events</span>
            <Calendar className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats.total}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Across all departments</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Active / Published</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2">{stats.active}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Open for student registration</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Total Registrations</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats.totalRegs}</p>
          <p className="text-[11px] text-purple-600 mt-0.5 font-medium">Digital passes issued</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Check-In Rate</span>
            <QrCode className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-blue-600 mt-2">{stats.avgAttendance}%</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{stats.totalAttended} attendees verified</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search by event title, venue, or keywords..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 transition"
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-hidden focus:border-indigo-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-hidden focus:border-indigo-500"
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>

            {isAdmin && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-hidden focus:border-indigo-500"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d === 'ALL' ? 'All Departments' : d}</option>
                ))}
              </select>
            )}

            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={upcomingOnly}
                onChange={(e) => setUpcomingOnly(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Upcoming Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* Events Table / Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
            <p>Loading college events directory...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Calendar className="w-12 h-12 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No events found matching your criteria</p>
            <p className="text-xs text-slate-400 mt-1">Try modifying your category or status filters, or create a new event.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Event Details</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date & Venue</th>
                  <th className="py-3 px-4">Registrations & Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((evt) => {
                  const regCount = evt.registrationsCount || (Array.isArray(evt.registrations) ? evt.registrations.length : 0);
                  const maxCap = evt.maxCapacity || 0;
                  const isFull = maxCap > 0 && regCount >= maxCap;
                  const fillPct = maxCap > 0 ? Math.min(100, Math.round((regCount / maxCap) * 100)) : 0;

                  return (
                    <tr key={evt._id} className="hover:bg-slate-50/70 transition">
                      
                      {/* Event Details */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0 mt-0.5 font-bold">
                            {evt.category?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 leading-snug line-clamp-1">{evt.title}</span>
                              {evt.isFeatured && (
                                <span className="bg-amber-100 text-amber-800 text-[9px] font-extrabold px-1.5 py-0.2 rounded-full border border-amber-300">
                                  FEATURED
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 text-[11px] line-clamp-1 mt-0.5">{evt.description}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              Dept: <span className="font-semibold text-slate-600">{evt.organizingDepartment}</span> • Coordinator: <span className="text-slate-600">{evt.coordinator?.name || 'SDIT Faculty'}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                          {evt.category}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-1 capitalize">
                          {evt.eventType || 'Individual'}
                        </div>
                      </td>

                      {/* Date & Venue */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-slate-900 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>{new Date(evt.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mt-0.5">
                          <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                          <span className="line-clamp-1">{evt.venue}</span>
                        </div>
                      </td>

                      {/* Registrations & Capacity */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-between text-[11px] mb-1 font-semibold text-slate-700">
                          <span>{regCount} {maxCap > 0 ? `/ ${maxCap}` : 'Registered'}</span>
                          {maxCap > 0 && <span className="text-[10px] text-slate-400">{fillPct}%</span>}
                        </div>
                        {maxCap > 0 ? (
                          <div className="w-28 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isFull ? 'bg-rose-500' : fillPct > 75 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                        ) : (
                          <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">Unlimited Seats</span>
                        )}
                        {evt.attendedCount !== undefined && (
                          <p className="text-[10px] text-slate-400 mt-1">
                            ✅ {evt.attendedCount} Checked In
                          </p>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            evt.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : evt.status === 'draft'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : evt.status === 'completed'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {evt.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          
                          {/* Attendee Roster Button */}
                          <button
                            onClick={() => openRosterModal(evt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition text-[11px] font-bold cursor-pointer"
                            title="View Attendee Roster"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Roster</span>
                          </button>

                          {/* Check-In Terminal Button */}
                          <button
                            onClick={() => openCheckInTerminal(evt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition text-[11px] font-bold cursor-pointer"
                            title="Event Check-In Terminal"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Check-In</span>
                          </button>

                          {/* Edit Button */}
                          <button
                            onClick={() => handleOpenEdit(evt)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                            title="Edit Event"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Button */}
                          <button
                            onClick={() => setDeleteConfirmEvent(evt)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete Event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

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

      {/* =========================================================================
          MODAL 1: Create / Edit Event Form Modal
         ========================================================================= */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {isEditing ? 'Edit Campus Event' : 'Create New Campus Event'}
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  Specify event schedule, target audience, venue, and registration limit.
                </p>
              </div>
              <button
                onClick={() => setShowFormModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sambhram 2026 - Annual Cultural Fest"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Event Description & Agenda *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Provide comprehensive details about the event, rules, round structures, prizes..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'ALL').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Participation Format
                  </label>
                  <select
                    value={formData.eventType}
                    onChange={(e) => setFormData({ ...formData, eventType: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  >
                    <option value="individual">Individual Registration</option>
                    <option value="team">Team Participation</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Capacity (0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.maxCapacity}
                    onChange={(e) => setFormData({ ...formData, maxCapacity: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Venue Location *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Main Auditorium / CSE Lab 3"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Organizing Department
                  </label>
                  <select
                    value={formData.organizingDepartment}
                    onChange={(e) => setFormData({ ...formData, organizingDepartment: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  >
                    <option value="CENTRAL">CENTRAL (College-Wide)</option>
                    {DEPARTMENTS.filter((d) => d !== 'ALL').map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Start Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    End Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registration Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.registrationDeadline}
                    onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Publishing Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                  >
                    <option value="published">Published (Visible to Students)</option>
                    <option value="draft">Draft (Saved only for Coordinators)</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isFeatured}
                      onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Highlight as Featured Campus Event</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isEditing ? 'Save Changes' : 'Create & Announce Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: Participant Roster & Scrutiny Modal
         ========================================================================= */}
      {rosterEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-4xl w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 uppercase tracking-wider">
                  <Users className="w-4 h-4" />
                  <span>Participant Roster & Registration Records</span>
                </div>
                <h3 className="text-base font-bold mt-0.5">{rosterEvent.title}</h3>
                <p className="text-slate-400 text-xs">
                  {rosterList.length} Registered Students • {rosterList.filter((r) => r.status === 'attended').length} Checked In
                </p>
              </div>
              <button
                onClick={() => setRosterEvent(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Roster Controls */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search attendee by USN or Name..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>

                <select
                  value={rosterFilter}
                  onChange={(e) => setRosterFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="registered">Pending Check-In</option>
                  <option value="attended">Attended / Checked In</option>
                </select>
              </div>

              <button
                onClick={handleExportRosterCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-white border border-indigo-200 rounded-lg hover:bg-indigo-50 transition cursor-pointer shadow-2xs"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Export Attendees (CSV)</span>
              </button>
            </div>

            {/* Roster Table */}
            <div className="max-h-[60vh] overflow-y-auto">
              {rosterLoading ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                  <p>Loading roster...</p>
                </div>
              ) : filteredRoster.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <Users className="w-8 h-8 mx-auto text-slate-300 mb-1" />
                  <p>No participant records match the current filter.</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100/70 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">USN / Dept</th>
                      <th className="py-2.5 px-4">Ticket Pass ID</th>
                      <th className="py-2.5 px-4">Enrolled On</th>
                      <th className="py-2.5 px-4">Check-In Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRoster.map((p) => {
                      const isAttended = p.status === 'attended';
                      return (
                        <tr key={p.registrationId} className="hover:bg-slate-50 transition">
                          <td className="py-2.5 px-4 font-bold text-slate-900">
                            {p.student?.name || 'SDIT Student'}
                            {p.teamName && (
                              <span className="block text-[10px] text-purple-700 font-semibold">
                                Team: {p.teamName}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">
                            {p.student?.collegeId || 'N/A'} • {p.student?.department} {p.student?.semester ? `S${p.student.semester}` : ''}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-indigo-700 font-bold">
                            {p.ticketCode}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                            {new Date(p.registeredAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isAttended
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-100 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isAttended ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Attended ({new Date(p.attendedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })})</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>Pending</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {!isAttended ? (
                              <button
                                onClick={() => handleMarkRosterCheckIn(p.ticketCode)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition cursor-pointer"
                              >
                                <CheckSquare className="w-3 h-3" />
                                <span>Verify Check-In</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-medium">Verified ✅</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-end">
              <button
                onClick={() => setRosterEvent(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Done
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: Live QR / Barcode Check-In Terminal Modal
         ========================================================================= */}
      {checkInEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 text-center relative">
              <button
                onClick={() => setCheckInEvent(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 text-emerald-100 text-[10px] font-bold uppercase tracking-wider mb-2">
                <QrCode className="w-3.5 h-3.5" />
                <span>On-Site Check-In Terminal</span>
              </div>
              <h3 className="text-lg font-bold">{checkInEvent.title}</h3>
              <p className="text-emerald-100 text-xs mt-0.5">
                Scan attendee QR code or manually enter the SDIT Ticket Pass ID.
              </p>
            </div>

            {/* Terminal Input Form */}
            <div className="p-6 space-y-4">
              <form onSubmit={handleTerminalSubmit} className="space-y-3">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Scan Ticket Code / Input Pass ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. SDIT-EVT-1731..."
                    value={ticketInput}
                    onChange={(e) => setTicketInput(e.target.value)}
                    className="flex-1 px-4 py-2.5 text-sm font-mono font-bold bg-slate-50 border-2 border-slate-300 rounded-xl focus:bg-white focus:outline-hidden focus:border-emerald-600 tracking-wider uppercase"
                  />
                  <button
                    type="submit"
                    disabled={checkInSubmitting || !ticketInput.trim()}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {checkInSubmitting ? 'Verifying...' : 'Check-In'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tip: Handheld barcode scanners enter the ticket code automatically.
                </p>
              </form>

              {/* Real-Time Result Box */}
              {checkInResult && (
                <div
                  className={`p-4 rounded-xl border animate-in fade-in duration-200 ${
                    checkInResult.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {checkInResult.type === 'success' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-bold text-xs">{checkInResult.message}</p>
                      {checkInResult.ticketCode && (
                        <p className="text-[11px] font-mono text-emerald-700 mt-1">
                          Ticket: <span className="font-bold">{checkInResult.ticketCode}</span> • Timestamp: {new Date(checkInResult.attendedAt).toLocaleTimeString('en-IN')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-end">
              <button
                onClick={() => setCheckInEvent(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Close Terminal
              </button>
            </div>

          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: Delete Confirmation Modal
         ========================================================================= */}
      {deleteConfirmEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 text-center border border-slate-200">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete Campus Event?</h3>
            <p className="text-xs text-slate-500 mt-1">
              Are you sure you want to delete <span className="font-bold text-slate-800">"{deleteConfirmEvent.title}"</span>? This will permanently remove all associated registrations and attendance records.
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                onClick={() => setDeleteConfirmEvent(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteEvent}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
