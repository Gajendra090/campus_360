import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { FacultyScheduleView } from '../components/FacultyScheduleView';
import { AttendanceMarking } from '../components/AttendanceMarking';
import { MarksEntry } from '../components/MarksEntry';
import { MarksReport } from '../components/MarksReport';
import { MaterialManagement } from '../components/MaterialManagement';
import { NoticeBoard } from '../components/NoticeBoard';
import { EventManagement } from '../components/EventManagement';
import { CheckSquare, Award, FolderUp, Calendar, CheckCircle, LayoutDashboard, FileText, BookOpen, Megaphone, Sparkles } from 'lucide-react';

export const FacultyDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('attendance'); // 'attendance', 'schedule', or 'overview'

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-md mb-8">
          <div className="flex items-center gap-2 text-emerald-200 text-xs font-semibold uppercase tracking-wider mb-1">
            <span>👨‍🏫 Faculty Portal</span>
          </div>
          <h1 className="text-2xl font-bold">Welcome, {user?.name}!</h1>
          <p className="text-emerald-100 text-sm mt-1">
            Department of {user?.department} • ID: {user?.collegeId || 'Faculty'}
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-3 mb-6 border-b border-slate-200 pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab('attendance')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'attendance'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Mark Attendance (Module 5)</span>
          </button>

          <button
            onClick={() => setActiveTab('marks')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'marks'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Enter IA Marks (Module 6)</span>
          </button>

          <button
            onClick={() => setActiveTab('marks-report')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'marks-report'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>VTU Form-A Report (Step 6.7)</span>
          </button>

          <button
            onClick={() => setActiveTab('materials')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'materials'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Materials & Assignments (Module 7)</span>
          </button>

          <button
            onClick={() => setActiveTab('notices')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'notices'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Notice Board & Circulars (Module 8)</span>
          </button>

          <button
            onClick={() => setActiveTab('events')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'events'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Campus Events & Check-In (Module 9)</span>
          </button>

          <button
            onClick={() => setActiveTab('schedule')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'schedule'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>My Teaching Schedule (Module 4)</span>
          </button>

          <button
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Action Center</span>
          </button>
        </div>

        {/* Tab 1: Faculty Attendance Marking Interface */}
        {activeTab === 'attendance' && (
          <div>
            <AttendanceMarking />
          </div>
        )}

        {/* Tab: Faculty Internal Assessment Marks Entry (Module 6) */}
        {activeTab === 'marks' && (
          <div>
            <MarksEntry />
          </div>
        )}

        {/* Tab: VTU Form-A Report (Module 6) */}
        {activeTab === 'marks-report' && (
          <div>
            <MarksReport />
          </div>
        )}

        {/* Tab: Course Materials & Assignments (Module 7) */}
        {activeTab === 'materials' && (
          <div>
            <MaterialManagement />
          </div>
        )}

        {/* Tab: Notice Board & Circulars (Module 8) */}
        {activeTab === 'notices' && (
          <div>
            <NoticeBoard />
          </div>
        )}

        {/* Tab: Campus Event Management (Module 9) */}
        {activeTab === 'events' && (
          <div>
            <EventManagement />
          </div>
        )}

        {/* Tab 2: Faculty Teaching Schedule */}
        {activeTab === 'schedule' && (
          <div>
            <FacultyScheduleView />
          </div>
        )}

        {/* Tab 3: Action Center */}
        {activeTab === 'overview' && (
          <div>
            {/* Status Notification */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-8 flex items-center gap-3 text-emerald-800 text-sm">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <strong>Active Modules:</strong> Attendance Marking, Faculty-Published CIE Marks & Form-A, Study Materials & Assignments, Notice Board, Campus Events, and Teaching Schedule are live.
              </div>
            </div>

            <h2 className="text-lg font-bold text-slate-800 mb-4">Faculty Action Center</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div
                onClick={() => setActiveTab('attendance')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <CheckSquare className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 5: Take Attendance</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Mark period-wise student attendance with 1-click present/absent toggles.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-blue-600">Open Register &rarr;</span>
              </div>

              <div
                onClick={() => setActiveTab('marks')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <Award className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 6: Upload IA Marks</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter marks for IA-1, IA-2, IA-3, assignments, and practical laboratory tests.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-blue-600">Open Marks Register &rarr;</span>
              </div>

              <div
                onClick={() => setActiveTab('materials')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-purple-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
                  <FolderUp className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 7: Upload Notes & Materials</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Share lecture slides, question banks, and assignments with your classes.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-purple-600">Manage Courseware &rarr;</span>
              </div>

              <div
                onClick={() => setActiveTab('notices')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-amber-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                  <Megaphone className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 8: Notice Board & Circulars</h3>
                <p className="text-xs text-slate-500 mt-1">
                  View administrative advisories, exam circulars, and departmental announcements.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-amber-600">Open Notice Board &rarr;</span>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};
