import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { UserManagement } from '../components/UserManagement';
import { CourseManagement } from '../components/CourseManagement';
import { TimetableManagement } from '../components/TimetableManagement';
import { AttendanceMonitoring } from '../components/AttendanceMonitoring';
import { MarksApproval } from '../components/MarksApproval';
import { MarksReport } from '../components/MarksReport';
import { RepositoryOversight } from '../components/RepositoryOversight';
import { NoticeManagement } from '../components/NoticeManagement';
import { EventManagement } from '../components/EventManagement';
import { BacklogManagement } from '../components/BacklogManagement';
import { AccountantDashboard } from '../components/AccountantDashboard';
import { ExamScheduleManagement } from '../components/ExamScheduleManagement';
import { SemesterResultPublishing } from '../components/SemesterResultPublishing';
import { HallTicketManagement } from '../components/HallTicketManagement';
import { Users, BookOpen, Calendar, CheckSquare, FileText, Bell, CheckCircle, LayoutDashboard, Award, Layers, Megaphone, Sparkles, AlertOctagon, CreditCard, ClipboardList, Ticket } from 'lucide-react';

export const AdminDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('users');

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-red-600 to-rose-700 rounded-2xl p-6 text-white shadow-md mb-8">
          <div className="flex items-center gap-2 text-white/80 text-xs font-semibold uppercase tracking-wider mb-1">
            <span>🛡️ Central Administration</span>
          </div>
          <h1 className="text-2xl font-bold">Welcome back, {user?.name}!</h1>
          <p className="text-white/90 text-sm mt-1">
            System overview and college-wide management for Shree Devi Institute of Technology.
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2.5 mb-6 border-b border-slate-200 pb-3">
          <button
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Student & User Management</span>
          </button>

          <button
            onClick={() => setActiveTab('courses')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'courses'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Course Catalog (Module 3)</span>
          </button>

          <button
            onClick={() => setActiveTab('timetable')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'timetable'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Timetable Manager (Module 4)</span>
          </button>

          <button
            onClick={() => setActiveTab('attendance')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'attendance'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Attendance Monitor (Module 5)</span>
          </button>

          <button
            onClick={() => setActiveTab('marks')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'marks'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>CIE Marks Analytics & Register (Module 6)</span>
          </button>

          <button
            onClick={() => setActiveTab('marks-report')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'marks-report'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>VTU Form-A & Marks Register (Step 6.7)</span>
          </button>

          <button
            onClick={() => setActiveTab('backlogs')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'backlogs'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            <span>Backlogs & Arrears Registry</span>
          </button>

          <button
            onClick={() => setActiveTab('fees')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'fees'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Finance & Fee Operations</span>
          </button>

          <button
            onClick={() => setActiveTab('exam-schedules')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'exam-schedules'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Exam Timetables</span>
          </button>

          <button
            onClick={() => setActiveTab('hall-tickets')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'hall-tickets'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>Hall Tickets &amp; Exam Reg</span>
          </button>

          <button
            onClick={() => setActiveTab('semester-results')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'semester-results'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Semester Results Publishing</span>
          </button>

          <button
            onClick={() => setActiveTab('repository-oversight')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'repository-oversight'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Repository & Assignments Oversight (Module 7)</span>
          </button>

          <button
            onClick={() => setActiveTab('notices')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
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
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'events'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Campus Events & Activity Hub (Module 9)</span>
          </button>

          <button
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Modules Overview</span>
          </button>
        </div>

        {/* Tab 1: User Management Directory */}
        {activeTab === 'users' && (
          <div>
            <UserManagement />
          </div>
        )}

        {/* Tab 2: Course Catalog */}
        {activeTab === 'courses' && (
          <div>
            <CourseManagement />
          </div>
        )}

        {/* Tab 3: Timetable Management */}
        {activeTab === 'timetable' && (
          <div>
            <TimetableManagement />
          </div>
        )}

        {/* Tab 4: Attendance Monitoring */}
        {activeTab === 'attendance' && (
          <div>
            <AttendanceMonitoring />
          </div>
        )}

        {/* Tab: CIE Marks Approval & Scrutiny */}
        {activeTab === 'marks' && (
          <div>
            <MarksApproval />
          </div>
        )}

        {/* Tab: VTU Form-A & Marks Register */}
        {activeTab === 'marks-report' && (
          <div>
            <MarksReport />
          </div>
        )}

        {/* Tab: Academic Backlogs Management */}
        {activeTab === 'backlogs' && (
          <div>
            <BacklogManagement />
          </div>
        )}

        {/* Tab: Finance & Fee Operations */}
        {activeTab === 'fees' && (
          <div>
            <AccountantDashboard />
          </div>
        )}

        {/* Tab: VTU Exam Timetable Authoring */}
        {activeTab === 'exam-schedules' && (
          <div>
            <ExamScheduleManagement />
          </div>
        )}

        {/* Tab: Admin Exam Registration & Hall Ticket Management */}
        {activeTab === 'hall-tickets' && (
          <div>
            <HallTicketManagement />
          </div>
        )}

        {/* Tab: Admin Semester Result Publishing */}
        {activeTab === 'semester-results' && (
          <div>
            <SemesterResultPublishing />
          </div>
        )}

        {/* Tab: Repository Oversight & Assignments Compliance */}
        {activeTab === 'repository-oversight' && (
          <div>
            <RepositoryOversight />
          </div>
        )}

        {/* Tab: Notice Board & Circular Management */}
        {activeTab === 'notices' && (
          <div>
            <NoticeManagement />
          </div>
        )}

        {/* Tab: Campus Event Management */}
        {activeTab === 'events' && (
          <div>
            <EventManagement />
          </div>
        )}

        {/* Tab: Active Administration Modules Overview */}
        {activeTab === 'overview' && (
          <div>
            {/* Status Notification */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-8 flex items-center gap-3 text-emerald-800 text-sm">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <strong>Operational Status:</strong> User Management & Excel Import, Courses, Timetables, Attendance, Faculty-Published CIE Marks, Study Repository, Notices, Events, Backlogs, and Finance Operations are live.
              </div>
            </div>

            <h2 className="text-lg font-bold text-slate-800 mb-4">Quick Module Navigation</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div
                onClick={() => setActiveTab('attendance')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:shadow-md hover:border-purple-300 transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 5: Attendance Monitor</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Track college-wide attendance trends and generate VTU shortage reports (&lt; 75%).
                </p>
              </div>

              <div
                onClick={() => setActiveTab('fees')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:shadow-md hover:border-emerald-300 transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <CreditCard className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Finance & Fee Operations</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Manage individual and bulk fee assignments, concessions, manual receipts, and audit trails.
                </p>
              </div>

              <div
                onClick={() => setActiveTab('notices')}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:shadow-md hover:border-rose-300 transition cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
                  <Bell className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-900">Module 8: Notice Board</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Publish targeted college circulars and emergency alerts to students and staff.
                </p>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};
