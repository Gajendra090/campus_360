import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Heart,
  Users,
  ShieldCheck,
  Award,
  CheckCircle,
  AlertTriangle,
  Clock,
  Edit3,
  Save,
  X,
  RefreshCw,
  GraduationCap,
  Sparkles,
  CreditCard,
} from 'lucide-react';

export const StudentProfileView = () => {
  const { user, token: authToken } = useAuth();
  const getAuthToken = () =>
    authToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Editable Form State
  const [formData, setFormData] = useState({
    phone: '',
    dateOfBirth: '',
    gender: 'unspecified',
    bloodGroup: '',
    address: {
      street: '',
      city: 'Mangalore',
      state: 'Karnataka',
      pincode: '',
    },
    parentDetails: {
      fatherName: '',
      motherName: '',
      guardianPhone: '',
      guardianEmail: '',
    },
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/users/student-360-profile', {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setProfileData(json.data);
        const p = json.data.personal;
        setFormData({
          phone: p.phone || '',
          dateOfBirth: p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '',
          gender: p.gender || 'unspecified',
          bloodGroup: p.bloodGroup || '',
          address: {
            street: p.address?.street || '',
            city: p.address?.city || 'Mangalore',
            state: p.address?.state || 'Karnataka',
            pincode: p.address?.pincode || '',
          },
          parentDetails: {
            fatherName: p.parentDetails?.fatherName || '',
            motherName: p.parentDetails?.motherName || '',
            guardianPhone: p.parentDetails?.guardianPhone || '',
            guardianEmail: p.parentDetails?.guardianEmail || '',
          },
        });
      } else {
        setError(json.message || 'Failed to load profile.');
      }
    } catch (err) {
      console.error('Error fetching student profile:', err);
      setError('Network error while retrieving student profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/users/student-360-profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg('Your personal profile details were updated successfully!');
        setIsEditing(false);
        fetchProfile();
      } else {
        setError(json.message || 'Failed to update profile.');
      }
    } catch (err) {
      console.error('Error saving profile:', err);
      setError('Network error while saving profile updates.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Loading Student Profile...</h3>
        <p className="text-xs text-slate-500 mt-1">Retrieving 360° academic & personal records from SDIT database</p>
      </div>
    );
  }

  if (error && !profileData) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center shadow-xs">
        <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Profile Loading Issue</h3>
        <p className="text-xs text-slate-500 mt-1">{error}</p>
        <button
          onClick={fetchProfile}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
        >
          Try Again
        </button>
      </div>
    );
  }

  const p = profileData?.personal || {};
  const metrics = profileData?.academicMetrics || {};
  const backlogs = profileData?.backlogMetrics || {};
  const fees = profileData?.feeMetrics || {};

  return (
    <div className="space-y-6">
      {/* 1. Profile Hero Card */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 md:p-8 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-8 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white text-3xl font-extrabold shadow-lg border border-white/20 shrink-0">
              {p.name ? p.name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  SDIT Student • {p.department} Department
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {p.academicStatus ? p.academicStatus.replace('_', ' ').toUpperCase() : 'REGULAR'}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{p.name}</h1>
              <p className="text-sm text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                <span>USN: <strong className="text-white font-mono">{p.collegeId || 'N/A'}</strong></span>
                <span>•</span>
                <span>Semester: <strong className="text-white">{p.semester}</strong> ({p.section || 'A'})</span>
                <span>•</span>
                <span>Joined: <strong className="text-white">{p.admissionYear || 2022}</strong></span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Contact Details</span>
              </button>
            ) : (
              <button
                onClick={() => setIsEditing(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer border border-white/20"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 2. 360° Academic & Performance Overview Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Attendance Metric */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Attendance</span>
            <span
              className={`p-1.5 rounded-lg text-xs font-bold ${
                metrics.isAttendanceEligible
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              VTU 75% Rule
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {metrics.attendancePercentage}%
            </span>
            <span className="text-xs text-slate-500">
              ({metrics.totalClassesAttended}/{metrics.totalClassesConducted} Classes)
            </span>
          </div>
          <p className="text-[11px] font-medium mt-2 flex items-center gap-1.5">
            {metrics.isAttendanceEligible ? (
              <span className="text-emerald-600 flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Exam Eligible
              </span>
            ) : (
              <span className="text-rose-600 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Attendance Shortage
              </span>
            )}
          </p>
        </div>

        {/* CIE Internal Marks Metric */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Internal Marks (CIE)</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {metrics.cieAssessmentsCount}
            <span className="text-xs font-semibold text-slate-500 ml-1.5">Sheets Published</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Continuous Internal Evaluation across {metrics.totalCourses} enrolled courses
          </p>
        </div>

        {/* Backlogs Metric */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Academic Backlogs</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600 text-xs font-bold">
              Verified
            </span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {backlogs?.activeBacklogs ?? 0}
            <span className="text-xs font-semibold text-slate-500 ml-1.5">Active</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Total historical backlogs: {backlogs?.totalBacklogsHistory ?? 0}
          </p>
        </div>

        {/* College Fee Metric */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tuition Fees</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl md:text-3xl font-extrabold text-slate-900">
            ₹{fees.balancePending !== undefined ? fees.balancePending.toLocaleString('en-IN') : '0'}
          </div>
          <p className="text-[11px] mt-2 flex items-center gap-1 font-semibold">
            {fees.paymentStatus === 'PAID' ? (
              <span className="text-emerald-600 flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> All Fees Cleared
              </span>
            ) : (
              <span className="text-amber-600">
                Status: {fees.paymentStatus || 'PENDING'} • Paid: ₹{fees.amountPaid?.toLocaleString('en-IN') || 0}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* 3. Detailed Profile Information Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Personal, Contact & Parent Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Personal & Contact Information</h3>
                  <p className="text-xs text-slate-500">Official student records at Shree Devi Institute of Technology</p>
                </div>
              </div>
            </div>

            {isEditing ? (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Contact Phone</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Gender</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="unspecified">Prefer not to say</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Blood Group</label>
                    <input
                      type="text"
                      value={formData.bloodGroup}
                      onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                      placeholder="e.g. O+, B+, A+"
                      className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 mt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" /> Residential Address
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 mb-1">Street Address</label>
                      <input
                        type="text"
                        value={formData.address.street}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            address: { ...formData.address, street: e.target.value },
                          })
                        }
                        placeholder="Flat / House No., Road, Area"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        value={formData.address.city}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            address: { ...formData.address, city: e.target.value },
                          })
                        }
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                      <input
                        type="text"
                        value={formData.address.state}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            address: { ...formData.address, state: e.target.value },
                          })
                        }
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Pincode</label>
                      <input
                        type="text"
                        value={formData.address.pincode}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            address: { ...formData.address, pincode: e.target.value },
                          })
                        }
                        placeholder="574142"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 mt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" /> Parent / Guardian Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Father's Name</label>
                      <input
                        type="text"
                        value={formData.parentDetails.fatherName}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            parentDetails: { ...formData.parentDetails, fatherName: e.target.value },
                          })
                        }
                        placeholder="Father's full name"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Mother's Name</label>
                      <input
                        type="text"
                        value={formData.parentDetails.motherName}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            parentDetails: { ...formData.parentDetails, motherName: e.target.value },
                          })
                        }
                        placeholder="Mother's full name"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Guardian Phone Contact</label>
                      <input
                        type="text"
                        value={formData.parentDetails.guardianPhone}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            parentDetails: { ...formData.parentDetails, guardianPhone: e.target.value },
                          })
                        }
                        placeholder="+91 9845012345"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Guardian Email</label>
                      <input
                        type="email"
                        value={formData.parentDetails.guardianEmail}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            parentDetails: { ...formData.parentDetails, guardianEmail: e.target.value },
                          })
                        }
                        placeholder="parent@example.com"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 shadow-sm transition disabled:opacity-50"
                  >
                    {saving ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-xs">
                  <div>
                    <span className="text-slate-400 font-medium block">Institutional Email</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                      <Mail className="w-3.5 h-3.5 text-blue-500" /> {p.email}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-medium block">Personal Phone Number</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                      <Phone className="w-3.5 h-3.5 text-blue-500" /> {p.phone || 'Not updated'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-medium block">Date of Birth</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-500" />
                      {p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Not specified'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-medium block">Blood Group</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1.5 mt-0.5">
                      <Heart className="w-3.5 h-3.5 text-rose-500" /> {p.bloodGroup || 'Not specified'}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <span className="text-slate-400 font-medium block text-xs mb-1">Residential Address</span>
                  <div className="text-xs font-semibold text-slate-800 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      {p.address?.street ? `${p.address.street}, ` : ''}
                      {p.address?.city || 'Mangalore'}, {p.address?.state || 'Karnataka'}
                      {p.address?.pincode ? ` - ${p.address.pincode}` : ''}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Parent & Guardian Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[11px]">Father's Name</span>
                      <strong className="text-slate-800 font-bold">
                        {p.parentDetails?.fatherName || 'Not recorded'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[11px]">Mother's Name</span>
                      <strong className="text-slate-800 font-bold">
                        {p.parentDetails?.motherName || 'Not recorded'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[11px]">Guardian Phone Contact</span>
                      <strong className="text-slate-800 font-bold">
                        {p.parentDetails?.guardianPhone || 'Not recorded'}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-slate-400 block text-[11px]">Guardian Email</span>
                      <strong className="text-slate-800 font-bold">
                        {p.parentDetails?.guardianEmail || 'Not recorded'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Academic Status & Department Details */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              <span>Institutional Enrollment</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Institution</span>
                <span className="font-bold text-slate-800">SDIT Mangalore</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Department</span>
                <span className="font-bold text-slate-800">{p.department}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Academic Semester</span>
                <span className="font-bold text-slate-800">{p.semester}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Class Section</span>
                <span className="font-bold text-slate-800">{p.section || 'A'}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Admission Year</span>
                <span className="font-bold text-slate-800">{p.admissionYear || 2022}</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-500">Account Status</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Active Student
                </span>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl border border-indigo-100 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-900 mb-1">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>Campus360 Quick Tips</span>
            </div>
            <p className="text-xs text-indigo-700 leading-relaxed">
              Ensure your mobile number and guardian contact details are kept up to date for official college alerts and VTU examination hall tickets.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
};
