import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Award,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  FileText,
  Clock,
  Printer,
  RefreshCw,
  HelpCircle,
  ChevronRight,
  ShieldCheck,
  Send,
  X,
} from 'lucide-react';

export const SemesterResultsView = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [resultsList, setResultsList] = useState([]);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Revaluation Modal
  const [showRevalModal, setShowRevalModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [revalRemarks, setRevalRemarks] = useState('');
  const [submittingReval, setSubmittingReval] = useState(false);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/exams/my-results', {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setResultsList(json.data);
      } else {
        setError(json.message || 'No semester results published yet.');
      }
    } catch (err) {
      console.error('Error fetching semester results:', err);
      setError('Network connection error while retrieving semester examination results.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyRevaluation = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSubmittingReval(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/exams/revaluation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({
          courseId: selectedCourse.course?._id || selectedCourse.course || selectedCourse._id,
          examSession: selectedCourse.examSession,
          remarks: revalRemarks || 'Requesting re-totalling & answer script review',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg(
          `Revaluation applied for ${selectedCourse.code}. Fee receipt of ₹500 generated.`
        );
        setShowRevalModal(false);
        setRevalRemarks('');
      } else {
        setError(json.message || 'Failed to submit revaluation request.');
      }
    } catch (err) {
      console.error('Error applying revaluation:', err);
      setError('Network error during revaluation submission.');
    } finally {
      setSubmittingReval(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Loading Semester End Results...</h3>
        <p className="text-xs text-slate-500 mt-1">Retrieving official VTU university grade cards</p>
      </div>
    );
  }

  const latestResult = resultsList[resultsList.length - 1];

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>VTU University Grade Card & Performance Transcript</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Semester Examination Results
            </h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Official university semester-end examination statement, SGPA, CGPA, and revaluation portal.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer border border-white/20 shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Grade Statement</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Key Academic Metrics */}
      {latestResult && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Semester SGPA
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-blue-600">{latestResult.sgpa}</span>
              <span className="text-xs text-slate-500">/ 10.00</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Semester {latestResult.semester} Performance</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Cumulative CGPA
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-indigo-600">{latestResult.cgpa}</span>
              <span className="text-xs text-slate-500">/ 10.00</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Overall Degree Progression</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Credits Earned
            </span>
            <div className="text-3xl font-extrabold text-emerald-600">
              {latestResult.totalCreditsEarned}
              <span className="text-xs font-normal text-slate-500 ml-1.5">
                / {latestResult.totalCreditsRegistered}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">All prescribed credits secured</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Classification
            </span>
            <div className="text-sm font-extrabold text-slate-900 mt-2 leading-tight">
              {latestResult.classAwarded}
            </div>
            <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Verified Transcript
            </span>
          </div>
        </div>
      )}

      {/* Error / Success Banners */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 3. Detailed Subject Grade Table */}
      {resultsList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 shadow-2xs">
          <Award className="w-10 h-10 mx-auto mb-2 text-slate-300" />
          <p className="text-sm font-bold text-slate-700">No semester results published yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            Official VTU grade cards will appear here once published by the Examination Section.
          </p>
        </div>
      ) : resultsList.map((resItem, sIdx) => (
        <div
          key={sIdx}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
        >
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Semester {resItem.semester} Examination Statement ({resItem.examSession})
              </h3>
              <p className="text-[11px] text-slate-500">
                Academic Year: {resItem.academicYear} • Published: {new Date(resItem.publishedDate).toLocaleDateString('en-IN')}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-blue-700">SGPA: {resItem.sgpa}</span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-bold text-indigo-700">CGPA: {resItem.cgpa}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Course Code & Name</th>
                  <th className="py-3 px-4 text-center">Credits</th>
                  <th className="py-3 px-4 text-center">CIE Marks (50)</th>
                  <th className="py-3 px-4 text-center">SEE Marks (50)</th>
                  <th className="py-3 px-4 text-center">Total (100)</th>
                  <th className="py-3 px-4 text-center">Letter Grade</th>
                  <th className="py-3 px-4 text-center">Result</th>
                  <th className="py-3 px-4 text-right">Revaluation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resItem.subjects.map((sub, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4">
                      <strong className="text-slate-900 block font-mono">{sub.code}</strong>
                      <span className="text-slate-600">{sub.name}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-700">{sub.credits}</td>
                    <td className="py-3 px-4 text-center text-slate-700">{sub.internalMarks}</td>
                    <td className="py-3 px-4 text-center text-slate-700">{sub.externalMarks}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-slate-900">
                      {sub.totalMarks}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-md font-bold text-xs bg-blue-50 text-blue-700 border border-blue-200">
                        {sub.grade}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {(() => {
                        const resultVal = (sub.result || 'PASS').toUpperCase();
                        const isPass = resultVal === 'PASS';
                        return (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPass
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {resultVal}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedCourse({ ...sub, examSession: resItem.examSession });
                          setShowRevalModal(true);
                        }}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition cursor-pointer"
                      >
                        Apply Reval
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* Modal: Revaluation Application */}
      {showRevalModal && selectedCourse && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl border border-slate-200 my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-slate-900">
                Apply for Answer Script Revaluation
              </h3>
              <button
                onClick={() => setShowRevalModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              You are applying for scrutiny/revaluation for{' '}
              <strong className="text-slate-900">{selectedCourse.code} - {selectedCourse.name}</strong>.
            </p>

            <form onSubmit={handleApplyRevaluation} className="space-y-4 text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>Prescribed VTU Revaluation Fee:</span>
                  <span>₹500.00</span>
                </div>
                <p className="text-[11px] text-amber-700">
                  Fee will be debited or logged to your college examination ledger.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Reason / Remarks for Revaluation
                </label>
                <textarea
                  rows="3"
                  value={revalRemarks}
                  onChange={(e) => setRevalRemarks(e.target.value)}
                  placeholder="e.g. Expected 45+ marks based on official scheme of evaluation..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRevalModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReval}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {submittingReval ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Submit Application</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
