import React, { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, Calendar, Clock, MapPin, User, Hash, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';

export const EventTicketModal = ({ ticket, event, user, onClose }) => {
  const printRef = useRef(null);

  if (!ticket && !event) return null;

  const eventTitle = ticket?.eventTitle || event?.title || 'SDIT Campus Event';
  const eventCategory = (ticket?.category || event?.category || 'General').toUpperCase();
  const eventVenue = ticket?.venue || event?.venue || 'Campus Auditorium, SDIT';
  const startDate = ticket?.startDate || event?.startDate;
  const ticketCode = ticket?.ticketCode || 'SDIT-EVT-PENDING';
  const isAttended = ticket?.status === 'attended';
  const teamName = ticket?.teamName;
  const registeredAt = ticket?.registeredAt || new Date();

  const studentName = user?.name || 'SDIT Student';
  const studentUsn = user?.collegeId || 'N/A';
  const studentDept = user?.department || 'CSE';
  const studentSem = user?.semester ? `Sem ${user?.semester}` : '';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top Accent Ribbon */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-700 text-white p-5 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition cursor-pointer print:hidden"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
          
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-blue-100 text-[10px] font-bold uppercase tracking-wider mb-2">
            <ShieldCheck className="w-3 h-3" />
            <span>Official Event Admission Pass</span>
          </div>
          
          <h2 className="text-xl font-bold tracking-tight">Shree Devi Institute of Technology</h2>
          <p className="text-blue-100 text-xs mt-0.5 font-medium">Kenjar, Mangalore - 574142 • Student Activity Cell</p>
        </div>

        {/* Printable Pass Body */}
        <div ref={printRef} className="p-6 space-y-5 bg-white">
          
          {/* Event Header info */}
          <div className="border-b border-dashed border-slate-300 pb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md uppercase tracking-wider">
                {eventCategory}
              </span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                isAttended 
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                  : 'bg-blue-100 text-blue-800 border border-blue-300'
              }`}>
                {isAttended ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>Checked In</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-blue-600" />
                    <span>Confirmed Entry</span>
                  </>
                )}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">{eventTitle}</h3>
            {teamName && (
              <p className="text-xs font-semibold text-purple-700 mt-1">
                👥 Team: <span className="font-bold">{teamName}</span>
              </p>
            )}
          </div>

          {/* Date, Time, Venue */}
          <div className="grid grid-cols-2 gap-3 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <div className="flex items-start gap-2">
              <Calendar className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-500 text-[10px] uppercase">Date & Time</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {startDate ? new Date(startDate).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  }) : 'TBD'}
                </p>
                <p className="text-[11px] text-slate-600">
                  {startDate ? new Date(startDate).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  }) : ''}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-500 text-[10px] uppercase">Venue</p>
                <p className="font-medium text-slate-900 mt-0.5 leading-tight">{eventVenue}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Main Campus, Mangalore</p>
              </div>
            </div>
          </div>

          {/* Attendee Details */}
          <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                {studentName.charAt(0)}
              </div>
              <div>
                <p className="font-bold text-slate-900 leading-tight">{studentName}</p>
                <p className="text-[11px] text-slate-600 font-mono">
                  {studentUsn} • {studentDept} {studentSem}
                </p>
              </div>
            </div>
          </div>

          {/* QR Code Centerpiece */}
          <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 text-center">
            <div className="p-2.5 bg-white rounded-xl shadow-xs border border-slate-200">
              <QRCodeSVG
                value={ticketCode}
                size={140}
                level="M"
                includeMargin={true}
              />
            </div>
            
            <div className="mt-2.5">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Digital Ticket ID</p>
              <p className="text-sm font-black font-mono text-slate-900 tracking-wider select-all mt-0.5">
                {ticketCode}
              </p>
            </div>
            
            <p className="text-[10px] text-slate-500 mt-1 max-w-[260px]">
              Present this digital pass or physical printout at the event venue registration desk for scanning.
            </p>
          </div>

          {/* Pass Footer details */}
          <div className="text-[10px] text-slate-600 flex justify-between items-center px-1 pt-1 border-t border-slate-100">
            <span>Issued: {new Date(registeredAt).toLocaleDateString('en-IN')}</span>
            <span className="font-mono text-slate-600">ID: SDIT-CAMPUS360</span>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2.5 print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Pass / PDF</span>
          </button>
        </div>

      </div>
    </div>
  );
};
