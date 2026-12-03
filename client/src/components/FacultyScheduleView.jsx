import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  BookOpen,
  Building2,
  RefreshCw,
  AlertCircle,
  FlaskConical,
  Award,
  Layers,
  GraduationCap,
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const FacultyScheduleView = () => {
  const { token, user } = useAuth();
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState('ALL');

  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  const fetchTeachingSchedule = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get('/api/timetables/my-teaching-schedule', authHeaders);

      if (res.data.success) {
        setSchedule(res.data.data);
      }
    } catch (err) {
      console.error('Fetch teaching schedule error:', err);
      setError(err.response?.data?.message || 'Failed to load your teaching schedule.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachingSchedule();
  }, []);

  // Filter slots if a specific day is selected
  const filteredSchedule =
    selectedDay === 'ALL'
      ? schedule
      : schedule.filter((s) => s.day === selectedDay);

  // Group by day for organized visual layout
  const groupedByDay = DAYS.reduce((acc, day) => {
    acc[day] = schedule.filter((s) => s.day === day);
    return acc;
  }, {});

  // Determine current day for automatic highlight
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      
      {/* Header Bar */}
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">My Teaching Schedule</h2>
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
              {schedule.length} Periods / Week
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Your personal weekly lecture assignments, classrooms, and allocated branches.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchTeachingSchedule}
            title="Refresh Schedule"
            className="p-2 text-slate-600 hover:text-emerald-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="p-4 sm:px-6 bg-slate-50/60 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedDay('ALL')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              selectedDay === 'ALL'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            All Week ({schedule.length})
          </button>

          {DAYS.map((day) => {
            const count = groupedByDay[day]?.length || 0;
            const isToday = day === todayName;

            return (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  selectedDay === day
                    ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <span>{day.slice(0, 3)}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      selectedDay === day
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                )}
                {isToday && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                )}
              </button>
            );
          })}
        </div>

        {todayName && groupedByDay[todayName]?.length > 0 && (
          <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
            Today ({todayName}): {groupedByDay[todayName].length} Lecture(s)
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="p-6">
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-medium">Loading your timetable...</span>
            </div>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        ) : schedule.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-800 text-sm">No Teaching Slots Assigned</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              You are currently not assigned to any scheduled class periods in the master timetable.
            </p>
          </div>
        ) : selectedDay === 'ALL' ? (
          // Grouped by Day Cards View
          <div className="space-y-6">
            {DAYS.map((day) => {
              const daySlots = groupedByDay[day] || [];
              if (daySlots.length === 0) return null;

              const isToday = day === todayName;

              return (
                <div
                  key={day}
                  className={`rounded-xl border p-4 sm:p-5 transition ${
                    isToday
                      ? 'border-emerald-300 bg-emerald-50/20 shadow-xs'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{day}</span>
                      {isToday && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                          Today
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {daySlots.length} {daySlots.length === 1 ? 'Period' : 'Periods'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.slotId}
                        className={`rounded-xl p-3 border shadow-2xs flex flex-col justify-between ${
                          slot.isLab
                            ? 'bg-purple-50/50 border-purple-200'
                            : 'bg-slate-50/80 border-slate-200'
                        }`}
                      >
                        <div>
                          {/* Timing & Period */}
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{slot.startTime} - {slot.endTime}</span>
                            </span>
                            <span className="px-1.5 py-0.2 rounded-md bg-white border border-slate-200 font-bold text-[10px] text-slate-700">
                              Period {slot.period}
                            </span>
                          </div>

                          {/* Subject Code & Name */}
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <span className="font-mono text-indigo-600">{slot.course?.code}</span>
                            <span className="truncate">{slot.course?.name}</span>
                          </div>
                        </div>

                        {/* Class Info & Classroom */}
                        <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-700 flex items-center gap-1">
                            <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              {slot.classInfo.department} Sem {slot.classInfo.semester} '{slot.classInfo.section}'
                            </span>
                          </span>

                          <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200 flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            <span>{slot.classroom}</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          // Single Day Filtered List
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSchedule.map((slot) => (
              <div
                key={slot.slotId}
                className="rounded-xl p-4 border border-slate-200 bg-slate-50/80 shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{slot.startTime} - {slot.endTime}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-[10px] text-slate-700">
                      Period {slot.period}
                    </span>
                  </div>

                  <div className="font-bold text-slate-900 text-sm mb-1">
                    <span className="font-mono text-indigo-600 mr-1.5">{slot.course?.code}</span>
                    <span>{slot.course?.name}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {slot.classInfo.department} Sem {slot.classInfo.semester} '{slot.classInfo.section}'
                  </span>
                  <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                    Room {slot.classroom}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
