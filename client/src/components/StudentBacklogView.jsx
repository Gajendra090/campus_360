import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  BookOpen,
  Award,
  RefreshCw,
  ShieldCheck,
  Calendar,
  Layers,
  FileText,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

export const StudentBacklogView = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('ACTIVE'); // 'ACTIVE' or 'CLEARED'

  useEffect(() => {
    fetchBacklogs();
  }, []);

  const fetchBacklogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/backlogs/my-backlogs', {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      } else {
        setError(json.message || 'Failed to load backlog history.');
      }
    } catch (err) {
      console.error('Error fetching backlogs:', err);
      setError('Network connection error while retrieving academic backlog records.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Loading Backlog Records...</h3>
        <p className="text-xs text-slate-500 mt-1">Retrieving verified academic examination history</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center shadow-xs">
        <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Unable to Load Backlogs</h3>
        <p className="text-xs text-slate-500 mt-1">{error}</p>
        <button
          onClick={fetchBacklogs}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
        >
          Try Again
        </button>
      </div>
    );
  }

  const summary = data?.summary || {};
  const activeBacklogs = data?.activeBacklogs || [];
  const clearedBacklogs = data?.clearedBacklogs || [];

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>VTU Academic Progression & Backlog Record</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Academic Backlog Portal</h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Official verification of active arrears, supplementary attempts, and academic clearance.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                summary.isEligibleForPromotions
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
              }`}
            >
              {summary.isEligibleForPromotions ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Eligible for Year Progression (VTU Rule)</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>Progression Warning: Arrears Exceed Cutoff</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Stat Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Active Backlogs
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl font-extrabold ${
                summary.activeCount > 0 ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {summary.activeCount}
            </span>
            <span className="text-xs text-slate-500">Subject Arrears Pending</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Requires supplementary examination registration
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Cleared Backlogs
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-blue-600">
              {summary.clearedCount}
            </span>
            <span className="text-xs text-slate-500">Successfully Cleared</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Verified by Examination Control Board
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Total Arrear History
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {summary.totalBacklogsRecorded}
            </span>
            <span className="text-xs text-slate-500">Subjects Recorded</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Continuous academic transcript history
          </p>
        </div>
      </div>

      {/* 3. Tab Controls */}
      <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('ACTIVE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'ACTIVE'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Active Backlogs ({summary.activeCount})</span>
        </button>

        <button
          onClick={() => setActiveTab('CLEARED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'CLEARED'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CheckCircle className="w-4 h-4 text-emerald-500" />
          <span>Cleared Backlogs History ({summary.clearedCount})</span>
        </button>
      </div>

      {/* 4. Tab Content */}
      {activeTab === 'ACTIVE' && (
        <div className="space-y-4">
          {activeBacklogs.length === 0 ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center text-emerald-800">
              <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-base font-bold">All Clear! No Active Backlogs</h3>
              <p className="text-xs text-emerald-700 mt-1">
                You have passed all registered VTU courses with zero pending arrears.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeBacklogs.map((b) => (
                <div
                  key={b._id}
                  className="bg-white rounded-2xl border border-amber-200 p-5 shadow-2xs hover:shadow-sm transition"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                        Semester {b.semesterFailed} Arrear
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-1">
                        {b.course?.code} — {b.course?.name}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Course Credits: {b.course?.credits || 3} • Type: {b.course?.type || 'Theory'}
                      </p>
                    </div>
                    <span className="px-2 py-1 rounded-lg text-xs font-extrabold bg-red-50 text-red-600 border border-red-200">
                      Active
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-2 mb-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Examination Attempts:</span>
                      <strong className="text-slate-800">{b.attemptsCount} Attempt(s) Taken</strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Academic Year:</span>
                      <strong className="text-slate-800">{b.academicYear}</strong>
                    </div>
                  </div>

                  {/* Attempt History List */}
                  <div>
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Attempt Log:
                    </h5>
                    <div className="space-y-1.5">
                      {b.attempts.map((att, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50/80 border border-slate-100"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700">Attempt #{att.attemptNumber}</span>
                            <span className="text-[10px] text-slate-400">({att.examMonthYear})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600">Marks: <strong>{att.externalMarksSecured}/100</strong></span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                              Grade {att.grade}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'CLEARED' && (
        <div className="space-y-4">
          {clearedBacklogs.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center text-slate-500">
              <Clock className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-700">No Cleared Arrears on Record</h3>
              <p className="text-xs text-slate-400 mt-1">Cleared courses will appear here once finalized by HOD/Admin.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-2xs">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Semester Failed</th>
                    <th className="py-3 px-4">Attempts Taken</th>
                    <th className="py-3 px-4">Clearance Date</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clearedBacklogs.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <strong className="text-slate-900 block">{b.course?.code}</strong>
                        <span className="text-slate-500">{b.course?.name}</span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">Semester {b.semesterFailed}</td>
                      <td className="py-3 px-4 text-slate-700">{b.attemptsCount} Attempt(s)</td>
                      <td className="py-3 px-4 text-slate-600">
                        {b.clearedDate ? new Date(b.clearedDate).toLocaleDateString('en-IN') : 'Verified'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle className="w-3.5 h-3.5" /> Cleared
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
