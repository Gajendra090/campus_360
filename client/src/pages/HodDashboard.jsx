import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { CourseManagement } from '../components/CourseManagement';
import { TimetableManagement } from '../components/TimetableManagement';
import { AttendanceMonitoring } from '../components/AttendanceMonitoring';
import { MarksApproval } from '../components/MarksApproval';
import { MarksReport } from '../components/MarksReport';
import { RepositoryOversight } from '../components/RepositoryOversight';
import { NoticeManagement } from '../components/NoticeManagement';
import { EventManagement } from '../components/EventManagement';
import { BacklogManagement } from '../components/BacklogManagement';
import { BookOpen, Calendar, CheckSquare, CheckCircle, Award, FileText, Layers, Megaphone, Sparkles, AlertOctagon } from 'lucide-react';

export const HodDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('attendance'); // 'attendance', 'courses', or 'timetable'

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-purple-700 to-indigo-800 rounded-2xl p-6 text-white shadow-md mb-8">
          <div className="flex items-center gap-2 text-purple-200 text-xs font-semibold uppercase tracking-wider mb-1">
            <span>👔 Head of Department Portal</span>
          </div>
          <h1 className="text-2xl font-bold">Welcome, {user?.name}!</h1>
          <p className="text-purple-100 text-sm mt-1">
            Department of {user?.department} • Shree Devi Institute of Technology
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
            <span>Attendance Monitoring (Module 5)</span>
          </button>

          <button
            onClick={() => setActiveTab('marks-approval')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'marks-approval'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>CIE Marks Analytics & Register (Module 6)</span>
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
            <span>VTU Form-A & Marks Register (Step 6.7)</span>
          </button>

          <button
            onClick={() => setActiveTab('backlogs')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'backlogs'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            <span>Dept Arrears & Backlogs</span>
          </button>

          <button
            onClick={() => setActiveTab('repository-oversight')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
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
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'notices'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Circulars & Notice Board (Module 8)</span>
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
            <span>Campus Events & Activity Hub (Module 9)</span>
          </button>

          <button
            onClick={() => setActiveTab('courses')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              activeTab === 'courses'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Course Catalog & Faculty (Module 3)</span>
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
            <span>Department Timetable (Module 4)</span>
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'attendance' && <AttendanceMonitoring />}
        {activeTab === 'marks-approval' && <MarksApproval />}
        {activeTab === 'marks-report' && <MarksReport />}
        {activeTab === 'backlogs' && <BacklogManagement />}
        {activeTab === 'repository-oversight' && <RepositoryOversight />}
        {activeTab === 'notices' && <NoticeManagement />}
        {activeTab === 'events' && <EventManagement />}
        {activeTab === 'courses' && <CourseManagement />}
        {activeTab === 'timetable' && <TimetableManagement />}

      </main>
    </div>
  );
};
