import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { EventTicketModal } from './EventTicketModal';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Ticket,
  QrCode,
  Tag,
  Sparkles,
  RefreshCw,
  X,
  ExternalLink,
  ChevronRight,
  Info,
  CalendarCheck
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL', label: 'All Activities' },
  { id: 'technical', label: 'Technical' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'sports', label: 'Sports' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'hackathon', label: 'Hackathons' },
  { id: 'seminar', label: 'Seminars' },
  { id: 'guest_lecture', label: 'Lectures' },
];

export const StudentEventHub = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  // Active View Tab: 'browse' or 'my_passes'
  const [activeTab, setActiveTab] = useState('browse');

  // Events & Passes State
  const [events, setEvents] = useState([]);
  const [myPasses, setMyPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [upcomingOnly, setUpcomingOnly] = useState(true);

  // Registration Modal State
  const [registeringEvent, setRegisteringEvent] = useState(null);
  const [teamNameInput, setTeamNameInput] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);

  // View Details Modal State
  const [selectedEventDetails, setSelectedEventDetails] = useState(null);

  // Active Ticket Pass Modal
  const [activeTicketData, setActiveTicketData] = useState(null);

  // Cancel Registration Modal
  const [cancelConfirmEvent, setCancelConfirmEvent] = useState(null);

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  // Fetch Targeted Published Events for Student
  const fetchEvents = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      let url = `/api/events?limit=100`;
      if (categoryFilter !== 'ALL') url += `&category=${categoryFilter}`;
      if (upcomingOnly) url += `&upcomingOnly=true`;
      if (searchTerm.trim()) url += `&search=${encodeURIComponent(searchTerm.trim())}`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setEvents(data.data || []);
      } else {
        showNotification('error', data.message || 'Failed to load events');
      }
    } catch (err) {
      console.error('Error fetching student events:', err);
      showNotification('error', 'Network error connecting to events service');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Student My Registrations & QR Passes
  const fetchMyPasses = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/events/my-registrations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMyPasses(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching my passes:', err);
    }
  };

  useEffect(() => {
    fetchEvents();
    fetchMyPasses();
  }, [categoryFilter, upcomingOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents();
  };

  // Open Registration Modal
  const handleOpenRegister = (evt) => {
    setRegisteringEvent(evt);
    setTeamNameInput('');
  };

  // Submit Student Event Registration
  const handleConfirmRegister = async (e) => {
    e.preventDefault();
    if (!registeringEvent) return;

    setSubmittingReg(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${registeringEvent._id}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          teamName: registeringEvent.eventType === 'team' ? teamNameInput.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showNotification('success', 'Registration Confirmed! Your digital event pass is ready.');
        setRegisteringEvent(null);
        // Automatically open the generated QR ticket pass
        setActiveTicketData({
          ...data.data,
          eventTitle: registeringEvent.title,
          category: registeringEvent.category,
          venue: registeringEvent.venue,
          startDate: registeringEvent.startDate,
        });
        // Refresh both listings
        fetchEvents();
        fetchMyPasses();
      } else {
        showNotification('error', data.message || 'Registration failed');
      }
    } catch (err) {
      console.error('Error registering:', err);
      showNotification('error', 'Server error completing registration');
    } finally {
      setSubmittingReg(false);
    }
  };

  // Cancel Registration
  const handleConfirmCancel = async () => {
    if (!cancelConfirmEvent) return;
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/events/${cancelConfirmEvent._id}/register`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        showNotification('success', 'Event registration cancelled successfully.');
        setCancelConfirmEvent(null);
        fetchEvents();
        fetchMyPasses();
      } else {
        showNotification('error', data.message || 'Failed to cancel registration');
      }
    } catch (err) {
      console.error('Error cancelling registration:', err);
      showNotification('error', 'Server error cancelling registration');
    }
  };

  // Quick View Ticket Pass for an event student already registered for
  const handleViewTicket = (evt) => {
    if (evt.myRegistration) {
      setActiveTicketData({
        ...evt.myRegistration,
        eventTitle: evt.title,
        category: evt.category,
        venue: evt.venue,
        startDate: evt.startDate,
      });
    } else {
      // Find from myPasses
      const found = myPasses.find((p) => p.eventId === evt._id);
      if (found) {
        setActiveTicketData(found);
      }
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold shadow-md transition ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-200 text-xs font-bold uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Student Activity & Campus Events Portal</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">SDIT Events & Technical Symposiums</h2>
          <p className="text-blue-100 text-xs mt-1 max-w-xl">
            Explore inter-college hackathons, cultural festivals, sports championships, and workshops. Register with one click and access your digital QR pass.
          </p>
        </div>

        {/* View Toggle Tabs */}
        <div className="flex items-center gap-2 bg-white/10 p-1.5 rounded-xl backdrop-blur-xs self-start md:self-auto">
          <button
            onClick={() => setActiveTab('browse')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'browse'
                ? 'bg-white text-indigo-900 shadow-xs'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            Browse Events ({events.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('my_passes');
              fetchMyPasses();
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'my_passes'
                ? 'bg-white text-indigo-900 shadow-xs'
                : 'text-blue-100 hover:bg-white/10'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>My Event Passes ({myPasses.length})</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          VIEW TAB 1: BROWSE EVENTS
         ========================================================================= */}
      {activeTab === 'browse' && (
        <div className="space-y-4">
          
          {/* Search & Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3">
            <form onSubmit={handleSearchSubmit} className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search event by title, venue, or keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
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

              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={upcomingOnly}
                  onChange={(e) => setUpcomingOnly(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>Upcoming Only</span>
              </label>

              <button
                onClick={fetchEvents}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Events Grid */}
          {loading ? (
            <div className="py-20 text-center text-slate-400 text-xs">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
              <p>Loading collegiate events...</p>
            </div>
          ) : events.length === 0 ? (
            <div className="py-20 text-center bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
              <Calendar className="w-12 h-12 mx-auto text-slate-300 mb-2" />
              <p className="text-base font-bold text-slate-800">No events found matching your criteria</p>
              <p className="text-xs text-slate-400 mt-1">Check back later for new campus activities and symposium announcements.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {events.map((evt) => {
                const isRegistered = !!evt.isRegistered;
                const regCount = evt.registrationsCount || 0;
                const maxCap = evt.maxCapacity || 0;
                const isFull = maxCap > 0 && regCount >= maxCap;
                const deadlinePassed = evt.registrationDeadline && new Date(evt.registrationDeadline) < new Date();
                const isEnded = evt.endDate && new Date(evt.endDate) < new Date();

                return (
                  <div
                    key={evt._id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                  >
                    <div>
                      {/* Card Header & Badges */}
                      <div className="p-5 pb-3">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-md uppercase tracking-wider">
                            {evt.category}
                          </span>
                          
                          {isRegistered ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Enrolled</span>
                            </span>
                          ) : isEnded ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              Concluded
                            </span>
                          ) : deadlinePassed ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                              Reg Closed
                            </span>
                          ) : isFull ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                              Housefull
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              Open for Reg
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition line-clamp-1">
                          {evt.title}
                        </h3>
                        <p className="text-slate-500 text-xs mt-1.5 line-clamp-2 leading-relaxed">
                          {evt.description}
                        </p>
                      </div>

                      {/* Event Key Info */}
                      <div className="px-5 py-3 bg-slate-50/70 border-y border-slate-100 space-y-2 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="font-medium text-slate-800">
                            {new Date(evt.startDate).toLocaleDateString('en-IN', {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })} • {new Date(evt.startDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span className="line-clamp-1">{evt.venue}</span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="text-slate-500">
                            Capacity: <span className="font-bold text-slate-700">{regCount} {maxCap > 0 ? `/ ${maxCap}` : 'Registered'}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">
                            Format: {evt.eventType || 'Individual'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setSelectedEventDetails(evt)}
                        className="text-xs font-semibold text-slate-600 hover:text-indigo-600 transition cursor-pointer"
                      >
                        Details & Rules
                      </button>

                      {isRegistered ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleViewTicket(evt)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition cursor-pointer"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            <span>View Pass</span>
                          </button>
                          
                          {!isEnded && (
                            <button
                              onClick={() => setCancelConfirmEvent(evt)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Cancel Registration"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenRegister(evt)}
                          disabled={deadlinePassed || isFull || isEnded}
                          className={`inline-flex items-center gap-1 px-4 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer shadow-xs ${
                            deadlinePassed || isFull || isEnded
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          }`}
                        >
                          <span>{deadlinePassed ? 'Deadline Passed' : isFull ? 'Capacity Full' : isEnded ? 'Ended' : 'Register Now'}</span>
                          {!deadlinePassed && !isFull && !isEnded && <ChevronRight className="w-3.5 h-3.5" />}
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

      {/* =========================================================================
          VIEW TAB 2: MY EVENT PASSES (Digital Tickets)
         ========================================================================= */}
      {activeTab === 'my_passes' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">My Registered Events & QR Passes</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Carry your digital QR admission pass on mobile or print it for entry at SDIT event counters.
              </p>
            </div>
            <button
              onClick={fetchMyPasses}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 transition cursor-pointer"
              title="Refresh Passes"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {myPasses.length === 0 ? (
            <div className="py-20 text-center bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
              <Ticket className="w-12 h-12 mx-auto text-slate-300 mb-2" />
              <p className="text-base font-bold text-slate-800">You haven't registered for any events yet</p>
              <p className="text-xs text-slate-400 mt-1">Switch to the "Browse Events" tab to explore upcoming campus activities.</p>
              <button
                onClick={() => setActiveTab('browse')}
                className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Browse Available Events
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {myPasses.map((pass) => {
                const isAttended = pass.status === 'attended';
                return (
                  <div
                    key={pass.ticketCode}
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* Pass Top Ribbon */}
                      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider">
                            {pass.category || 'EVENT'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isAttended
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                : 'bg-blue-500/20 text-blue-300 border border-blue-400/30'
                            }`}
                          >
                            {isAttended ? 'Checked In ✅' : 'Confirmed Entry ⏳'}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold mt-1 line-clamp-1">{pass.title}</h4>
                        {pass.teamName && (
                          <p className="text-[11px] text-purple-300 font-medium mt-0.5">
                            Team: {pass.teamName}
                          </p>
                        )}
                      </div>

                      {/* Pass Body Info */}
                      <div className="p-4 space-y-2.5 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="font-semibold text-slate-800">
                            {new Date(pass.startDate).toLocaleDateString('en-IN', {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span className="line-clamp-1">{pass.venue}</span>
                        </div>

                        <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-center font-mono">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ticket Pass ID</p>
                          <p className="text-xs font-bold text-indigo-700 tracking-wider select-all mt-0.5">
                            {pass.ticketCode}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Enrolled: {new Date(pass.registeredAt).toLocaleDateString('en-IN')}
                      </span>
                      <button
                        onClick={() =>
                          setActiveTicketData({
                            ...pass,
                            eventTitle: pass.title,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition shadow-xs cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>View Pass</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* =========================================================================
          MODAL 1: Registration Confirmation Modal
         ========================================================================= */}
      {registeringEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center gap-2 text-indigo-700 text-xs font-bold uppercase tracking-wider">
                <Ticket className="w-4 h-4" />
                <span>Event Registration</span>
              </div>
              <button
                onClick={() => setRegisteringEvent(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h3 className="text-base font-bold text-slate-900">{registeringEvent.title}</h3>
            <p className="text-xs text-slate-500 mt-1">{registeringEvent.venue} • {new Date(registeringEvent.startDate).toLocaleDateString('en-IN')}</p>

            <form onSubmit={handleConfirmRegister} className="mt-4 space-y-4">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                <p className="font-semibold text-slate-700">Enrolling as:</p>
                <p className="text-slate-900 font-bold">{user?.name} ({user?.collegeId || 'N/A'})</p>
                <p className="text-slate-500">{user?.department} • Sem {user?.semester || '5'}</p>
              </div>

              {registeringEvent.eventType === 'team' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Team Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mangalore Coders"
                    value={teamNameInput}
                    onChange={(e) => setTeamNameInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              )}

              <p className="text-[11px] text-slate-400 leading-relaxed">
                By registering, a unique digital QR ticket will be generated. Present this ticket at the registration desk on the event date.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRegisteringEvent(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReg}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {submittingReg && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm & Get Ticket</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: Event Details & Rules Modal
         ========================================================================= */}
      {selectedEventDetails && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded uppercase">
                {selectedEventDetails.category}
              </span>
              <button
                onClick={() => setSelectedEventDetails(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h3 className="text-lg font-bold text-slate-900">{selectedEventDetails.title}</h3>
            
            <div className="mt-3 space-y-3 text-xs text-slate-700">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <p><span className="font-bold text-slate-900">Date & Time:</span> {new Date(selectedEventDetails.startDate).toLocaleString('en-IN')}</p>
                <p><span className="font-bold text-slate-900">Venue:</span> {selectedEventDetails.venue}</p>
                <p><span className="font-bold text-slate-900">Organized By:</span> Department of {selectedEventDetails.organizingDepartment}</p>
                <p><span className="font-bold text-slate-900">Registration Deadline:</span> {new Date(selectedEventDetails.registrationDeadline).toLocaleString('en-IN')}</p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">Description & Guidelines:</h4>
                <p className="text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  {selectedEventDetails.description}
                </p>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
              <button
                onClick={() => setSelectedEventDetails(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: Cancel Registration Confirmation Modal
         ========================================================================= */}
      {cancelConfirmEvent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 text-center border border-slate-200">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Cancel Event Registration?</h3>
            <p className="text-xs text-slate-500 mt-1">
              Are you sure you want to cancel your registration for <span className="font-bold text-slate-800">"{cancelConfirmEvent.title}"</span>? Your ticket pass will be voided and your slot released to other students.
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                onClick={() => setCancelConfirmEvent(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Keep Registration
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: Digital QR Ticket Pass Modal
         ========================================================================= */}
      {activeTicketData && (
        <EventTicketModal
          ticket={activeTicketData}
          user={user}
          onClose={() => setActiveTicketData(null)}
        />
      )}

    </div>
  );
};
