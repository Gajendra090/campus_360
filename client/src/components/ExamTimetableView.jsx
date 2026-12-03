import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Clock,
  MapPin,
  FileText,
  Printer,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  QrCode,
  Award,
  BookOpen,
  X,
  ExternalLink,
} from 'lucide-react';
import QRCode from 'qrcode';

export const ExamTimetableView = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [schedule, setSchedule] = useState(null);
  const [error, setError] = useState(null);
  const [showHallTicketModal, setShowHallTicketModal] = useState(false);
  const [hallTicketData, setHallTicketData] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    fetchTimetable();
  }, []);

  const fetchTimetable = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/exams/timetable', {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setSchedule(json.data);
      } else {
        setError(json.message || 'No examination timetable published yet.');
      }
    } catch (err) {
      console.error('Error fetching exam timetable:', err);
      setError('Network connection error while retrieving examination timetable.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenHallTicket = async () => {
    try {
      const res = await fetch('/api/exams/hall-ticket', {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const json = await res.json();
      if (json.success && json.data?.hallTicket) {
        setHallTicketData(json.data);
        const qrString = `SDIT-VTU-ADMIT-CARD:${json.data.hallTicket.hallTicketNumber}:${json.data.student?.collegeId}`;
        const qr = await QRCode.toDataURL(qrString, { width: 150, margin: 1 });
        setQrDataUrl(qr);
        setShowHallTicketModal(true);
      } else {
        setError(json.message || 'No hall ticket has been issued yet for your account.');
      }
    } catch (err) {
      console.error('Error loading hall ticket:', err);
      setError('Network error while retrieving hall ticket.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Loading Examination Timetable...</h3>
        <p className="text-xs text-slate-500 mt-1">Retrieving official VTU semester-end schedule</p>
      </div>
    );
  }

  const slots = schedule?.slots || [];

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300 mb-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>Visvesvaraya Technological University (VTU) Examination Session</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              {schedule?.examSession || 'Semester End Examination'}
            </h1>
            <p className="text-xs md:text-sm text-slate-300 mt-1">
              Department of {schedule?.department || user?.department} • Semester {schedule?.semester || user?.semester} • Academic Year {schedule?.academicYear || '2024-2025'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleOpenHallTicket}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>View & Print VTU Hall Ticket</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Schedule Grid / Table */}
      {error && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Published Examination Schedule ({slots.length} Theory & Practical Papers)
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            VTU Approved Schedule
          </span>
        </div>

        {slots.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Calendar className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-xs font-semibold">No examination slots found for this session.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Exam Date & Day</th>
                  <th className="py-3.5 px-4">Session Timing</th>
                  <th className="py-3.5 px-4">Course Code & Subject Title</th>
                  <th className="py-3.5 px-4">Credits</th>
                  <th className="py-3.5 px-4">Exam Hall / Venue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slots.map((s, idx) => {
                  const examD = new Date(s.examDate);
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-3.5 px-4">
                        <strong className="text-slate-900 block">
                          {examD.toLocaleDateString('en-IN', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </strong>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-blue-500" /> {s.sessionTime}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <strong className="text-slate-900 font-mono block">
                          {s.course?.code}
                        </strong>
                        <span className="text-slate-600">{s.course?.name}</span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-700">
                        {s.course?.credits || 3} Credits
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-slate-700 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span>{s.examBlock}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Formal Hall Ticket Modal with Printable Layout */}
      {showHallTicketModal && hallTicketData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 md:p-8 shadow-2xl border border-slate-300 my-8">
            
            {/* Modal Actions */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-6 print:hidden">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Official VTU Admit Card Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Hall Ticket</span>
                </button>
                <button
                  onClick={() => setShowHallTicketModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Formal Printable VTU Hall Ticket Document */}
            <div className="border-2 border-slate-900 p-6 rounded-xl space-y-6">
              
              {/* College Header */}
              <div className="text-center border-b-2 border-slate-900 pb-4">
                <h2 className="text-lg md:text-xl font-extrabold uppercase tracking-tight text-slate-900">
                  Visvesvaraya Technological University, Belagavi
                </h2>
                <h3 className="text-sm font-bold text-blue-900 uppercase">
                  Shree Devi Institute of Technology, Kenjar, Mangalore - 574142
                </h3>
                <div className="inline-block mt-2 px-3 py-1 bg-slate-900 text-white text-xs font-bold rounded-md uppercase tracking-wider">
                  Admission Ticket (Hall Ticket) — {hallTicketData.hallTicket?.examSession}
                </div>
              </div>

              {/* Student Details & QR Code Bar */}
              <div className="grid grid-cols-3 gap-4 items-center bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
                <div className="col-span-2 space-y-1.5">
                  <div>
                    <span className="text-slate-500">Candidate Name: </span>
                    <strong className="text-slate-900 uppercase font-bold">
                      {hallTicketData.student?.name}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">University Seat No (USN): </span>
                    <strong className="text-blue-900 font-mono font-extrabold text-sm">
                      {hallTicketData.student?.collegeId}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Department / Branch: </span>
                    <strong className="text-slate-900">
                      {hallTicketData.student?.department} Engineering
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Semester & Section: </span>
                    <strong className="text-slate-900">
                      Semester {hallTicketData.student?.semester} ('{hallTicketData.student?.section || 'A'}')
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Hall Ticket Reference: </span>
                    <strong className="font-mono text-slate-700">
                      {hallTicketData.hallTicket?.hallTicketNumber}
                    </strong>
                  </div>
                </div>

                {/* QR Code Verification */}
                <div className="flex flex-col items-center justify-center text-center">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Verification QR"
                      className="w-24 h-24 border border-slate-300 rounded-md p-1 bg-white"
                    />
                  )}
                  <span className="text-[10px] text-slate-500 font-mono mt-1">Official VTU Digital Seal</span>
                </div>
              </div>

              {/* Registered Subject Roster Table */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Eligible Registered Examination Subjects:
                </h4>
                <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-slate-300">
                  <thead className="bg-slate-100 font-bold uppercase text-slate-700 border-b border-slate-300">
                    <tr>
                      <th className="p-2 border-r border-slate-300">Subject Code</th>
                      <th className="p-2 border-r border-slate-300">Course Title</th>
                      <th className="p-2 border-r border-slate-300">Date & Session</th>
                      <th className="p-2 border-r border-slate-300">Type</th>
                      <th className="p-2 text-center">Invigilator Sign</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(hallTicketData.hallTicket?.subjects || []).map((sub, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-mono font-bold border-r border-slate-200">
                          {sub.courseCode}
                        </td>
                        <td className="p-2 border-r border-slate-200">{sub.courseName}</td>
                        <td className="p-2 border-r border-slate-200">
                          {sub.examDate
                            ? new Date(sub.examDate).toLocaleDateString('en-IN')
                            : 'Scheduled'}{' '}
                          • {sub.sessionTime || 'Morning'}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          {sub.isBacklog ? (
                            <span className="font-bold text-amber-600">Arrear</span>
                          ) : (
                            <span className="text-slate-600">Regular</span>
                          )}
                        </td>
                        <td className="p-2 border-slate-200 h-8"></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>

              {/* Signature Blocks */}
              <div className="grid grid-cols-2 pt-10 text-xs">
                <div className="text-center">
                  <div className="w-48 border-b border-slate-900 mx-auto mb-1"></div>
                  <span className="font-semibold text-slate-700">Signature of Candidate</span>
                </div>
                <div className="text-center">
                  <div className="w-48 border-b border-slate-900 mx-auto mb-1"></div>
                  <span className="font-bold text-slate-900">Chief Superintendent / Principal</span>
                  <span className="text-[10px] text-slate-500 block">SDIT Mangalore (VTU Exam Center)</span>
                </div>
              </div>

              {/* Instructions */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[10px] text-slate-600 space-y-1">
                <strong className="block text-slate-800">Important Instructions to Candidate:</strong>
                <ol className="list-decimal pl-4 space-y-0.5">
                  {hallTicketData.instructions.map((ins, i) => (
                    <li key={i}>{ins}</li>
                  ))}
                </ol>
              </div>

            </div>

          </div>
        </div>
      )}
    </div>
  );
};
