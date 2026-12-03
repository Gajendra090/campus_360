import React from 'react';
import { useAuth } from '../context/AuthContext';
import { NotificationBell } from './NotificationBell';
import { EmergencyAlertBanner } from './EmergencyAlertBanner';
import { GraduationCap, LogOut, UserCheck, Shield, BookOpen } from 'lucide-react';

export const Navbar = () => {
  const { user, logout } = useAuth();

  // Role badge color scheme
  const roleBadgeStyles = {
    admin: 'bg-red-100 text-red-700 border-red-200',
    hod: 'bg-purple-100 text-purple-700 border-purple-200',
    faculty: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    student: 'bg-blue-100 text-blue-700 border-blue-200',
  };

  const roleIcons = {
    admin: <Shield className="w-3.5 h-3.5" />,
    hod: <UserCheck className="w-3.5 h-3.5" />,
    faculty: <BookOpen className="w-3.5 h-3.5" />,
    student: <GraduationCap className="w-3.5 h-3.5" />,
  };

  return (
    <header className="bg-white border-b border-slate-200 shadow-xs sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          
          {/* Logo & College Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-slate-900 tracking-tight">Campus360</span>
                <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-600 border border-slate-200">
                  SDIT
                </span>
              </div>
              <p className="text-xs text-slate-500">Shree Devi Institute of Technology, Mangalore</p>
            </div>
          </div>

          {/* User Profile & Logout */}
          {user && (
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col items-end">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800">{user.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium uppercase px-2 py-0.5 rounded-full border ${
                      roleBadgeStyles[user.role] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {roleIcons[user.role]}
                    {user.role}
                  </span>
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span>Dept: <strong className="text-slate-700">{user.department}</strong></span>
                  {user.collegeId && (
                    <>
                      <span>•</span>
                      <span>ID: <strong className="text-slate-700">{user.collegeId}</strong></span>
                    </>
                  )}
                  {user.role === 'student' && user.semester && (
                    <>
                      <span>•</span>
                      <span>Sem: <strong className="text-slate-700">{user.semester} {user.section}</strong></span>
                    </>
                  )}
                </div>
              </div>

              {/* Notification Bell */}
              <NotificationBell />

              {/* Logout Button */}
              <button
                onClick={logout}
                title="Sign Out"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}

        </div>
      </div>
      {user && <EmergencyAlertBanner />}
    </header>
  );
};
