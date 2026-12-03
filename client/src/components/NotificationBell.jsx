import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  ExternalLink,
  Megaphone,
  FileText,
  Award,
  AlertTriangle,
  Clock,
  X,
  RefreshCw,
} from 'lucide-react';

export const NotificationBell = () => {
  const { user, token: authToken } = useAuth();
  const navigate = useNavigate();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterUnreadOnly, setFilterUnreadOnly] = useState(false);

  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Poll unread count on mount and periodically (every 30 seconds)
  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Fetch full notifications list whenever drawer is opened or filter changes
  useEffect(() => {
    if (isOpen && user) {
      fetchNotifications();
    }
  }, [isOpen, filterUnreadOnly]);

  // 1. Fetch unread count badge
  const fetchUnreadCount = async () => {
    try {
      const token = getAuthToken();
      if (!token) return;
      const res = await fetch('/api/notifications/unread-count', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && typeof data.count === 'number') {
        setUnreadCount(data.count);
      }
    } catch (err) {
      console.error('Error fetching notification count:', err);
    }
  };

  // 2. Fetch notifications list
  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const params = new URLSearchParams({
        ...(filterUnreadOnly ? { unreadOnly: 'true' } : {}),
        limit: '30',
      });
      const res = await fetch(`/api/notifications?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data || []);
        if (typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
      }
    } catch (err) {
      console.error('Error fetching notifications list:', err);
    } finally {
      setLoading(false);
    }
  };

  // 3. Mark single notification as read
  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === id ? { ...n, isRead: true, readAt: new Date() } : n))
        );
        if (typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        } else {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      }
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  };

  // 4. Mark all as read
  const handleMarkAllAsRead = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/notifications/read-all', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  };

  // 5. Delete notification
  const handleDeleteNotification = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications((prev) => prev.filter((n) => n._id !== id));
        if (typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
      }
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  // 6. Handle notification click & navigation
  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await handleMarkAsRead(notif._id);
    }

    setIsOpen(false);

    const roleHomeMap = {
      admin: '/admin',
      hod: '/hod',
      faculty: '/faculty',
      student: '/student',
    };
    const roleHome = roleHomeMap[user?.role] || '/login';
    const validRoutes = ['/admin', '/hod', '/faculty', '/student'];

    // Navigate only to valid SPA dashboard routes instead of non-existent paths
    if (notif.link && validRoutes.includes(notif.link.trim())) {
      navigate(notif.link.trim());
    } else {
      navigate(roleHome);
    }
  };

  // Type Icon Resolver
  const renderTypeIcon = (type) => {
    switch (type) {
      case 'urgent_alert':
        return <AlertTriangle className="w-4 h-4 text-rose-600" />;
      case 'assignment':
        return <FileText className="w-4 h-4 text-indigo-600" />;
      case 'marks_published':
        return <Award className="w-4 h-4 text-emerald-600" />;
      case 'attendance_alert':
        return <Clock className="w-4 h-4 text-amber-600" />;
      case 'notice':
      default:
        return <Megaphone className="w-4 h-4 text-blue-600" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        title="In-App Notifications"
        aria-label="Notifications"
        className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer border border-slate-200"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-3xs font-black text-white ring-2 ring-white animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
          
          {/* Header */}
          <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-indigo-300" />
              <span className="font-bold text-xs uppercase tracking-wider">In-App Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-3xs font-black">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  title="Mark all as read"
                  className="text-3xs font-bold text-indigo-200 hover:text-white flex items-center gap-1 cursor-pointer hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Read</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sub-toolbar: Filter tabs */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setFilterUnreadOnly(false)}
                className={`px-2 py-0.5 rounded text-3xs font-bold transition cursor-pointer ${
                  !filterUnreadOnly
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterUnreadOnly(true)}
                className={`px-2 py-0.5 rounded text-3xs font-bold transition cursor-pointer ${
                  filterUnreadOnly
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Unread Only
              </button>
            </div>

            <button
              onClick={fetchNotifications}
              title="Refresh alerts"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>

          {/* Notifications Scrollable List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 font-medium">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                Loading alerts...
              </div>
            ) : notifications.length > 0 ? (
              notifications.map((notif) => (
                <div
                  key={notif._id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 transition cursor-pointer flex gap-3 hover:bg-slate-50 relative group ${
                    !notif.isRead ? 'bg-blue-50/50' : 'bg-white'
                  }`}
                >
                  {/* Category Icon */}
                  <div className="mt-0.5 p-2 rounded-xl bg-slate-100 shrink-0 h-8 w-8 flex items-center justify-center">
                    {renderTypeIcon(notif.type)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1 mb-0.5">
                      <h4
                        className={`text-xs line-clamp-1 ${
                          !notif.isRead ? 'font-black text-slate-900' : 'font-semibold text-slate-700'
                        }`}
                      >
                        {notif.title}
                      </h4>

                      {/* Unread dot */}
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />
                      )}
                    </div>

                    <p className="text-3xs text-slate-600 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between text-3xs text-slate-400">
                      <span>
                        {new Date(notif.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>

                      {/* Action buttons on hover */}
                      <div className="flex items-center gap-1.5 opacity-90 group-hover:opacity-100">
                        {!notif.isRead && (
                          <button
                            title="Mark as read"
                            onClick={(e) => handleMarkAsRead(notif._id, e)}
                            className="p-1 rounded hover:bg-blue-100 text-blue-600 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          title="Dismiss"
                          onClick={(e) => handleDeleteNotification(notif._id, e)}
                          className="p-1 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-slate-400 font-medium">
                <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                No {filterUnreadOnly ? 'unread ' : ''}notifications at this time.
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-2 bg-slate-50 border-t border-slate-200 text-center">
            <span className="text-3xs text-slate-500 font-medium">
              Campus360 Notification Center • SDIT Mangalore
            </span>
          </div>

        </div>
      )}
    </div>
  );
};
