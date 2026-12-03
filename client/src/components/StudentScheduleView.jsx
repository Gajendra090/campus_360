import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  UserCheck,
  Building2,
  RefreshCw,
  AlertCircle,
  FlaskConical,
  BookOpen,
  CalendarDays,
  LayoutGrid,
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const PERIODS = [
  { num: 1, time: '09:00 - 10:00' },
  { num: 2, time: '10:00 - 11:00' },
  { num: 3, time: '11:15 - 12:15' },
  { num: 4, time: '12:15 - 01:15' },
  { num: 5, time: '02:00 - 03:00' },
  { num: 6, time: '03:00 - 04:00' },
  { num: 7, time: '04:00 - 05:00' },
];

export const StudentScheduleView = () => {
  const { token, user } = useAuth();
  const [timetable, setTimetable] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'agenda'

  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  const fetchStudentTimetable = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get('/api/timetables/my-schedule', authHeaders);

      if (res.data.success) {
        setTimetable(res.data.data);
      }
    } catch (err) {
      console.error('Fetch student schedule error:', err);
      if (err.response?.status === 404) {
        setTimetable(null);
      } else {
        setError(err.response?.data?.message || 'Failed to load your timetable.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentTimetable();
  }, []);

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  // Helper to find slot at (day, period)
  const getSlot = (day, period) => {
    if (!timetable || !timetable.slots) return null;
    return timetable.slots.find((s) => s.day === day && s.period === period);
  };

  // Filter slots for today (for agenda view)
  const todaySlots = timetable?.slots
    ? timetable.slots.filter((s) => s.day === todayName).sort((a, b) => a.period - b.period)
    : [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      
      {/* Header Bar */}
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">My Class Timetable</h2>
            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              {user?.department} • Sem {user?.semester} '{user?.section || 'A'}'
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Weekly class schedule, lecture halls, and assigned faculty for your section.
          </p>
        </div>

        {/* View Switcher Controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Full Week Grid</span>
            </button>

            <button
              onClick={() => setViewMode('agenda')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                viewMode === 'agenda'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Today's Classes</span>
            </button>
          </div>

          <button
            onClick={fetchStudentTimetable}
            title="Refresh Timetable"
            className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="p-4 sm:p-6">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-medium">Loading your timetable...</span>
            </div>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        ) : !timetable || timetable.slots?.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-800 text-sm">Timetable Not Published Yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              The academic timetable for {user?.department} Semester {user?.semester} Section '{user?.section || 'A'}' has not yet been finalized by the department.
            </p>
          </div>
        ) : viewMode === 'agenda' ? (
          // Today's Agenda View
          <div>
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <span>Classes for Today ({todayName})</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                  {todaySlots.length} Periods
                </span>
              </h3>
            </div>

            {todaySlots.length === 0 ? (
              <div className="py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-sm font-semibold text-slate-700">No classes scheduled for today!</p>
                <p className="text-xs text-slate-400 mt-1">Enjoy your study time or check the full week grid.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {todaySlots.map((slot) => (
                  <div
                    key={slot._id}
                    className={`rounded-xl p-4 border shadow-2xs flex flex-col justify-between ${
                      slot.isLab
                        ? 'bg-purple-50/60 border-purple-200'
                        : 'bg-blue-50/50 border-blue-200'
                    }`}
                  >
                    <div>
                      {/* Timing & Period */}
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{slot.startTime} - {slot.endTime}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-[10px] text-slate-700">
                          Period {slot.period}
                        </span>
                      </div>

                      {/* Course */}
                      <div className="font-bold text-slate-900 text-sm mb-1">
                        <span className="font-mono text-indigo-600 mr-1.5">{slot.course?.code}</span>
                        <span>{slot.course?.name}</span>
                      </div>
                    </div>

                    {/* Faculty & Room */}
                    <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium flex items-center gap-1 truncate">
                        <UserCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{slot.faculty?.name || 'Faculty'}</span>
                      </span>

                      <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200 flex items-center gap-1 shrink-0">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        <span>{slot.classroom}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          // Full Week Grid View
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse border border-slate-200 rounded-xl overflow-hidden min-w-[900px]">
              <thead>
                <tr className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 border-r border-slate-200 w-28 text-center bg-slate-200/60">Day</th>
                  {PERIODS.map((p) => (
                    <th key={p.num} className="py-3 px-3 border-r border-slate-200 text-center">
                      <div>Period {p.num}</div>
                      <div className="text-[10px] font-normal text-slate-500 mt-0.5">{p.time}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {DAYS.map((day) => {
                  const isToday = day === todayName;

                  return (
                    <tr
                      key={day}
                      className={`transition ${
                        isToday ? 'bg-blue-50/30' : 'hover:bg-slate-50/50'
                      }`}
                    >
                      {/* Day Header */}
                      <td
                        className={`py-3 px-4 font-bold border-r border-slate-200 text-center ${
                          isToday
                            ? 'text-blue-700 bg-blue-100/50'
                            : 'text-slate-800 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1">
                          <span>{day}</span>
                          {isToday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                          )}
                        </div>
                      </td>

                      {/* Periods 1 to 7 */}
                      {PERIODS.map((p) => {
                        const slot = getSlot(day, p.num);

                        return (
                          <td
                            key={p.num}
                            className="p-1.5 border-r border-slate-200 align-top h-24 w-36"
                          >
                            {slot ? (
                              <div
                                className={`h-full rounded-xl p-2.5 flex flex-col justify-between border shadow-2xs ${
                                  slot.isLab
                                    ? 'bg-purple-50/80 border-purple-200 text-purple-900'
                                    : 'bg-blue-50/80 border-blue-200 text-blue-900'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="font-mono font-bold text-[11px] tracking-tight">
                                      {slot.course?.code}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded-md bg-white text-slate-700 text-[10px] font-bold border border-slate-200">
                                      {slot.classroom}
                                    </span>
                                  </div>

                                  <p className="text-[11px] font-semibold line-clamp-1 text-slate-900">
                                    {slot.course?.name}
                                  </p>
                                </div>

                                <div className="mt-2 pt-1 border-t border-slate-200/50 text-[10px] text-slate-600 font-medium truncate flex items-center gap-1">
                                  <UserCheck className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{slot.faculty?.name || 'Faculty'}</span>
                                </div>
                              </div>
                            ) : (
                              <div className="w-full h-full rounded-xl border border-dashed border-slate-100 flex items-center justify-center text-slate-200 text-[10px]">
                                —
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
