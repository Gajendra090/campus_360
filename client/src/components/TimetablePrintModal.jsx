import React, { useRef, useState } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Printer,
  Download,
  X,
  GraduationCap,
  Building2,
  CheckCircle,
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

const DEPT_FULL_NAMES = {
  CSE: 'Computer Science & Engineering',
  ISE: 'Information Science & Engineering',
  AIML: 'Artificial Intelligence & Machine Learning',
  ECE: 'Electronics & Communication Engineering',
  ME: 'Mechanical Engineering',
  CIVIL: 'Civil Engineering',
  MBA: 'Master of Business Administration',
  MCA: 'Master of Computer Applications',
  BASIC: 'Basic Sciences & Humanities',
};

export const TimetablePrintModal = ({ timetable, onClose }) => {
  const printRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  if (!timetable) return null;

  const { department, semester, section, academicYear, slots = [] } = timetable;
  const deptFullName = DEPT_FULL_NAMES[department] || department;

  // Helper to find slot
  const getSlot = (day, period) => {
    return slots.find((s) => s.day === day && s.period === period);
  };

  // Collect unique courses in this timetable for the Course-Faculty legend table
  const uniqueCoursesMap = new Map();
  slots.forEach((s) => {
    if (s.course && !uniqueCoursesMap.has(s.course.code)) {
      uniqueCoursesMap.set(s.course.code, {
        code: s.course.code,
        name: s.course.name,
        credits: s.course.credits,
        type: s.course.type,
        faculty: s.faculty?.name || 'Faculty',
        classroom: s.classroom,
      });
    }
  });
  const legendCourses = Array.from(uniqueCoursesMap.values());

  // 1-Click Direct PDF Generation using html2canvas + jsPDF
  const handleDownloadPDF = async () => {
    if (!printRef.current) return;
    setDownloading(true);

    try {
      const element = printRef.current;
      const canvas = await html2canvas(element, {
        scale: 2, // High resolution
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      // Fit canvas image within A4 Landscape margins
      const margin = 6;
      const printWidth = pdfWidth - margin * 2;
      const printHeight = (canvas.height * printWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', margin, margin, printWidth, Math.min(printHeight, pdfHeight - margin * 2));
      pdf.save(`SDIT_Timetable_${department}_Sem${semester}_Sec${section}_${academicYear}.pdf`);
    } catch (err) {
      console.error('PDF export error:', err);
      alert('Failed to generate PDF. You can also use the Print button.');
    } finally {
      setDownloading(false);
    }
  };

  // Browser Print trigger
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static">
      
      {/* Modal Container */}
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl overflow-hidden my-auto print:border-none print:shadow-none print:max-w-none print:w-full">
        
        {/* Top Controls Bar (Hidden during Print) */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-sm">
              Official Timetable Export — {department} Sem {semester} '{section}'
            </h3>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleDownloadPDF}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              <Download className={`w-3.5 h-3.5 ${downloading ? 'animate-bounce' : ''}`} />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================================================================== */}
        {/* PRINTABLE A4 LANDSCAPE LETTERHEAD DOCUMENT                        */}
        {/* ================================================================== */}
        <div
          ref={printRef}
          id="printable-timetable-doc"
          className="p-8 bg-white text-slate-900 font-sans print:p-4 text-xs"
        >
          {/* Institutional Letterhead Header */}
          <div className="border-b-2 border-slate-900 pb-3 mb-3 text-center relative">
            
            {/* College Logo / Insignia Placeholder */}
            <div className="absolute left-2 top-1 flex flex-col items-center">
              <div className="w-14 h-14 rounded-full border-2 border-slate-800 flex items-center justify-center bg-slate-50">
                <GraduationCap className="w-8 h-8 text-slate-800" />
              </div>
              <span className="text-[9px] font-bold tracking-tight text-slate-700 mt-0.5">ESTD 2006</span>
            </div>

            {/* Institution Titles */}
            <div className="px-16">
              <h1 className="text-xl font-extrabold uppercase tracking-tight text-slate-950 font-serif">
                Shree Devi Institute of Technology
              </h1>
              <p className="text-[11px] font-semibold text-slate-700 tracking-wide mt-0.5">
                Airport Road, Kenjar, Mangalore – 574 142, Karnataka, India
              </p>
              <p className="text-[10px] text-slate-600 italic">
                (Affiliated to Visvesvaraya Technological University, Belagavi & Approved by AICTE, New Delhi)
              </p>
              
              <div className="mt-2 pt-1 border-t border-slate-300">
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  Department of {deptFullName}
                </h2>
                <h3 className="text-xs font-bold text-slate-800 tracking-wide mt-0.5">
                  CLASS TIME TABLE — ACADEMIC YEAR {academicYear}
                </h3>
              </div>
            </div>

            {/* Accreditation / Quality Badge Placeholder */}
            <div className="absolute right-2 top-1 flex flex-col items-center text-right">
              <div className="w-14 h-14 rounded-lg border border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-1">
                <span className="text-[10px] font-extrabold text-slate-800">SDIT</span>
                <span className="text-[8px] font-semibold text-slate-600">VTU / AICTE</span>
              </div>
              <span className="text-[9px] font-mono text-slate-500 mt-0.5">ISO 9001</span>
            </div>

          </div>

          {/* Class Meta Details Bar */}
          <div className="bg-slate-100 border border-slate-300 rounded-md px-4 py-1.5 mb-3 flex items-center justify-between text-[11px] font-semibold">
            <div>
              <span>Program: </span>
              <strong className="text-slate-950 uppercase">B.E. ({department})</strong>
            </div>
            <div>
              <span>Semester: </span>
              <strong className="text-slate-950">{semester}</strong>
            </div>
            <div>
              <span>Section: </span>
              <strong className="text-slate-950">'{section}'</strong>
            </div>
            <div>
              <span>Classroom: </span>
              <strong className="text-slate-950 font-mono">
                {legendCourses[0]?.classroom || 'LH-204'}
              </strong>
            </div>
            <div>
              <span>Effective Date: </span>
              <strong className="text-slate-950">Current Academic Session</strong>
            </div>
          </div>

          {/* Master Timetable Grid */}
          <div className="overflow-x-auto mb-3">
            <table className="w-full border-collapse border border-slate-400 text-center text-[10px]">
              <thead>
                <tr className="bg-slate-200 text-slate-900 font-bold border-b border-slate-400">
                  <th className="py-2 px-2 border border-slate-400 w-24">DAY / TIME</th>
                  {PERIODS.map((p) => (
                    <th key={p.num} className="py-1.5 px-1 border border-slate-400">
                      <div>PERIOD {p.num}</div>
                      <div className="text-[9px] font-normal text-slate-600">{p.time}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day} className="border-b border-slate-400">
                    <td className="py-2 px-2 font-bold bg-slate-100 border border-slate-400 text-slate-900 uppercase">
                      {day.slice(0, 3)}
                    </td>

                    {PERIODS.map((p) => {
                      const slot = getSlot(day, p.num);

                      return (
                        <td
                          key={p.num}
                          className="py-1.5 px-1 border border-slate-400 align-top h-14 w-28 bg-white"
                        >
                          {slot ? (
                            <div className="flex flex-col justify-between h-full">
                              <div>
                                <span className="font-mono font-bold text-slate-950 text-[10px]">
                                  {slot.course?.code}
                                </span>
                                <div className="text-[9px] font-semibold text-slate-800 line-clamp-1 leading-tight">
                                  {slot.course?.name}
                                </div>
                              </div>
                              <div className="mt-1 pt-0.5 border-t border-slate-200 text-[8.5px] text-slate-600 flex items-center justify-between">
                                <span className="truncate">{slot.faculty?.name?.split(' ')[0] || 'Faculty'}</span>
                                <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1 rounded">
                                  {slot.classroom}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300 text-[9px]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Subject & Faculty Reference Legend Table */}
          <div className="mb-4">
            <h4 className="text-[10px] font-bold text-slate-900 uppercase tracking-wider mb-1">
              Course Details & Faculty In-Charge
            </h4>
            <table className="w-full border-collapse border border-slate-300 text-[9.5px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <th className="py-1 px-2 border border-slate-300 text-left w-20">Code</th>
                  <th className="py-1 px-2 border border-slate-300 text-left">Course Title</th>
                  <th className="py-1 px-2 border border-slate-300 w-16">Credits</th>
                  <th className="py-1 px-2 border border-slate-300 w-16">Type</th>
                  <th className="py-1 px-2 border border-slate-300 text-left">Faculty In-Charge</th>
                  <th className="py-1 px-2 border border-slate-300 w-24">Initial</th>
                </tr>
              </thead>
              <tbody>
                {legendCourses.map((c) => (
                  <tr key={c.code} className="border-b border-slate-300">
                    <td className="py-1 px-2 font-mono font-bold text-slate-950 border border-slate-300">
                      {c.code}
                    </td>
                    <td className="py-1 px-2 font-medium text-slate-900 border border-slate-300">
                      {c.name}
                    </td>
                    <td className="py-1 px-2 text-center border border-slate-300 font-bold">
                      {c.credits}
                    </td>
                    <td className="py-1 px-2 text-center uppercase border border-slate-300 text-[8.5px]">
                      {c.type}
                    </td>
                    <td className="py-1 px-2 font-semibold text-slate-800 border border-slate-300">
                      {c.faculty}
                    </td>
                    <td className="py-1 px-2 border border-slate-300"></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Formal Authorized Signature Space */}
          <div className="pt-6 mt-4 border-t border-slate-300 grid grid-cols-3 text-center text-[10.5px]">
            <div>
              <div className="mb-8 font-serif italic text-slate-400">[Signature Space]</div>
              <div className="border-t border-slate-900 pt-1 font-bold text-slate-950 uppercase">
                Time Table Coordinator
              </div>
              <div className="text-[9px] text-slate-500">Dept. of {department}</div>
            </div>

            <div>
              <div className="mb-8 font-serif italic text-slate-400">[Signature Space]</div>
              <div className="border-t border-slate-900 pt-1 font-bold text-slate-950 uppercase">
                Head of Department (HOD)
              </div>
              <div className="text-[9px] text-slate-500">Dept. of {department}</div>
            </div>

            <div>
              <div className="mb-8 font-serif italic text-slate-400">[Signature Space]</div>
              <div className="border-t border-slate-900 pt-1 font-bold text-slate-950 uppercase">
                Principal
              </div>
              <div className="text-[9px] text-slate-500">Shree Devi Institute of Technology</div>
            </div>
          </div>

          {/* Official Document Footer */}
          <div className="mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[8px] text-slate-400 font-mono">
            <span>SDIT Campus360 Academic Management System • Generated on {new Date().toLocaleDateString('en-IN')}</span>
            <span>Document Ref: SDIT/TT/{department}/{semester}{section}/{academicYear}</span>
          </div>

        </div>

      </div>

    </div>
  );
};
