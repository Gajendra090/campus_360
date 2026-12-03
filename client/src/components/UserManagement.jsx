import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from './PasswordInput';
import { StudentExcelImport } from './StudentExcelImport';
import { PaginationControls } from './PaginationControls';
import {
  Search,
  Plus,
  Trash2,
  Edit3,
  UserCheck,
  UserX,
  Filter,
  X,
  RefreshCw,
  GraduationCap,
  BookOpen,
  Shield,
  CheckCircle,
  AlertCircle,
  Layers,
  FileSpreadsheet,
  Users,
} from 'lucide-react';

const DEPARTMENTS = [
  'ALL',
  'CSE',
  'ISE',
  'AIML',
  'ECE',
  'ME',
  'CIVIL',
  'MBA',
  'MCA',
  'BASIC',
  'ADMIN',
];

const ROLES = [
  { value: 'ALL', label: 'All Roles' },
  { value: 'student', label: 'Students' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'hod', label: 'HODs' },
  { value: 'admin', label: 'Admins' },
];

export const UserManagement = () => {
  const { token, user: currentUser } = useAuth();
  const isAdmin = currentUser?.role?.toLowerCase() === 'admin';
  const [subTab, setSubTab] = useState('directory'); // 'directory' | 'import'

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 25;

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [editingUserId, setEditingUserId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    department: 'CSE',
    collegeId: '',
    semester: 1,
    section: 'A',
  });
  const [submitting, setSubmitting] = useState(false);

  // Configure axios header with Bearer token
  const authHeaders = {
    headers: { Authorization: `Bearer ${token}` },
  };

  // Fetch users from backend API
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams();
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      if (selectedRole !== 'ALL') params.append('role', selectedRole);
      if (selectedDept !== 'ALL') params.append('department', selectedDept);

      const res = await axios.get(`/api/users?${params.toString()}`, authHeaders);

      if (res.data.success) {
        setUsers(res.data.data);
      }
    } catch (err) {
      console.error('Fetch users error:', err);
      setError(err.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch whenever filters change (with small debounce for search)
  useEffect(() => {
    setCurrentPage(1);
    const timer = setTimeout(() => {
      fetchUsers();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, selectedRole, selectedDept]);

  // Handle open modal for creation
  const handleOpenCreateModal = () => {
    setModalMode('create');
    setEditingUserId(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'student',
      department: 'CSE',
      collegeId: '',
      semester: 1,
      section: 'A',
    });
    setError('');
    setIsModalOpen(true);
  };

  // Handle open modal for edit
  const handleOpenEditModal = (targetUser) => {
    setModalMode('edit');
    setEditingUserId(targetUser._id);
    setFormData({
      name: targetUser.name || '',
      email: targetUser.email || '',
      password: '', // leave blank unless updating
      role: targetUser.role || 'student',
      department: targetUser.department || 'CSE',
      collegeId: targetUser.collegeId || '',
      semester: targetUser.semester || 1,
      section: targetUser.section || 'A',
    });
    setError('');
    setIsModalOpen(true);
  };

  // Form submission (Create or Update)
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (modalMode === 'create') {
        const payload = { ...formData };
        if (!payload.password || payload.password.trim().length < 6) {
          setError('Please enter a password of at least 6 characters.');
          setSubmitting(false);
          return;
        }

        const res = await axios.post('/api/users', payload, authHeaders);
        if (res.data.success) {
          setSuccessMsg(res.data.message || 'User created successfully!');
          setIsModalOpen(false);
          fetchUsers();
        }
      } else {
        // Edit mode
        const payload = { ...formData };
        if (!payload.password || payload.password.trim() === '') {
          delete payload.password;
        }

        const res = await axios.put(`/api/users/${editingUserId}`, payload, authHeaders);
        if (res.data.success) {
          setSuccessMsg('User details updated successfully!');
          setIsModalOpen(false);
          fetchUsers();
        }
      }
    } catch (err) {
      console.error('Submit user error:', err);
      setError(err.response?.data?.message || 'Action failed.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Toggle user active / inactive status
  const handleToggleStatus = async (userId) => {
    try {
      setError('');
      const res = await axios.patch(`/api/users/${userId}/toggle-status`, {}, authHeaders);
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        // Optimistically update local state
        setUsers((prev) =>
          prev.map((u) => (u._id === userId ? { ...u, isActive: res.data.data.isActive } : u))
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not toggle status.');
    } finally {
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Delete user
  const handleDeleteUser = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"? This cannot be undone.`)) {
      return;
    }

    try {
      setError('');
      const res = await axios.delete(`/api/users/${userId}`, authHeaders);
      if (res.data.success) {
        setSuccessMsg(res.data.message);
        setUsers((prev) => prev.filter((u) => u._id !== userId));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete user.');
    } finally {
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Badge styling helpers
  const getRoleBadge = (role) => {
    switch (role) {
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <Shield className="w-3 h-3" /> Admin
          </span>
        );
      case 'hod':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <UserCheck className="w-3 h-3" /> HOD
          </span>
        );
      case 'faculty':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <BookOpen className="w-3 h-3" /> Faculty
          </span>
        );
      case 'student':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <GraduationCap className="w-3 h-3" /> Student
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Sub-Navigation Bar */}
      {isAdmin && (
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('directory')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === 'directory'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Student & User Directory</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('import')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === 'import'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Import Students (Excel)</span>
          </button>
        </div>
      )}

      {subTab === 'import' && isAdmin ? (
        <StudentExcelImport onImportSuccess={fetchUsers} />
      ) : (
        <>
      {/* Header Bar */}
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">User Directory</h2>
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100">
              {users.length} Total
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage student enrollments, faculty profiles, and administrative permissions.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={fetchUsers}
            title="Refresh List"
            className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('import')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Import Students (Excel)</span>
            </button>
          )}

          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New User</span>
          </button>
        </div>
      </div>

      {/* Notification Banners */}
      {successMsg && (
        <div className="m-6 mb-0 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="m-6 mb-0 p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="p-6 bg-slate-50/60 border-b border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        
        {/* Search input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Name, Email, or USN / Employee ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 placeholder:text-slate-400"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Role Filter Pills */}
          <div className="flex items-center bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
            {ROLES.map((r) => (
              <button
                key={r.value}
                onClick={() => setSelectedRole(r.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                  selectedRole === r.value
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Department Filter Dropdown */}
          <div className="relative">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="pl-3 pr-8 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.filter((d) => d !== 'ALL').map((dept) => (
                <option key={dept} value={dept}>
                  Dept: {dept}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Users Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <th className="py-3 px-6">User Details</th>
              <th className="py-3 px-6">Role</th>
              <th className="py-3 px-6">Department & ID</th>
              <th className="py-3 px-6">Academics</th>
              <th className="py-3 px-6">Status</th>
              <th className="py-3 px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                    <span>Loading directory...</span>
                  </div>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-1">
                    <Layers className="w-8 h-8 text-slate-300" />
                    <p className="font-semibold text-slate-700 mt-2">No users found</p>
                    <p className="text-xs text-slate-400">
                      Try adjusting your search query or department filters.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              users
                .slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
                .map((u) => {
                const isSelf = currentUser?._id === u._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/80 transition">
                    
                    {/* User Name & Email */}
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{u.name}</span>
                        {isSelf && (
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-normal">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 text-[11px] font-mono mt-0.5">{u.email}</div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-6">{getRoleBadge(u.role)}</td>

                    {/* Department & College ID */}
                    <td className="py-3.5 px-6">
                      <span className="font-semibold text-slate-800">{u.department}</span>
                      {u.collegeId ? (
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          ID: <span className="font-semibold text-slate-700">{u.collegeId}</span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 mt-0.5">—</div>
                      )}
                    </td>

                    {/* Academics (Semester & Section for students) */}
                    <td className="py-3.5 px-6">
                      {u.role === 'student' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                          Sem {u.semester || '—'} • Sec {u.section || 'A'}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>

                    {/* Active Status Badge */}
                    <td className="py-3.5 px-6">
                      <button
                        disabled={isSelf}
                        onClick={() => handleToggleStatus(u._id)}
                        title={isSelf ? 'Cannot deactivate self' : 'Click to toggle status'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            u.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        ></span>
                        <span>{u.isActive ? 'Active' : 'Inactive'}</span>
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEditModal(u)}
                          title="Edit User"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(u._id, u.name)}
                          title={isSelf ? 'Cannot delete self' : 'Delete User'}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationControls
        page={currentPage}
        totalItems={users.length}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
      />

      {/* ==================================================================== */}
      {/* ADD / EDIT USER MODAL                                               */}
      {/* ==================================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg max-h-[90vh] overflow-y-auto animate-in fade-in duration-150">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {modalMode === 'create' ? 'Add New User to SDIT' : 'Edit User Profile'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {modalMode === 'create'
                    ? 'Enter member credentials and assign institutional role.'
                    : `Updating records for ${formData.name}`}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
              
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ananya Rao or Dr. Suresh"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Email & Password Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Institutional Email *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={modalMode === 'edit'}
                    placeholder="name@sdit.ac.in"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Password {modalMode === 'edit' ? '(Leave blank to keep)' : '*'}
                  </label>
                  <PasswordInput
                    showLeftIcon={false}
                    required={modalMode === 'create'}
                    minLength={modalMode === 'create' ? 6 : undefined}
                    placeholder={modalMode === 'create' ? 'Min 6 characters' : '••••••••'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Role & Department Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Role *
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="hod">Head of Department (HOD)</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Department *
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    {DEPARTMENTS.filter((d) => d !== 'ALL').map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* College ID (USN / Employee ID) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  {formData.role === 'student' ? 'USN (University Seat Number)' : 'Employee / Faculty ID'}
                </label>
                <input
                  type="text"
                  placeholder={formData.role === 'student' ? 'Enter Student USN' : 'Enter Employee / Faculty ID'}
                  value={formData.collegeId}
                  onChange={(e) => setFormData({ ...formData, collegeId: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
                />
              </div>

              {/* Conditional Academic Fields: ONLY for Students */}
              {formData.role === 'student' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-blue-900 uppercase tracking-wider mb-1">
                      Semester (1 to 8)
                    </label>
                    <select
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-blue-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-blue-900 uppercase tracking-wider mb-1">
                      Section
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      placeholder="A"
                      value={formData.section}
                      onChange={(e) => setFormData({ ...formData, section: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-blue-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
                    />
                  </div>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'create'
                    ? 'Create Account'
                    : 'Save Changes'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}
        </>
      )}

    </div>
  );
};
