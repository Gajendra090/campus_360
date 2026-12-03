import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { downloadAuthenticatedFile } from '../utils/fileDownload';
import {
  AlertTriangle,
  X,
  CheckCircle2,
  ExternalLink,
  Download,
  Paperclip,
  Clock,
  Building2,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';

export const EmergencyAlertBanner = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [urgentNotices, setUrgentNotices] = useState([]);
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState(() => {
    try {
      const stored = localStorage.getItem(`campus360_dismissed_alerts_${user?._id || 'anon'}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user) {
      fetchUrgentAlerts();
      const interval = setInterval(fetchUrgentAlerts, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Sync dismissed IDs to localStorage
  const handleDismiss = (noticeId) => {
    const updated = [...dismissedNoticeIds, noticeId];
    setDismissedNoticeIds(updated);
    try {
      localStorage.setItem(
        `campus360_dismissed_alerts_${user?._id || 'anon'}`,
        JSON.stringify(updated)
      );
    } catch (e) {
      console.warn('Could not persist alert dismissal:', e);
    }
  };

  const fetchUrgentAlerts = async () => {
    try {
      const token = getAuthToken();
      if (!token) return;
      const res = await fetch('/api/notices?priority=urgent', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        // Filter active urgent notices that haven't expired
        const active = data.data.filter((n) => {
          if (n.status !== 'published') return false;
          if (n.expiresAt && new Date(n.expiresAt) < new Date()) return false;
          return true;
        });
        setUrgentNotices(active);
      }
    } catch (err) {
      console.error('Error fetching emergency alerts:', err);
    }
  };

  // Filter out notices that the user has already acknowledged/dismissed in this session
  const visibleAlerts = urgentNotices.filter((n) => !dismissedNoticeIds.includes(n._id));

  if (!visibleAlerts || visibleAlerts.length === 0) {
    return null;
  }

  // Display the most critical urgent alert at the top
  const activeAlert = visibleAlerts[0];

  return (
    <>
      <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-md border-b-2 border-red-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            
            {/* Alert Headline & Pulsing Icon */}
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-40"></span>
                <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-white border border-white/30">
                  <ShieldAlert className="w-4 h-4 text-amber-200" />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-white text-red-700 shadow-2xs">
                    EMERGENCY ALERT
                  </span>
                  {visibleAlerts.length > 1 && (
                    <span className="text-[10px] bg-red-800/80 px-2 py-0.5 rounded font-bold">
                      +{visibleAlerts.length - 1} more alert(s)
                    </span>
                  )}
                  <span className="text-xs text-red-100 hidden md:inline">
                    • SDIT Emergency Broadcast
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-bold tracking-tight text-white mt-0.5 line-clamp-1">
                  {activeAlert.title}
                </h4>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                onClick={() => setSelectedNotice(activeAlert)}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-red-700 hover:bg-red-50 text-xs font-bold rounded-lg transition shadow-2xs cursor-pointer"
              >
                <span>Read Circular</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => handleDismiss(activeAlert._id)}
                title="Acknowledge & Dismiss Banner"
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-800/80 hover:bg-red-900 text-white text-xs font-medium rounded-lg transition border border-red-500/40 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-3xs sm:text-xs">Acknowledge</span>
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Emergency Circular Detail Modal */}
      {selectedNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 border-t-4 border-red-600">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded text-3xs font-black uppercase bg-red-100 text-red-800 border border-red-200">
                    URGENT ADVISORY
                  </span>
                  <span className="text-3xs text-slate-500 font-semibold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(selectedNotice.publishedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {selectedNotice.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedNotice(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Publisher Scoping Info */}
            <div className="bg-slate-50 rounded-xl p-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 border border-slate-200">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span>
                  Issued by: <strong className="text-slate-800">{selectedNotice.publishedBy?.name || 'SDIT Central Office'}</strong> ({selectedNotice.publishedBy?.role?.toUpperCase() || 'ADMIN'})
                </span>
              </div>
              <div className="text-3xs font-semibold text-slate-500">
                Department: {selectedNotice.targetDepartments?.join(', ')}
              </div>
            </div>

            {/* Notice Body */}
            <div className="max-h-72 overflow-y-auto text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed bg-slate-50/50 p-4 rounded-xl border border-slate-100">
              {selectedNotice.content}
            </div>

            {/* Attachments Section */}
            {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h5 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                  <span>Official Signed Circular Attachment</span>
                </h5>
                <div className="space-y-1.5">
                  {selectedNotice.attachments.map((file, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        downloadAuthenticatedFile(
                          file.fileUrl || `/api/notices/download/${file.fileName}`,
                          file.originalName || file.fileName || 'notice-attachment',
                          getAuthToken()
                        ).catch(() => {})
                      }
                      className="w-full text-left flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:border-red-400 hover:bg-red-50/40 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-slate-400 group-hover:text-red-600 shrink-0" />
                        <span className="text-xs font-semibold text-slate-800 truncate group-hover:text-red-700">
                          {file.originalName || file.fileName}
                        </span>
                      </div>
                      <Download className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-600 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => {
                  handleDismiss(selectedNotice._id);
                  setSelectedNotice(null);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Acknowledge & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
