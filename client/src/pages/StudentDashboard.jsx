import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { StudentScheduleView } from '../components/StudentScheduleView';
import { StudentAttendanceView } from '../components/StudentAttendanceView';
import { StudentMarksView } from '../components/StudentMarksView';
import { StudentStudyHub } from '../components/StudentStudyHub';
import { NoticeBoard } from '../components/NoticeBoard';
import { StudentEventHub } from '../components/StudentEventHub';
import { StudentProfileView } from '../components/StudentProfileView';
import { StudentBacklogView } from '../components/StudentBacklogView';
import { ExamTimetableView } from '../components/ExamTimetableView';
import { SemesterResultsView } from '../components/SemesterResultsView';
import { StudentFeePortal } from '../components/StudentFeePortal';
import { CalendarCheck, Award, FileDown, Clock, CheckCircle, LayoutDashboard, Calendar, BookOpen, Megaphone, Sparkles, UserCheck, Layers, FileSpreadsheet, CreditCard } from 'lucide-react';

export const StudentDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile'); // Default to 360 Profile

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 rounded-2xl p-6 text-white shadow-md mb-8">
          <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold uppercase tracking-wider mb-1">
            <span>🎓 Student Academic Portal</span>
          </div>
          <h1 className="text-2xl font-bold">Welcome back, {user?.name}!</h1>
          <p className="text-blue-100 text-sm mt-1">
            USN: {user?.collegeId || 'N/A'} • Dept: {user?.department} • Semester: {user?.semester || '—'} '{user?.section || 'A'}'
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-3 mb-6 border-b border-slate-200 pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'profile'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>My 360° Profile</span>
          </button>

          <button
            onClick={() => setActiveTab('fees')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'fees'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>College Fees & Ledger</span>
          </button>

          <button
            onClick={() => setActiveTab('attendance')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'attendance'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>My Attendance (Module 5)</span>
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
            <span>My IA Marks & Exam Eligibility (Module 6)</span>
          </button>

          <button
            onClick={() => setActiveTab('backlogs')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'backlogs'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>My Backlogs & Arrears</span>
          </button>

          <button
            onClick={() => setActiveTab('exam-timetable')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'exam-timetable'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Exam Schedule & Hall Ticket</span>
          </button>

          <button
            onClick={() => setActiveTab('semester-results')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'semester-results'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Semester Results & SGPA</span>
          </button>

          <button
            onClick={() => setActiveTab('study-hub')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'study-hub'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Study Hub & Assignments (Module 7)</span>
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
            <span>Campus Events & Passes (Module 9)</span>
          </button>

          <button
            onClick={() => setActiveTab('timetable')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'timetable'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>My Class Timetable (Module 4)</span>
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
            <span>Academic Overview</span>
          </button>
        </div>

        {/* Tab 0: Consolidated 360° Profile */}
        {activeTab === 'profile' && (
          <div>
            <StudentProfileView />
          </div>
        )}

        {/* Tab: College Fees & Payments */}
        {activeTab === 'fees' && (
          <div>
            <StudentFeePortal />
          </div>
        )}

        {/* Tab 1: Student Attendance View */}
        {activeTab === 'attendance' && (
          <div>
            <StudentAttendanceView />
          </div>
        )}

        {/* Tab: Student IA Marks & VTU Exam Eligibility */}
        {activeTab === 'marks' && (
          <div>
            <StudentMarksView />
          </div>
        )}

        {/* Tab: My Academic Backlogs & Supplementary Tracking */}
        {activeTab === 'backlogs' && (
          <div>
            <StudentBacklogView />
          </div>
        )}

        {/* Tab: VTU Examination Timetable & Hall Ticket */}
        {activeTab === 'exam-timetable' && (
          <div>
            <ExamTimetableView />
          </div>
        )}

        {/* Tab: Semester Results & SGPA/CGPA */}
        {activeTab === 'semester-results' && (
          <div>
            <SemesterResultsView />
          </div>
        )}

        {/* Tab: Module 7 Study Hub & Assignments */}
        {activeTab === 'study-hub' && (
          <div>
            <StudentStudyHub />
          </div>
        )}

        {/* Tab: Module 8 Notice Board & Circulars */}
        {activeTab === 'notices' && (
          <div>
            <NoticeBoard />
          </div>
        )}

        {/* Tab: Module 9 Campus Events & Passes */}
        {activeTab === 'events' && (
          <div>
            <StudentEventHub />
          </div>
        )}

        {/* Tab 2: Student Class Timetable */}
        {activeTab === 'timetable' && (
          <div>
            <StudentScheduleView />
          </div>
        )}

        {/* Tab 3: Overview */}
        {activeTab === 'overview' && (
          <div>
            {/* Quick Academic Overview Preview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              
              <div
                onClick={() => setActiveTab('attendance')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">Attendance Status</span>
                  <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                    <CalendarCheck className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-slate-900">Module 5 Live</div>
                <p className="text-xs text-blue-600 font-semibold mt-1 flex items-center gap-1">
                  <span>View 75% Dial & Subject Breakdown &rarr;</span>
                </p>
              </div>

              <div
                onClick={() => setActiveTab('marks')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">Internal Assessments</span>
                  <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                    <Award className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-slate-900">Module 6 Live</div>
                <p className="text-xs text-blue-600 font-semibold mt-1 flex items-center gap-1">
                  <span>View CIE Scorecard & Exam Clearance &rarr;</span>
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">Department</span>
                  <span className="p-2 rounded-xl bg-purple-50 text-purple-600">
                    <Clock className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-xl font-bold text-slate-900">{user?.department}</div>
                <p className="text-xs text-slate-500 mt-1">Semester {user?.semester || 5} • Section {user?.section || 'A'}</p>
              </div>

            </div>

            {/* Modules Roadmap Grid */}
            <h2 className="text-lg font-bold text-slate-800 mb-4">Student Academic Features</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div
                onClick={() => setActiveTab('attendance')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 5: Real-Time Attendance</h3>
                <p className="text-xs text-slate-500 mt-1">
                  View your day-to-day and subject-wise attendance percentage with 75% alerts.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-blue-600">Open Dashboard &rarr;</span>
              </div>

              <div
                onClick={() => setActiveTab('marks')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-blue-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Award className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 6: IA Marks & Grades</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Check your IA-1, IA-2, IA-3 marks, laboratory internal grades, and VTU exam eligibility.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-blue-600">Open Scorecard &rarr;</span>
              </div>

              <div
                onClick={() => setActiveTab('study-hub')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:border-indigo-400 hover:shadow-xs transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                  <FileDown className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 7: Notes & Assignment Hub</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Download VTU notes, view assignment deadlines, submit homework, and check faculty feedback.
                </p>
                <span className="inline-block mt-3 text-xs font-bold text-indigo-600">Open Study Hub &rarr;</span>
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
                  Read official VTU circulars, heavy rain holiday alerts, campus events, and academic news.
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
